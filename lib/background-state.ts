/**
 * 背景狀態（`@bike_bg_state`）— 型別與前景→背景同步 API（R132 自 background-location.ts 抽離）。
 *
 * 本檔是「背景任務本體（TaskManager.defineTask）」與「前景同步設定」的分界：
 * - `BackgroundState`：背景任務持久化狀態的唯一型別定義。
 * - 13 個 `export async function`：前景同步補給／記圈／檢查點／語系到背景狀態的 API。
 * - `persistBackgroundStatePreservingSupplyMutations`：task 主體批次落盤時保護最新確認版號。
 *
 * 依賴方向：`background-location.ts` → 本檔（單向）；本檔不 import background-location，
 * `GpsAccuracyLevel`／`BackgroundTrackingMode` 的唯一定義也搬到此處，由原檔 re-export 保持既有 import 路徑。
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import type { SupportedLocale } from "@/lib/i18n/types";
import type { SupplyIntervalKind } from "@/lib/supply-interval";
import type { SportType } from "@/lib/sport-metrics";
import {
  createAutoLapAnchor,
  type AutoLapAnchor,
  type AutoLapTotals,
} from "@/lib/auto-lap-milestones";
import type { RideLap } from "@/lib/ride-context";
import {
  EMPTY_ROUND_EFFORT,
  type RoundEffortAccumulator,
} from "@/lib/supply-round-effort";
import {
  isSmartSupplyChannelEnabled,
  resolveSmartSupplyChannels,
} from "@/lib/smart-supply-channels";
import {
  getSupplyReminderMutationVersion,
  preserveLatestSupplyReminderMutation,
} from "@/lib/background-supply-state-guard";
import { reportRecoverableIssue } from "@/lib/release-safe-log";

export const BG_STATE_KEY = "@bike_bg_state";

export type GpsAccuracyLevel = "power_saving" | "standard" | "high_accuracy";
export type BackgroundTrackingMode = "full" | "idle_monitor";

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
    /** R85：體感溫度 °C；前景同步天氣時帶入補水模型。 */
    apparentTemperatureC?: number;
    humidityPct: number;
    windSpeedKmh: number;
    windDirection: number;
    weatherCode: number;
    precipitationProb: number;
    /** R94：實際氣壓（Pa）；前景同步天氣時帶入空氣密度（虛擬功率計算）。 */
    pressurePa?: number;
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

/** 背景補給狀態的序列化寫入必須排隊，避免前景多次確認交錯造成版號回退。 */
let backgroundSupplyStateMutationQueue: Promise<void> = Promise.resolve();

/**
 * 批次落盤背景狀態；若批次處理期間前景已確認補給，保留最新的確認／倒數結果。
 * 被 background-location.ts 的 task 主體與本檔的 syncBackgroundRideCheckpoint 使用。
 */
export async function persistBackgroundStatePreservingSupplyMutations(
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

/** 序列化執行單一背景補給狀態修改；任何修改都會遞增 supplyReminderMutationVersion。 */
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
