/**
 * 背景 GPS 追蹤 — 使用 expo-task-manager + expo-location
 * 必須在模組頂層定義 TaskManager 任務
 *
 * 功能：
 * 1. 背景位置更新持久化到 AsyncStorage（供前台恢復使用）
 * 2. 背景中持續計算距離和卡路里消耗
 * 3. 背景中觸發補給提醒通知（即使螢幕鎖定）
 */

import * as TaskManager from "expo-task-manager";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState } from "react-native";
import { getLocalNotifications } from "@/lib/local-notifications";
import {
  resolveSupplyNotificationCategory,
  type SupplyNotificationKind,
} from "@/lib/supply-notification-actions";
import { createLocalizedSupplyNotificationContent } from "@/lib/supply-notification-localization";
import type { SupportedLocale } from "@/lib/i18n/types";
import {
  addTrackPoint,
  createNewRideSession,
  initializeRideSession,
  saveRideSessionSnapshot,
} from "@/lib/ride-recovery/ride-session-recovery";
import {
  calcAirDensity,
  calcGrade,
  calculatePower,
  DEFAULT_ROAD_BIKE_MASS_KG,
} from "@/lib/power-calc";
import { calculatePersonalizedCalories } from "@/lib/personalized-ride-calculations";
import { calculateSweatLoss } from "@/lib/hydration-calc";
import { getHeadwindMs } from "@/lib/weather-service";
import { createSupplyPlan, type SupplyPlan } from "@/lib/smart-supply-plan";
import {
  evaluateTrackPoint,
  type TrackQualityPoint,
} from "@/lib/track-point-quality";
import type { SupplyIntervalKind } from "@/lib/supply-interval";
import { estimateSportCalories, type SportType } from "@/lib/sport-metrics";
import {
  acceptLiveElevationDelta,
  clampVirtualPowerForRider,
  isTrustworthyVirtualPowerPeak,
} from "@/lib/live-elevation-filter";
import { resolveStatisticsIntervalSec } from "@/lib/activity-statistics";
import {
  isSmartSupplyChannelEnabled,
  resolveSmartSupplyChannels,
} from "@/lib/smart-supply-channels";
import { isSmartSupplyCountdownReached } from "@/lib/background-supply-recovery";
import {
  accumulateRoundEffort,
  EMPTY_ROUND_EFFORT,
  normalizeRoundEffortAccumulator,
  type RoundEffortAccumulator,
} from "@/lib/supply-round-effort";
import { hasReliableRideMovement } from "@/lib/live-ride-readings";
import { reportRecoverableIssue } from "@/lib/release-safe-log";
import {
  advanceAutoLapMilestones,
  createAutoLapAnchor,
  type AutoLapAnchor,
  type AutoLapTotals,
} from "@/lib/auto-lap-milestones";
import { advanceBackgroundAutoPause } from "@/lib/background-auto-pause";
import { shouldResumeFromIdleMonitor } from "@/lib/idle-auto-pause";
import type { RideLap } from "@/lib/ride-context";
import {
  getSupplyReminderMutationVersion,
  preserveLatestSupplyReminderMutation,
} from "@/lib/background-supply-state-guard";

export const BACKGROUND_LOCATION_TASK = "BIKE_BACKGROUND_LOCATION";
const BG_TRACK_KEY = "@bike_bg_track_points";
const BG_STATE_KEY = "@bike_bg_state";
const BG_TRACK_FLUSH_INTERVAL_MS = 5_000;
const BG_TRACK_MAX_POINTS = 10_000;

let backgroundSupplyStateMutationQueue: Promise<void> = Promise.resolve();

type BackgroundTrackPoint = {
  lat: number;
  lon: number;
  ts: number;
  accuracy?: number;
  altitude?: number;
  speed?: number;
  segmentStart?: boolean;
  distanceM?: number;
  ascentM?: number;
  descentM?: number;
  acceptedElevationM?: number;
  powerW?: number;
  caloriesKcal?: number;
  intervalSec?: number;
  /** 此樣本跨過距離里程碑，前景回補時建立相同的自動 Lap。 */
  autoLapCompleted?: boolean;
};

let backgroundTrackCache: BackgroundTrackPoint[] | null = null;
let lastBackgroundTrackFlushAt = 0;

/**
 * 背景任務在同一 JS 執行個體內保留軌跡快取，避免每個位置批次都讀取並重寫完整 JSON。
 * 每次背景任務仍會保存完整騎乘快照；軌跡則在五秒內合併寫入，重新啟動時會安全從本機資料重建。
 */
async function appendBackgroundTrackBatch(
  points: BackgroundTrackPoint[],
  force = false,
): Promise<void> {
  if (!points.length) return;
  if (!backgroundTrackCache) {
    try {
      const stored = await AsyncStorage.getItem(BG_TRACK_KEY);
      backgroundTrackCache = stored
        ? (JSON.parse(stored) as BackgroundTrackPoint[])
        : [];
    } catch {
      backgroundTrackCache = [];
    }
  }
  backgroundTrackCache.push(...points);
  if (backgroundTrackCache.length > BG_TRACK_MAX_POINTS) {
    backgroundTrackCache.splice(
      0,
      backgroundTrackCache.length - BG_TRACK_MAX_POINTS,
    );
  }

  const now = Date.now();
  if (!force && now - lastBackgroundTrackFlushAt < BG_TRACK_FLUSH_INTERVAL_MS)
    return;
  await AsyncStorage.setItem(
    BG_TRACK_KEY,
    JSON.stringify(backgroundTrackCache),
  );
  lastBackgroundTrackFlushAt = now;
}

export interface BackgroundState {
  totalDistanceM: number;
  /** 背景已驗證的移動時間，不把定位中斷或靜止的牆鐘時間算入活動。 */
  movingTimeSec?: number;
  totalAscentM?: number;
  totalDescentM?: number;
  minElevationM?: number;
  maxElevationM?: number;
  elevationAnchorM?: number | null;
  powerWorkJ?: number;
  powerSampleDurationSec?: number;
  maxPowerW?: number;
  calories: number;
  sweatLossMl: number;
  lastLat: number;
  lastLon: number;
  lastTimestamp: number;
  lastAccuracy?: number;
  isRiding: boolean;
  /** 由前景語言 Provider 保存，讓背景 JS 重啟後仍可建立正確語系通知。 */
  notificationLocale?: SupportedLocale;
  calorieThreshold: number;
  waterThreshold: number;
  supplyCalculationMode?: "smart" | "custom";
  smartEnergySupplyEnabled?: boolean;
  smartWaterSupplyEnabled?: boolean;
  /** 補給與補水提醒總開關；背景定位仍記錄軌跡，但不得排程提醒。 */
  supplyReminderEnabled?: boolean;
  sportType?: SportType;
  calorieReminderSent: boolean;
  waterReminderSent: boolean;
  /** 本輪能量倒數長度（秒）；未設定時以背景最新計畫的 `energyCountdownSec` 補上。 */
  smartCalorieCountdownDurationSec?: number;
  /** 本輪水分倒數長度（秒）；未設定時以背景最新計畫的 `waterCountdownSec` 補上。 */
  smartWaterCountdownDurationSec?: number;
  /** 本輪能量到期絕對時間（ms）；倒數歸零即發出提醒。 */
  smartCalorieCountdownDueAtMs?: number;
  /** 本輪水分到期絕對時間（ms）；倒數歸零即發出提醒。 */
  smartWaterCountdownDueAtMs?: number;
  /** 本輪（自上次確認後）累計能量流失 kcal；僅供顯示。 */
  smartCalorieLossKcal?: number;
  /** 本輪（自上次確認後）累計水分流失 mL；僅供顯示。 */
  smartWaterLossMl?: number;
  /** 本輪起算的碼錶秒數；僅供顯示與除錯，不參與到期判定。 */
  smartCalorieRoundStartedElapsedSec?: number;
  smartWaterRoundStartedElapsedSec?: number;
  /** 背景最新可信樣本的補給重排摘要；只保存在本機，供下一輪補水建立一致計畫。 */
  smartSupplyIntensityFactor?: number;
  smartSupplySweatRatePerHour?: number;
  smartSupplyEnvironmentLoad?: number;
  smartSupplyGradePct?: number;
  /**
   * 本輪騎乘強度樣本（回顧式，R26）：坡度／速度／強度係數的時間加權累加。
   *
   * 背景只負責累加；門檻仍只在輪邊界（前景按下「已補給／已補水」）被重算。
   * 保存它是為了讓行程被系統回收後，前景還原時仍握有本輪的強度證據。
   */
  smartRoundEffortAccumulator?: RoundEffortAccumulator;
  /** 舊版共享欄位僅保留已存在本機資料相容；新程式不再讀寫。 */
  supplyCountdownPausedAtMs?: number;
  supplyCountdownPausedTotalMs?: number;
  rideStartedAt: number;
  /** 前景確認／倒數調整的單調版號，供背景舊快照合併時保護最新確認結果。 */
  supplyReminderMutationVersion?: number;
  supplyEnergyTimeIntervalEnabled: boolean;
  supplyEnergyTimeIntervalMinutes: number;
  supplyEnergyDistanceIntervalEnabled: boolean;
  supplyEnergyDistanceIntervalKm: number;
  supplyWaterTimeIntervalEnabled: boolean;
  supplyWaterTimeIntervalMinutes: number;
  supplyWaterDistanceIntervalEnabled: boolean;
  supplyWaterDistanceIntervalKm: number;
  intervalLastEnergyTimeSec: number;
  intervalLastEnergyDistanceKm: number;
  intervalLastWaterTimeSec: number;
  intervalLastWaterDistanceKm: number;
  intervalEnergyTimeReminderSent: boolean;
  intervalEnergyDistanceReminderSent: boolean;
  intervalWaterTimeReminderSent: boolean;
  intervalWaterDistanceReminderSent: boolean;
  trackingMode?: "full" | "idle_monitor";
  gpsAccuracy?: GpsAccuracyLevel;
  lastSpeedMs?: number;
  lastAltitude?: number | null;
  riderProfile?: {
    weightKg: number;
    heightCm: number;
    ageYears: number;
    ftpW: number;
    bikeWeightKg: number;
    sweatRateCalibrationMultiplier?: number;
    energyServingCarbohydrateG?: number;
    energyCarbohydrateHourlyLimitMode?: "science" | "manual";
    energyCarbohydrateHourlyLimitG?: number;
  };
  environment?: {
    temperatureC: number;
    humidityPct: number;
    windSpeedKmh: number;
    windDirection: number;
    weatherCode: number;
    precipitationProb: number;
  };
  /** 背景鎖屏期間持久化的自動距離分圈狀態。 */
  autoLapEnabled?: boolean;
  autoLapDistanceKm?: number;
  nextAutoLapDistanceM?: number | null;
  autoLapAnchor?: AutoLapAnchor;
  /** 用於把 GPS 樣本插值到固定距離里程碑的上一筆累計統計。 */
  previousAutoLapTotals?: AutoLapTotals;
  laps?: RideLap[];
  /** 與前景相同的自動暫停規則，供鎖屏 TaskManager 以 GPS 批次累積。 */
  autoPauseEnabled?: boolean;
  autoPauseSpeedBelowKmh?: number;
  autoPauseStillForSeconds?: number;
  autoPauseResumeAtOrAboveKmh?: number;
  autoPauseLowSpeedSec?: number;
  backgroundAutoPaused?: boolean;
  /** 鎖屏期間由背景 GPS 狀態機判定的自動暫停累計秒數。 */
  autoPausedSec?: number;
}

async function persistBackgroundStatePreservingSupplyMutations(
  state: BackgroundState,
  batchSupplyReminderMutationVersion: number,
): Promise<void> {
  const latestStateStr = await AsyncStorage.getItem(BG_STATE_KEY);
  const latestState = latestStateStr
    ? (JSON.parse(latestStateStr) as BackgroundState)
    : null;
  const safeState = latestState
    ? preserveLatestSupplyReminderMutation(
        state,
        latestState,
        batchSupplyReminderMutationVersion,
      )
    : state;
  await AsyncStorage.setItem(BG_STATE_KEY, JSON.stringify(safeState));
}

async function mutateBackgroundSupplyState(
  mutate: (state: BackgroundState) => boolean,
): Promise<void> {
  const operation = backgroundSupplyStateMutationQueue.then(async () => {
    try {
      const stateStr = await AsyncStorage.getItem(BG_STATE_KEY);
      if (!stateStr) return;
      const state = JSON.parse(stateStr) as BackgroundState;
      if (!mutate(state)) return;
      state.supplyReminderMutationVersion =
        getSupplyReminderMutationVersion(state) + 1;
      await AsyncStorage.setItem(BG_STATE_KEY, JSON.stringify(state));
    } catch (error) {
      // R41：背景補給狀態同步失敗會讓「已確認補給」在背景被重複提醒，需可診斷。
      reportRecoverableIssue("[BackgroundLocation] 背景補給狀態寫入失敗", error);
    }
  });
  backgroundSupplyStateMutationQueue = operation.catch(() => undefined);
  await operation;
}

// Haversine 距離計算（背景任務中不能 import 其他模組的函數）
function bgHaversine(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  // R41：夾制中間項，避免浮點誤差讓 Math.sqrt(1 - a) 得到 NaN。
  // 本檔刻意不 import 其他模組（背景任務必須自足），因此在此內聯同一套夾制邏輯。
  const term = Number.isFinite(a) ? Math.min(1, Math.max(0, a)) : 0;
  return R * 2 * Math.atan2(Math.sqrt(term), Math.sqrt(1 - term));
}

// 定義背景任務（必須在模組頂層，不能在函數內）
TaskManager.defineTask(
  BACKGROUND_LOCATION_TASK,
  async ({ data, error, executionInfo }) => {
    if (error) {
      reportRecoverableIssue("[BackgroundLocation] Error", error.message);
      return;
    }
    // 前景已有 watchPositionAsync 作為唯一統計來源；背景任務若同時收到相同位置，
    // 不得再累加，否則距離、移動時間與自動分圈都會被重複計算。
    if (executionInfo?.appState === "active") return;
    if (data) {
      const { locations } = data as { locations: Location.LocationObject[] };
      if (!locations || locations.length === 0) return;

      try {
        // 讀取背景狀態
        const stateStr = await AsyncStorage.getItem(BG_STATE_KEY);
        if (!stateStr) return; // 未啟動騎乘，忽略
        const state: BackgroundState = JSON.parse(stateStr);
        if (!state.isRiding) return;
        const batchSupplyReminderMutationVersion =
          getSupplyReminderMutationVersion(state);
        const smartChannels = resolveSmartSupplyChannels(state);
        const recoverySession =
          (await initializeRideSession()) ?? createNewRideSession();

        let latestSupplyPlan: SupplyPlan = createSupplyPlan({
          mode: state.supplyCalculationMode ?? "custom",
          sportType: state.sportType ?? "cycling",
          calorieThresholdKcal: state.calorieThreshold,
          waterThresholdMl: state.waterThreshold,
          elapsedSec: Math.max(
            0,
            Math.floor(
              (Date.now() - (state.rideStartedAt || Date.now())) / 1000,
            ),
          ),
          riderWeightKg: state.riderProfile?.weightKg ?? 70,
          ftpW: state.riderProfile?.ftpW ?? 245,
          intensityFactor: 0.65,
          sweatRatePerHour: 650,
          environmentLoad: 0,
          weatherAvailable: Boolean(state.environment),
          temperatureC: state.environment?.temperatureC,
          humidityPct: state.environment?.humidityPct,
          weatherCode: state.environment?.weatherCode,
          gradePct: state.smartSupplyGradePct ?? 0,
          pausedDuringRoundSec: 0,
          energyServingCarbohydrateG:
            state.riderProfile?.energyServingCarbohydrateG,
          energyCarbohydrateHourlyLimitMode:
            state.riderProfile?.energyCarbohydrateHourlyLimitMode,
          energyCarbohydrateHourlyLimitG:
            state.riderProfile?.energyCarbohydrateHourlyLimitG,
        });

        const acceptedLocations: Array<{
          loc: Location.LocationObject;
          segmentStart: boolean;
          distanceM: number;
          ascentM?: number;
          descentM?: number;
          acceptedElevationM?: number;
          powerW?: number;
          caloriesKcal?: number;
          intervalSec?: number;
          isStationary?: boolean;
          autoLapCompleted?: boolean;
        }> = [];
        let qualityAnchor: TrackQualityPoint | null =
          state.lastLat !== 0 && state.lastLon !== 0
            ? {
                latitude: state.lastLat,
                longitude: state.lastLon,
                timestamp: state.lastTimestamp,
                accuracy: state.lastAccuracy,
              }
            : null;

        // 背景／鎖定螢幕會批次交付位置，必須先依時間排序並拒絕不準、倒退或不合理高速跳點。
        for (const loc of [...locations].sort(
          (left, right) => left.timestamp - right.timestamp,
        )) {
          const decision = evaluateTrackPoint(qualityAnchor, {
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            timestamp: loc.timestamp,
            accuracy: loc.coords.accuracy,
            speed: loc.coords.speed,
          });
          if (!decision.accepted) continue;
          acceptedLocations.push({
            loc,
            segmentStart: decision.segmentStart,
            distanceM: 0,
          });
          qualityAnchor = {
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            timestamp: loc.timestamp,
            accuracy: loc.coords.accuracy,
            speed: loc.coords.speed,
          };
        }

        // 處理已驗證的位置更新。
        for (const acceptedLocation of acceptedLocations) {
          const { loc, segmentStart: acceptedSegmentStart } = acceptedLocation;
          const { latitude, longitude, speed } = loc.coords;
          const timestamp = loc.timestamp;
          const reportedSpeedMs = Number(speed);
          const speedMs = Number.isFinite(reportedSpeedMs)
            ? Math.max(0, reportedSpeedMs)
            : 0;
          const speedKmh = speedMs * 3.6;
          /** 本筆樣本是否為「省電監測 → 完整紀錄」的恢復點（需另起軌跡分段）。 */
          let resumedFromIdleMonitor = false;

          // 省電監測期間只低頻確認是否重新移動，不寫入騎乘軌跡與統計。
          if ((state.trackingMode ?? "full") === "idle_monitor") {
            const movementM =
              state.lastLat !== 0 && state.lastLon !== 0
                ? bgHaversine(state.lastLat, state.lastLon, latitude, longitude)
                : 0;
            state.lastLat = latitude;
            state.lastLon = longitude;
            state.lastTimestamp = timestamp;
            if (!shouldResumeFromIdleMonitor(speedKmh, movementM)) {
              await AsyncStorage.setItem(BG_STATE_KEY, JSON.stringify(state));
              continue;
            }
            // R40：背景不得 stop／start 前景服務任務。
            // expo-location 原生 `startLocationUpdatesAsync` 在 App 不在前景時
            // （`AppForegroundedSingleton.isForegrounded === false`）且帶 `foregroundService`
            // 會直接拋 `ForegroundServiceStartNotAllowedException`；先 stop 再 start 會讓
            // 任務永久消失，整段騎乘直到回到前景前都不再被記錄（使用者需求 1）。
            // 因此這裡只把模式標記為 full 並持久化，交由回到前景的自我修復以 full 選項重建任務；
            // 本筆樣本直接以 full 模式記錄（標記 segmentStart，避免跨越暫停畫出直線）。
            state.trackingMode = "full";
            resumedFromIdleMonitor = true;
          }
          const segmentStart = acceptedSegmentStart || resumedFromIdleMonitor;

          const candidateDistanceM =
            !segmentStart && state.lastLat !== 0 && state.lastLon !== 0
              ? bgHaversine(state.lastLat, state.lastLon, latitude, longitude)
              : 0;
          const rawStatisticsIntervalSec = !segmentStart
            ? resolveStatisticsIntervalSec(
                state.lastTimestamp || null,
                timestamp,
              )
            : 0;
          const hasReliableMovement = hasReliableRideMovement({
            speedKmh,
            distanceM: candidateDistanceM,
            accuracyM: loc.coords.accuracy,
          });

          const wasBackgroundAutoPaused = state.backgroundAutoPaused === true;
          const autoPause = advanceBackgroundAutoPause({
            paused: wasBackgroundAutoPaused,
            accumulatedLowSpeedSec: state.autoPauseLowSpeedSec ?? 0,
            hasReliableMovement,
            speedKmh,
            intervalSec: rawStatisticsIntervalSec,
            enabled: state.autoPauseEnabled !== false,
            pauseBelowKmh: state.autoPauseSpeedBelowKmh ?? 1.08,
            pauseAfterSec: state.autoPauseStillForSeconds ?? 8,
            resumeAtOrAboveKmh: state.autoPauseResumeAtOrAboveKmh ?? 1.8,
          });
          state.backgroundAutoPaused = autoPause.paused;
          state.autoPauseLowSpeedSec = autoPause.accumulatedLowSpeedSec;
          if (autoPause.paused) {
            const autoPausedIncrementSec = wasBackgroundAutoPaused
              ? rawStatisticsIntervalSec
              : Math.max(0, autoPause.pauseStartedBeforeSampleEndSec ?? 0);
            state.autoPausedSec =
              (state.autoPausedSec ?? 0) + autoPausedIncrementSec;
          }
          const statisticsIntervalSec = autoPause.movingTimeIncrementSec;
          const isReliablyMoving = hasReliableMovement && !autoPause.paused;

          // 低速且沒有可靠位移時，前景會在 8 秒防抖內仍由計時器保留移動時間，
          // 但不會把 GPS 漂移寫成距離、功率或熱量。背景採相同行為：只累積
          // 可信樣本前的時間；流失量也只在可信樣本才累加（見下方熱量／汗液區塊）。
          if (!isReliablyMoving) {
            state.lastLat = latitude;
            state.lastLon = longitude;
            state.lastTimestamp = timestamp;
            state.lastAccuracy = loc.coords.accuracy ?? undefined;
            state.lastSpeedMs = 0;
            state.movingTimeSec =
              (state.movingTimeSec ?? 0) + statisticsIntervalSec;
            acceptedLocation.intervalSec = statisticsIntervalSec;
            acceptedLocation.isStationary = true;
            continue;
          }

          // 只累計連續且 Haversine 推導速度合理的可信 GPS 樣本。
          const impliedSpeedKmh =
            statisticsIntervalSec > 0
              ? (candidateDistanceM / statisticsIntervalSec) * 3.6
              : 0;
          if (
            !segmentStart &&
            statisticsIntervalSec > 0 &&
            candidateDistanceM >= 0.5 &&
            impliedSpeedKmh <= 110
          ) {
            state.totalDistanceM += candidateDistanceM;
            acceptedLocation.distanceM = candidateDistanceM;
          }
          state.movingTimeSec =
            (state.movingTimeSec ?? 0) + statisticsIntervalSec;

          const elevationState = {
            anchorAltitudeM: segmentStart
              ? null
              : (state.elevationAnchorM ?? null),
          };
          const elevationDelta = acceptLiveElevationDelta(
            elevationState,
            loc.coords.altitude,
            acceptedLocation.distanceM,
          );
          state.elevationAnchorM = elevationState.anchorAltitudeM;
          state.totalAscentM =
            (state.totalAscentM ?? 0) + elevationDelta.ascentM;
          state.totalDescentM =
            (state.totalDescentM ?? 0) + elevationDelta.descentM;
          acceptedLocation.ascentM = elevationDelta.ascentM;
          acceptedLocation.descentM = elevationDelta.descentM;
          acceptedLocation.acceptedElevationM =
            elevationDelta.acceptedAltitudeM;
          acceptedLocation.intervalSec = statisticsIntervalSec;
          if (elevationDelta.acceptedAltitudeM !== undefined) {
            state.minElevationM =
              state.minElevationM === undefined
                ? elevationDelta.acceptedAltitudeM
                : Math.min(
                    state.minElevationM,
                    elevationDelta.acceptedAltitudeM,
                  );
            state.maxElevationM =
              state.maxElevationM === undefined
                ? elevationDelta.acceptedAltitudeM
                : Math.max(
                    state.maxElevationM,
                    elevationDelta.acceptedAltitudeM,
                  );
          }

          if (autoPause.paused) {
            acceptedLocation.intervalSec = 0;
          }

          // 鎖屏期間沿用前景的個人 FTP、體重與最近環境摘要；沒有天氣資料時安全回退為預設環境。
          if (
            !segmentStart &&
            hasReliableMovement &&
            statisticsIntervalSec > 0
          ) {
            const profile = state.riderProfile ?? {
              weightKg: 70,
              heightCm: 175,
              ageYears: 32,
              ftpW: 245,
              bikeWeightKg: DEFAULT_ROAD_BIKE_MASS_KG,
            };
            const environment = state.environment ?? {
              temperatureC: 25,
              humidityPct: 60,
              windSpeedKmh: 0,
              windDirection: 0,
              weatherCode: 3,
              precipitationProb: 0,
            };
            const distanceM = acceptedLocation.distanceM ?? candidateDistanceM;
            const effectiveSpeedMs =
              acceptedLocation.distanceM > 0
                ? acceptedLocation.distanceM / statisticsIntervalSec
                : speedMs;
            const effectiveSpeedKmh = effectiveSpeedMs * 3.6;
            const gradePct = calcGrade(
              (loc.coords.altitude ?? 0) -
                (state.lastAltitude ?? loc.coords.altitude ?? 0),
              distanceM,
            );
            const heading = loc.coords.heading ?? 0;
            const headwindMs = getHeadwindMs(
              heading,
              environment.windDirection,
              environment.windSpeedKmh,
            );
            const sportType = state.sportType ?? "cycling";
            const power =
              sportType === "cycling"
                ? clampVirtualPowerForRider(
                    calculatePower({
                      speedMs: effectiveSpeedMs,
                      prevSpeedMs: state.lastSpeedMs,
                      intervalSec: statisticsIntervalSec,
                      gradePct,
                      windSpeedMs: headwindMs,
                      riderMassKg: profile.weightKg,
                      bikeMassKg: profile.bikeWeightKg,
                      airDensityKgM3: calcAirDensity(
                        environment.temperatureC,
                        environment.humidityPct,
                      ),
                    }),
                    profile.ftpW,
                  )
                : 0;
            const calorieResult =
              sportType === "cycling"
                ? calculatePersonalizedCalories({
                    powerW: power,
                    hasMeasuredPower: power > 0,
                    speedKmh: effectiveSpeedKmh,
                    gradePct,
                    riderWeightKg: profile.weightKg,
                    ftpW: profile.ftpW,
                    intervalSec: statisticsIntervalSec,
                    temperatureC: environment.temperatureC,
                    humidityPct: environment.humidityPct,
                    weatherCode: environment.weatherCode,
                    precipitationProb: environment.precipitationProb,
                    headwindMs,
                  })
                : {
                    kcal: estimateSportCalories({
                      sportType,
                      weightKg: profile.weightKg,
                      durationSec: statisticsIntervalSec,
                      speedKmh: effectiveSpeedKmh,
                      gradePct,
                      vamMPerHour:
                        (elevationDelta.ascentM /
                          Math.max(1, statisticsIntervalSec)) *
                        3_600,
                    }),
                    intensityFactor: 0,
                    environmentFactor: 1,
                  };
            const hydrationResult = calculateSweatLoss({
              weightKg: profile.weightKg,
              heightCm: profile.heightCm,
              ageYears: profile.ageYears,
              ftpW: profile.ftpW,
              powerW: power,
              speedKmh: effectiveSpeedKmh,
              ascentPerInterval: elevationDelta.ascentM,
              intervalSec: statisticsIntervalSec,
              temperatureC: environment.temperatureC,
              humidityPct: environment.humidityPct,
              weatherCode: environment.weatherCode,
              headwindMs,
              precipitationProb: environment.precipitationProb,
              calibrationMultiplier: profile.sweatRateCalibrationMultiplier,
              environmentSource: state.environment
                ? "live-weather"
                : "offline-baseline",
            });
            state.calories += calorieResult.kcal;
            state.powerWorkJ =
              (state.powerWorkJ ?? 0) + power * statisticsIntervalSec;
            state.powerSampleDurationSec =
              (state.powerSampleDurationSec ?? 0) + statisticsIntervalSec;
            if (
              isTrustworthyVirtualPowerPeak(
                power,
                profile.ftpW,
                distanceM,
                statisticsIntervalSec,
              )
            ) {
              state.maxPowerW = Math.max(state.maxPowerW ?? 0, power);
            }
            acceptedLocation.powerW = power;
            acceptedLocation.caloriesKcal = calorieResult.kcal;
            state.sweatLossMl += hydrationResult.sweatLossMl;
            state.smartSupplyIntensityFactor = calorieResult.intensityFactor;
            state.smartSupplySweatRatePerHour =
              hydrationResult.sweatRatePerHour;
            state.smartSupplyEnvironmentLoad = hydrationResult.environmentLoad;
            state.smartSupplyGradePct = gradePct;
            // 回顧式強度樣本（R26）：只累加，不改動任何門檻；門檻只在輪邊界由前景重算。
            state.smartRoundEffortAccumulator = accumulateRoundEffort(
              normalizeRoundEffortAccumulator(
                state.smartRoundEffortAccumulator,
              ),
              {
                movingSec: statisticsIntervalSec,
                gradePct,
                speedKmh: effectiveSpeedKmh,
                intensityFactor: calorieResult.intensityFactor,
              },
            );
            // 本輪（自上次確認後）累計流失量：只累加可信移動樣本，達門檻才發出提醒。
            if (isSmartSupplyChannelEnabled(state, "calorie")) {
              state.smartCalorieLossKcal =
                (state.smartCalorieLossKcal ?? 0) + calorieResult.kcal;
            }
            if (isSmartSupplyChannelEnabled(state, "water")) {
              state.smartWaterLossMl =
                (state.smartWaterLossMl ?? 0) + hydrationResult.sweatLossMl;
            }
            latestSupplyPlan = createSupplyPlan({
              mode: state.supplyCalculationMode ?? "custom",
              sportType,
              calorieThresholdKcal: state.calorieThreshold,
              waterThresholdMl: state.waterThreshold,
              elapsedSec: Math.max(
                0,
                Math.floor(
                  (timestamp - (state.rideStartedAt || timestamp)) / 1000,
                ),
              ),
              riderWeightKg: profile.weightKg,
              ftpW: profile.ftpW,
              intensityFactor: calorieResult.intensityFactor,
              sweatRatePerHour: hydrationResult.sweatRatePerHour,
              environmentLoad: hydrationResult.environmentLoad,
              weatherAvailable: Boolean(state.environment),
              temperatureC: state.environment?.temperatureC,
              humidityPct: state.environment?.humidityPct,
              weatherCode: state.environment?.weatherCode,
              gradePct,
              pausedDuringRoundSec: 0,
              isFirstWaterCountdown: false,
              energyServingCarbohydrateG: profile.energyServingCarbohydrateG,
              energyCarbohydrateHourlyLimitMode:
                profile.energyCarbohydrateHourlyLimitMode,
              energyCarbohydrateHourlyLimitG:
                profile.energyCarbohydrateHourlyLimitG,
            });
          }

          state.lastLat = latitude;
          state.lastLon = longitude;
          state.lastTimestamp = timestamp;
          state.lastAccuracy = loc.coords.accuracy ?? undefined;
          state.lastSpeedMs =
            speedMs > 0
              ? speedMs
              : candidateDistanceM / Math.max(1, statisticsIntervalSec);
          state.lastAltitude = loc.coords.altitude;

          const autoLapResult = advanceAutoLapMilestones(
            {
              elapsedSec: state.movingTimeSec ?? 0,
              distanceM: state.totalDistanceM,
              ascentM: state.totalAscentM ?? 0,
              descentM: state.totalDescentM ?? 0,
              powerWorkJ: state.powerWorkJ ?? 0,
              powerSampleDurationSec: state.powerSampleDurationSec ?? 0,
            },
            {
              enabled: state.autoLapEnabled === true,
              intervalM: Math.max(0, state.autoLapDistanceKm ?? 0) * 1_000,
              nextDistanceM: state.nextAutoLapDistanceM ?? null,
              laps: state.laps ?? [],
              anchor:
                state.autoLapAnchor ??
                createAutoLapAnchor({
                  elapsedSec: 0,
                  distanceM: 0,
                  ascentM: 0,
                  descentM: 0,
                  powerWorkJ: 0,
                  powerSampleDurationSec: 0,
                }),
              previousTotals: state.previousAutoLapTotals,
            },
          );
          state.laps = autoLapResult.laps;
          state.autoLapAnchor = autoLapResult.anchor;
          state.nextAutoLapDistanceM = autoLapResult.nextDistanceM;
          state.previousAutoLapTotals = autoLapResult.previousTotals;
          acceptedLocation.autoLapCompleted =
            autoLapResult.completedLaps.length > 0;

          addTrackPoint(
            recoverySession,
            {
              timestamp,
              latitude,
              longitude,
              altitude: loc.coords.altitude ?? undefined,
              speed: speed ?? undefined,
              accuracy: loc.coords.accuracy ?? undefined,
              heading: loc.coords.heading ?? undefined,
              segmentStart,
            },
            recoverySession.trackPoints.at(-1),
          );
          recoverySession.stats.caloriesBurned = state.calories;
          recoverySession.stats.waterLoss = state.sweatLossMl;
        }

        // 一個背景回呼可能包含多個位置點；只需保存該批次最新完整快照即可。
        await saveRideSessionSnapshot(recoverySession);

        const supplyNowMs = Date.now();
        const elapsedSec = Math.max(
          0,
          Math.floor(
            (supplyNowMs - (state.rideStartedAt || supplyNowMs)) / 1_000,
          ),
        );
        const supplyReminderEnabled = state.supplyReminderEnabled !== false;
        // 倒數制（R43）：本輪倒數歸零才提醒。倒數長度與到期點優先採前景鎖定的值；
        // 前景未鎖定時，以背景剛推導的最新計畫（含即時天氣與個人檔案）補上。
        const calorieDueAtMs =
          state.smartCalorieCountdownDueAtMs ??
          supplyNowMs +
            (state.smartCalorieCountdownDurationSec ??
              latestSupplyPlan.energyCountdownSec) *
              1_000;
        const waterDueAtMs =
          state.smartWaterCountdownDueAtMs ??
          supplyNowMs +
            (state.smartWaterCountdownDurationSec ??
              latestSupplyPlan.waterCountdownSec) *
              1_000;
        const calorieDue =
          supplyReminderEnabled &&
          smartChannels.energy &&
          isSmartSupplyCountdownReached({
            dueAtMs: calorieDueAtMs,
            nowMs: supplyNowMs,
          });
        const waterDue =
          supplyReminderEnabled &&
          smartChannels.water &&
          isSmartSupplyCountdownReached({
            dueAtMs: waterDueAtMs,
            nowMs: supplyNowMs,
          });

        // 檢查補給提醒
        if (calorieDue && !state.calorieReminderSent) {
          state.calorieReminderSent = true;
          const Notifications = await getLocalNotifications();
          if (Notifications) {
            const content = createLocalizedSupplyNotificationContent(
              "calorie",
              undefined,
              state.notificationLocale,
            );
            await Notifications.scheduleNotificationAsync({
              content: {
                ...content,
                sound: true,
                categoryIdentifier: resolveSupplyNotificationCategory("calorie"),
                channelId: "supply",
                data: { type: "supply_reminder", supplyKind: "calorie" },
                priority: Notifications.AndroidNotificationPriority.HIGH,
              } as any,
              trigger: null,
            });
          }
        }

        if (waterDue && !state.waterReminderSent) {
          state.waterReminderSent = true;
          const Notifications = await getLocalNotifications();
          if (Notifications) {
            const content = createLocalizedSupplyNotificationContent(
              "water",
              undefined,
              state.notificationLocale,
            );
            await Notifications.scheduleNotificationAsync({
              content: {
                ...content,
                sound: true,
                categoryIdentifier: resolveSupplyNotificationCategory("water"),
                channelId: "supply",
                data: { type: "supply_reminder", supplyKind: "water" },
                priority: Notifications.AndroidNotificationPriority.HIGH,
              } as any,
              trigger: null,
            });
          }
        }

        const distanceKm = state.totalDistanceM / 1000;
        const intervalRules: Array<{
          kind: SupplyIntervalKind;
          enabled: boolean;
          interval: number;
          since: number;
          sent: boolean;
          markSent: () => void;
        }> = [
          {
            kind: "energy-time",
            enabled:
              supplyReminderEnabled &&
              !smartChannels.energy &&
              state.supplyEnergyTimeIntervalEnabled,
            interval: state.supplyEnergyTimeIntervalMinutes * 60,
            since: state.intervalLastEnergyTimeSec,
            sent: state.intervalEnergyTimeReminderSent,
            markSent: () => {
              state.intervalEnergyTimeReminderSent = true;
            },
          },
          {
            kind: "energy-distance",
            enabled:
              supplyReminderEnabled &&
              !smartChannels.energy &&
              state.supplyEnergyDistanceIntervalEnabled,
            interval: state.supplyEnergyDistanceIntervalKm,
            since: state.intervalLastEnergyDistanceKm,
            sent: state.intervalEnergyDistanceReminderSent,
            markSent: () => {
              state.intervalEnergyDistanceReminderSent = true;
            },
          },
          {
            kind: "water-time",
            enabled:
              supplyReminderEnabled &&
              !smartChannels.water &&
              state.supplyWaterTimeIntervalEnabled,
            interval: state.supplyWaterTimeIntervalMinutes * 60,
            since: state.intervalLastWaterTimeSec,
            sent: state.intervalWaterTimeReminderSent,
            markSent: () => {
              state.intervalWaterTimeReminderSent = true;
            },
          },
          {
            kind: "water-distance",
            enabled:
              supplyReminderEnabled &&
              !smartChannels.water &&
              state.supplyWaterDistanceIntervalEnabled,
            interval: state.supplyWaterDistanceIntervalKm,
            since: state.intervalLastWaterDistanceKm,
            sent: state.intervalWaterDistanceReminderSent,
            markSent: () => {
              state.intervalWaterDistanceReminderSent = true;
            },
          },
        ];
        for (const rule of intervalRules) {
          // 時間型間隔改用「碼表經過秒數」與前景 tracker 對齊；牆鐘會把暫停時間算進去，
          // 導致背景比前景更早判定到期，使用者切回前景時倒數還沒跑完就看到彈窗。
          const elapsedSecForInterval = state.movingTimeSec ?? elapsedSec;
          const currentValue = rule.kind.endsWith("-time")
            ? elapsedSecForInterval
            : distanceKm;
          if (
            !rule.enabled ||
            rule.interval <= 0 ||
            rule.sent ||
            currentValue - rule.since < rule.interval
          )
            continue;
          rule.markSent();
          const Notifications = await getLocalNotifications();
          if (Notifications) {
            const content = createLocalizedSupplyNotificationContent(
              `interval-${rule.kind}` as SupplyNotificationKind,
              { intervalValue: rule.interval },
              state.notificationLocale,
            );
            await Notifications.scheduleNotificationAsync({
              content: {
                ...content,
                sound: true,
                categoryIdentifier: resolveSupplyNotificationCategory(
                  `interval-${rule.kind}` as SupplyNotificationKind,
                ),
                channelId: "supply",
                data: {
                  type: "supply_reminder",
                  supplyKind: `interval-${rule.kind}`,
                },
                priority: Notifications.AndroidNotificationPriority.HIGH,
              } as any,
              trigger: null,
            });
          }
        }

        // 保存背景狀態；若批次處理期間前景已確認補給，保留最新確認／倒數結果。
        await persistBackgroundStatePreservingSupplyMutations(
          state,
          batchSupplyReminderMutationVersion,
        );

        // 以記憶體快取合併軌跡批次，避免每次背景回呼讀取和重寫全部歷史軌跡。
        await appendBackgroundTrackBatch(
          acceptedLocations
            .filter((point) => !point.isStationary)
            .map((point) => ({
              lat: point.loc.coords.latitude,
              lon: point.loc.coords.longitude,
              ts: point.loc.timestamp,
              accuracy: point.loc.coords.accuracy ?? undefined,
              altitude: point.loc.coords.altitude ?? undefined,
              speed: point.loc.coords.speed ?? undefined,
              segmentStart: point.segmentStart || undefined,
              distanceM: point.distanceM || undefined,
              ascentM: point.ascentM || undefined,
              descentM: point.descentM || undefined,
              acceptedElevationM: point.acceptedElevationM,
              powerW: point.powerW,
              caloriesKcal: point.caloriesKcal,
              intervalSec: point.intervalSec || undefined,
              autoLapCompleted: point.autoLapCompleted || undefined,
            })),
        );
      } catch (e) {
        reportRecoverableIssue("[BackgroundLocation] Processing error", e);
      }
    }
  },
);

/**
 * 啟動背景位置追蹤前，初始化背景狀態
 */
export async function initBackgroundState(params: {
  calorieThreshold: number;
  waterThreshold: number;
  supplyCalculationMode?: "smart" | "custom";
  notificationLocale?: SupportedLocale;
  smartEnergySupplyEnabled?: boolean;
  smartWaterSupplyEnabled?: boolean;
  supplyReminderEnabled?: boolean;
  sportType?: SportType;
  currentLat: number;
  currentLon: number;
  currentTimestamp?: number;
  currentAccuracy?: number | null;
  supplyEnergyTimeIntervalEnabled: boolean;
  supplyEnergyTimeIntervalMinutes: number;
  supplyEnergyDistanceIntervalEnabled: boolean;
  supplyEnergyDistanceIntervalKm: number;
  supplyWaterTimeIntervalEnabled: boolean;
  supplyWaterTimeIntervalMinutes: number;
  supplyWaterDistanceIntervalEnabled: boolean;
  supplyWaterDistanceIntervalKm: number;
  riderProfile?: BackgroundState["riderProfile"];
  environment?: BackgroundState["environment"];
  autoLapEnabled?: boolean;
  autoLapDistanceKm?: number;
  autoPauseEnabled?: boolean;
  autoPauseSpeedBelowKmh?: number;
  autoPauseStillForSeconds?: number;
  autoPauseResumeAtOrAboveKmh?: number;
}) {
  const startedAt = Date.now();
  const state: BackgroundState = {
    totalDistanceM: 0,
    movingTimeSec: 0,
    totalAscentM: 0,
    totalDescentM: 0,
    elevationAnchorM: null,
    powerWorkJ: 0,
    powerSampleDurationSec: 0,
    maxPowerW: 0,
    calories: 0,
    sweatLossMl: 0,
    lastLat: params.currentLat,
    lastLon: params.currentLon,
    lastTimestamp: params.currentTimestamp ?? startedAt,
    lastAccuracy: params.currentAccuracy ?? undefined,
    isRiding: true,
    calorieThreshold: params.calorieThreshold,
    waterThreshold: params.waterThreshold,
    supplyCalculationMode: params.supplyCalculationMode ?? "custom",
    notificationLocale: params.notificationLocale,
    smartEnergySupplyEnabled:
      params.smartEnergySupplyEnabled ??
      params.supplyCalculationMode === "smart",
    smartWaterSupplyEnabled:
      params.smartWaterSupplyEnabled ??
      params.supplyCalculationMode === "smart",
    supplyReminderEnabled: params.supplyReminderEnabled !== false,
    sportType: params.sportType ?? "cycling",
    calorieReminderSent: false,
    waterReminderSent: false,
    smartCalorieLossKcal: 0,
    smartWaterLossMl: 0,
    smartCalorieCountdownDurationSec: undefined,
    smartWaterCountdownDurationSec: undefined,
    smartCalorieCountdownDueAtMs: undefined,
    smartWaterCountdownDueAtMs: undefined,
    smartCalorieRoundStartedElapsedSec: 0,
    smartWaterRoundStartedElapsedSec: 0,
    rideStartedAt: startedAt,
    supplyEnergyTimeIntervalEnabled: params.supplyEnergyTimeIntervalEnabled,
    supplyEnergyTimeIntervalMinutes: params.supplyEnergyTimeIntervalMinutes,
    supplyEnergyDistanceIntervalEnabled:
      params.supplyEnergyDistanceIntervalEnabled,
    supplyEnergyDistanceIntervalKm: params.supplyEnergyDistanceIntervalKm,
    supplyWaterTimeIntervalEnabled: params.supplyWaterTimeIntervalEnabled,
    supplyWaterTimeIntervalMinutes: params.supplyWaterTimeIntervalMinutes,
    supplyWaterDistanceIntervalEnabled:
      params.supplyWaterDistanceIntervalEnabled,
    supplyWaterDistanceIntervalKm: params.supplyWaterDistanceIntervalKm,
    intervalLastEnergyTimeSec: 0,
    intervalLastEnergyDistanceKm: 0,
    intervalLastWaterTimeSec: 0,
    intervalLastWaterDistanceKm: 0,
    intervalEnergyTimeReminderSent: false,
    intervalEnergyDistanceReminderSent: false,
    intervalWaterTimeReminderSent: false,
    intervalWaterDistanceReminderSent: false,
    trackingMode: "full",
    gpsAccuracy: "standard",
    riderProfile: params.riderProfile,
    environment: params.environment,
    autoLapEnabled: params.autoLapEnabled === true,
    autoLapDistanceKm: params.autoLapDistanceKm,
    nextAutoLapDistanceM:
      params.autoLapEnabled && (params.autoLapDistanceKm ?? 0) > 0
        ? (params.autoLapDistanceKm ?? 0) * 1_000
        : null,
    autoLapAnchor: createAutoLapAnchor({
      elapsedSec: 0,
      distanceM: 0,
      ascentM: 0,
      descentM: 0,
      powerWorkJ: 0,
      powerSampleDurationSec: 0,
    }),
    laps: [],
    autoPauseEnabled: params.autoPauseEnabled !== false,
    autoPauseSpeedBelowKmh: params.autoPauseSpeedBelowKmh ?? 1.08,
    autoPauseStillForSeconds: params.autoPauseStillForSeconds ?? 8,
    autoPauseResumeAtOrAboveKmh: params.autoPauseResumeAtOrAboveKmh ?? 1.8,
    autoPauseLowSpeedSec: 0,
    backgroundAutoPaused: false,
    autoPausedSec: 0,
  };
  await AsyncStorage.setItem(BG_STATE_KEY, JSON.stringify(state));
  // 清空舊軌跡
  await AsyncStorage.setItem(BG_TRACK_KEY, JSON.stringify([]));
}

/** 同步補給總開關至背景任務；切換時以當前騎乘基準重新開始，避免補開後立即補發舊提醒。 */
export async function setBackgroundSupplyReminderEnabled(enabled: boolean) {
  try {
    const stateStr = await AsyncStorage.getItem(BG_STATE_KEY);
    if (!stateStr) return;
    const state: BackgroundState = JSON.parse(stateStr);
    // 時間型間隔基準必須與前景碼表（movingTimeSec）對齊；牆鐘會把暫停時間算進去而提前到期。
    const elapsedSec = Math.max(0, Math.round(state.movingTimeSec ?? 0));
    const distanceKm = state.totalDistanceM / 1000;
    state.supplyReminderEnabled = enabled;
    state.calorieReminderSent = false;
    state.waterReminderSent = false;
    state.intervalEnergyTimeReminderSent = false;
    state.intervalEnergyDistanceReminderSent = false;
    state.intervalWaterTimeReminderSent = false;
    state.intervalWaterDistanceReminderSent = false;
    state.intervalLastEnergyTimeSec = elapsedSec;
    state.intervalLastWaterTimeSec = elapsedSec;
    state.intervalLastEnergyDistanceKm = distanceKm;
    state.intervalLastWaterDistanceKm = distanceKm;
    // 倒數制：重新開啟補給提醒時，本輪累計流失量歸零並以當前碼錶重新起算，
    // 避免開啟後立刻補發「先前已經流失掉」的舊提醒。
    state.smartCalorieLossKcal = 0;
    state.smartWaterLossMl = 0;
    state.smartCalorieRoundStartedElapsedSec = elapsedSec;
    state.smartWaterRoundStartedElapsedSec = elapsedSec;
    state.smartCalorieCountdownDurationSec = undefined;
    state.smartWaterCountdownDurationSec = undefined;
    state.smartCalorieCountdownDueAtMs = undefined;
    state.smartWaterCountdownDueAtMs = undefined;
    // 新的一輪開始：強度樣本從現在重新累積（回顧式，R26）。
    state.smartRoundEffortAccumulator = EMPTY_ROUND_EFFORT;
    await AsyncStorage.setItem(BG_STATE_KEY, JSON.stringify(state));
  } catch (error) {
    reportRecoverableIssue("[BackgroundLocation] 重設背景補給提醒失敗", error);
  }
}

/** 騎乘中切換個別智慧通道時，同步背景狀態並避免啟用後立刻補發舊倒數。 */
export async function updateBackgroundSmartSupplyChannels(params: {
  energyEnabled: boolean;
  waterEnabled: boolean;
}) {
  try {
    const stateStr = await AsyncStorage.getItem(BG_STATE_KEY);
    if (!stateStr) return;
    const state: BackgroundState = JSON.parse(stateStr);
    if (!state.isRiding) return;
    const elapsedSec = Math.max(0, Math.round(state.movingTimeSec ?? 0));
    state.smartEnergySupplyEnabled = params.energyEnabled;
    state.smartWaterSupplyEnabled = params.waterEnabled;
    state.supplyCalculationMode =
      params.energyEnabled || params.waterEnabled ? "smart" : "custom";
    if (!params.energyEnabled) {
      state.calorieReminderSent = false;
    } else {
      state.smartCalorieLossKcal = 0;
      state.smartCalorieRoundStartedElapsedSec = elapsedSec;
      state.smartCalorieCountdownDurationSec = undefined;
      state.smartCalorieCountdownDueAtMs = undefined;
      state.calorieReminderSent = false;
      // 新開啟的通道從現在開始累積強度樣本。
      state.smartRoundEffortAccumulator = EMPTY_ROUND_EFFORT;
    }
    if (!params.waterEnabled) {
      state.waterReminderSent = false;
    } else {
      state.smartWaterLossMl = 0;
      state.smartWaterRoundStartedElapsedSec = elapsedSec;
      state.smartWaterCountdownDurationSec = undefined;
      state.smartWaterCountdownDueAtMs = undefined;
      state.waterReminderSent = false;
      // 新開啟的通道從現在開始累積強度樣本。
      state.smartRoundEffortAccumulator = EMPTY_ROUND_EFFORT;
    }
    await AsyncStorage.setItem(BG_STATE_KEY, JSON.stringify(state));
  } catch (error) {
    reportRecoverableIssue("[BackgroundLocation] 同步背景智慧通道失敗", error);
  }
}

/** 騎乘中更新自動距離記圈設定；只影響尚未建立的圈，不覆寫已封存分段。 */
export async function updateBackgroundAutoLapSettings(params: {
  enabled: boolean;
  distanceKm: number;
}) {
  try {
    const stateStr = await AsyncStorage.getItem(BG_STATE_KEY);
    if (!stateStr) return;
    const state: BackgroundState = JSON.parse(stateStr);
    if (!state.isRiding) return;
    const intervalM = Math.max(0, params.distanceKm) * 1_000;
    state.autoLapEnabled = params.enabled;
    state.autoLapDistanceKm = params.distanceKm;
    state.nextAutoLapDistanceM =
      params.enabled && intervalM > 0
        ? (Math.floor(state.totalDistanceM / intervalM) + 1) * intervalM
        : null;
    state.autoLapAnchor ??= createAutoLapAnchor({
      elapsedSec: 0,
      distanceM: 0,
      ascentM: 0,
      descentM: 0,
      powerWorkJ: 0,
      powerSampleDurationSec: 0,
    });
    state.laps ??= [];
    await AsyncStorage.setItem(BG_STATE_KEY, JSON.stringify(state));
  } catch (error) {
    reportRecoverableIssue("[BackgroundLocation] 同步自動計圈設定失敗", error);
  }
}

/**
 * App 退到背景前，把前景已驗證的累計統計與固定里程分圈檢查點交接給背景任務。
 * 後續鎖屏更新由相同累計基準續算，不會重新從零分圈或和前景雙重累加。
 */
export async function syncBackgroundRideCheckpoint(params: {
  totalDistanceM: number;
  movingTimeSec: number;
  totalAscentM: number;
  totalDescentM: number;
  powerWorkJ: number;
  powerSampleDurationSec: number;
  maxPowerW: number;
  calories: number;
  sweatLossMl: number;
  autoPausedSec?: number;
  autoLapAnchor?: AutoLapAnchor;
  previousAutoLapTotals?: AutoLapTotals;
  nextAutoLapDistanceM?: number | null;
  laps?: RideLap[];
  lastLocation?: {
    latitude: number;
    longitude: number;
    timestamp: number;
    accuracy?: number | null;
    altitude?: number | null;
    speed?: number | null;
  } | null;
}) {
  try {
    const stateStr = await AsyncStorage.getItem(BG_STATE_KEY);
    if (!stateStr) return;
    const state: BackgroundState = JSON.parse(stateStr);
    if (!state.isRiding) return;
    const startedAtSupplyReminderMutationVersion =
      getSupplyReminderMutationVersion(state);
    state.totalDistanceM = Math.max(0, params.totalDistanceM);
    state.movingTimeSec = Math.max(0, params.movingTimeSec);
    state.totalAscentM = Math.max(0, params.totalAscentM);
    state.totalDescentM = Math.max(0, params.totalDescentM);
    state.powerWorkJ = Math.max(0, params.powerWorkJ);
    state.powerSampleDurationSec = Math.max(0, params.powerSampleDurationSec);
    state.maxPowerW = Math.max(0, params.maxPowerW);
    state.calories = Math.max(0, params.calories);
    state.sweatLossMl = Math.max(0, params.sweatLossMl);
    state.autoPausedSec = Math.max(
      state.autoPausedSec ?? 0,
      Math.max(0, params.autoPausedSec ?? 0),
    );
    if (params.autoLapAnchor) state.autoLapAnchor = params.autoLapAnchor;
    if (params.previousAutoLapTotals)
      state.previousAutoLapTotals = params.previousAutoLapTotals;
    if (params.nextAutoLapDistanceM !== undefined)
      state.nextAutoLapDistanceM = params.nextAutoLapDistanceM;
    if (params.laps) state.laps = params.laps;
    if (params.lastLocation) {
      state.lastLat = params.lastLocation.latitude;
      state.lastLon = params.lastLocation.longitude;
      state.lastTimestamp = params.lastLocation.timestamp;
      state.lastAccuracy = params.lastLocation.accuracy ?? undefined;
      state.lastAltitude = params.lastLocation.altitude ?? undefined;
      state.lastSpeedMs = params.lastLocation.speed ?? undefined;
    }
    await persistBackgroundStatePreservingSupplyMutations(
      state,
      startedAtSupplyReminderMutationVersion,
    );
  } catch (error) {
    // R41：交接失敗會讓背景與前景的累計統計分歧，需可診斷。
    reportRecoverableIssue("[BackgroundLocation] 背景騎乘檢查點交接失敗", error);
  }
}

/** 騎乘中調整個人能量設定時，同步背景倒數模型；既有倒數維持至下一次確認才重算。 */
export async function updateBackgroundRiderProfile(
  profile: NonNullable<BackgroundState["riderProfile"]>,
) {
  try {
    const stateStr = await AsyncStorage.getItem(BG_STATE_KEY);
    if (!stateStr) return;
    const state: BackgroundState = JSON.parse(stateStr);
    if (!state.isRiding) return;
    state.riderProfile = { ...state.riderProfile, ...profile };
    await AsyncStorage.setItem(BG_STATE_KEY, JSON.stringify(state));
  } catch (error) {
    reportRecoverableIssue("[BackgroundLocation] 同步背景個人設定失敗", error);
  }
}

/** 前景取得新天氣時，更新背景任務的本機環境摘要；不需在背景額外發起網路請求。 */
export async function updateBackgroundEnvironment(
  environment: NonNullable<BackgroundState["environment"]>,
) {
  try {
    const stateStr = await AsyncStorage.getItem(BG_STATE_KEY);
    if (!stateStr) return;
    const state: BackgroundState = JSON.parse(stateStr);
    if (!state.isRiding) return;
    state.environment = environment;
    await AsyncStorage.setItem(BG_STATE_KEY, JSON.stringify(state));
  } catch (error) {
    reportRecoverableIssue("[BackgroundLocation] 同步背景環境摘要失敗", error);
  }
}

/** 本輪倒數由前景鎖定後同步到背景任務（倒數歸零時背景才會即時發出提醒）。 */
export async function updateBackgroundSmartSupplyRound(
  round: Pick<
    BackgroundState,
    | "smartCalorieCountdownDurationSec"
    | "smartWaterCountdownDurationSec"
    | "smartCalorieCountdownDueAtMs"
    | "smartWaterCountdownDueAtMs"
    | "smartCalorieRoundStartedElapsedSec"
    | "smartWaterRoundStartedElapsedSec"
    | "smartRoundEffortAccumulator"
  >,
) {
  await mutateBackgroundSupplyState((state) => {
    const channels = resolveSmartSupplyChannels(state);
    if (!state.isRiding || (!channels.energy && !channels.water)) return false;
    Object.assign(state, round);
    return true;
  });
}

/** 前景切換語言時保存目前 locale，並保留所有本輪門檻、累計流失量與待確認狀態。 */
export async function updateBackgroundNotificationLocale(
  notificationLocale: SupportedLocale,
) {
  await mutateBackgroundSupplyState((state) => {
    if (!state.isRiding) return false;
    state.notificationLocale = notificationLocale;
    return true;
  });
}

/** 前景到期或背景任務到期時，持久化待確認狀態供回到前景立即恢復彈窗。 */
export async function setBackgroundSupplyReminderPending(
  kind: "calorie" | "water",
  pending: boolean,
) {
  await mutateBackgroundSupplyState((state) => {
    if (!state.isRiding) return false;
    if (kind === "calorie") state.calorieReminderSent = pending;
    else state.waterReminderSent = pending;
    return true;
  });
}

/**
 * 停止背景追蹤時，標記狀態為非騎乘
 */
export async function stopBackgroundState() {
  try {
    const stateStr = await AsyncStorage.getItem(BG_STATE_KEY);
    if (stateStr) {
      const state: BackgroundState = JSON.parse(stateStr);
      state.isRiding = false;
      await AsyncStorage.setItem(BG_STATE_KEY, JSON.stringify(state));
    }
  } catch (error) {
    // R41：停止失敗會讓背景任務誤以為仍在騎乘，需可診斷。
    reportRecoverableIssue("[BackgroundLocation] 停止背景狀態失敗", error);
  }
}

/** 在前台確認時間／距離補給後，將背景任務的同一項計數基準同步重置。 */
export async function acknowledgeBackgroundSupplyInterval(
  kind: SupplyIntervalKind,
) {
  await mutateBackgroundSupplyState((state) => {
    if (!state.isRiding) return false;
    // 時間型間隔一律以「碼表經過秒數」為基準，與前景 intervalSupplyTrackerRef 使用同一時鐘；
    // 舊版寫入牆鐘秒數，會讓背景比前景提前（多算了暫停時間）觸發間隔提醒。
    const elapsedSec = Math.max(
      0,
      Math.round(state.movingTimeSec ?? 0),
    );
    if (kind === "energy-time") {
      state.intervalLastEnergyTimeSec = elapsedSec;
      state.intervalEnergyTimeReminderSent = false;
    } else if (kind === "energy-distance") {
      state.intervalLastEnergyDistanceKm = state.totalDistanceM / 1000;
      state.intervalEnergyDistanceReminderSent = false;
    } else if (kind === "water-time") {
      state.intervalLastWaterTimeSec = elapsedSec;
      state.intervalWaterTimeReminderSent = false;
    } else {
      state.intervalLastWaterDistanceKm = state.totalDistanceM / 1000;
      state.intervalWaterDistanceReminderSent = false;
    }
    return true;
  });
}

/**
 * 只清除背景間隔提醒的「待確認」旗標，不動計數基準。
 * 用於前景判定尚未到期時清除背景殘影旗標，避免切回前景立即彈窗；
 * 基準保留後，背景任務仍會在真正到期時重新通知。
 */
export async function clearBackgroundSupplyIntervalPending(
  kind: SupplyIntervalKind,
) {
  await mutateBackgroundSupplyState((state) => {
    if (!state.isRiding) return false;
    if (kind === "energy-time") state.intervalEnergyTimeReminderSent = false;
    else if (kind === "energy-distance")
      state.intervalEnergyDistanceReminderSent = false;
    else if (kind === "water-time") state.intervalWaterTimeReminderSent = false;
    else state.intervalWaterDistanceReminderSent = false;
    return true;
  });
}

/** 在前台或通知按鈕確認卡路里／水分補給後，重置背景任務的同一類別本輪累計流失量。 */
export async function acknowledgeBackgroundSupplyReminder(
  kind: "calorie" | "water",
) {
  await mutateBackgroundSupplyState((state) => {
    const nowMs = Date.now();
    if (kind === "calorie") {
      if (isSmartSupplyChannelEnabled(state, "calorie")) {
        // 新一輪：累計流失歸零並清除倒數，背景下一筆樣本會以最新天氣與個人檔案重算倒數，
        // 因此「確認後到下一次倒數歸零」之間不會再彈同一個提醒。
        state.smartCalorieLossKcal = 0;
        state.smartCalorieCountdownDurationSec = undefined;
        state.smartCalorieCountdownDueAtMs = undefined;
        state.smartCalorieRoundStartedElapsedSec = Math.max(
          0,
          Math.floor((nowMs - (state.rideStartedAt || nowMs)) / 1000),
        );
        // 新的樣本視窗：下一輪倒數已在輪邊界由前景以「剛結束那一輪」的強度鎖定。
        state.smartRoundEffortAccumulator = EMPTY_ROUND_EFFORT;
      } else {
        state.calories = 0;
      }
      state.calorieReminderSent = false;
    } else {
      if (isSmartSupplyChannelEnabled(state, "water")) {
        // 同上：累計流失歸零並清除倒數，下一筆樣本會以最新天氣與個人檔案重算。
        state.smartWaterLossMl = 0;
        state.smartWaterCountdownDurationSec = undefined;
        state.smartWaterCountdownDueAtMs = undefined;
        state.smartWaterRoundStartedElapsedSec = Math.max(
          0,
          Math.floor((nowMs - (state.rideStartedAt || nowMs)) / 1000),
        );
        // 新的樣本視窗：下一輪倒數已在輪邊界由前景以「剛結束那一輪」的強度鎖定。
        state.smartRoundEffortAccumulator = EMPTY_ROUND_EFFORT;
      } else {
        state.sweatLossMl = 0;
      }
      state.waterReminderSent = false;
    }
    return true;
  });
}

/**
 * 獲取背景追蹤的軌跡點（前台恢復時使用）
 */
export async function getBackgroundTrackPoints(): Promise<
  BackgroundTrackPoint[]
> {
  try {
    const str = await AsyncStorage.getItem(BG_TRACK_KEY);
    return str ? JSON.parse(str) : [];
  } catch {
    return [];
  }
}

/**
 * 獲取背景狀態（前台恢復時使用）
 */
export async function getBackgroundState(): Promise<BackgroundState | null> {
  try {
    const str = await AsyncStorage.getItem(BG_STATE_KEY);
    return str ? JSON.parse(str) : null;
  } catch {
    return null;
  }
}

export type GpsAccuracyLevel = "power_saving" | "standard" | "high_accuracy";
export type BackgroundTrackingMode = "full" | "idle_monitor";

const ACCURACY_CONFIG: Record<
  GpsAccuracyLevel,
  {
    accuracy: Location.Accuracy;
    timeInterval: number;
    distanceInterval: number;
  }
> = {
  power_saving: {
    accuracy: Location.Accuracy.Balanced,
    timeInterval: 15000,
    distanceInterval: 30,
  },
  standard: {
    accuracy: Location.Accuracy.High,
    timeInterval: 5000,
    distanceInterval: 10,
  },
  high_accuracy: {
    accuracy: Location.Accuracy.BestForNavigation,
    timeInterval: 3000,
    distanceInterval: 5,
  },
};

const IDLE_MONITOR_CONFIG = {
  accuracy: Location.Accuracy.Balanced,
  timeInterval: 60_000,
  distanceInterval: 18,
};

function locationTaskOptions(
  gpsAccuracy: GpsAccuracyLevel,
  mode: BackgroundTrackingMode,
) {
  const config =
    mode === "idle_monitor"
      ? IDLE_MONITOR_CONFIG
      : ACCURACY_CONFIG[gpsAccuracy];
  return {
    accuracy: config.accuracy,
    timeInterval: config.timeInterval,
    distanceInterval: config.distanceInterval,
    foregroundService: {
      notificationTitle:
        mode === "idle_monitor"
          ? "🚴 單車助手省電監測中"
          : "🚴 單車助手正在追蹤",
      notificationBody:
        mode === "idle_monitor"
          ? "靜止中；重新移動會自動恢復完整追蹤"
          : "GPS 追蹤中，點擊返回應用",
      notificationColor: "#00C896",
      killServiceOnDestroy: false,
    },
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
  };
}

/** 背景定位啟動失敗的具體原因，供 UI 顯示可行動的說明。 */
export type BackgroundTrackingStartFailure =
  | "unsupported-accuracy"
  | "foreground-permission-denied"
  | "background-permission-denied"
  | "start-error";

/**
 * 對使用者可見的穩定診斷碼。
 * release 版無法取得 console 訊息，顯示此碼可讓回報內容直接指出失敗原因。
 */
export const BACKGROUND_TRACKING_FAILURE_CODES: Record<
  BackgroundTrackingStartFailure,
  string
> = {
  "unsupported-accuracy": "BG-1",
  "foreground-permission-denied": "BG-2",
  "background-permission-denied": "BG-3",
  "start-error": "BG-4",
};

export interface BackgroundTrackingStartResult {
  ok: boolean;
  /** 失敗原因；成功時為 undefined。 */
  failure?: BackgroundTrackingStartFailure;
  /** 呼叫前已在追蹤中；此時 ok 為 true 且不會重複啟動任務。 */
  alreadyTracking: boolean;
  /**
   * 系統是否已核給「一律允許」背景定位。
   * 缺少時仍會啟動：Android 允許在前景啟動的 location 型前景服務在背景持續取得定位，
   * 因此不得再以缺少此權限為理由直接判定「背景騎乘未啟用」。
   */
  backgroundPermissionGranted: boolean;
  /** 第一次啟動失敗但靠重試成功時為 true，供 UI 顯示非阻塞提示。 */
  recoveredByRetry?: boolean;
}

/**
 * 使用者是否已在本機接受背景定位揭露（R35）。
 *
 * UI 的 `backgroundLocationDisclosureAcceptedRef` 只是畫面層的鏡子；真正的閘門放在此模組，
 * 讓「回到前景補啟動」、「GPS 精度切換」、「低電量降級」與「崩潰恢復」等所有呼叫端
 * 都不可能繞過同意而啟動背景追蹤，也不會在非手勢時機向系統彈出定位權限
 * （Android 14 的 BAL 限制會封鎖此類請求，並與揭露流程形成競態）。
 */
let backgroundLocationConsentAccepted = false;

/** 由揭露流程同步同意狀態：使用者按下同意，或本機已有同意紀錄時為 true。 */
export function setBackgroundLocationConsentAccepted(accepted: boolean): void {
  backgroundLocationConsentAccepted = accepted === true;
}

/** 目前是否已取得本機揭露同意；供 UI 與測試確認閘門狀態。 */
export function isBackgroundLocationConsentAccepted(): boolean {
  return backgroundLocationConsentAccepted;
}

/**
 * 啟動失敗時的重試退避間隔（毫秒）。
 * Android 的前景服務啟動競態多可在數百毫秒內自行解除；R37 追加第三次退避，
 * 讓「權限對話關閉後 Activity 仍在 resume」這類較慢的競態也能自行恢復。
 */
const BACKGROUND_START_RETRY_BACKOFF_MS = [400, 1_200, 3_000] as const;
/** 同一個 Android permission/activity resume 期間只允許一個背景服務啟動流程。 */
let backgroundTrackingStartInFlight: Promise<BackgroundTrackingStartResult> | null =
  null;

type LocationTaskOptions = Parameters<
  typeof Location.startLocationUpdatesAsync
>[1];

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * 啟動背景定位任務並在失敗時退避重試。
 * 已知上游競態：Activity 尚未完全回到前景時，expo-location 原生層會拋出
 * ForegroundServiceStartNotAllowedException（expo#24760／#26783／#49424）。
 */
async function startLocationUpdatesWithRetry(
  options: LocationTaskOptions,
  onAttemptError: (error: unknown) => void,
): Promise<{ started: boolean; recoveredByRetry: boolean }> {
  for (
    let attempt = 0;
    attempt <= BACKGROUND_START_RETRY_BACKOFF_MS.length;
    attempt += 1
  ) {
    try {
      await Location.startLocationUpdatesAsync(
        BACKGROUND_LOCATION_TASK,
        options,
      );
      return { started: true, recoveredByRetry: attempt > 0 };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.log(`[BackgroundLocation] Start attempt ${attempt} failed:`, msg);
      // R37：release 版看不到 console，把原生堆疊一併寫進 logcat，
      // 讓「Record 轉換失敗」這類原生層錯誤不必再靠猜測定位（BG-4 即為此例）。
      const nativeStack = (error as { nativeStackAndroid?: unknown } | null)
        ?.nativeStackAndroid;
      if (nativeStack) {
        console.log(
          `[BackgroundLocation] Start attempt ${attempt} native stack:`,
          JSON.stringify(nativeStack),
        );
      }
      onAttemptError(error);
      // 其他路徑（例如回前景自我修復）可能已經把任務啟動起來，先確認再重試。
      try {
        const alreadyStarted = await Location.hasStartedLocationUpdatesAsync(
          BACKGROUND_LOCATION_TASK,
        );
        if (alreadyStarted) {
          return { started: true, recoveredByRetry: attempt > 0 };
        }
      } catch {
        // 單次啟動嘗試失敗會由退避重試接手，刻意忽略。
      }
      const backoff = BACKGROUND_START_RETRY_BACKOFF_MS[attempt];
      if (backoff === undefined) break;
      await delayMs(backoff);
    }
  }
  console.log(`[BackgroundLocation] All retry attempts exhausted, giving up`);
  return { started: false, recoveredByRetry: false };
}

/**
 * 啟動背景定位並回報結構化結果。
 * 舊版只回傳 boolean，呼叫端無法區分「權限被拒」與「其他錯誤」，
 * 因而在使用者其實已授權時，仍顯示誤導性的「背景騎乘未啟用」提示。
 * 另外，先在請求權限前檢查任務是否已在執行，避免 Android 不重複彈出授權視窗時回報失敗。
 */
function startBackgroundLocationTrackingSingleFlight(
  gpsAccuracy: GpsAccuracyLevel = "standard",
  requestPermissions: boolean,
): Promise<BackgroundTrackingStartResult> {
  if (backgroundTrackingStartInFlight) return backgroundTrackingStartInFlight;
  const pending = startBackgroundLocationTrackingInternal(
    gpsAccuracy,
    requestPermissions,
  );
  backgroundTrackingStartInFlight = pending;
  const clearInFlight = (): void => {
    if (backgroundTrackingStartInFlight === pending)
      backgroundTrackingStartInFlight = null;
  };
  void pending.then(clearInFlight, clearInFlight);
  return pending;
}

/** 由使用者明確開始／重新啟動追蹤時呼叫；允許向系統提出權限請求。 */
export async function startBackgroundLocationTrackingWithDiagnostics(
  gpsAccuracy: GpsAccuracyLevel = "standard",
): Promise<BackgroundTrackingStartResult> {
  console.log("[BackgroundLocation] startBackgroundLocationTrackingWithDiagnostics called, gpsAccuracy:", gpsAccuracy);
  const result = await startBackgroundLocationTrackingSingleFlight(gpsAccuracy, true);
  console.log("[BackgroundLocation] startBackgroundLocationTrackingWithDiagnostics result:", JSON.stringify(result));
  return result;
}

async function startBackgroundLocationTrackingInternal(
  gpsAccuracy: GpsAccuracyLevel,
  requestPermissions: boolean,
): Promise<BackgroundTrackingStartResult> {
  const config = ACCURACY_CONFIG[gpsAccuracy] ?? ACCURACY_CONFIG.standard;
  if (!config) {
    reportRecoverableIssue("[BackgroundLocation] Unknown gps accuracy", gpsAccuracy);
    return {
      ok: false,
      failure: "unsupported-accuracy",
      alreadyTracking: false,
      backgroundPermissionGranted: false,
    };
  }
  const {
    accuracy: accuracyLevel,
    timeInterval: timeIntervalMs,
    distanceInterval: distanceIntervalM,
  } = config;

  try {
    const isTracking = await Location.hasStartedLocationUpdatesAsync(
      BACKGROUND_LOCATION_TASK,
    );
    if (isTracking) {
      return {
        ok: true,
        alreadyTracking: true,
        backgroundPermissionGranted:
          (await Location.getBackgroundPermissionsAsync()).status === "granted",
      };
    }

    if (!backgroundLocationConsentAccepted) {
      // R35：尚未取得本機揭露同意前，任何路徑都不得啟動背景追蹤或向系統請求權限。
      // 這同時消除了「揭露流程」與「開始騎乘」兩條路徑同時請求權限的競態，
      // 避免 Android 14 在前景服務啟動時以 BAL_BLOCK 直接終止 App。
      return {
        ok: false,
        failure: "background-permission-denied",
        alreadyTracking: false,
        backgroundPermissionGranted: false,
      };
    }

    const foregroundPermission = requestPermissions
      ? await Location.requestForegroundPermissionsAsync()
      : await Location.getForegroundPermissionsAsync();
    if (foregroundPermission.status !== "granted") {
      return {
        ok: false,
        failure: "foreground-permission-denied",
        alreadyTracking: false,
        backgroundPermissionGranted: false,
      };
    }

    // 「一律允許」不再是啟動前提：Android 官方允許在前景啟動的 location 型前景服務
    // 於背景持續取得定位；缺少此權限只代表系統可能在鎖定後終止，而非不能啟動。
    const backgroundPermission = requestPermissions
      ? await Location.requestBackgroundPermissionsAsync()
      : await Location.getBackgroundPermissionsAsync();
    const backgroundPermissionGranted =
      backgroundPermission.status === "granted";

    // R36：Android 16 (API 36) 即使使用者手勢路徑也會被 BAL 封鎖，
    // 若 App 尚未完全進入 active 狀態（權限對話剛關閉、Activity 正在 resume）。
    // 在嘗試啟動前景服務前先確認前景狀態，必要時短暫等待。
    console.log("[BackgroundLocation] Permissions requested, foreground:", foregroundPermission.status, "background:", backgroundPermission.status);

    console.log("[BackgroundLocation] Checking canStartForegroundService, AppState:", AppState.currentState);
    if (!canStartForegroundService()) {
      console.log("[BackgroundLocation] App not active, waiting for foreground before starting FGS");
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 100));
        if (canStartForegroundService()) {
          console.log("[BackgroundLocation] App became active after", i + 1, "attempts");
          break;
        }
      }
      if (!canStartForegroundService()) {
        console.log("[BackgroundLocation] App still not active after 2s wait, returning start-error");
        return {
          ok: false,
          failure: "start-error",
          alreadyTracking: false,
          backgroundPermissionGranted,
        };
      }
    }


    // R37: Android 14+ 需要額外等待確保 Activity 完全 resumed，避免 BAL 封鎖前景服務啟動
    await new Promise((r) => setTimeout(r, 500));

    const { started, recoveredByRetry } = await startLocationUpdatesWithRetry(
      {
        accuracy: accuracyLevel,
        timeInterval: timeIntervalMs,
        distanceInterval: distanceIntervalM,
        foregroundService: {
          notificationTitle: "🚴 單車助手正在追蹤",
          notificationBody: "GPS 追蹤中，點擊返回應用",
          notificationColor: "#00C896",
          killServiceOnDestroy: false,
        },
        pausesUpdatesAutomatically: false,
        showsBackgroundLocationIndicator: true,
      },
      (error) => {
        reportRecoverableIssue("[BackgroundLocation] Start attempt failed", error);
      },
    );
    if (started) {
      return {
        ok: true,
        alreadyTracking: false,
        backgroundPermissionGranted,
        recoveredByRetry,
      };
    }
    return {
      ok: false,
      // 真的缺少「一律允許」時才引導使用者前往系統設定，其餘為可重試的啟動錯誤。
      failure: backgroundPermissionGranted
        ? "start-error"
        : "background-permission-denied",
      alreadyTracking: false,
      backgroundPermissionGranted,
    };
  } catch (e) {
    reportRecoverableIssue("[BackgroundLocation] Start failed", e);
    return {
      ok: false,
      failure: "start-error",
      alreadyTracking: false,
      backgroundPermissionGranted: false,
    };
  }
}

/**
 * R35：Android 14 的前景服務啟動限制（BAL）。
 * `startLocationUpdatesAsync({ foregroundService })` 會呼叫 Android 的 started service API，
 * 若 App 不在前景（權限視窗剛關閉、App 被切到背景、Task 已被系統拆除）就會被視為
 * background activity launch 而封鎖，系統日誌可見 `BAL_BLOCK` 並直接拆掉 Task。
 * 因此所有「非手勢」的啟動路徑都必須先確認 App 目前位於前景，否則寧可等下一次
 * 自我修復再補啟動，也不要讓系統終止 App。
 */
function canStartForegroundService(): boolean {
  try {
    return AppState.currentState === "active";
  } catch (e) {
    // 讀不到狀態時維持舊行為（不因自我檢查而中斷追蹤）。
    reportRecoverableIssue("[BackgroundLocation] AppState read failed", e);
    return true;
  }
}

/**
 * 自我修復入口：騎乘中若背景定位任務已不在執行，就補啟動一次。
 * 用於回到前景、GPS 精度切換、低電量降級與崩潰恢復等已知會失去追蹤的時機，
 * 讓「背景騎乘未啟用」不再只能靠使用者手動重開。
 */
export async function ensureBackgroundLocationTracking(
  gpsAccuracy: GpsAccuracyLevel = "standard",
): Promise<boolean> {
  try {
    const isTracking = await Location.hasStartedLocationUpdatesAsync(
      BACKGROUND_LOCATION_TASK,
    );
    if (isTracking) return true;
    const state = await getBackgroundState();
    if (!state?.isRiding) return false;
    // R35：回到前景的瞬間 AppState 可能還沒轉為 active；此時啟動前景服務會被 BAL 封鎖。
    if (!canStartForegroundService()) return false;
    // AppState 會因 Android 權限 Activity 每次開關都回到 active；自我修復不可再次彈權限，
    // 否則與前一個尚未完成的 service start 形成「權限視窗→resume→再開權限視窗」迴圈。
    const result = await startBackgroundLocationTrackingSingleFlight(
      gpsAccuracy,
      false,
    );
    return result.ok;
  } catch (e) {
    reportRecoverableIssue("[BackgroundLocation] Self-heal failed", e);
    return false;
  }
}

/**
 * 背景定位任務目前是否仍在執行（R37）。
 *
 * 供 UI 在「啟動失敗後」持續確認服務是否已由自我修復補起來：
 * TaskManager 註冊狀態與 expo-location 的 hasStarted 任一為 true 即視為存在，
 * 讓提示條能在服務恢復後自動消失，而不是只顯示一次性的「背景騎乘未啟用」。
 */
export async function isBackgroundLocationTaskActive(): Promise<boolean> {
  try {
    const registered = await TaskManager.isTaskRegisteredAsync(
      BACKGROUND_LOCATION_TASK,
    );
    if (registered) return true;
  } catch (e) {
    reportRecoverableIssue("[BackgroundLocation] TaskManager check failed", e);
  }
  try {
    return await Location.hasStartedLocationUpdatesAsync(
      BACKGROUND_LOCATION_TASK,
    );
  } catch (e) {
    reportRecoverableIssue("[BackgroundLocation] hasStarted check failed", e);
    return false;
  }
}

/** 保持既有 boolean 介面，既有呼叫端不需改動。 */
export async function startBackgroundLocationTracking(
  gpsAccuracy: GpsAccuracyLevel = "standard",
) {
  return (await startBackgroundLocationTrackingWithDiagnostics(gpsAccuracy)).ok;
}

/** 在完整追蹤與靜止省電監測間更新同一背景定位任務。 */
export async function setBackgroundLocationTrackingMode(
  gpsAccuracy: GpsAccuracyLevel = "standard",
  mode: BackgroundTrackingMode = "full",
) {
  try {
    // R35：模式切換發生在計時器／回到前景等「非手勢」時機，向系統請求權限會被 Android 14
    // 以 BAL 限制封鎖，並與揭露流程互相競態；因此這裡只讀取權限狀態，缺少時直接回報失敗，
    // 交由呼叫端的自我修復與 UI 提示接手，不再自行彈出權限視窗。
    if (!backgroundLocationConsentAccepted) return false;
    // R35：模式切換會 stop／start 前景服務，同樣受限於 Android 14 的 BAL；非前景時直接跳過。
    if (!canStartForegroundService()) return false;
    const foregroundPermission = await Location.getForegroundPermissionsAsync();
    if (foregroundPermission.status !== "granted") return false;
    if (backgroundTrackingStartInFlight) {
      // 若剛好有啟動流程正在進行（例如使用者才從權限視窗返回），先等它收斂，
      // 避免緊接著的 stop／start 覆蓋掉尚未完成的 service start 而形成 BAL_BLOCK。
      await backgroundTrackingStartInFlight.catch(() => undefined);
    }

    const stateStr = await AsyncStorage.getItem(BG_STATE_KEY);
    let previousMode: BackgroundTrackingMode = "full";
    let previousAccuracy: GpsAccuracyLevel = gpsAccuracy;
    if (stateStr) {
      const state: BackgroundState = JSON.parse(stateStr);
      previousMode = state.trackingMode ?? "full";
      previousAccuracy = state.gpsAccuracy ?? gpsAccuracy;
      state.isRiding = true;
      state.trackingMode = mode;
      state.gpsAccuracy = gpsAccuracy;
      await AsyncStorage.setItem(BG_STATE_KEY, JSON.stringify(state));
    }

    const isRegistered = await TaskManager.isTaskRegisteredAsync(
      BACKGROUND_LOCATION_TASK,
    );
    if (isRegistered)
      await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    const { started } = await startLocationUpdatesWithRetry(
      locationTaskOptions(gpsAccuracy, mode),
      (error) => {
        reportRecoverableIssue(
          "[BackgroundLocation] Idle monitor attempt failed",
          error,
        );
      },
    );
    if (started) return true;

    // R40：stop 之後若 start 失敗，任務會停在「已停止」狀態，背景追蹤就此中斷
    // （使用者需求 1：按下開始後必須持續運作到按下結束）。這裡以先前的模式盡力重建，
    // 不讓模式切換把整個背景任務帶走。
    const restored = await startLocationUpdatesWithRetry(
      locationTaskOptions(previousAccuracy, previousMode),
      (error) => {
        reportRecoverableIssue(
          "[BackgroundLocation] Tracking mode restore failed",
          error,
        );
      },
    );
    if (restored.started) {
      const restoreStr = await AsyncStorage.getItem(BG_STATE_KEY);
      if (restoreStr) {
        const restoredState: BackgroundState = JSON.parse(restoreStr);
        restoredState.trackingMode = previousMode;
        restoredState.gpsAccuracy = previousAccuracy;
        await AsyncStorage.setItem(
          BG_STATE_KEY,
          JSON.stringify(restoredState),
        );
      }
    }
    return restored.started;
  } catch (e) {
    reportRecoverableIssue("[BackgroundLocation] Idle monitor start failed", e);
    return false;
  }
}

export async function stopBackgroundLocationTracking() {
  try {
    await stopBackgroundState();
    const isRegistered = await TaskManager.isTaskRegisteredAsync(
      BACKGROUND_LOCATION_TASK,
    );
    if (isRegistered) {
      await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    }
  } catch (e) {
    reportRecoverableIssue("[BackgroundLocation] Stop failed", e);
  }
}

/**
 * 清除背景軌跡數據（騎乘結束時調用）
 */
export async function clearBackgroundData() {
  try {
    await AsyncStorage.multiRemove([BG_TRACK_KEY, BG_STATE_KEY]);
  } catch (e) {
    reportRecoverableIssue("[BackgroundLocation] 清除背景數據失敗", e);
  }
}
