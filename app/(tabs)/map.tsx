/**
 * 導航頁面（整合版）
 *
 * 功能：
 * - 全螢幕深色 Leaflet 地圖
 * - 即時位置標記（藍點）
 * - GPX 路線疊加（從路線頁共享 Context 讀取，紅色軌跡）
 * - 自由騎乘即時軌跡繪製（綠色）
 * - 僅以實際騎乘 COG 旋轉的地圖控制（不預測轉彎、不播報語音）
 * - 底部面板（螢幕下方三分之一）：
 *     收縮狀態：時間、速度、距離、坡度、功率（六格）
 *     展開狀態：加入卡路里/水分進度條、補給提醒
 * - 功率計算、補給提醒
 * - 天氣資訊（溫度/濕度/相對風向）
 * - 自動暫停/恢復
 */

import React, {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  Animated,
  AppState,
  Dimensions,
  InteractionManager,
  PanResponder,
  Platform,
  Linking,
  Text,
  type GestureResponderEvent,
  useWindowDimensions,
  View,
  Vibration,
} from "react-native";
import LeafletMapView, {
  type LeafletMapHandle,
  type NavigationRouteOverlay,
} from "@/components/leaflet-map";
import { RideInsightPanel } from "@/components/ride-insight-panel";
import { RideDashboardPanel } from "@/components/ride-dashboard-panel";
import { SupplyProgressPanel } from "@/components/supply-progress-panel";
import { WorkoutProgressPanel } from "@/components/workout-progress-panel";
import { IncidentAlertBanner } from "@/components/incident-alert-banner";
import * as Location from "expo-location";
import * as Battery from "expo-battery";
import { Accelerometer } from "expo-sensors";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeepAwake } from "expo-keep-awake";
import { setAudioModeAsync, useAudioPlayer } from "expo-audio";
import { useTranslation } from "react-i18next";
import { useLanguage } from "@/lib/i18n/language-provider";
import { useColorScheme } from "@/hooks/use-color-scheme";

import { useRide } from "@/lib/ride-context";
import {
  calculateVamMPerHour,
  estimateSportCalories,
  getSportTrackingPolicy,
  SPORT_META,
  type SportType,
} from "@/lib/sport-metrics";
import {
  getModelRevision,
  subscribeModelUpdates,
} from "@/lib/model-governance";
import { deriveAutoPersonalMetrics } from "@/lib/auto-personal-metrics";
import { calculateAgeFromBirthday } from "@/lib/personal-profile";
import {
  useSettings,
  DEFAULT_FIELD_ORDER,
  type NormalFieldKey,
} from "@/lib/settings-context";
import { useGpx } from "@/lib/gpx-context";

import { type GpxRoute } from "@/lib/gpx-parser";
import { calculateKilometerMarkers } from "@/lib/kilometer-markers";
import {
  vibrateLight,
  vibrateMedium,
  vibrateWarning,
  vibrateSuccess,
  speakSupplyReminder,
  clearAllSmartSupplyDueNotifications,
  clearAllSupplyNotifications,
  showSupplyNotification,
  scheduleSmartSupplyDueNotification,
  showRidingNotification,
  cancelRidingNotification,
  requestNotificationPermission,
  setRideSpeechSuppressed,
  stopSpeech,
} from "@/lib/feedback-service";
import {
  calculatePower,
  calcAirDensity,
  DEFAULT_ROAD_BIKE_MASS_KG,
  haversineDistance,
  formatDuration,
} from "@/lib/power-calc";
import {
  fetchWeather,
  getHeadwindMs,
  getRelativeWindInfo,
  type WeatherData,
} from "@/lib/weather-service";
import { fetchBikeRoute } from "@/lib/route-service";
import {
  clearActiveWorkout,
  loadActiveWorkout,
  type ActiveWorkoutSession,
} from "@/lib/workout-session";
import {
  buildIncidentMessage,
  cancelIncident,
  createIncidentDetectorState,
  incidentConfirmRemainingSec,
  updateIncidentDetector,
  type IncidentDetectorState,
  type IncidentPhase,
} from "@/lib/incident-detection";
import {
  loadRecentAddressSearches,
  mergeRecentAddressSearches,
  saveRecentAddressSearches,
  type RecentAddressSearch,
} from "@/lib/address-search-history";
import {
  calculateSweatLoss,
  DEFAULT_HYDRATION_THRESHOLD_ML,
} from "@/lib/hydration-calc";
import { calculatePersonalizedCalories } from "@/lib/personalized-ride-calculations";
import {
  createSupplyPlan,
  createSupplyPlanSignature,
  type SupplyPlan,
  type SupplyPlanInput,
} from "@/lib/smart-supply-plan";
import { buildInitialSupplyPlanInput } from "@/lib/initial-supply-plan";
import {
  awaitHydrationInputs,
  type HydrationSensorSnapshot,
} from "@/lib/hydration-recalculation";
import { resolveSmartSupplyChannels } from "@/lib/smart-supply-channels";
import { resolveSupplyProgressUpdate } from "@/lib/supply-progress";
import {
  createSupplyCountdownRound,
  isSupplyCountdownDue,
  restartSupplyCountdownRound,
  seedSupplyCountdownRoundFromBackground,
  supplyCountdownDurationSec,
  supplyCountdownRemainingSec,
  type SupplyCountdownRound,
} from "@/lib/supply-countdown-round";
import {
  accumulateRoundEffort,
  EMPTY_ROUND_EFFORT,
  normalizeRoundEffortAccumulator,
  resolveRoundEffortSummary,
  type RoundEffortAccumulator,
  type RoundEffortSummary,
} from "@/lib/supply-round-effort";
import { deriveAutomaticSweatCalibration } from "@/lib/supply-calibration";
import {
  resolveSmartSupplyCountdownRestore,
} from "@/lib/background-supply-recovery";
import {
  normalizeAutoPauseSpeedKmh,
  resolveAutoPauseResumeThresholdKmh,
} from "@/lib/background-auto-pause";
import {
  calculateCourseOverGround,
  findNearestRoutePoint,
  resolveNavigationCog,
  stabilizeCogHeading,
  type CogPoint,
} from "@/lib/cog-navigation";
import {
  nextLocationCameraMode,
  resolveLocationCameraInstruction,
  shouldApplyCogRotation,
  type LocationCameraMode,
} from "@/lib/map-location-mode";
import {
  resolveBearingDeltaDeg,
  shouldCommandBearingChange,
  shouldCommandCameraMove,
} from "@/lib/map-camera-throttle";
import {
  startBackgroundLocationTracking,
  startBackgroundLocationTrackingWithDiagnostics,
  ensureBackgroundLocationTracking,
  BACKGROUND_TRACKING_FAILURE_CODES,
  stopBackgroundLocationTracking,
  setBackgroundLocationTrackingMode,
  setBackgroundLocationConsentAccepted,
  initBackgroundState,
  getBackgroundTrackPoints,
  getBackgroundState,
  updateBackgroundEnvironment,
  updateBackgroundRiderProfile,
  updateBackgroundSmartSupplyRound,
  updateBackgroundSmartSupplyChannels,
  updateBackgroundAutoLapSettings,
  syncBackgroundRideCheckpoint,
  setBackgroundSupplyReminderPending,
  setBackgroundSupplyReminderEnabled,
  clearBackgroundData,
  acknowledgeBackgroundSupplyInterval,
  clearBackgroundSupplyIntervalPending,
  acknowledgeBackgroundSupplyReminder,
  type GpsAccuracyLevel,
} from "@/lib/background-location";
import { BackgroundLocationDisclosure } from "@/components/background-location-disclosure";
import { RideSummaryModal } from "@/components/ride-summary-modal";
import {
  addTrackPoint,
  completeRideSession,
  createNewRideSession,
  initializeRideSession,
  resolveRecoverySnapshotFlushDelayMs,
  saveRideSessionSnapshot,
  type RideSession,
} from "@/lib/ride-recovery/ride-session-recovery";
import {
  evaluateTrackPoint,
  type TrackQualityPoint,
} from "@/lib/track-point-quality";
import {
  BACKGROUND_TRAIL_CATCH_UP_DELAYS_MS,
  hasMovingBackgroundActivity,
  resolveBackgroundTrailMerge,
  shouldRunMissingSampleWatchdog,
} from "@/lib/background-trail-continuity";
import {
  advanceAutoLapMilestones,
  createAutoLapAnchor,
  type AutoLapMilestoneState,
  type AutoLapTotals,
} from "@/lib/auto-lap-milestones";
import { SmartPowerSavingManager } from "@/lib/power-saving/smart-power-saving-system";
import { setRideImmersiveMode } from "@/lib/ride-immersive-mode";
import {
  hasAcceptedBackgroundLocationDisclosure,
  recordBackgroundLocationDisclosureAcceptance,
} from "@/lib/background-location-disclosure";
import {
  getDueSupplyIntervals,
  type SupplyIntervalKind,
  type SupplyIntervalTracker,
} from "@/lib/supply-interval";
import {
  consumeSupplyNotificationActions,
  scheduleSupplySnooze,
  subscribeToSupplyNotificationActions,
  type SupplyNotificationAction,
  type SupplyNotificationKind,
} from "@/lib/supply-notification-actions";
import {
  applyPinnedNavigationDecision,
  hasExistingNavigationLayers,
  type PinnedNavigationLayer,
} from "@/lib/pinned-navigation-layers";
import { shouldTrackRideLocation } from "@/lib/ride-tracking-lifecycle";
import {
  IDLE_MONITOR_DISTANCE_INTERVAL_M,
  IDLE_MONITOR_SAMPLE_INTERVAL_MS,
  shouldEnterIdleMonitor,
  shouldResumeFromIdleMonitor,
  type RideLocationTrackingMode,
} from "@/lib/idle-auto-pause";
import { shouldSuppressRideAudioForSystemInterruption } from "@/lib/ride-audio-interruption";
import { buildNavigationDashboardSummaryKeys } from "@/lib/navigation-dashboard-summary";
import {
  filterPoiMarkers,
  loadPoiMarkers,
  type PoiBounds,
  type PoiMarker,
} from "@/lib/poi-layer";
import { shouldRefreshPoiForBounds } from "@/lib/poi-map-refresh";
import {
  canStartTouchGuardHold,
  hasCompletedTouchGuardHold,
  isSingleTouchLongPressEvent,
  resolveTouchGuardTouchCount,
} from "@/lib/touch-guard";
import {
  hasReliableRideMovement,
  nextTouchGuardRelockDelayMs,
  shouldScheduleTouchGuardRelock,
  shouldZeroLiveRideReadings,
} from "@/lib/live-ride-readings";
import {
  acceptLiveElevationDelta,
  clampVirtualPowerForRider,
  createLiveElevationFilterState,
  isTrustworthyVirtualPowerPeak,
} from "@/lib/live-elevation-filter";
import {
  createRideSummarySnapshot,
  type RideSummarySnapshot,
} from "@/lib/ride-summary-snapshot";
import {
  resolveStatisticsIntervalSec,
  resolveStatisticsSpeedMs,
} from "@/lib/activity-statistics";
import { reportRecoverableIssue } from "@/lib/release-safe-log";
import { styles } from "@/components/map-styles";
import { MapToolbar } from "@/components/map-toolbar";
import { SportPickerModal } from "@/components/sport-picker-modal";
import { PinLocationCard } from "@/components/pin-location-card";
import { TouchGuardOverlay } from "@/components/touch-guard-overlay";
import { SimplifiedNavOverlayLive } from "@/components/simplified-nav-overlay-live";
import { RideRecoveryBanner } from "@/components/ride-recovery-banner";
import { WeatherStrip } from "@/components/weather-strip";
import { RideControlButtons } from "@/components/ride-control-buttons";
import { PinAddressOverlay } from "@/components/pin-address-overlay";
import { PoiInfoCard } from "@/components/poi-info-card";
import { SupplyAlertModal } from "@/components/supply-alert-modal";

const { height: SCREEN_H } = Dimensions.get("window");

// ─── 常數 ─────────────────────────────────────────────────────────────────────
const AUTO_PAUSE_RESUME_THRESHOLD = 1.8; // 0.5 m/s，與單車低速移動門檻一致
// 天氣輪詢：固定 5 分鐘；長途騎乘跨區時另以移動距離觸發（見 WEATHER_MOVE_TRIGGER_M）。
const WEATHER_INTERVAL = 5 * 60 * 1000;
/** 距上次取得天氣後再移動此距離即提前更新，避免午後天氣變化被固定輪詢延遲。 */
const WEATHER_MOVE_TRIGGER_M = 3_000;
const LOCATION_INTERVAL_SEC = 3;
const POI_FAILED_REQUEST_COOLDOWN_MS = 30_000;

type CustomSupplyTracker = {
  lastTriggerTime: number;
  lastTriggerDistance: number;
  triggered: boolean;
  dismissTimeoutId: ReturnType<typeof setTimeout> | null;
  repeatIntervalId: ReturnType<typeof setInterval> | null;
};

/**
 * 精簡導航覆蓋層的即時讀數葉節點（R53）。
 *
 * `avgSpeed` 由高頻讀數推導（騎乘中約每秒變動）；若在 `MapScreen` 計算，
 * 會讓 8,500 行的主畫面每秒整體重繪。這裡自行訂閱，主畫面只傳與 `live` 無關的 props。
 * 未顯示時直接回傳 `null`，連訂閱都不建立。
 */


// 底部面板收縮高度；展開高度由字體縮放與內容自適應計算。
const PANEL_COLLAPSED_H = Math.round(SCREEN_H / 3);

// 崩潰恢復：主快照節流 3 秒；備份 key（同內容第二次序列化）改為每 60 秒一次。
const RECOVERY_BACKUP_INTERVAL_MS = 60_000;
/**
 * R29：按下「開始騎乘」後延遲多久才把鏡頭對準目前位置。
 * 立即移動會與 expo-location 首次定位回傳（幾乎同一幀）的 animateCamera 互相取消。
 */
const RIDE_START_CAMERA_DELAY_MS = 500;

// 此地圖頁不提供回程路線；固定空陣列可讓 LeafletMapView 的 props 身分穩定（React.memo 才有效）。
const EMPTY_RETURN_POLYLINE: { latitude: number; longitude: number }[] = [];

// ─── 工具函數 ─────────────────────────────────────────────────────────────────



// ─── 主元件 ───────────────────────────────────────────────────────────────────

export default function MapScreen() {
  const { t } = useTranslation();
  const { activeLanguage, isRTL } = useLanguage();
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const dashboardColumnCount = fontScale >= 1.6 ? 2 : 3;
  const dashboardCellWidth = dashboardColumnCount === 2 ? "50%" : "33.333%";
  const dashboardCellMinHeight =
    fontScale >= 1.6 ? 106 : fontScale >= 1.3 ? 86 : 76;
  const {
    state,
    dispatch,
    saveRecord,
    updateRideActivity,
    setSportType,
    saveSnapshot,
    clearSnapshot,
    checkSnapshot,
  } = useRide();
  const { settings, updateSettings } = useSettings();
  const smartSupplyChannels = resolveSmartSupplyChannels(settings);
  const smartEnergySupplyEnabled = smartSupplyChannels.energy;
  const smartWaterSupplyEnabled = smartSupplyChannels.water;
  const { sharedRoute, clearSharedRoute } = useGpx();
  const autoPersonalMetrics = useMemo(
    () =>
      deriveAutoPersonalMetrics(state.records, {
        ftpW: settings.ftp,
        age: settings.age,
        birthday: settings.birthday,
        maxHeartRate: settings.maxHeartRate,
        restingHeartRate: settings.restingHeartRate,
      }),
    [
      state.records,
      settings.age,
      settings.birthday,
      settings.ftp,
      settings.maxHeartRate,
      settings.restingHeartRate,
    ],
  );
  const estimateFtpW = settings.autoPersonalMetricsEnabled
    ? autoPersonalMetrics.ftpW
    : settings.ftp;
  const estimateAgeYears =
    calculateAgeFromBirthday(settings.birthday) ?? settings.age;

  useKeepAwake();

  // Audio — 騎乘提示不與電話或其他系統通話混音，讓系統優先處理通話音訊焦點。
  const alertPlayer = useAudioPlayer(require("../../assets/sounds/alert.mp3"));
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: "doNotMix",
      interruptionModeAndroid: "doNotMix",
      shouldPlayInBackground: false,
    }).catch(() => {});
    return () => {
      alertPlayer.release();
    };
  }, [alertPlayer]);

  // 地圖 ref
  const mapRef = useRef<LeafletMapHandle>(null);

  // 當前位置
  const [currentPos, setCurrentPos] = useState<{
    lat: number;
    lon: number;
    heading: number;
  } | null>(null);
  const [poiMarkers, setPoiMarkers] = useState<PoiMarker[]>([]);
  const [selectedPoi, setSelectedPoi] = useState<PoiMarker | null>(null);
  const poiRequestIdRef = useRef(0);
  const lastLoadedPoiBoundsRef = useRef<PoiBounds | null>(null);
  const lastPoiRequestAttemptAtRef = useRef(0);
  const currentPosRef = useRef<{
    lat: number;
    lon: number;
    heading: number;
  } | null>(null);
  const locationSubRef = useRef<Location.LocationSubscription | null>(null);
  const idlePauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pausedAtRef = useRef<number | null>(null);
  const idleMonitorLastPositionRef = useRef<{
    lat: number;
    lon: number;
  } | null>(null);
  const [rideLocationTrackingMode, setRideLocationTrackingMode] =
    useState<RideLocationTrackingMode>("full");
  const recoverySessionRef = useRef<RideSession | null>(null);
  const pendingRecoverySnapshotRef = useRef<RideSession | null>(null);
  const recoverySnapshotTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const lastRecoverySnapshotAtRef = useRef(0);
  /** 上次寫入備份 key 的時間；備份頻率較低以避免重複序列化整段軌跡。 */
  const lastRecoveryBackupAtRef = useRef(0);
  const [followUser, setFollowUser] = useState(true);
  /** 開始騎乘重複點擊鎖由獨立的 StartRideButton 管理；不可在此更新大型 MapScreen。 */
  const startingRideRef = useRef(false);
  const pendingRideStartInitializationRef = useRef<(() => Promise<void>) | null>(
    null,
  );
  /** 以 React commit 為量測終點，補足 R29 未量到的啟動畫面重繪成本。 */
  const rideStartCommitRequestedAtRef = useRef<number | null>(null);
  /**
   * 每次開始騎乘時的序號；結束騎乘會再遞增一次。
   * 位置與天氣預取是非阻塞的（R16），晚到的結果必須能判斷自己是否已屬於結束的騎乘。
   */
  const rideStartSequenceRef = useRef(0);
  const [locationCameraMode, setLocationCameraMode] =
    useState<LocationCameraMode>("heading-up");
  const locationCameraModeRef = useRef<LocationCameraMode>("heading-up");
  const programmaticBearingUntilRef = useRef(0);
  const [touchGuardEnabled, setTouchGuardEnabled] = useState(false);
  const [
    backgroundLocationDisclosureVisible,
    setBackgroundLocationDisclosureVisible,
  ] = useState(false);
  const backgroundLocationDisclosureResolverRef = useRef<
    ((accepted: boolean) => void) | null
  >(null);
  const backgroundLocationDisclosureAcceptedRef = useRef(false);
  const powerSavingManagerRef = useRef(SmartPowerSavingManager.getInstance());
  const autoLapMilestoneStateRef = useRef<AutoLapMilestoneState | null>(null);
  const autoRecenterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  /** R29：按下開始後的鏡頭延遲對準計時器（結束騎乘／卸載時必須清除）。 */
  const rideStartCameraTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const routePaddingBottomRef = useRef(PANEL_COLLAPSED_H);

  useEffect(() => {
    if (!settings.touchGuardEnabled) setTouchGuardEnabled(false);
  }, [settings.touchGuardEnabled]);

  useEffect(() => {
    currentPosRef.current = currentPos;
  }, [currentPos]);

  const requestBackgroundLocationDisclosure = useCallback(async () => {
    if (await hasAcceptedBackgroundLocationDisclosure()) {
      backgroundLocationDisclosureAcceptedRef.current = true;
      // R35：同意的閘門也必須同步到 lib 層，否則回到前景／精度切換等路徑仍可能啟動背景追蹤。
      setBackgroundLocationConsentAccepted(true);
      return true;
    }
    return new Promise<boolean>((resolve) => {
      backgroundLocationDisclosureResolverRef.current = resolve;
      setBackgroundLocationDisclosureVisible(true);
    });
  }, []);

  const handleBackgroundLocationDisclosureDecision = useCallback(
    (accepted: boolean) => {
      setBackgroundLocationDisclosureVisible(false);
      if (accepted) {
        backgroundLocationDisclosureAcceptedRef.current = true;
        setBackgroundLocationConsentAccepted(true);
        void recordBackgroundLocationDisclosureAcceptance();
      } else {
        // 明確拒絕時同步收回同意，避免自我修復路徑事後又補啟動背景追蹤。
        backgroundLocationDisclosureAcceptedRef.current = false;
        setBackgroundLocationConsentAccepted(false);
      }
      const resolve = backgroundLocationDisclosureResolverRef.current;
      backgroundLocationDisclosureResolverRef.current = null;
      resolve?.(accepted);
    },
    [],
  );

  // R35：崩潰恢復或重新進入畫面時，把已持久化的揭露同意同步到模組層閘門，
  // 讓自我修復（回到前景、精度切換、低電量降級）不會在使用者尚未同意前啟動前景服務。
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!(await hasAcceptedBackgroundLocationDisclosure())) return;
      if (cancelled) return;
      backgroundLocationDisclosureAcceptedRef.current = true;
      setBackgroundLocationConsentAccepted(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const poiInitialLatitude = currentPos?.lat;
  const poiInitialLongitude = currentPos?.lon;

  const poiLayersEnabled =
    settings.showWaterRefillSpots || settings.showPhotoScenicSpots;
  const visiblePoiMarkers = useMemo(
    () =>
      filterPoiMarkers(poiMarkers, {
        showWaterRefillSpots: settings.showWaterRefillSpots,
        showPhotoScenicSpots: settings.showPhotoScenicSpots,
      }),
    [poiMarkers, settings.showPhotoScenicSpots, settings.showWaterRefillSpots],
  );

  const loadPoiMarkersForBounds = useCallback(
    async (bounds: PoiBounds) => {
      if (!poiLayersEnabled) {
        setPoiMarkers([]);
        setSelectedPoi(null);
        return;
      }
      const latSpan = Math.abs(bounds.northEast.lat - bounds.southWest.lat);
      const lonSpan = Math.abs(bounds.northEast.lon - bounds.southWest.lon);
      // 全球或洲際縮放不直接發送超大 Overpass 查詢；保留已快取的地區資料並由 Leaflet 聚合。
      if (latSpan > 0.3 || lonSpan > 0.3) return;
      if (!shouldRefreshPoiForBounds(lastLoadedPoiBoundsRef.current, bounds)) {
        return;
      }
      const nowMs = Date.now();
      if (nowMs - lastPoiRequestAttemptAtRef.current < POI_FAILED_REQUEST_COOLDOWN_MS) {
        return;
      }

      const requestId = ++poiRequestIdRef.current;
      lastPoiRequestAttemptAtRef.current = nowMs;
      try {
        const nextMarkers = await loadPoiMarkers(bounds);
        if (requestId === poiRequestIdRef.current) {
          setPoiMarkers(nextMarkers);
          lastLoadedPoiBoundsRef.current = bounds;
        }
      } catch {
        // 網路暫時不可用時保留已快取／已顯示的 POI，不影響導航與騎乘。
      }
    },
    [poiLayersEnabled],
  );

  useEffect(() => {
    if (poiLayersEnabled || !poiMarkers.length) return;
    setPoiMarkers([]);
    setSelectedPoi(null);
    lastLoadedPoiBoundsRef.current = null;
    lastPoiRequestAttemptAtRef.current = 0;
  }, [poiLayersEnabled, poiMarkers.length]);

  useEffect(() => {
    if (
      !poiLayersEnabled ||
      poiInitialLatitude === undefined ||
      poiInitialLongitude === undefined
    ) {
      return;
    }
    void loadPoiMarkersForBounds({
      southWest: {
        lat: poiInitialLatitude - 0.025,
        lon: poiInitialLongitude - 0.025,
      },
      northEast: {
        lat: poiInitialLatitude + 0.025,
        lon: poiInitialLongitude + 0.025,
      },
    });
  }, [
    loadPoiMarkersForBounds,
    poiInitialLatitude,
    poiInitialLongitude,
    poiLayersEnabled,
  ]);

  // 現在時間顯示交由 `LiveClockText` 自行計時，避免整個地圖頁面每秒重新渲染。

  const applyBearingForLocationMode = useCallback(
    (mode: LocationCameraMode, heading: number) => {
      const instruction = resolveLocationCameraInstruction(mode, heading);
      if (instruction.bearing === null) return;
      programmaticBearingUntilRef.current = Date.now() + 650;
      mapRef.current?.setBearing(instruction.bearing, instruction.headingUp);
    },
    [],
  );

  const recenterForLocationMode = useCallback(
    (mode: LocationCameraMode = locationCameraModeRef.current) => {
      const position = currentPosRef.current;
      if (!position) return;
      applyBearingForLocationMode(mode, position.heading);
      mapRef.current?.animateCamera(
        { center: { latitude: position.lat, longitude: position.lon } },
        { duration: 350 },
      );
      setFollowUser(true);
    },
    [applyBearingForLocationMode],
  );

  const scheduleAutoRecenter = useCallback(() => {
    setFollowUser(false);
    if (autoRecenterTimerRef.current)
      clearTimeout(autoRecenterTimerRef.current);
    autoRecenterTimerRef.current = setTimeout(() => {
      recenterForLocationMode();
    }, settings.autoRecenterSec * 1000);
  }, [recenterForLocationMode, settings.autoRecenterSec]);

  useEffect(() => {
    locationCameraModeRef.current = locationCameraMode;
  }, [locationCameraMode]);

  const selectLocationCameraMode = useCallback(
    (nextMode: LocationCameraMode, options?: { deferRecenter?: boolean }) => {
      if (autoRecenterTimerRef.current)
        clearTimeout(autoRecenterTimerRef.current);
      locationCameraModeRef.current = nextMode;
      setLocationCameraMode(nextMode);
      // R29：`deferRecenter` 用於按下開始騎乘的當下——只切換模式、不下鏡頭命令，
      // 鏡頭改由 scheduleRideStartCameraRecenter 在 500ms 後對準，避免與首次定位的
      // 鏡頭命令同幀互搶（兩個動畫會互相 cancel）。
      if (!options?.deferRecenter) recenterForLocationMode(nextMode);
    },
    [recenterForLocationMode],
  );

  /**
   * R29（步驟二）：按下開始後延遲 500ms 才把鏡頭對準目前位置。
   * 若與首次定位回傳同一幀下達，兩個鏡頭動畫會互相 cancel，
   * 造成地圖抖動並在主執行緒上疊加成本；延遲後鏡頭命令只由 RN 這條節流路徑下達。
   */
  const scheduleRideStartCameraRecenter = useCallback(() => {
    if (rideStartCameraTimerRef.current)
      clearTimeout(rideStartCameraTimerRef.current);
    rideStartCameraTimerRef.current = setTimeout(() => {
      rideStartCameraTimerRef.current = null;
      recenterForLocationMode("heading-up");
    }, RIDE_START_CAMERA_DELAY_MS);
  }, [recenterForLocationMode]);

  const cycleLocationCameraMode = useCallback(() => {
    selectLocationCameraMode(
      nextLocationCameraMode(locationCameraModeRef.current),
    );
  }, [selectLocationCameraMode]);

  const flushRecoverySnapshot = useCallback(async () => {
    if (recoverySnapshotTimerRef.current) {
      clearTimeout(recoverySnapshotTimerRef.current);
      recoverySnapshotTimerRef.current = null;
    }
    const session = pendingRecoverySnapshotRef.current;
    if (!session) return;
    pendingRecoverySnapshotRef.current = null;
    const nowMs = Date.now();
    lastRecoverySnapshotAtRef.current = nowMs;
    // 主 key 每次寫入；備份 key 每分鐘一次，避免重複序列化整段軌跡（成本隨騎乘時間成長）。
    const writeBackup =
      nowMs - lastRecoveryBackupAtRef.current >= RECOVERY_BACKUP_INTERVAL_MS;
    if (writeBackup) lastRecoveryBackupAtRef.current = nowMs;
    await saveRideSessionSnapshot(session, { writeBackup });
  }, []);

  const queueRecoverySnapshot = useCallback(
    (session: RideSession) => {
      pendingRecoverySnapshotRef.current = session;
      // 主 key 每次寫入都要序列化整段軌跡；點數越多間隔越長（R19），
      // 避免長騎乘時每 3 秒固定卡一次。
      const flushDelayMs = resolveRecoverySnapshotFlushDelayMs(
        session.trackPoints.length,
      );
      const remainingMs = Math.max(
        0,
        flushDelayMs - (Date.now() - lastRecoverySnapshotAtRef.current),
      );
      if (remainingMs === 0) {
        void flushRecoverySnapshot();
        return;
      }
      if (!recoverySnapshotTimerRef.current) {
        recoverySnapshotTimerRef.current = setTimeout(() => {
          recoverySnapshotTimerRef.current = null;
          void flushRecoverySnapshot();
        }, remainingMs);
      }
    },
    [flushRecoverySnapshot],
  );

  useEffect(
    () => () => {
      if (autoRecenterTimerRef.current)
        clearTimeout(autoRecenterTimerRef.current);
      if (idlePauseTimerRef.current) clearTimeout(idlePauseTimerRef.current);
      void flushRecoverySnapshot();
    },
    [flushRecoverySnapshot],
  );

  // 地圖僅在「COG 朝前」模式依可信 GPS 軌跡旋轉；自由／正北模式不讀取羅盤或預測路口。

  // 功率平滑：5 點滑動平均
  const powerWindowRef = useRef<number[]>([]);

  // 累積連續低速秒數，避免依定位回呼次數而在不同裝置提早暫停。
  const lowSpeedCountRef = useRef(0);
  // 無法取得 GPS 速度時以牆鐘時間推進自動暫停，避免 Android 靜止時不送定位回呼。
  const lastForegroundLocationSampleAtRef = useRef(0);
  /** 本次騎乘的起始時間；用於首次定位寬限期，避免一開始就被自動暫停。 */
  const rideStartedAtMsRef = useRef(0);
  /** 本次騎乘是否已收到任何前景定位回呼（不論軌跡品質檢核是否通過）。 */
  const receivedForegroundSampleSinceRideStartRef = useRef(false);
  // 速度平滑窗口（用於過濾 GPS 速度抖動）
  const speedWindowRef = useRef<number[]>([]);
  const lastValidSpeedRef = useRef<number>(0);
  const motionStillRef = useRef(true);
  const hikingPauseSuggestedRef = useRef(false);

  // R60：結構化課表工作階段（由 workouts.tsx 選定後帶入）
  const [activeWorkout, setActiveWorkout] =
    useState<ActiveWorkoutSession | null>(null);

  // R61：摔車偵測（加速度計撞擊 ＋ 靜止判定）
  const incidentStateRef = useRef<IncidentDetectorState>(
    createIncidentDetectorState(),
  );
  const [incidentPhase, setIncidentPhase] = useState<IncidentPhase>("idle");
  const [incidentRemainingSec, setIncidentRemainingSec] = useState<
    number | null
  >(null);

  // 崩潰恢復
  const [showRecoveryAlert, setShowRecoveryAlert] = useState(false);
  const [recoverySnapshot, setRecoverySnapshot] = useState<Partial<
    import("@/lib/ride-context").RideState
  > | null>(null);
  const [modelRevision, setModelRevision] = useState(getModelRevision);
  useEffect(() => subscribeModelUpdates(setModelRevision), []);

  // R60：載入由 workouts.tsx 選定的課表（無課表時維持自由騎乘）。
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const session = await loadActiveWorkout();
      if (!cancelled) setActiveWorkout(session);
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  const sportTrackingPolicy = useMemo(
    () => getSportTrackingPolicy(state.sportType, modelRevision),
    [modelRevision, state.sportType],
  );

  // 匯入 GPX 與釘選 OSRM 路徑分開保存，讓使用者可選擇清除或並存顯示。
  const [pinnedNavigationLayers, setPinnedNavigationLayers] = useState<
    PinnedNavigationLayer<GpxRoute>[]
  >([]);
  const [activeNavigationRoute, setActiveNavigationRoute] =
    useState<GpxRoute | null>(null);
  const gpxRoute =
    activeNavigationRoute ??
    sharedRoute ??
    pinnedNavigationLayers[pinnedNavigationLayers.length - 1]?.route ??
    null;
  const hasExistingRouteLayers = hasExistingNavigationLayers(
    Boolean(sharedRoute),
    pinnedNavigationLayers.length,
  );

  // 導航狀態
  const [isNavigating, setIsNavigating] = useState(false);
  const [nearestIdx, setNearestIdx] = useState(0);
  // R20：最近的「已通過路徑」索引提示。只在 ref 內滾動（不觸發重繪），
  // 讓每個 GPS 取樣的路線掃描縮到視窗內，而不是整條 GPX 重掃。
  const nearestRouteIndexRef = useRef<number | null>(null);
  const [distToEnd, setDistToEnd] = useState<number | null>(null);
  const [isOffRoute, setIsOffRoute] = useState(false);
  const arrivedRef = useRef(false);
  // 路線服務會比較自行車道優先與一般道路候選路徑，避免不合理繞路。
  const preferCycleway = true;

  useEffect(() => {
    if (sharedRoute) setActiveNavigationRoute(sharedRoute);
  }, [sharedRoute]);

  // 當共享路線更新時，自動適配地圖視角
  useEffect(() => {
    if (gpxRoute && gpxRoute.points.length > 0) {
      setNearestIdx(0);
      nearestRouteIndexRef.current = null;
      arrivedRef.current = false;
      const coords = gpxRoute.points.map((p) => ({
        latitude: p.lat,
        longitude: p.lon,
      }));
      const fitTimer = setTimeout(() => {
        mapRef.current?.fitToCoordinates(coords, {
          edgePadding: {
            top: 80,
            right: 40,
            bottom: routePaddingBottomRef.current + 40,
            left: 40,
          },
          animated: true,
        });
        setFollowUser(false);
      }, 400);
      return () => clearTimeout(fitTimer);
    } else {
      setIsNavigating(false);
      setDistToEnd(null);
    }
  }, [gpxRoute]);

  // 即時軌跡
  const [liveTrail, setLiveTrail] = useState<
    { latitude: number; longitude: number; segmentStart?: boolean }[]
  >([]);

  // 坡度
  const [currentGrade, setCurrentGrade] = useState(0);
  const prevAltRef = useRef<number | null>(null);
  const prevPosRef = useRef<{ lat: number; lon: number } | null>(null);
  const liveElevationFilterRef = useRef(createLiveElevationFilterState());
  const liveGradeRef = useRef(0);
  // 坡度平滑：小型滑動平均，消除 GPS 高度抖動但保留爬坡反應。
  const gradeWindowRef = useRef<number[]>([]);

  // 天氣
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [relativeWindInfo, setRelativeWindInfo] = useState<ReturnType<
    typeof getRelativeWindInfo
  > | null>(null);
  const weatherRef = useRef<WeatherData | null>(null);
  const weatherTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  /**
   * R41：畫面是否仍掛載。天氣輪詢與背景追蹤重試都是非同步工作，卸載後仍可能 resolve；
   * 以單一旗標擋掉「已卸載才回寫 state／呼叫原生 API」的情況。
   */
  const screenMountedRef = useRef(true);
  /** R41：BG-4 靜默自我修復的 8 秒延遲計時器；必須可被卸載清除。 */
  const backgroundTrackingRetryTimerRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const windDataRef = useRef<{ speed: number; direction: number }>({
    speed: 0,
    direction: 0,
  });
  const airDensityRef = useRef<number>(calcAirDensity(25));
  /** R44：最近一次 GPS 取樣算出的逆風分量（m/s），供核心洞察面板的功率指導使用。 */
  const headwindMsRef = useRef(0);
  /** 上次成功取得天氣的座標；用於「移動超過 WEATHER_MOVE_TRIGGER_M 就提前更新」。 */
  const lastWeatherFetchRef = useRef<{ lat: number; lon: number } | null>(
    null,
  );
  const environmentSummaryRef = useRef({
    sampleCount: 0,
    temperatureTotal: 0,
    humidityTotal: 0,
    windSpeedTotal: 0,
    headwindTotal: 0,
    precipitationTotal: 0,
    latestWeatherCode: undefined as number | undefined,
    hadLiveWeather: false,
  });
  const prevSpeedMsRef = useRef<number>(0); // 用於計算加速阻力
  const headingRef = useRef<number>(0);
  // 僅保留最近數秒的可信 GPS 點，以 course-over-ground（COG）計算方向；不使用羅盤。
  const cogSamplesRef = useRef<CogPoint[]>([]);
  const lastFollowCameraCenterRef = useRef<{ lat: number; lon: number } | null>(
    null,
  );
  /** 上一次實際下達鏡頭置中命令的時間；用於節流，避免每個 GPS 點都重啟動畫（R19）。 */
  const lastCameraCommandAtRef = useRef(0);
  /** 上一次實際套用的地圖方位角與時間；用於節流 rotated 地圖的重繪（R19）。 */
  const lastAppliedBearingRef = useRef<number | null>(null);
  const lastBearingCommandAtRef = useRef(0);

  // 騎乘狀態與背景監聽
  const [mapRideActive, setMapRideActive] = useState(false);
  const [isAppForeground, setIsAppForeground] = useState(true);
  /**
   * 缺樣本自動暫停看門狗的唯一輸入是「最後一次前景定位回呼」；App 進入背景後前景回呼可能
   * 被系統暫停，但此時紀錄由背景任務負責，因此看門狗必須知道目前是否在前景才能避免誤暫停（R18）。
   */
  const isAppForegroundRef = useRef(true);

  useEffect(() => {
    if (!mapRideActive || !sportTrackingPolicy.autoPause.requiresStillness) {
      motionStillRef.current = true;
      return;
    }
    let subscription: { remove: () => void } | null = null;
    let active = true;
    void (async () => {
      const available = await Accelerometer.isAvailableAsync();
      if (!active || !available) return;
      Accelerometer.setUpdateInterval(500);
      subscription = Accelerometer.addListener(({ x, y, z }) => {
        const magnitude = Math.sqrt(x * x + y * y + z * z);
        // 重力約為 1 g；偏差小於 0.055 g 視為手機靜止。
        motionStillRef.current = Math.abs(magnitude - 1) < 0.055;
      });
    })();
    return () => {
      active = false;
      subscription?.remove();
    };
  }, [mapRideActive, sportTrackingPolicy.autoPause.requiresStillness]);

  /**
   * R61：摔車偵測的加速度計訂閱。
   *
   * 與上方自動暫停的訂閱分開：自動暫停只需 500 ms 的「是否靜止」，
   * 撞擊判定需要更高頻率（100 ms）才抓得到 < 100 ms 的撞擊尖峰。
   * 只在騎乘中且使用者開啟摔車偵測時才建立，避免平時耗電。
   */
  useEffect(() => {
    if (!mapRideActive || !settings.incidentDetectionEnabled) {
      incidentStateRef.current = createIncidentDetectorState();
      setIncidentPhase("idle");
      setIncidentRemainingSec(null);
      return;
    }
    let subscription: { remove: () => void } | null = null;
    let active = true;
    void (async () => {
      const available = await Accelerometer.isAvailableAsync();
      if (!active || !available) return;
      Accelerometer.setUpdateInterval(100);
      subscription = Accelerometer.addListener(({ x, y, z }) => {
        const magnitudeG = Math.sqrt(x * x + y * y + z * z);
        const speedKmh = lastValidSpeedRef.current;
        const next = updateIncidentDetector(
          incidentStateRef.current,
          { magnitudeG, speedKmh },
          Date.now(),
        );
        if (next === incidentStateRef.current) return;
        incidentStateRef.current = next;
        setIncidentPhase(next.phase);
        setIncidentRemainingSec(
          incidentConfirmRemainingSec(next, Date.now()),
        );
      });
    })();
    return () => {
      active = false;
      subscription?.remove();
    };
  }, [mapRideActive, settings.incidentDetectionEnabled]);

  /**
   * R61：確認視窗的每秒節拍（只在 `confirming` 階段運作）。
   *
   * 狀態機本身由加速度計樣本推進；這裡只負責讓倒數秒數與逾時轉換
   * （`confirming` → `alert`）在沒有新樣本時仍能前進。
   */
  useEffect(() => {
    if (incidentPhase !== "confirming") return;
    const timer = setInterval(() => {
      const now = Date.now();
      const next = updateIncidentDetector(
        incidentStateRef.current,
        { magnitudeG: 1, speedKmh: lastValidSpeedRef.current },
        now,
      );
      incidentStateRef.current = next;
      setIncidentPhase(next.phase);
      setIncidentRemainingSec(incidentConfirmRemainingSec(next, now));
    }, 1_000);
    return () => clearInterval(timer);
  }, [incidentPhase]);

  /** R61：使用者按下「我還好」或關閉警報。 */
  const handleIncidentCancel = useCallback(() => {
    incidentStateRef.current = cancelIncident(incidentStateRef.current);
    setIncidentPhase("idle");
    setIncidentRemainingSec(null);
  }, []);

  /** R61：撥打緊急電話（GSM 通用緊急號碼 112）。 */
  const handleIncidentCall = useCallback(() => {
    void Linking.openURL("tel:112").catch((error: unknown) => {
      reportRecoverableIssue("[Incident] 撥打緊急電話失敗", error);
    });
  }, []);

  /** R61：傳送簡訊給緊急聯絡人（含時間與座標）。 */
  const handleIncidentSendSms = useCallback(() => {
    const phone = settings.emergencyContactPhone.trim();
    if (!phone) return;
    const position = lastLocationRef.current;
    const body = buildIncidentMessage({
      latitude: position?.coords.latitude ?? null,
      longitude: position?.coords.longitude ?? null,
      occurredAtMs: incidentStateRef.current.impactAtMs ?? Date.now(),
    });
    const url = `sms:${phone}${Platform.OS === "ios" ? "&" : "?"}body=${encodeURIComponent(body)}`;
    void Linking.openURL(url).catch((error: unknown) => {
      reportRecoverableIssue("[Incident] 傳送事故簡訊失敗", error);
    });
  }, [settings.emergencyContactPhone]);

  // 進入 alert 階段時震動提醒（與語音分開，避免打斷導航播報）。
  useEffect(() => {
    if (incidentPhase !== "alert") return;
    if (!settings.vibrationEnabled) return;
    Vibration.vibrate([0, 400, 200, 400, 200, 400]);
  }, [incidentPhase, settings.vibrationEnabled]);
  const touchGuardHintOpacity = useRef(new Animated.Value(0)).current;
  const [touchGuardHoldProgress, setTouchGuardHoldProgress] = useState(0);
  const touchGuardHoldStartedAtRef = useRef<number | null>(null);
  const touchGuardHoldTimerRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  const touchGuardHoldSafetyTimerRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const touchGuardPointerActiveRef = useRef(false);
  const touchGuardPointerIdRef = useRef<number | null>(null);
  const touchGuardInitialLockTimerRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const touchGuardRelockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  /** 防誤觸鎖閒置重鎖基準：最後一次使用者觸控／拖曳的時間戳；null 表示尚無互動紀錄。 */
  const touchGuardLastInteractionAtRef = useRef<number | null>(null);
  const [showTouchGuardUnlockSuccess, setShowTouchGuardUnlockSuccess] =
    useState(false);
  const touchGuardUnlockSuccessOpacity = useRef(new Animated.Value(0)).current;
  const touchGuardUnlockSuccessScale = useRef(new Animated.Value(0.82)).current;

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (
        nextState.match(/inactive|background/) &&
        (stateRef.current.status === "active" ||
          stateRef.current.status === "paused")
      ) {
        const currentRide = stateRef.current;
        const autoLap = autoLapMilestoneStateRef.current;
        const lastLocation = lastLocationRef.current;
        void syncBackgroundRideCheckpoint({
          totalDistanceM: currentRide.distance,
          movingTimeSec: currentRide.elapsed,
          totalAscentM: currentRide.totalAscent,
          totalDescentM: currentRide.totalDescent,
          powerWorkJ: currentRide.powerWorkJ,
          powerSampleDurationSec: currentRide.powerSampleDurationSec,
          maxPowerW: currentRide.maxPower,
          calories: currentRide.totalCalories,
          sweatLossMl: currentRide.totalSweatMl,
          autoPausedSec: currentRide.autoPausedSec,
          autoLapAnchor: autoLap?.anchor,
          previousAutoLapTotals: autoLap?.previousTotals,
          nextAutoLapDistanceM: autoLap?.nextDistanceM,
          laps: autoLap?.laps,
          lastLocation: lastLocation
            ? {
                latitude: lastLocation.coords.latitude,
                longitude: lastLocation.coords.longitude,
                timestamp: lastLocation.timestamp,
                accuracy: lastLocation.coords.accuracy,
                altitude: lastLocation.coords.altitude,
                speed: lastLocation.coords.speed,
              }
            : null,
        });
      }
      isAppForegroundRef.current = nextState === "active";
      setIsAppForeground(nextState === "active");
      const shouldSuppressAudio =
        shouldSuppressRideAudioForSystemInterruption(nextState);
      setRideSpeechSuppressed(shouldSuppressAudio);
      if (shouldSuppressAudio) {
        void stopSpeech();
        try {
          alertPlayer.pause();
        } catch {
          // 音效播放失敗不影響騎乘，刻意忽略。
        }
      }
    });
    return () => {
      subscription.remove();
      setRideSpeechSuppressed(false);
    };
  }, [alertPlayer]);
  const [showSummary, setShowSummary] = useState(false);
  const [summaryRecordId, setSummaryRecordId] = useState<string | null>(null);
  const [summarySnapshot, setSummarySnapshot] =
    useState<RideSummarySnapshot | null>(null);
  const nextAutoLapDistanceMRef = useRef<number | null>(null);
  // 補給提醒分別管理（支援兩種同時顯示）
  const [calorieAlert, setCalorieAlert] = useState(false);
  const [waterAlert, setWaterAlert] = useState(false);
  const [supplyRecommendedMl, setSupplyRecommendedMl] = useState<
    number | undefined
  >(undefined);
  const [supplyRecommendation, setSupplyRecommendation] = useState<
    SupplyPlan | undefined
  >(undefined);
  const [activeSupplyPlan, setActiveSupplyPlan] = useState<
    SupplyPlan | undefined
  >(undefined);
  /** 目前狀態中的計畫內容簽章；內容相同時不重新 setState。 */
  const activeSupplyPlanSignatureRef = useRef("");
  useEffect(() => {
    activeSupplyPlanSignatureRef.current = activeSupplyPlan
      ? createSupplyPlanSignature(activeSupplyPlan)
      : "";
  }, [activeSupplyPlan]);
  const [supplyCountdownRound, setSupplyCountdownRound] =
    useState<SupplyCountdownRound | null>(null);
  // 倒數制（R43）：本輪保存倒數長度與到期絕對時間；倒數以絕對時間計時（暫停不停止）。
  const supplyCountdownRoundRef = useRef<SupplyCountdownRound | null>(null);
  const lastBackgroundRoundSnapshotRef = useRef("");
  // 排程到期通知時需要最新的通道開關；callback 以空依賴建立，故以 ref 取值。
  const smartEnergySupplyEnabledRef = useRef(smartEnergySupplyEnabled);
  smartEnergySupplyEnabledRef.current = smartEnergySupplyEnabled;
  const smartWaterSupplyEnabledRef = useRef(smartWaterSupplyEnabled);
  smartWaterSupplyEnabledRef.current = smartWaterSupplyEnabled;
  /**
   * 本輪騎乘強度累加器（回顧式）。
   *
   * 使用者規則（R26）：本輪門檻一旦算完就不可變動，強度只能在輪邊界
   * （按下「已補給／已補水」、開啟通道）被用來重算**下一輪**門檻。
   * 因此這裡只做 O(1) 累加，不觸發 React state 更新、也不寫背景。
   * 騎乘開始、確認補給／補水、儲存騎乘後皆歸零，代表新的一輪開始。
   */
  const roundEffortRef = useRef<RoundEffortAccumulator>(EMPTY_ROUND_EFFORT);
  /** 最近一次 GPS 樣本建立的計畫輸入；確認補給時用它加上「上一輪強度」重算下一輪門檻。 */
  const lastSupplyPlanInputRef = useRef<SupplyPlanInput | null>(null);

  const syncSupplyCountdownRound = useCallback(
    (nextRound: SupplyCountdownRound | null) => {
      const previousRound = supplyCountdownRoundRef.current;
      supplyCountdownRoundRef.current = nextRound;
      // GPS 每個樣本都會同步同一個本輪物件；身分相同時不重複 setState，
      // 否則每次定位都會多一次被 React bailout 的整頁重繪。
      if (previousRound !== nextRound) {
        setSupplyCountdownRound(nextRound);
      }
      if (!nextRound) return;
      // 只在倒數真的改變時寫背景，並同步排程到期通知：
      // 背景定位任務受 distanceInterval 限制，靜止時不會觸發，必須靠系統排程準時提醒。
      const snapshot = [
        nextRound.calorieDurationSec,
        nextRound.waterDurationSec,
        nextRound.calorieDueAtMs,
        nextRound.waterDueAtMs,
      ].join(":");
      if (snapshot !== lastBackgroundRoundSnapshotRef.current) {
        lastBackgroundRoundSnapshotRef.current = snapshot;
        void updateBackgroundSmartSupplyRound({
          smartCalorieCountdownDurationSec: nextRound.calorieDurationSec,
          smartWaterCountdownDurationSec: nextRound.waterDurationSec,
          smartCalorieCountdownDueAtMs: nextRound.calorieDueAtMs,
          smartWaterCountdownDueAtMs: nextRound.waterDueAtMs,
          smartCalorieRoundStartedElapsedSec:
            nextRound.calorieStartedElapsedSec,
          smartWaterRoundStartedElapsedSec: nextRound.waterStartedElapsedSec,
          smartRoundEffortAccumulator: roundEffortRef.current,
        });
        if (smartEnergySupplyEnabledRef.current) {
          void scheduleSmartSupplyDueNotification(
            "calorie",
            nextRound.calorieDueAtMs,
          );
        }
        if (smartWaterSupplyEnabledRef.current) {
          void scheduleSmartSupplyDueNotification(
            "water",
            nextRound.waterDueAtMs,
          );
        }
      }
    },
    [],
  );

  const calorieReminderSentRef = useRef(false);
  const waterReminderSentRef = useRef(false);
  const notifPermRef = useRef(false);

  // 重複提醒計時器
  const supplyRepeatTimerRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  // 追蹤尚未確認的補給類型（「稍後」只關閉 Modal，不清除此 ref）
  const pendingCalorieRef = useRef(false);
  const pendingWaterRef = useRef(false);
  const pendingSupplyPlansRef = useRef<
    Partial<Record<"calorie" | "water", SupplyPlan>>
  >({});
  // 背景通知的「已補給」可能與 AppState 回前景快照同時到達；短暫抑制舊快照重開同一 Modal。
  const backgroundNotificationConfirmationUntilRef = useRef<
    Record<"calorie" | "water", number>
  >({ calorie: 0, water: 0 });
  const supplySnoozedUntilRef = useRef<Record<"calorie" | "water", number>>({
    calorie: 0,
    water: 0,
  });
  const rideStartLocationRef = useRef<{ lat: number; lon: number } | null>(
    null,
  ); // 記錄騎乘開始座標

  // ── 地圖釘選功能（按鈕 + 中心圖釘） ──
  const [pinSelectMode, setPinSelectMode] = useState(false); // 釘選模式是否啟動
  const [centerPinLocation, setCenterPinLocation] = useState<{
    lat: number;
    lon: number;
  } | null>(null); // 中心圖釘的位置
  const [pinnedLocation, setPinnedLocation] = useState<{
    lat: number;
    lon: number;
  } | null>(null);
  const [pinnedLocationLabel, setPinnedLocationLabel] = useState<string | null>(
    null,
  );
  const [showPinCard, setShowPinCard] = useState(false);
  const [isFetchingPinRoute, setIsFetchingPinRoute] = useState(false);
  const [pinRouteInfo, setPinRouteInfo] = useState<{
    distM: number;
    durSec: number;
    polyline: { latitude: number; longitude: number }[];
  } | null>(null);
  const [pinAddress, setPinAddress] = useState("");
  const [isResolvingPinAddress, setIsResolvingPinAddress] = useState(false);
  const [pinAddressCandidates, setPinAddressCandidates] = useState<
    RecentAddressSearch[]
  >([]);
  const [pinAddressNotice, setPinAddressNotice] = useState<string | null>(null);
  const [recentAddressSearches, setRecentAddressSearches] = useState<
    RecentAddressSearch[]
  >([]);
  const [lastNavigationDataRefreshAt, setLastNavigationDataRefreshAt] =
    useState<number | null>(null);

  useEffect(() => {
    void loadRecentAddressSearches().then(setRecentAddressSearches);
  }, []);

  const clearAllNavigationLayers = useCallback(
    (clearRideTrail: boolean | string = false) => {
      const shouldClearRideTrail = clearRideTrail === true;
      // 立即通知 Leaflet 清空已繪製圖層與數字標記，避免等待 React state 更新而短暫殘留。
      mapRef.current?.clearNavigationGraphics(shouldClearRideTrail);
      clearSharedRoute();
      setPinnedNavigationLayers([]);
      setActiveNavigationRoute(null);
      setNearestIdx(0);
      nearestRouteIndexRef.current = null;
      setIsNavigating(false);
      // 清除導航圖層不等於結束騎乘；騎乘中的 GPS、計時與累計資料必須持續。
      if (
        stateRef.current.status === "idle" ||
        stateRef.current.status === "finished"
      ) {
        setMapRideActive(false);
      }
      setDistToEnd(null);
      setPinnedLocation(null);
      setPinnedLocationLabel(null);
      setCenterPinLocation(null);
      setShowPinCard(false);
      setPinRouteInfo(null);
      arrivedRef.current = false;
    },
    [clearSharedRoute],
  );

  const startPinnedNavigationRoute = useCallback(
    (route: GpxRoute, announcement: string) => {
      // 釘選導航以畫面提示呈現；騎乘語音僅保留補給／補水兩種固定短句。
      void announcement;
      const nextLayer: PinnedNavigationLayer<GpxRoute> = {
        id: `pinned-${Date.now()}`,
        route,
      };
      const commitRoute = (clearExisting: boolean) => {
        if (clearExisting) clearSharedRoute();
        setPinnedNavigationLayers((previous) =>
          applyPinnedNavigationDecision(previous, nextLayer, clearExisting),
        );
        setActiveNavigationRoute(route);
        setIsNavigating(true);
        // 這只啟用地圖追蹤，絕不可 dispatch START／RESET；既有騎乘必須維持原計時與累計。
        setMapRideActive(true);
        setFollowUser(true);
        setNearestIdx(0);
        nearestRouteIndexRef.current = null;
        arrivedRef.current = false;
        // 路線啟動後優先顯示使用者目前位置，而非停留在選點或整段路線的縮放畫面。
        requestAnimationFrame(() => recenterForLocationMode());
      };

      if (
        !hasExistingNavigationLayers(
          Boolean(sharedRoute),
          pinnedNavigationLayers.length,
        )
      ) {
        commitRoute(false);
        return;
      }

      Alert.alert(
        "清除先前導航路徑？",
        "地圖已有 GPX 或釘選導航路徑。清除會完整移除所有舊路徑、起訖標記與方向箭頭；保留則新舊路徑會以不同顏色一起顯示。",
        [
          { text: "取消", style: "cancel" },
          { text: "保留並開始", onPress: () => commitRoute(false) },
          {
            text: "清除並開始",
            style: "destructive",
            onPress: () => commitRoute(true),
          },
        ],
      );
    },
    [
      clearSharedRoute,
      pinnedNavigationLayers.length,
      recenterForLocationMode,
      sharedRoute,
    ],
  );

  const selectPinAddressDestination = useCallback(
    (destination: RecentAddressSearch) => {
      const nextLocation = {
        lat: destination.latitude,
        lon: destination.longitude,
      };
      setPinnedLocation(nextLocation);
      setPinnedLocationLabel(destination.label);
      setPinAddress(destination.label);
      setPinRouteInfo(null);
      setShowPinCard(true);
      setPinSelectMode(false);
      setCenterPinLocation(null);
      setPinAddressCandidates([]);
      const nextHistory = mergeRecentAddressSearches(recentAddressSearches, {
        ...destination,
        usedAt: Date.now(),
      });
      setRecentAddressSearches(nextHistory);
      void saveRecentAddressSearches(nextHistory);
      mapRef.current?.animateCamera(
        {
          center: { latitude: nextLocation.lat, longitude: nextLocation.lon },
          zoom: 16,
        },
        { duration: 360 },
      );
    },
    [recentAddressSearches],
  );

  const handleRefreshPinMapData = useCallback(() => {
    mapRef.current?.refreshBaseTiles();
    setLastNavigationDataRefreshAt(Date.now());
    setPinRouteInfo(null);
    Alert.alert(
      "已請求更新圖資",
      "地圖已重新向上游請求圖磚。請再按「計算路線」重新取得道路與自行車道資料；臨時施工或短時封路仍可能有延遲，請以現場管制為準。",
    );
  }, []);

  const handleResolvePinAddress = useCallback(async () => {
    const address = pinAddress.trim();
    if (!address) {
      Alert.alert("輸入地址", "請輸入目的地地址、地標或店家名稱。");
      return;
    }
    setIsResolvingPinAddress(true);
    try {
      const permission = await Location.getForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        const requested = await Location.requestForegroundPermissionsAsync();
        if (requested.status !== "granted") {
          Alert.alert(
            "需要定位權限",
            "地址導航需要前景定位權限，才能將目的地接入現有導航流程。",
          );
          return;
        }
      }
      const results = await Location.geocodeAsync(address);
      if (!results.length) {
        setPinAddressCandidates([]);
        setPinAddressNotice(
          "找不到地址。請補上城市、區域或門牌；也可直接移動地圖中心圖釘選點。",
        );
        return;
      }
      const candidates = results.slice(0, 5).map((item) => ({
        label: address,
        latitude: item.latitude,
        longitude: item.longitude,
        usedAt: Date.now(),
      }));
      if (candidates.length === 1) {
        setPinAddressNotice(null);
        selectPinAddressDestination(candidates[0]);
      } else {
        setPinAddressNotice(null);
        setPinAddressCandidates(candidates);
      }
    } catch {
      setPinAddressCandidates([]);
      setPinAddressNotice(
        "地址搜尋暫時不可用。請確認網路與定位服務；離線時仍可直接移動地圖，以中心圖釘選擇目的地。",
      );
    } finally {
      setIsResolvingPinAddress(false);
    }
  }, [pinAddress, selectPinAddressDestination]);

  // ── 自訂補給品追蹤 ──
  // 記錄每個補給品上次觸發的時間（秒）或距離（公里）
  const supplyItemsTrackerRef = useRef<Record<string, CustomSupplyTracker>>({});
  // 追蹤器結構: { lastTriggerTime, lastTriggerDistance, triggered, dismissTimeoutId, repeatIntervalId }
  // 自訂補給品提醒狀態
  const [customSupplyAlerts, setCustomSupplyAlerts] = useState<
    Record<string, boolean>
  >({});
  const customSupplyAlertsRef = useRef<Record<string, boolean>>({});
  const [activeSupplyAlerts, setActiveSupplyAlerts] = useState<string[]>([]);
  // 手動能量／補水間隔：各自以時間與距離基準追蹤，確認後只重置對應規則。
  const intervalSupplyTrackerRef = useRef<SupplyIntervalTracker>({
    "energy-time": 0,
    "energy-distance": 0,
    "water-time": 0,
    "water-distance": 0,
  });
  const intervalSupplyAlertsRef = useRef<
    Partial<Record<SupplyIntervalKind, boolean>>
  >({});
  const [intervalSupplyAlerts, setIntervalSupplyAlerts] = useState<
    Partial<Record<SupplyIntervalKind, boolean>>
  >({});
  const intervalSupplyRepeatTimerRef = useRef<ReturnType<
    typeof setInterval
  > | null>(null);
  const intervalSnoozedUntilRef = useRef<
    Partial<Record<SupplyIntervalKind, number>>
  >({});
  const supplyAutoDismissTimersRef = useRef<
    Partial<Record<"calorie" | "water", ReturnType<typeof setTimeout>>>
  >({});

  // 清除重複提醒計時器
  const clearSupplyRepeatTimer = useCallback(() => {
    if (supplyRepeatTimerRef.current) {
      clearInterval(supplyRepeatTimerRef.current);
      supplyRepeatTimerRef.current = null;
    }
    pendingCalorieRef.current = false;
    pendingWaterRef.current = false;
    pendingSupplyPlansRef.current = {};
  }, []);
  const clearIntervalSupplyRepeatTimer = useCallback(() => {
    if (intervalSupplyRepeatTimerRef.current) {
      clearInterval(intervalSupplyRepeatTimerRef.current);
      intervalSupplyRepeatTimerRef.current = null;
    }
  }, []);
  const clearSupplyAutoDismissTimer = useCallback(
    (type?: "calorie" | "water") => {
      const types: ("calorie" | "water")[] = type
        ? [type]
        : ["calorie", "water"];
      types.forEach((kind) => {
        const timer = supplyAutoDismissTimersRef.current[kind];
        if (timer) clearTimeout(timer);
        delete supplyAutoDismissTimersRef.current[kind];
      });
    },
    [],
  );

  const previousSupplyReminderEnabledRef = useRef(
    settings.supplyReminderEnabled,
  );
  const clearAllActiveSupplyReminders = useCallback(() => {
    clearSupplyRepeatTimer();
    clearIntervalSupplyRepeatTimer();
    clearSupplyAutoDismissTimer();
    Object.values(supplyItemsTrackerRef.current).forEach((tracker) => {
      if (tracker.dismissTimeoutId) clearTimeout(tracker.dismissTimeoutId);
      if (tracker.repeatIntervalId) clearInterval(tracker.repeatIntervalId);
    });
    customSupplyAlertsRef.current = {};
    setCustomSupplyAlerts({});
    setActiveSupplyAlerts([]);
    intervalSupplyAlertsRef.current = {};
    setIntervalSupplyAlerts({});
    intervalSnoozedUntilRef.current = {};
    setCalorieAlert(false);
    setWaterAlert(false);
    setSupplyRecommendedMl(undefined);
    setSupplyRecommendation(undefined);
    syncSupplyCountdownRound(null);
    calorieReminderSentRef.current = false;
    waterReminderSentRef.current = false;
    void stopSpeech();
    try {
      alertPlayer.pause();
    } catch {
      // 音效播放失敗不影響騎乘，刻意忽略。
    }
    Vibration.cancel();
    void clearAllSupplyNotifications();
    void setBackgroundSupplyReminderEnabled(false);
  }, [
    alertPlayer,
    clearIntervalSupplyRepeatTimer,
    clearSupplyAutoDismissTimer,
    clearSupplyRepeatTimer,
    syncSupplyCountdownRound,
  ]);

  useEffect(
    () => () => clearSupplyAutoDismissTimer(),
    [clearSupplyAutoDismissTimer],
  );

  useEffect(() => {
    const wasEnabled = previousSupplyReminderEnabledRef.current;
    if (!settings.supplyReminderEnabled) {
      clearAllActiveSupplyReminders();
    } else if (!wasEnabled) {
      const elapsed = stateRef.current.elapsed;
      const distanceKm = stateRef.current.distance / 1000;
      intervalSupplyTrackerRef.current = {
        "energy-time": elapsed,
        "energy-distance": distanceKm,
        "water-time": elapsed,
        "water-distance": distanceKm,
      };
      intervalSnoozedUntilRef.current = {};
      supplyItemsTrackerRef.current = Object.fromEntries(
        settings.supplyItems
          .filter((item) => item.enabled)
          .map((item) => [
            item.id,
            {
              lastTriggerTime: elapsed,
              lastTriggerDistance: distanceKm,
              triggered: false,
              dismissTimeoutId: null,
              repeatIntervalId: null,
            },
          ]),
      );
      void setBackgroundSupplyReminderEnabled(true);
    }
    previousSupplyReminderEnabledRef.current = settings.supplyReminderEnabled;
  }, [
    clearAllActiveSupplyReminders,
    settings.supplyItems,
    settings.supplyReminderEnabled,
  ]);

  useEffect(() => {
    if (!mapRideActive) return;
    // 智慧通道開啟／切換即代表新的門檻週期：強度樣本視窗一併重新起算（R26），
    // 這樣「下一輪門檻」才不會混進上一個通道週期的舊樣本（與背景同步歸零一致）。
    if (smartEnergySupplyEnabled || smartWaterSupplyEnabled) {
      roundEffortRef.current = EMPTY_ROUND_EFFORT;
    }
    void updateBackgroundSmartSupplyChannels({
      energyEnabled: smartEnergySupplyEnabled,
      waterEnabled: smartWaterSupplyEnabled,
    });
  }, [mapRideActive, smartEnergySupplyEnabled, smartWaterSupplyEnabled]);

  useEffect(() => {
    if (!mapRideActive) return;
    void updateBackgroundRiderProfile({
      weightKg: settings.weight,
      heightCm: settings.height,
      ageYears: estimateAgeYears ?? 32,
      ftpW: estimateFtpW,
      bikeWeightKg: settings.bikeWeight ?? DEFAULT_ROAD_BIKE_MASS_KG,
      sweatRateCalibrationMultiplier: settings.sweatRateCalibrationMultiplier,
      energyServingCarbohydrateG: settings.energyServingCarbohydrateG,
      energyCarbohydrateHourlyLimitMode:
        settings.energyCarbohydrateHourlyLimitMode,
      energyCarbohydrateHourlyLimitG: settings.energyCarbohydrateHourlyLimitG,
    });
  }, [
    estimateAgeYears,
    estimateFtpW,
    mapRideActive,
    settings.bikeWeight,
    settings.energyCarbohydrateHourlyLimitG,
    settings.energyCarbohydrateHourlyLimitMode,
    settings.energyServingCarbohydrateG,
    settings.height,
    settings.sweatRateCalibrationMultiplier,
    settings.weight,
  ]);

  useEffect(() => {
    customSupplyAlertsRef.current = customSupplyAlerts;
  }, [customSupplyAlerts]);

  useEffect(
    () => () => {
      clearSupplyRepeatTimer();
      clearIntervalSupplyRepeatTimer();
    },
    [clearIntervalSupplyRepeatTimer, clearSupplyRepeatTimer],
  );

  const lastLocationRef = useRef<Location.LocationObject | null>(null);
  const lastAcceptedTrackPointRef = useRef<TrackQualityPoint | null>(null);
  const lastBgSyncTsRef = useRef<number>(0); // 背景軌跡去重：記錄上次同步的最大時間戳
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (
      state.status === "idle" &&
      state.sportType !== settings.defaultSportType
    ) {
      dispatch({
        type: "SET_SPORT_TYPE",
        sportType: settings.defaultSportType,
      });
    }
  }, [dispatch, settings.defaultSportType, state.sportType, state.status]);

  // 進度條動畫
  const calorieAnim = useRef(new Animated.Value(0)).current;
  const waterAnim = useRef(new Animated.Value(0)).current;
  /**
   * 進度條最近一次實際推送的值（量化後）。`useNativeDriver: false` 的
   * `Animated.View` 每次 `setValue` 都會重算樣式並重繪，而 30 分鐘倒數每秒只
   * 前進 0.055%，因此只有跨過 0.5% 一格才推送（R21 移除 `Animated.timing`
   * 的 JS 動畫重啟、R22 再加上量化推送）。
   */
  const lastCalorieAnimTargetRef = useRef(0);
  const lastWaterAnimTargetRef = useRef(0);

  const handleConfirmCustomSupply = useCallback(
    (id: string, type: "time" | "distance") => {
      customSupplyAlertsRef.current = {
        ...customSupplyAlertsRef.current,
        [id]: false,
      };
      setCustomSupplyAlerts(customSupplyAlertsRef.current);
      setActiveSupplyAlerts((prev) => prev.filter((alertId) => alertId !== id));
      const tracker = supplyItemsTrackerRef.current[id];
      if (tracker?.dismissTimeoutId) clearTimeout(tracker.dismissTimeoutId);
      if (tracker?.repeatIntervalId) clearInterval(tracker.repeatIntervalId);
      supplyItemsTrackerRef.current[id] = {
        lastTriggerTime:
          type === "time"
            ? state.elapsed
            : supplyItemsTrackerRef.current[id]?.lastTriggerTime || 0,
        lastTriggerDistance:
          type === "distance"
            ? state.distance / 1000
            : supplyItemsTrackerRef.current[id]?.lastTriggerDistance || 0,
        triggered: false,
        dismissTimeoutId: null,
        repeatIntervalId: null,
      };
      void clearAllSupplyNotifications();
      vibrateLight();
    },
    [state.elapsed, state.distance],
  );

  const handleConfirmIntervalSupply = useCallback(
    (kind: SupplyIntervalKind) => {
      const current = stateRef.current;
      if (kind.endsWith("-time"))
        intervalSupplyTrackerRef.current[kind] = current.elapsed;
      else intervalSupplyTrackerRef.current[kind] = current.distance / 1000;
      void acknowledgeBackgroundSupplyInterval(kind);

      const nextAlerts = { ...intervalSupplyAlertsRef.current, [kind]: false };
      intervalSupplyAlertsRef.current = nextAlerts;
      setIntervalSupplyAlerts(nextAlerts);
      if (!Object.values(nextAlerts).some(Boolean))
        clearIntervalSupplyRepeatTimer();
      void clearAllSupplyNotifications();
      if (settings.vibrationEnabled) vibrateSuccess();
    },
    [clearIntervalSupplyRepeatTimer, settings.vibrationEnabled],
  );

  const resolveConfirmedSupplyPlan = useCallback(
    (kind: "calorie" | "water"): SupplyPlan => {
      const current = stateRef.current;
      return (
        pendingSupplyPlansRef.current[kind] ??
        supplyRecommendation ??
        activeSupplyPlan ??
        createSupplyPlan({
          mode: settings.supplyCalculationMode,
          sportType: current.sportType,
          calorieThresholdKcal: settings.calorieThreshold,
          waterThresholdMl:
            settings.waterThreshold > 0
              ? settings.waterThreshold
              : DEFAULT_HYDRATION_THRESHOLD_ML,
          elapsedSec: current.elapsed,
          riderWeightKg: settings.weight,
          ftpW: estimateFtpW,
          intensityFactor:
            current.sportType === "cycling"
              ? Math.min(2, current.currentPower / Math.max(1, estimateFtpW))
              : 1,
          sweatRatePerHour: current.currentSweatRatePerHour,
          environmentLoad: 0,
          weatherAvailable: false,
          isFirstWaterCountdown: false,
          energyServingCarbohydrateG: settings.energyServingCarbohydrateG,
          energyCarbohydrateHourlyLimitMode:
            settings.energyCarbohydrateHourlyLimitMode,
          energyCarbohydrateHourlyLimitG:
            settings.energyCarbohydrateHourlyLimitG,
        })
      );
    },
    [activeSupplyPlan, estimateFtpW, settings, supplyRecommendation],
  );

  /**
   * 使用者按下「已補給／已補水」後，該類別必須重新累積到本輪門檻才會再次提醒。
   *
   * 門檻制（R25）下不再需要「抑制到某個未來時間點」：確認時會把該類別的本輪累計流失量歸零
   * （`CONSUME_CALORIES`／`CONSUME_WATER`）並以當下天氣與個人檔案重算門檻，因此確認後到
   * 再次達門檻之間不可能提前彈窗——參數只剩類別，不再有 dueAtMs。
   * 這裡另外把共用同一彈窗的間隔提醒從現在重新起算，等同「剛補給過一次」。
   */
  const suppressSupplyUntilNextRound = useCallback(
    (kind: "calorie" | "water") => {
      supplySnoozedUntilRef.current[kind] = 0;
      const intervalKinds: readonly SupplyIntervalKind[] =
        kind === "calorie"
          ? ["energy-time", "energy-distance"]
          : ["water-time", "water-distance"];
      intervalKinds.forEach((intervalKind) => {
        intervalSnoozedUntilRef.current[intervalKind] = 0;
        intervalSupplyTrackerRef.current[intervalKind] = intervalKind.endsWith(
          "time",
        )
          ? stateRef.current.elapsed
          : stateRef.current.distance / 1000;
      });
    },
    [],
  );

  /**
   * 以「最近一次 GPS 樣本的計畫輸入」＋「剛結束那一輪的騎乘強度」建立**下一輪**計畫。
   *
   * 門檻制（R26）：本輪門檻鎖定後不再變動，強度只能在輪邊界（按下已補給／已補水）影響下一輪門檻。
   * - 有足夠樣本（預設 ≥ 3 分鐘移動時間）→ 以本輪的平均坡度、平均速度與平均強度係數推導門檻。
   * - 樣本不足或尚未取得計畫輸入 → 回傳 null，呼叫端沿用原計畫（門檻維持天氣與個人檔案模型）。
   */
  const buildNextRoundSupplyPlan = useCallback(
    (roundEffort: RoundEffortSummary | null): SupplyPlan | null => {
      const baseInput = lastSupplyPlanInputRef.current;
      if (!baseInput) return null;
      return createSupplyPlan({
        ...baseInput,
        elapsedSec: stateRef.current.elapsed,
        isFirstWaterCountdown: false,
        // 回顧式：以剛結束那一輪的平均強度取代上一次取樣的瞬間值，
        // 避免在下坡滑行時按下確認、卻把下一輪門檻算成低負荷。
        intensityFactor: roundEffort
          ? Math.min(2, roundEffort.averageIntensityFactor)
          : baseInput.intensityFactor,
        gradePct: roundEffort ? roundEffort.averageGradePct : baseInput.gradePct,
        roundEffort,
      });
    },
    [],
  );

  const handleConfirmCalorieSupply = useCallback(() => {
    clearSupplyAutoDismissTimer("calorie");
    setCalorieAlert(false);
    const confirmedPlan = resolveConfirmedSupplyPlan("calorie");
    // 倒數制（R43）：強度只在輪邊界生效——先取「剛結束那一輪」的回顧摘要重算下一輪倒數，
    // 再開新的樣本視窗；本輪倒數在此之前完全沒有變動。
    const roundEffort = resolveRoundEffortSummary(roundEffortRef.current);
    if (smartEnergySupplyEnabled && supplyCountdownRoundRef.current) {
      // 下一輪倒數改以「當下天氣＋個人檔案＋上一輪騎乘強度」重算。
      const nextPlan = buildNextRoundSupplyPlan(roundEffort) ?? confirmedPlan;
      roundEffortRef.current = EMPTY_ROUND_EFFORT;
      const nextRound = restartSupplyCountdownRound(
        supplyCountdownRoundRef.current,
        "calorie",
        nextPlan,
        stateRef.current.elapsed,
      );
      syncSupplyCountdownRound(nextRound);
    }
    // 智慧與自訂模式都必須把本輪累計流失歸零，否則讀值會永遠停在「已達標」。
    dispatch({ type: "CONSUME_CALORIES" });
    suppressSupplyUntilNextRound("calorie");
    dispatch({
      type: "SUPPLY_CONFIRMED",
      confirmation: {
        type: "energy",
        timestamp: Date.now(),
        elapsedSec: stateRef.current.elapsed,
        recommendedEnergyKcal: confirmedPlan?.energyRecommendationKcal,
        recommendedCarbohydrateG: confirmedPlan?.carbohydrateRecommendationG,
        source: confirmedPlan?.source,
        reason: confirmedPlan?.reason,
      },
    });
    calorieAnim.setValue(0);
    lastCalorieAnimTargetRef.current = 0;
    calorieReminderSentRef.current = false;
    pendingCalorieRef.current = false;
    delete pendingSupplyPlansRef.current.calorie;
    const waterStillPending = pendingWaterRef.current || waterAlert;
    if (!waterStillPending) setSupplyRecommendation(undefined);
    void acknowledgeBackgroundSupplyReminder("calorie");
    void clearAllSupplyNotifications();
    if (settings.vibrationEnabled) vibrateSuccess();
    if (!waterStillPending) clearSupplyRepeatTimer();
  }, [
    calorieAnim,
    clearSupplyAutoDismissTimer,
    clearSupplyRepeatTimer,
    dispatch,
    resolveConfirmedSupplyPlan,
    buildNextRoundSupplyPlan,
    settings.vibrationEnabled,
    smartEnergySupplyEnabled,
    suppressSupplyUntilNextRound,
    syncSupplyCountdownRound,
    waterAlert,
  ]);

  const refreshSmartWaterRound = useCallback(
    async (
      confirmedPlan: SupplyPlan,
      previousWaterDurationSec?: number,
      roundEffort: RoundEffortSummary | null = null,
    ) => {
      const location = lastLocationRef.current;
      const currentHydrationThresholdMl =
        settings.waterThreshold > 0
          ? settings.waterThreshold
          : DEFAULT_HYDRATION_THRESHOLD_ML;
      const sensorPromise = Promise.resolve<HydrationSensorSnapshot>({
        elapsedSec: stateRef.current.elapsed,
        powerW: stateRef.current.currentPower,
        speedKmh: stateRef.current.currentSpeed,
        sweatRatePerHour: stateRef.current.currentSweatRatePerHour,
        headingDeg: headingRef.current,
      });
      const weatherPromise = location
        ? fetchWeather(location.coords.latitude, location.coords.longitude)
        : Promise.resolve(weatherRef.current);
      const input = await awaitHydrationInputs({
        weatherPromise,
        sensorPromise,
      });
      const round = supplyCountdownRoundRef.current;
      if (!round) return;

      if (input.status !== "complete") {
        setSupplyRecommendation({
          ...confirmedPlan,
          // 資料逾時或不完整時沿用上一輪的水分倒數長度。
          waterCountdownSec:
            previousWaterDurationSec ?? confirmedPlan.waterCountdownSec,
          reason: `${confirmedPlan.reason}；資料逾時或不完整，將於下一輪沿用前一輪水分倒數。`,
        });
        return;
      }

      const { weather: nextWeather, sensors } = input;
      setWeather(nextWeather);
      weatherRef.current = nextWeather;
      const headwindMs =
        typeof sensors.headingDeg === "number"
          ? getHeadwindMs(
              sensors.headingDeg,
              nextWeather.windDirection,
              nextWeather.windSpeed,
            )
          : 0;
      const sweat = calculateSweatLoss({
        weightKg: settings.weight,
        heightCm: settings.height,
        powerW: sensors.powerW,
        speedKmh: sensors.speedKmh,
        ascentPerInterval: 0,
        gradePct: currentGrade,
        intervalSec: 60,
        temperatureC: nextWeather.temperature,
        humidityPct: nextWeather.humidity,
        weatherCode: nextWeather.weatherCode,
        isDaylight: new Date().getHours() >= 6 && new Date().getHours() < 18,
        ftpW: estimateFtpW,
        headwindMs,
        precipitationProb: nextWeather.precipitationProb,
        ageYears: estimateAgeYears ?? 32,
        calibrationMultiplier: settings.sweatRateCalibrationMultiplier,
        environmentSource: "live-weather",
      });
      const nextPlan = createSupplyPlan({
        mode: settings.supplyCalculationMode,
        sportType: stateRef.current.sportType,
        calorieThresholdKcal: settings.calorieThreshold,
        waterThresholdMl: currentHydrationThresholdMl,
        elapsedSec: sensors.elapsedSec,
        riderWeightKg: settings.weight,
        ftpW: estimateFtpW,
        intensityFactor:
          typeof roundEffort?.averageIntensityFactor === "number"
            ? Math.min(2, roundEffort.averageIntensityFactor)
            : stateRef.current.sportType === "cycling"
              ? Math.min(2, sensors.powerW / Math.max(1, estimateFtpW))
              : 1,
        sweatRatePerHour: sweat.sweatRatePerHour || sensors.sweatRatePerHour,
        environmentLoad: sweat.environmentLoad,
        weatherAvailable: true,
        temperatureC: nextWeather.temperature,
        humidityPct: nextWeather.humidity,
        weatherCode: nextWeather.weatherCode,
        gradePct: roundEffort?.averageGradePct ?? currentGrade,
        isFirstWaterCountdown: false,
        roundEffort,
        energyServingCarbohydrateG: settings.energyServingCarbohydrateG,
        energyCarbohydrateHourlyLimitMode:
          settings.energyCarbohydrateHourlyLimitMode,
        energyCarbohydrateHourlyLimitG: settings.energyCarbohydrateHourlyLimitG,
      });
      setActiveSupplyPlan(nextPlan);
      setSupplyRecommendation(nextPlan);
      // 以剛取得的天氣與感測資料重算本輪水分倒數（這就是「每輪重算」）。
      const refreshedRound = restartSupplyCountdownRound(
        round,
        "water",
        nextPlan,
        stateRef.current.elapsed,
      );
      syncSupplyCountdownRound(refreshedRound);
      suppressSupplyUntilNextRound("water");
    },
    [
      currentGrade,
      estimateAgeYears,
      estimateFtpW,
      settings,
      suppressSupplyUntilNextRound,
      syncSupplyCountdownRound,
    ],
  );

  const handleConfirmWaterSupply = useCallback(() => {
    clearSupplyAutoDismissTimer("water");
    setWaterAlert(false);
    setSupplyRecommendedMl(undefined);
    const confirmedPlan = resolveConfirmedSupplyPlan("water");
    if (smartWaterSupplyEnabled && supplyCountdownRoundRef.current) {
      const previousWaterDurationSec =
        supplyCountdownRoundRef.current.waterDurationSec;
      const weather = weatherRef.current;
      const current = stateRef.current;
      // 倒數制（R43）：強度只在輪邊界生效——先取「剛結束那一輪」的回顧摘要，再去重算下一輪倒數。
      const roundEffort = resolveRoundEffortSummary(roundEffortRef.current);
      const nextPlan = createSupplyPlan({
        mode: settings.supplyCalculationMode,
        sportType: current.sportType,
        calorieThresholdKcal: settings.calorieThreshold,
        waterThresholdMl:
          settings.waterThreshold > 0
            ? settings.waterThreshold
            : DEFAULT_HYDRATION_THRESHOLD_ML,
        elapsedSec: current.elapsed,
        riderWeightKg: settings.weight,
        ftpW: estimateFtpW,
        intensityFactor:
          typeof roundEffort?.averageIntensityFactor === "number"
            ? Math.min(2, roundEffort.averageIntensityFactor)
            : current.sportType === "cycling"
              ? Math.min(2, current.currentPower / Math.max(1, estimateFtpW))
              : 1,
        sweatRatePerHour: current.currentSweatRatePerHour,
        environmentLoad: 0,
        weatherAvailable: Boolean(weather),
        temperatureC: weather?.temperature,
        humidityPct: weather?.humidity,
        weatherCode: weather?.weatherCode,
        gradePct: roundEffort?.averageGradePct ?? currentGrade,
        isFirstWaterCountdown: false,
        roundEffort,
        energyServingCarbohydrateG: settings.energyServingCarbohydrateG,
        energyCarbohydrateHourlyLimitMode:
          settings.energyCarbohydrateHourlyLimitMode,
        energyCarbohydrateHourlyLimitG: settings.energyCarbohydrateHourlyLimitG,
      });
      // 新的一輪從現在開始累積強度樣本（倒數已用剛結束那一輪的強度鎖定）。
      roundEffortRef.current = EMPTY_ROUND_EFFORT;
      const nextRound = restartSupplyCountdownRound(
        supplyCountdownRoundRef.current,
        "water",
        nextPlan,
        stateRef.current.elapsed,
      );
      syncSupplyCountdownRound(nextRound);
      suppressSupplyUntilNextRound("water");
      // 取得即時天氣與感測資料後再重算一次倒數（沿用同一份上一輪強度摘要）。
      void refreshSmartWaterRound(
        confirmedPlan,
        previousWaterDurationSec,
        roundEffort,
      );
    }
    // 智慧與自訂模式都必須把本輪累計流失歸零，否則讀值會永遠停在「已達標」。
    dispatch({ type: "CONSUME_WATER" });
    dispatch({
      type: "SUPPLY_CONFIRMED",
      confirmation: {
        type: "water",
        timestamp: Date.now(),
        elapsedSec: stateRef.current.elapsed,
        recommendedWaterMl:
          confirmedPlan?.waterRecommendationMl ?? supplyRecommendedMl,
        source: confirmedPlan?.source,
        reason: confirmedPlan?.reason,
      },
    });
    waterAnim.setValue(0);
    lastWaterAnimTargetRef.current = 0;
    waterReminderSentRef.current = false;
    pendingWaterRef.current = false;
    delete pendingSupplyPlansRef.current.water;
    const calorieStillPending = pendingCalorieRef.current || calorieAlert;
    if (!calorieStillPending) setSupplyRecommendation(undefined);
    void acknowledgeBackgroundSupplyReminder("water");
    void clearAllSupplyNotifications();
    if (settings.vibrationEnabled) vibrateSuccess();
    if (!calorieStillPending) clearSupplyRepeatTimer();
  }, [
    calorieAlert,
    clearSupplyAutoDismissTimer,
    clearSupplyRepeatTimer,
    currentGrade,
    dispatch,
    estimateFtpW,
    refreshSmartWaterRound,
    resolveConfirmedSupplyPlan,
    settings.calorieThreshold,
    settings.energyCarbohydrateHourlyLimitG,
    settings.energyCarbohydrateHourlyLimitMode,
    settings.energyServingCarbohydrateG,
    settings.supplyCalculationMode,
    settings.vibrationEnabled,
    settings.waterThreshold,
    settings.weight,
    smartWaterSupplyEnabled,
    supplyRecommendedMl,
    suppressSupplyUntilNextRound,
    syncSupplyCountdownRound,
    waterAnim,
  ]);

  const handleSnoozeSupply = useCallback(
    (
      kind: SupplyNotificationKind,
      customItemId?: string,
      notificationsAlreadyCleared = false,
    ) => {
      if (
        (kind === "calorie" && smartEnergySupplyEnabled) ||
        (kind === "water" && smartWaterSupplyEnabled)
      )
        return;
      const until = Date.now() + 5 * 60 * 1000;
      if (kind === "calorie" || kind === "water") {
        clearSupplyAutoDismissTimer(kind);
        supplySnoozedUntilRef.current[kind] = until;
        if (kind === "calorie") setCalorieAlert(false);
        else setWaterAlert(false);
        if (supplyRepeatTimerRef.current) {
          clearInterval(supplyRepeatTimerRef.current);
          supplyRepeatTimerRef.current = null;
        }
      } else if (kind === "custom-energy" || kind === "custom-water") {
        if (customItemId) {
          customSupplyAlertsRef.current = {
            ...customSupplyAlertsRef.current,
            [customItemId]: false,
          };
          setCustomSupplyAlerts(customSupplyAlertsRef.current);
          setActiveSupplyAlerts((current) =>
            current.filter((id) => id !== customItemId),
          );
          const tracker = supplyItemsTrackerRef.current[customItemId];
          if (tracker?.repeatIntervalId)
            clearInterval(tracker.repeatIntervalId);
        }
      } else {
        const intervalKind = kind.replace(
          "interval-",
          "",
        ) as SupplyIntervalKind;
        intervalSnoozedUntilRef.current[intervalKind] = until;
        const nextAlerts = {
          ...intervalSupplyAlertsRef.current,
          [intervalKind]: false,
        };
        intervalSupplyAlertsRef.current = nextAlerts;
        setIntervalSupplyAlerts(nextAlerts);
        clearIntervalSupplyRepeatTimer();
      }
      if (notificationsAlreadyCleared) {
        void scheduleSupplySnooze(kind);
      } else {
        void clearAllSupplyNotifications().finally(() => {
          void scheduleSupplySnooze(kind);
        });
      }
    },
    [
      clearIntervalSupplyRepeatTimer,
      clearSupplyAutoDismissTimer,
      smartEnergySupplyEnabled,
      smartWaterSupplyEnabled,
    ],
  );

  const processSupplyNotificationAction = useCallback(
    (action: SupplyNotificationAction) => {
      if (!settings.supplyReminderEnabled) return;
      if (action.action === "open") {
        // 使用者點擊通知時只回復待確認 UI；不得視為已補給、稍後提醒或重新開始倒數。
        setTouchGuardEnabled(false);
        if (action.kind === "calorie") {
          calorieReminderSentRef.current = true;
          pendingCalorieRef.current = true;
          setCalorieAlert(true);
          return;
        }
        if (action.kind === "water") {
          waterReminderSentRef.current = true;
          pendingWaterRef.current = true;
          setWaterAlert(true);
          return;
        }
        if (action.kind === "custom-energy" || action.kind === "custom-water") {
          const item = settings.supplyItems.find(
            (candidate) => candidate.id === action.customItemId,
          );
          if (!item) return;
          customSupplyAlertsRef.current = {
            ...customSupplyAlertsRef.current,
            [item.id]: true,
          };
          setCustomSupplyAlerts(customSupplyAlertsRef.current);
          setActiveSupplyAlerts((current) =>
            current.includes(item.id) ? current : [...current, item.id],
          );
          return;
        }
        const intervalKind = action.kind.replace(
          "interval-",
          "",
        ) as SupplyIntervalKind;
        const nextAlerts = {
          ...intervalSupplyAlertsRef.current,
          [intervalKind]: true,
        };
        intervalSupplyAlertsRef.current = nextAlerts;
        setIntervalSupplyAlerts(nextAlerts);
        return;
      }
      if (action.action === "snooze") {
        handleSnoozeSupply(action.kind, action.customItemId);
        return;
      }
      if (action.kind === "calorie") {
        backgroundNotificationConfirmationUntilRef.current.calorie =
          Date.now() + 15_000;
        handleConfirmCalorieSupply();
      } else if (action.kind === "water") {
        backgroundNotificationConfirmationUntilRef.current.water =
          Date.now() + 15_000;
        handleConfirmWaterSupply();
      } else if (
        action.kind === "custom-energy" ||
        action.kind === "custom-water"
      ) {
        const item = settings.supplyItems.find(
          (candidate) => candidate.id === action.customItemId,
        );
        if (item) handleConfirmCustomSupply(item.id, item.triggerType);
      } else
        handleConfirmIntervalSupply(
          action.kind.replace("interval-", "") as SupplyIntervalKind,
        );
    },
    [
      handleConfirmCalorieSupply,
      handleConfirmCustomSupply,
      handleConfirmIntervalSupply,
      handleConfirmWaterSupply,
      handleSnoozeSupply,
      settings.supplyItems,
      settings.supplyReminderEnabled,
    ],
  );

  useEffect(() => {
    const processQueuedActions = async () => {
      const actions = await consumeSupplyNotificationActions();
      actions.forEach(processSupplyNotificationAction);
    };
    void processQueuedActions();
    return subscribeToSupplyNotificationActions(() => {
      void processQueuedActions();
    });
  }, [processSupplyNotificationAction]);

  const sortedActiveAlerts = useMemo(() => {
    return [...activeSupplyAlerts].sort((a, b) => {
      const indexA = settings.supplyItems.findIndex((item) => item.id === a);
      const indexB = settings.supplyItems.findIndex((item) => item.id === b);
      return indexA - indexB;
    });
  }, [activeSupplyAlerts, settings.supplyItems]);

  // 精簡導航模式
  const [simplifiedNavVisible, setSimplifiedNavVisible] = useState(false);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastInteractionRef = useRef<number>(Date.now());

  const isRiding = state.status === "active";
  const isPaused = state.status === "paused";
  const isActive = isRiding || isPaused;

  useEffect(() => {
    const requestedAt = rideStartCommitRequestedAtRef.current;
    if (state.status !== "active" || requestedAt === null) return;
    console.timeEnd("StartRide_ReactCommit");
    rideStartCommitRequestedAtRef.current = null;
  }, [state.status]);

  useEffect(() => {
    if (state.status !== "active") return;
    const pendingInitialization = pendingRideStartInitializationRef.current;
    if (!pendingInitialization) return;
    pendingRideStartInitializationRef.current = null;
    const task = InteractionManager.runAfterInteractions(() => {
      void pendingInitialization().catch((error: unknown) => {
        reportRecoverableIssue("[MapScreen] 騎乘延遲初始化失敗", error);
      });
    });
    return () => task.cancel();
  }, [state.status]);
  const touchGuardHoldLabel =
    settings.touchGuardUnlockHoldMs >= 1000
      ? `${(settings.touchGuardUnlockHoldMs / 1000).toFixed(settings.touchGuardUnlockHoldMs % 1000 === 0 ? 0 : 1)} 秒`
      : `${settings.touchGuardUnlockHoldMs} 毫秒`;

  useEffect(() => {
    touchGuardHintOpacity.stopAnimation();
    touchGuardHintOpacity.setValue(0);
    if (!touchGuardEnabled || !isActive) return;

    const animation = Animated.sequence([
      Animated.timing(touchGuardHintOpacity, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
      }),
      Animated.delay(1400),
      Animated.timing(touchGuardHintOpacity, {
        toValue: 0,
        duration: 260,
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [isActive, touchGuardEnabled, touchGuardHintOpacity]);

  const resetTouchGuardHoldProgress = useCallback(() => {
    if (touchGuardHoldTimerRef.current) {
      clearInterval(touchGuardHoldTimerRef.current);
      touchGuardHoldTimerRef.current = null;
    }
    if (touchGuardHoldSafetyTimerRef.current) {
      clearTimeout(touchGuardHoldSafetyTimerRef.current);
      touchGuardHoldSafetyTimerRef.current = null;
    }
    touchGuardPointerActiveRef.current = false;
    touchGuardPointerIdRef.current = null;
    touchGuardHoldStartedAtRef.current = null;
    setTouchGuardHoldProgress(0);
  }, []);

  useEffect(() => {
    if (!isAppForeground) resetTouchGuardHoldProgress();
  }, [isAppForeground, resetTouchGuardHoldProgress]);

  const scheduleTouchGuardRelock = useCallback(() => {
    if (touchGuardRelockTimerRef.current) {
      clearTimeout(touchGuardRelockTimerRef.current);
      touchGuardRelockTimerRef.current = null;
    }
    if (!shouldScheduleTouchGuardRelock(settings.touchGuardEnabled, isActive))
      return;
    // 閒置重鎖：以「最後一次觸控」為基準計算剩餘等待時間，操作中不會倒數歸零。
    const delayMs = nextTouchGuardRelockDelayMs({
      nowMs: Date.now(),
      lastUserInteractionAtMs: touchGuardLastInteractionAtRef.current,
      relockAfterMs: settings.touchGuardAutoRelockSec * 1000,
    });
    touchGuardRelockTimerRef.current = setTimeout(() => {
      setTouchGuardEnabled(true);
      touchGuardRelockTimerRef.current = null;
    }, delayMs);
  }, [isActive, settings.touchGuardAutoRelockSec, settings.touchGuardEnabled]);

  /**
   * 記錄一次使用者互動（觸控、地圖拖曳、解鎖長按、開始騎乘）。
   * 防誤觸鎖解鎖後不採固定秒數重鎖：只要使用者仍持續操作就重置閒置計時，
   * 只有連續未操作超過 `touchGuardAutoRelockSec` 才會再次上鎖。
   */
  const noteTouchGuardInteraction = useCallback(() => {
    // 觸控時間一律更新並重排計時器：鎖定中排定的計時器到期只會重設相同的鎖定狀態
    // （no-op），因此這裡不可讀取畫面鎖定 state，否則「上鎖 → callback 重建 →
    // 初次鎖定 effect 重跑 → 立即解鎖」會讓防誤觸鎖永遠鎖不上。
    touchGuardLastInteractionAtRef.current = Date.now();
    scheduleTouchGuardRelock();
  }, [scheduleTouchGuardRelock]);

  useEffect(() => {
    if (touchGuardInitialLockTimerRef.current) {
      clearTimeout(touchGuardInitialLockTimerRef.current);
      touchGuardInitialLockTimerRef.current = null;
    }
    if (touchGuardRelockTimerRef.current) {
      clearTimeout(touchGuardRelockTimerRef.current);
      touchGuardRelockTimerRef.current = null;
    }
    resetTouchGuardHoldProgress();
    if (!isActive || !settings.touchGuardEnabled) {
      setTouchGuardEnabled(false);
      return;
    }

    // 開始騎乘視為一次互動：初次上鎖同樣走閒置基準，之後使用者的每次觸控
    // （noteTouchGuardInteraction）都會延後初次上鎖的時間點。
    setTouchGuardEnabled(false);
    noteTouchGuardInteraction();
  }, [
    isActive,
    resetTouchGuardHoldProgress,
    noteTouchGuardInteraction,
    settings.touchGuardEnabled,
  ]);

  const beginTouchGuardHoldProgress = useCallback((event: GestureResponderEvent) => {
    const nativeEvent = event.nativeEvent;
    const pointerIdentifier = Number(
      nativeEvent.identifier ?? nativeEvent.changedTouches?.[0]?.identifier,
    );
    // 事件可能沒有 `touches`（新架構只帶 `changedTouches`），交由純函式解析，避免把
    // 一次真實按下誤判為「0 個觸控點」而使長按進度永遠無法開始（防誤觸鎖解不開）。
    const activeTouchCount = resolveTouchGuardTouchCount(nativeEvent);
    if (
      !canStartTouchGuardHold({
        isLocked: touchGuardEnabled,
        isRideActive: isActive,
        activeTouchCount,
        pointerIdentifier: Number.isFinite(pointerIdentifier)
          ? pointerIdentifier
          : null,
      })
    ) {
      resetTouchGuardHoldProgress();
      return;
    }
    if (touchGuardPointerActiveRef.current) return;
    resetTouchGuardHoldProgress();
    touchGuardPointerActiveRef.current = true;
    touchGuardPointerIdRef.current = pointerIdentifier;
    touchGuardHoldStartedAtRef.current = Date.now();
    setTouchGuardHoldProgress(0.001);
    touchGuardHoldTimerRef.current = setInterval(() => {
      const startedAt = touchGuardHoldStartedAtRef.current;
      if (!startedAt || !touchGuardPointerActiveRef.current) {
        resetTouchGuardHoldProgress();
        return;
      }
      const progress = Math.min(
        1,
        (Date.now() - startedAt) / settings.touchGuardUnlockHoldMs,
      );
      setTouchGuardHoldProgress(progress);
    }, 33);
    // 原生 pointer-cancel 漏失時仍會清除進度，避免 UI 停在 100%「長按中」。
    touchGuardHoldSafetyTimerRef.current = setTimeout(
      resetTouchGuardHoldProgress,
      // 原生 pointer-cancel 漏失時仍會清除進度，避免 UI 停在 100%「長按中」。
      // 但必須留出主執行緒繁忙（地圖重繪）時長按事件延遲抵達的空間，否則合法的
      // 長按會在事件送出前就被判定失效。
      settings.touchGuardUnlockHoldMs + 1_500,
    );
  }, [
    isActive,
    resetTouchGuardHoldProgress,
    settings.touchGuardUnlockHoldMs,
    touchGuardEnabled,
  ]);

  const showTouchGuardUnlockSuccessFeedback = useCallback(() => {
    touchGuardUnlockSuccessOpacity.stopAnimation();
    touchGuardUnlockSuccessScale.stopAnimation();
    touchGuardUnlockSuccessOpacity.setValue(0);
    touchGuardUnlockSuccessScale.setValue(0.82);
    setShowTouchGuardUnlockSuccess(true);
    Animated.sequence([
      Animated.parallel([
        Animated.timing(touchGuardUnlockSuccessOpacity, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(touchGuardUnlockSuccessScale, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(420),
      Animated.parallel([
        Animated.timing(touchGuardUnlockSuccessOpacity, {
          toValue: 0,
          duration: 260,
          useNativeDriver: true,
        }),
        Animated.timing(touchGuardUnlockSuccessScale, {
          toValue: 1.08,
          duration: 260,
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => setShowTouchGuardUnlockSuccess(false));
  }, [touchGuardUnlockSuccessOpacity, touchGuardUnlockSuccessScale]);

  const completeTouchGuardUnlock = useCallback(
    (event?: GestureResponderEvent) => {
      // 原生 `onLongPress` 必須等滿 `delayLongPress`（＝`touchGuardUnlockHoldMs`）才會
      // 送出，事件本身就是「按住時間足夠」的證據。若長按進度追蹤因事件缺少 `touches`
      // 或主執行緒繁忙而未啟動，仍必須允許解鎖，否則防誤觸鎖會完全無法解除。
      const nativeLongPressProven =
        event !== undefined && isSingleTouchLongPressEvent(event.nativeEvent);
      const trackedHoldCompleted = hasCompletedTouchGuardHold({
        pointerActive: touchGuardPointerActiveRef.current,
        pointerIdentifier: touchGuardPointerIdRef.current,
        startedAtMs: touchGuardHoldStartedAtRef.current,
        nowMs: Date.now(),
        requiredHoldMs: settings.touchGuardUnlockHoldMs,
      });
      if (!trackedHoldCompleted && !nativeLongPressProven) {
        resetTouchGuardHoldProgress();
        return;
      }
      resetTouchGuardHoldProgress();
      if (settings.vibrationEnabled) vibrateLight();
      showTouchGuardUnlockSuccessFeedback();
      setTouchGuardEnabled(false);
      // 長按解鎖本身是一次互動：以解鎖瞬間為閒置基準重新計時，避免沿用上鎖前的
      // 舊互動時間讓剩餘延遲為 0（解鎖後立即又被鎖上）。
      noteTouchGuardInteraction();
    },
    [
      noteTouchGuardInteraction,
      settings.vibrationEnabled,
      showTouchGuardUnlockSuccessFeedback,
      settings.touchGuardUnlockHoldMs,
      resetTouchGuardHoldProgress,
    ],
  );

  useEffect(
    () => () => {
      resetTouchGuardHoldProgress();
      if (touchGuardInitialLockTimerRef.current)
        clearTimeout(touchGuardInitialLockTimerRef.current);
      if (touchGuardRelockTimerRef.current)
        clearTimeout(touchGuardRelockTimerRef.current);
      touchGuardUnlockSuccessOpacity.stopAnimation();
      touchGuardUnlockSuccessScale.stopAnimation();
    },
    [
      resetTouchGuardHoldProgress,
      touchGuardUnlockSuccessOpacity,
      touchGuardUnlockSuccessScale,
    ],
  );

  useEffect(() => {
    const manager = powerSavingManagerRef.current;
    if (isActive) manager.start();
    else manager.stop();
    return () => manager.stop();
  }, [isActive]);

  useEffect(() => {
    const shouldUseImmersiveMode = isActive && isAppForeground;
    void setRideImmersiveMode(shouldUseImmersiveMode);
    return () => {
      void setRideImmersiveMode(false);
    };
  }, [isActive, isAppForeground]);

  const hasPendingSupplyModal =
    settings.supplyReminderEnabled &&
    (calorieAlert ||
      waterAlert ||
      activeSupplyAlerts.length > 0 ||
      Object.values(intervalSupplyAlerts).some(Boolean));

  useEffect(() => {
    const manager = powerSavingManagerRef.current;
    const holdKey = "supply-confirmation-modal";
    if (hasPendingSupplyModal) {
      // 補給彈窗等待確認期間，保持正常亮度且不啟動調暗倒數。
      void manager.holdBrightness(holdKey);
    } else {
      // 能量、補水、手動與自訂提醒均已確認／關閉後才恢復調暗計時。
      manager.releaseBrightnessHold(holdKey);
    }
    return () => manager.releaseBrightnessHold(holdKey);
  }, [hasPendingSupplyModal]);

  const hydrationThresholdMl =
    settings.waterThreshold > 0
      ? settings.waterThreshold
      : DEFAULT_HYDRATION_THRESHOLD_ML;
  const fallbackSupplyPlan = useMemo(
    () =>
      createSupplyPlan({
        mode: settings.supplyCalculationMode,
        sportType: state.sportType,
        calorieThresholdKcal: settings.calorieThreshold,
        waterThresholdMl: hydrationThresholdMl,
        elapsedSec: state.elapsed,
        riderWeightKg: settings.weight,
        ftpW: estimateFtpW,
        intensityFactor:
          state.currentPower > 0
            ? Math.min(2, state.currentPower / Math.max(1, estimateFtpW))
            : 0.65,
        sweatRatePerHour: state.currentSweatRatePerHour || 550,
        environmentLoad: Math.min(
          1,
          Math.max(0, ((state.currentSweatRatePerHour || 550) - 550) / 1_000),
        ),
        weatherAvailable: false,
        energyServingCarbohydrateG: settings.energyServingCarbohydrateG,
        energyCarbohydrateHourlyLimitMode:
          settings.energyCarbohydrateHourlyLimitMode,
        energyCarbohydrateHourlyLimitG: settings.energyCarbohydrateHourlyLimitG,
      }),
    [
      estimateFtpW,
      hydrationThresholdMl,
      settings.calorieThreshold,
      settings.energyCarbohydrateHourlyLimitG,
      settings.energyCarbohydrateHourlyLimitMode,
      settings.energyServingCarbohydrateG,
      settings.supplyCalculationMode,
      settings.weight,
      state.currentPower,
      state.currentSweatRatePerHour,
      state.elapsed,
      state.sportType,
    ],
  );
  const dashboardSupplyPlan = activeSupplyPlan ?? fallbackSupplyPlan;

  // ─── 底部面板滑桿 ─────────────────────────────────────────────────────────────
  const [panelExpanded, setPanelExpanded] = useState(false);
  const [sportPickerVisible, setSportPickerVisible] = useState(false);
  const [sportPickerQuery, setSportPickerQuery] = useState("");
  // ── 儀表板欄位排序：依 normalModeFieldOrder 排序，只顯示已啟用的欄位 ──
  const orderedEnabledFields = useMemo(() => {
    const f = settings.normalModeFields;
    const order: NormalFieldKey[] =
      settings.normalModeFieldOrder ?? DEFAULT_FIELD_ORDER;
    return order.filter((key) => f?.[key] ?? false);
  }, [settings.normalModeFields, settings.normalModeFieldOrder]);

  // 前6格顯示在收縮面板，第7格以上移至展開區
  const DASH_PANEL_MAX = 6;
  const dashPanelFields = useMemo(
    () => orderedEnabledFields.slice(0, DASH_PANEL_MAX),
    [orderedEnabledFields],
  );
  const dashOverflowFields = useMemo(
    () => orderedEnabledFields.slice(DASH_PANEL_MAX),
    [orderedEnabledFields],
  );
  const dashboardSummaryKeys = useMemo(
    () => buildNavigationDashboardSummaryKeys(dashPanelFields),
    [dashPanelFields],
  );
  const dashFieldCount = dashPanelFields.length;

  // 200% 字體時改為兩欄，並預留多行標籤與數值的高度，避免截斷。
  const cellHeight = fontScale >= 1.6 ? 106 : fontScale >= 1.3 ? 86 : 60;
  const headerHeight = fontScale >= 1.6 ? 112 : fontScale >= 1.3 ? 96 : 80;
  const controlHeight = fontScale >= 1.6 ? 84 : 64;
  const dashRows = Math.ceil(dashFieldCount / dashboardColumnCount) || 1;
  const dashGridH = dashRows * cellHeight;
  const collapsedPanelLimit = Math.round(
    SCREEN_H * (fontScale >= 1.6 ? 0.54 : fontScale >= 1.3 ? 0.44 : 1 / 3),
  );
  const expandedPanelHeight = Math.round(
    SCREEN_H * (fontScale >= 1.6 ? 0.82 : fontScale >= 1.3 ? 0.72 : 0.62),
  );
  const dynamicCollapsedH = Math.min(
    headerHeight + dashGridH + controlHeight,
    collapsedPanelLimit,
  );
  routePaddingBottomRef.current = dynamicCollapsedH;
  const sportPickerOptions = useMemo(() => {
    const query = sportPickerQuery.trim().toLowerCase();
    return (Object.keys(SPORT_META) as SportType[]).filter((type) => {
      const meta = SPORT_META[type];
      return (
        !query ||
        meta.label.toLowerCase().includes(query) ||
        type.includes(query)
      );
    });
  }, [sportPickerQuery]);

  const panelAnim = useRef(new Animated.Value(dynamicCollapsedH)).current;
  const prevCollapsedH = useRef(dynamicCollapsedH);

  // 當欄位數變化時，若面板未展開則更新動畫值
  useEffect(() => {
    if (!panelExpanded && dynamicCollapsedH !== prevCollapsedH.current) {
      prevCollapsedH.current = dynamicCollapsedH;
      Animated.timing(panelAnim, {
        toValue: dynamicCollapsedH,
        duration: 200,
        useNativeDriver: false,
      }).start();
    }
  }, [dynamicCollapsedH, panelExpanded, panelAnim]);

  const togglePanel = useCallback(
    (expand: boolean) => {
      setPanelExpanded(expand);
      Animated.timing(panelAnim, {
        toValue: expand ? expandedPanelHeight : dynamicCollapsedH,
        duration: 280,
        useNativeDriver: false,
      }).start();
    },
    [panelAnim, dynamicCollapsedH, expandedPanelHeight],
  );

  // 面板手勢（整個面板區域可上拉/下滑）
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gs) => Math.abs(gs.dy) > 5,
      onPanResponderRelease: (_, gs) => {
        if (gs.dy < -30) togglePanel(true);
        else if (gs.dy > 30) togglePanel(false);
      },
    }),
  ).current;

  // ─── 天氣更新 ────────────────────────────────────────────────────────────────
  const updateWeather = useCallback(async (lat: number, lon: number) => {
    const w = await fetchWeather(lat, lon);
    if (w) {
      lastWeatherFetchRef.current = { lat, lon };
      setWeather(w);
      weatherRef.current = w;
      windDataRef.current = {
        speed: w.windSpeed / 3.6,
        direction: w.windDirection,
      };
      airDensityRef.current = calcAirDensity(w.temperature, w.humidity);
      setRelativeWindInfo(
        getRelativeWindInfo(headingRef.current, w.windDirection, w.windSpeed),
      );
      void updateBackgroundEnvironment({
        temperatureC: w.temperature,
        humidityPct: w.humidity,
        windSpeedKmh: w.windSpeed,
        windDirection: w.windDirection,
        weatherCode: w.weatherCode,
        precipitationProb: w.precipitationProb,
      });
    }
  }, []);

  const resolveInitialWeather = useCallback(
    async (
      latitude: number,
      longitude: number,
    ): Promise<WeatherData | null> => {
      if (weatherRef.current) return weatherRef.current;
      const weatherWithinStartBudget = await Promise.race<WeatherData | null>([
        fetchWeather(latitude, longitude),
        // 首輪倒數只建立一次；稍微延長預取時限，優先讓已啟動的暖熱／高濕天氣資料參與首次計算。
        new Promise((resolve) => setTimeout(() => resolve(null), 1_500)),
      ]);
      if (!weatherWithinStartBudget) return null;
      setWeather(weatherWithinStartBudget);
      weatherRef.current = weatherWithinStartBudget;
      windDataRef.current = {
        speed: weatherWithinStartBudget.windSpeed / 3.6,
        direction: weatherWithinStartBudget.windDirection,
      };
      airDensityRef.current = calcAirDensity(
        weatherWithinStartBudget.temperature,
        weatherWithinStartBudget.humidity,
      );
      return weatherWithinStartBudget;
    },
    [],
  );

  const speakPlannedSupplyReminder = useCallback(
    (type: "calorie" | "water") => {
      if (!settings.ttsEnabled) return;
      void speakSupplyReminder(type, true);
    },
    [settings.ttsEnabled],
  );

  // ─── 補給提醒 ────────────────────────────────────────────────────────────────
  const triggerSupplyReminder = useCallback(
    async (type: "calorie" | "water", recommendation?: SupplyPlan) => {
      if (!settings.supplyReminderEnabled) return;
      if (supplySnoozedUntilRef.current[type] > Date.now()) return;
      powerSavingManagerRef.current.onSupplyReminder();
      setTouchGuardEnabled(false);
      if (type === "calorie") {
        pendingCalorieRef.current = true;
        setCalorieAlert(true);
      } else {
        pendingWaterRef.current = true;
        setWaterAlert(true);
        if (recommendation?.waterRecommendationMl)
          setSupplyRecommendedMl(recommendation.waterRecommendationMl);
      }
      if (recommendation) setSupplyRecommendation(recommendation);
      if (recommendation) pendingSupplyPlansRef.current[type] = recommendation;
      if (
        type === "calorie" ? smartEnergySupplyEnabled : smartWaterSupplyEnabled
      )
        void setBackgroundSupplyReminderPending(type, true);
      if (settings.vibrationEnabled) vibrateWarning();
      speakPlannedSupplyReminder(type);
      if (settings.soundEnabled) {
        try {
          alertPlayer.seekTo(0);
          alertPlayer.play();
        } catch {
          // 音效播放失敗不影響騎乘，刻意忽略。
        }
      }
      if (settings.notificationEnabled) {
        void showSupplyNotification(
          type,
          (
            type === "calorie"
              ? smartEnergySupplyEnabled
              : smartWaterSupplyEnabled
          )
            ? undefined
            : recommendation
              ? {
                  energyKcal: recommendation.energyRecommendationKcal,
                  carbohydrateG: recommendation.carbohydrateRecommendationG,
                  waterMl: recommendation.waterRecommendationMl,
                  reason: recommendation.reason,
                }
              : undefined,
        );
      }

      // 單次提醒自動關閉功能
      const autoDismissSeconds =
        type === "calorie"
          ? settings.calorieAutoDismissSeconds
          : settings.waterAutoDismissSeconds;
      if (
        !(type === "calorie"
          ? smartEnergySupplyEnabled
          : smartWaterSupplyEnabled) &&
        autoDismissSeconds &&
        autoDismissSeconds > 0
      ) {
        clearSupplyAutoDismissTimer(type);
        const autoDismissTimer = setTimeout(() => {
          delete supplyAutoDismissTimersRef.current[type];
          if (type === "calorie") {
            setCalorieAlert(false);
            pendingCalorieRef.current = false;
            delete pendingSupplyPlansRef.current.calorie;
          } else {
            setWaterAlert(false);
            pendingWaterRef.current = false;
            delete pendingSupplyPlansRef.current.water;
          }
        }, autoDismissSeconds * 1000);
        supplyAutoDismissTimersRef.current[type] = autoDismissTimer;
      }

      // 唯一的重複提醒間隔：0 代表關閉，正值同時套用能量與補水。
      const repeatSec = settings.supplyReminderRepeatSec ?? 60;
      if (repeatSec > 0 && !supplyRepeatTimerRef.current) {
        supplyRepeatTimerRef.current = setInterval(() => {
          // 使用 pendingRef 判斷（「稍後」關閉 Modal 不會清除此 ref）
          const now = Date.now();
          const caloriePending =
            pendingCalorieRef.current &&
            supplySnoozedUntilRef.current.calorie <= now;
          const waterPending =
            pendingWaterRef.current &&
            supplySnoozedUntilRef.current.water <= now;
          if (!caloriePending && !waterPending) {
            clearSupplyRepeatTimer();
            return;
          }
          // 重新顯示 Modal
          if (caloriePending) setCalorieAlert(true);
          if (waterPending) setWaterAlert(true);
          // 重複音效與語音
          if (caloriePending) {
            speakPlannedSupplyReminder("calorie");
          } else if (waterPending) {
            speakPlannedSupplyReminder("water");
          }
          if (settings.vibrationEnabled) vibrateWarning();
          if (settings.soundEnabled) {
            try {
              alertPlayer.seekTo(0);
              alertPlayer.play();
            } catch {
              // 音效播放失敗不影響騎乘，刻意忽略。
            }
          }
        }, repeatSec * 1000);
      }
    },
    [
      settings,
      alertPlayer,
      clearSupplyAutoDismissTimer,
      clearSupplyRepeatTimer,
      smartEnergySupplyEnabled,
      smartWaterSupplyEnabled,
      speakPlannedSupplyReminder,
    ],
  );

  // GPS 位置回呼可能在手動暫停、室內或訊號中斷時停止；此每秒檢查直接讀取絕對時間，
  // 因此「本輪倒數歸零」即使沒有新的 GPS 樣本也能彈窗（暫停時倒數不停止），
  // 並由 sent／pending ref 防止重複。檢查不持有每秒 state，避免全頁每秒重繪。
  useEffect(() => {
    const round = supplyCountdownRoundRef.current;
    if (!isActive || !settings.supplyReminderEnabled || !round) return;
    const recommendation = activeSupplyPlan ?? supplyRecommendation;
    const checkDue = () => {
      const nowMs = Date.now();
      if (
        smartEnergySupplyEnabled &&
        isSupplyCountdownDue(round, "calorie", nowMs) &&
        !calorieReminderSentRef.current &&
        !pendingCalorieRef.current
      ) {
        calorieReminderSentRef.current = true;
        void triggerSupplyReminder("calorie", recommendation);
      }
      if (
        smartWaterSupplyEnabled &&
        isSupplyCountdownDue(round, "water", nowMs) &&
        !waterReminderSentRef.current &&
        !pendingWaterRef.current
      ) {
        waterReminderSentRef.current = true;
        void triggerSupplyReminder("water", recommendation);
      }
    };
    checkDue();
    const timer = setInterval(checkDue, 1_000);
    return () => clearInterval(timer);
  }, [
    activeSupplyPlan,
    isActive,
    settings.supplyReminderEnabled,
    smartEnergySupplyEnabled,
    smartWaterSupplyEnabled,
    supplyCountdownRound,
    supplyRecommendation,
    triggerSupplyReminder,
  ]);

  // ─── 自訂補給品觸發邏輯 ────────────────────────────────────────────────────────
  const triggerCustomSupplyReminder = useCallback(
    async (supplyItem: any) => {
      if (!settings.supplyReminderEnabled) return;
      if (!supplyItem.enabled) return;
      const target = supplyItem.target === "water" ? "water" : "calorie";

      // 初始化追蹤器
      if (!supplyItemsTrackerRef.current[supplyItem.id]) {
        supplyItemsTrackerRef.current[supplyItem.id] = {
          lastTriggerTime: 0,
          lastTriggerDistance: 0,
          triggered: false,
          dismissTimeoutId: null,
          repeatIntervalId: null,
        };
      }

      const tracker = supplyItemsTrackerRef.current[supplyItem.id];
      const currentTime = stateRef.current.elapsed;
      const currentDistance = stateRef.current.distance / 1000;

      // 根據觸發方式檢查是否應該觸發
      let shouldTrigger = false;
      if (supplyItem.triggerType === "time") {
        const targetSec =
          (supplyItem.triggerHours || 0) * 3600 +
          (supplyItem.triggerMinutes || 0) * 60 +
          (supplyItem.triggerSeconds || 0);
        if (targetSec > 0) {
          shouldTrigger = currentTime - tracker.lastTriggerTime >= targetSec;
        }
      } else if (supplyItem.triggerType === "distance") {
        shouldTrigger =
          currentDistance - tracker.lastTriggerDistance >=
          supplyItem.triggerValue;
      }

      if (!shouldTrigger) return;

      // 同一品項待確認時不重複建立彈窗；重複提醒交由共用間隔處理。
      if (customSupplyAlertsRef.current[supplyItem.id]) {
        return;
      }

      // 觸發提醒
      customSupplyAlertsRef.current = {
        ...customSupplyAlertsRef.current,
        [supplyItem.id]: true,
      };
      setCustomSupplyAlerts(customSupplyAlertsRef.current);
      setActiveSupplyAlerts((prev) => {
        if (!prev.includes(supplyItem.id)) {
          return [...prev, supplyItem.id];
        }
        return prev;
      });
      tracker.triggered = true;

      // 更新觸發時間/距離
      if (supplyItem.triggerType === "time") {
        tracker.lastTriggerTime = currentTime;
      } else {
        tracker.lastTriggerDistance = currentDistance;
      }

      // 播放回饋
      if (settings.vibrationEnabled) vibrateWarning();
      if (settings.ttsEnabled) void speakSupplyReminder(target, true);
      if (settings.soundEnabled) {
        try {
          alertPlayer.seekTo(0);
          alertPlayer.play();
        } catch {
          // 音效播放失敗不影響騎乘，刻意忽略。
        }
      }
      if (settings.notificationEnabled)
        void showSupplyNotification(
          target === "calorie" ? "custom-energy" : "custom-water",
          undefined,
          supplyItem.id,
        );

      // 使用唯一的全域重複間隔；0 代表關閉。
      const repeatSec = settings.supplyReminderRepeatSec ?? 60;
      if (repeatSec > 0) {
        if (tracker.repeatIntervalId) clearInterval(tracker.repeatIntervalId);
        tracker.repeatIntervalId = setInterval(() => {
          if (customSupplyAlertsRef.current[supplyItem.id]) {
            if (settings.vibrationEnabled) vibrateWarning();
            if (settings.ttsEnabled) void speakSupplyReminder(target, true);
            if (settings.soundEnabled) {
              try {
                alertPlayer.seekTo(0);
                alertPlayer.play();
              } catch {
                // 音效播放失敗不影響騎乘，刻意忽略。
              }
            }
          } else {
            if (tracker.repeatIntervalId) {
              clearInterval(tracker.repeatIntervalId);
              tracker.repeatIntervalId = null;
            }
          }
        }, repeatSec * 1000);
      }
    },
    [settings, alertPlayer],
  );

  const triggerIntervalSupplyReminder = useCallback(() => {
    if (!settings.supplyReminderEnabled) return;
    const current = stateRef.current;
    if (current.status !== "active") return;

    const dueKinds = getDueSupplyIntervals(
      {
        energy: {
          timeEnabled: smartEnergySupplyEnabled
            ? false
            : settings.supplyEnergyTimeIntervalEnabled,
          timeMinutes: settings.supplyEnergyTimeIntervalMinutes,
          distanceEnabled: smartEnergySupplyEnabled
            ? false
            : settings.supplyEnergyDistanceIntervalEnabled,
          distanceKm: settings.supplyEnergyDistanceIntervalKm,
        },
        water: {
          timeEnabled: smartWaterSupplyEnabled
            ? false
            : settings.supplyWaterTimeIntervalEnabled,
          timeMinutes: settings.supplyWaterTimeIntervalMinutes,
          distanceEnabled: smartWaterSupplyEnabled
            ? false
            : settings.supplyWaterDistanceIntervalEnabled,
          distanceKm: settings.supplyWaterDistanceIntervalKm,
        },
      },
      intervalSupplyTrackerRef.current,
      current.elapsed,
      current.distance / 1000,
      (
        Object.keys(intervalSupplyTrackerRef.current) as SupplyIntervalKind[]
      ).reduce<Partial<Record<SupplyIntervalKind, boolean>>>(
        (alerts, kind) => ({
          ...alerts,
          [kind]: Boolean(
            intervalSupplyAlertsRef.current[kind] ||
            (intervalSnoozedUntilRef.current[kind] ?? 0) > Date.now(),
          ),
        }),
        {},
      ),
    );
    if (dueKinds.length === 0) return;

    const nextAlerts = { ...intervalSupplyAlertsRef.current };
    dueKinds.forEach((kind) => {
      nextAlerts[kind] = true;
    });
    intervalSupplyAlertsRef.current = nextAlerts;
    setIntervalSupplyAlerts(nextAlerts);
    powerSavingManagerRef.current.onSupplyReminder();
    setTouchGuardEnabled(false);
    if (settings.vibrationEnabled) vibrateWarning();
    const dueTargets = new Set(
      dueKinds.map((kind) =>
        kind.startsWith("energy-") ? "calorie" : "water",
      ),
    );
    if (settings.ttsEnabled)
      dueTargets.forEach((target) => {
        void speakSupplyReminder(target, true);
      });
    if (settings.soundEnabled) {
      try {
        alertPlayer.seekTo(0);
        alertPlayer.play();
      } catch {
        // 音效播放失敗不影響騎乘，刻意忽略。
      }
    }
    if (settings.notificationEnabled)
      dueKinds.forEach((kind) => {
        void showSupplyNotification(`interval-${kind}`);
      });

    const repeatSec = settings.supplyReminderRepeatSec;
    if (repeatSec > 0 && !intervalSupplyRepeatTimerRef.current) {
      intervalSupplyRepeatTimerRef.current = setInterval(() => {
        const alerts = intervalSupplyAlertsRef.current;
        const pendingKinds = (
          Object.keys(intervalSupplyTrackerRef.current) as SupplyIntervalKind[]
        ).filter(
          (kind) =>
            alerts[kind] &&
            (intervalSnoozedUntilRef.current[kind] ?? 0) <= Date.now(),
        );
        if (pendingKinds.length === 0) {
          clearIntervalSupplyRepeatTimer();
          return;
        }
        if (settings.vibrationEnabled) vibrateWarning();
        if (settings.ttsEnabled) {
          const targets = new Set(
            pendingKinds.map((kind) =>
              kind.startsWith("energy-") ? "calorie" : "water",
            ),
          );
          targets.forEach((target) => {
            void speakSupplyReminder(target, true);
          });
        }
        if (settings.soundEnabled) {
          try {
            alertPlayer.seekTo(0);
            alertPlayer.play();
          } catch {
            // 音效播放失敗不影響騎乘，刻意忽略。
          }
        }
      }, repeatSec * 1000);
    }
  }, [
    alertPlayer,
    clearIntervalSupplyRepeatTimer,
    settings,
    smartEnergySupplyEnabled,
    smartWaterSupplyEnabled,
  ]);

  useEffect(() => {
    if (state.status !== "active") return;
    const checkInterval = setInterval(triggerIntervalSupplyReminder, 10_000);
    return () => clearInterval(checkInterval);
  }, [state.status, triggerIntervalSupplyReminder]);

  useEffect(
    () => () => clearIntervalSupplyRepeatTimer(),
    [clearIntervalSupplyRepeatTimer],
  );

  // ─── 計時器 ──────────────────────────────────────────────────────────────────
  const startTimeRef = useRef<number>(0);
  const pausedElapsedRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (state.status === "active") {
      startTimeRef.current = Date.now() - pausedElapsedRef.current * 1000;
      timerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
        dispatch({ type: "TICK", elapsed });
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (state.status === "paused") {
        pausedElapsedRef.current = stateRef.current.elapsed;
        timerRef.current = setInterval(() => {
          dispatch({ type: "PAUSE_TICK" });
        }, 1000);
      }
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [dispatch, state.status]);

  // ─── 崩潰恢復檢查 ──────────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      const contextSnapshot = await checkSnapshot();
      const persistentSession = await initializeRideSession();
      const backgroundState = await getBackgroundState();
      if (
        persistentSession?.isActive &&
        persistentSession.trackPoints.length > 0
      ) {
        recoverySessionRef.current = persistentSession;
        const recoveredRoute = persistentSession.trackPoints.map((point) => ({
          latitude: point.latitude,
          longitude: point.longitude,
          altitude: point.altitude ?? 0,
          speed: point.speed ?? 0,
          timestamp: point.timestamp,
          segmentStart: point.segmentStart,
        }));
        const lastPoint = persistentSession.trackPoints.at(-1);
        const restoredLaps = backgroundState?.laps?.length
          ? backgroundState.laps
          : Array.isArray(contextSnapshot?.laps)
            ? contextSnapshot.laps
            : [];
        const restoredLapAnchor = backgroundState?.autoLapAnchor
          ? {
              ...backgroundState.autoLapAnchor,
              routePointIndex: recoveredRoute.length,
            }
          : contextSnapshot?.lapAnchor;
        if (backgroundState?.autoLapAnchor) {
          autoLapMilestoneStateRef.current = {
            enabled: backgroundState.autoLapEnabled === true,
            intervalM:
              Math.max(0, backgroundState.autoLapDistanceKm ?? 0) * 1_000,
            nextDistanceM: backgroundState.nextAutoLapDistanceM ?? null,
            laps: restoredLaps,
            anchor: backgroundState.autoLapAnchor,
            previousTotals: backgroundState.previousAutoLapTotals ?? {
              elapsedSec: backgroundState.movingTimeSec ?? 0,
              distanceM: backgroundState.totalDistanceM,
              ascentM: backgroundState.totalAscentM ?? 0,
              descentM: backgroundState.totalDescentM ?? 0,
              powerWorkJ: backgroundState.powerWorkJ ?? 0,
              powerSampleDurationSec:
                backgroundState.powerSampleDurationSec ?? 0,
            },
          };
        }
        lastAcceptedTrackPointRef.current = lastPoint
          ? {
              latitude: lastPoint.latitude,
              longitude: lastPoint.longitude,
              timestamp: lastPoint.timestamp,
              accuracy: lastPoint.accuracy,
              speed: lastPoint.speed,
            }
          : null;
        dispatch({
          type: "RESTORE",
          snapshot: {
            elapsed: Math.round(persistentSession.stats.totalTime / 1000),
            distance: persistentSession.stats.totalDistance,
            totalAscent: persistentSession.stats.totalElevationGain,
            route: recoveredRoute,
            currentAltitude: lastPoint?.altitude ?? 0,
            currentSpeed: (lastPoint?.speed ?? 0) * 3.6,
            calories: persistentSession.stats.caloriesBurned,
            totalCalories: persistentSession.stats.caloriesBurned,
            totalSweatMl: persistentSession.stats.waterLoss,
            sweatSinceLastRefill: persistentSession.stats.waterLoss,
            laps: restoredLaps,
            lapAnchor: restoredLapAnchor,
          },
        });
        lastBgSyncTsRef.current = lastPoint?.timestamp ?? 0;
        nextAutoLapDistanceMRef.current =
          backgroundState?.nextAutoLapDistanceM ?? null;
        setLiveTrail(
          recoveredRoute.map((point) => ({
            latitude: point.latitude,
            longitude: point.longitude,
            segmentStart: point.segmentStart,
          })),
        );
        setMapRideActive(true);
        return;
      }
      if (
        contextSnapshot &&
        contextSnapshot.elapsed &&
        contextSnapshot.elapsed > 30
      ) {
        setRecoverySnapshot(contextSnapshot);
        setShowRecoveryAlert(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── 靜止逾時後切換為低功耗監測；重新移動由低頻 GPS 自動恢復完整紀錄 ───────────────
  useEffect(() => {
    const canMonitorIdle =
      mapRideActive &&
      state.status === "paused" &&
      settings.idleAutoPauseEnabled;

    if (!canMonitorIdle) {
      if (state.status === "active") pausedAtRef.current = null;
      // 從暫停回到進行中（手動繼續、背景同步或自動恢復）時必須回到完整紀錄模式；
      // 否則會停留在低功耗取樣間隔，速度、距離與軌跡看起來像卡住不動。
      if (state.status === "active" && rideLocationTrackingMode === "idle_monitor") {
        setRideLocationTrackingMode("full");
        if (backgroundLocationDisclosureAcceptedRef.current) {
          void setBackgroundLocationTrackingMode(
            settings.gpsAccuracy || "standard",
            "full",
          );
        }
      }
      if (idlePauseTimerRef.current) clearTimeout(idlePauseTimerRef.current);
      idlePauseTimerRef.current = null;
      return;
    }

    if (pausedAtRef.current === null) pausedAtRef.current = Date.now();
    if (rideLocationTrackingMode === "idle_monitor") return;

    const pausedAtMs = pausedAtRef.current;
    const delayMs = Math.max(
      0,
      settings.idleAutoPauseSeconds * 1000 - (Date.now() - pausedAtMs),
    );
    idlePauseTimerRef.current = setTimeout(() => {
      if (
        !shouldEnterIdleMonitor(
          {
            enabled: settings.idleAutoPauseEnabled,
            idleTimeoutSeconds: settings.idleAutoPauseSeconds,
          },
          true,
          pausedAtMs,
          Date.now(),
        )
      )
        return;

      locationSubRef.current?.remove();
      locationSubRef.current = null;
      idleMonitorLastPositionRef.current = currentPosRef.current
        ? { lat: currentPosRef.current.lat, lon: currentPosRef.current.lon }
        : null;
      setRideLocationTrackingMode("idle_monitor");
      if (backgroundLocationDisclosureAcceptedRef.current) {
        void setBackgroundLocationTrackingMode(
          settings.gpsAccuracy || "standard",
          "idle_monitor",
        );
      }
    }, delayMs);

    return () => {
      if (idlePauseTimerRef.current) clearTimeout(idlePauseTimerRef.current);
      idlePauseTimerRef.current = null;
    };
  }, [
    mapRideActive,
    rideLocationTrackingMode,
    settings.gpsAccuracy,
    settings.idleAutoPauseEnabled,
    settings.idleAutoPauseSeconds,
    settings.ttsEnabled,
    state.status,
  ]);

  // ─── GPS 訂閱 ──────────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    // 依據 lifecycle 規則：未開始騎乘時僅在 App 前台定位（支援釘選導航與目前位置）；
    // 開始騎乘後不論前台、背景或鎖屏皆持續定位紀錄軌跡。
    if (!shouldTrackRideLocation(mapRideActive, isAppForeground)) {
      locationSubRef.current?.remove();
      locationSubRef.current = null;
      return;
    }
    let active = true;
    let locationSubscription: Location.LocationSubscription | null = null;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      notifPermRef.current = await requestNotificationPermission();

      const isIdleMonitor = rideLocationTrackingMode === "idle_monitor";
      const sub = await Location.watchPositionAsync(
        {
          accuracy: isIdleMonitor
            ? Location.Accuracy.Balanced
            : Location.Accuracy.BestForNavigation,
          timeInterval: isIdleMonitor
            ? IDLE_MONITOR_SAMPLE_INTERVAL_MS
            : LOCATION_INTERVAL_SEC * 1000,
          distanceInterval: isIdleMonitor
            ? IDLE_MONITOR_DISTANCE_INTERVAL_M
            : sportTrackingPolicy.gpsDistanceIntervalM,
        },
        (loc) => {
          if (!active) return;
          const { latitude, longitude, altitude, speed } = loc.coords;
          const speedKmhRaw = (speed ?? 0) * 3.6;

          const trackPointDecision = mapRideActive
            ? evaluateTrackPoint(lastAcceptedTrackPointRef.current, {
                latitude,
                longitude,
                timestamp: loc.timestamp,
                accuracy: loc.coords.accuracy,
                speed,
              })
            : { accepted: true, segmentStart: false };
          if (mapRideActive && !trackPointDecision.accepted) {
            // 軌跡品質檢核只決定「是否寫入軌跡」，不代表定位停止：仍須更新樣本時間，
            // 否則自動暫停看門狗會把 GPS 品質不佳誤判成「完全沒有定位」而擅自暫停。
            lastForegroundLocationSampleAtRef.current = Date.now();
            receivedForegroundSampleSinceRideStartRef.current = true;
            const rejectedState = stateRef.current;
            const rejectedPolicy = getSportTrackingPolicy(
              rejectedState.sportType,
            ).autoPause;
            const rejectedAutoPauseEnabled =
              rejectedState.sportType !== "cycling" || settings.idleAutoPauseEnabled;
            // 明確高速移動時仍要結束自動暫停；品質閘門擋下的樣本不寫入軌跡，
            // 但不能讓騎乘永久卡在暫停狀態。
            if (
              rejectedState.status === "paused" &&
              rejectedAutoPauseEnabled &&
              rejectedPolicy.mode === "automatic" &&
              normalizeAutoPauseSpeedKmh(Number(speed) * 3.6) >=
                AUTO_PAUSE_RESUME_THRESHOLD
            ) {
              pausedAtRef.current = null;
              dispatch({ type: "RESUME" });
            }
            return;
          }
          if (mapRideActive) {
            lastAcceptedTrackPointRef.current = {
              latitude,
              longitude,
              timestamp: loc.timestamp,
              accuracy: loc.coords.accuracy,
              speed,
            };
          }

          if (isIdleMonitor) {
            const previous = idleMonitorLastPositionRef.current;
            const movementM = previous
              ? haversineDistance(previous.lat, previous.lon, latitude, longitude)
              : 0;
            idleMonitorLastPositionRef.current = {
              lat: latitude,
              lon: longitude,
            };
            if (shouldResumeFromIdleMonitor(speedKmhRaw, movementM)) {
              pausedAtRef.current = null;
              setRideLocationTrackingMode("full");
              dispatch({ type: "RESUME" });
              if (backgroundLocationDisclosureAcceptedRef.current) {
                void setBackgroundLocationTrackingMode(
                  settings.gpsAccuracy || "standard",
                  "full",
                );
              }
            }
            return;
          }

          // ── 純 GPS COG 航向 ───────────────────────────────────────────────────
          // 最近三秒的連續軌跡向量是唯一方向來源；低速／無位移時維持上一次穩定航向，
          // 絕不混入任何硬體方位或羅盤資料。
          const locationAccuracyM = loc.coords.accuracy;
          if (
            locationAccuracyM !== null &&
            locationAccuracyM !== undefined &&
            locationAccuracyM <= 35
          ) {
            cogSamplesRef.current.push({
              lat: latitude,
              lon: longitude,
              timestamp: loc.timestamp,
              accuracyM: locationAccuracyM,
            });
            cogSamplesRef.current = cogSamplesRef.current.filter(
              (sample) => sample.timestamp >= loc.timestamp - 10_000,
            );
          }
          const freeRideCog = calculateCourseOverGround(cogSamplesRef.current);
          const routeCog =
            isNavigating && gpxRoute
              ? resolveNavigationCog({
                  position: { lat: latitude, lon: longitude },
                  route: gpxRoute.points,
                  fallbackCog: freeRideCog,
                  // R20：帶入上一筆取樣的最近點索引，只掃描視窗內的點；提示失效
                  // 時函式會自動退回完整掃描，結果與舊行為一致。
                  hintIndex: nearestRouteIndexRef.current,
                })
              : { heading: freeRideCog, onTrack: false, nearestIndex: null };
          if (isNavigating && gpxRoute) {
            nearestRouteIndexRef.current = routeCog.nearestIndex;
          }
          const candidateHeading = routeCog.heading;
          const hdg =
            candidateHeading === null
              ? headingRef.current
              : stabilizeCogHeading(headingRef.current, candidateHeading);
          headingRef.current = hdg;
          // 天氣更新：除固定 5 分鐘輪詢外，長途騎乘跨區時以移動距離提前觸發。
          const lastWeatherFetch = lastWeatherFetchRef.current;
          if (
            lastWeatherFetch &&
            haversineDistance(
              lastWeatherFetch.lat,
              lastWeatherFetch.lon,
              latitude,
              longitude,
            ) >= WEATHER_MOVE_TRIGGER_M
          ) {
            void updateWeather(latitude, longitude);
          }
          // R23：即時定位／偏離路線／坡度／軌跡只影響儀表與地圖圖層，屬低優先更新；
          // 放進 transition 後不會與觸控、導航命令搶同一輪同步渲染。
          startTransition(() => {
            if (isNavigating && gpxRoute) setIsOffRoute(!routeCog.onTrack);
            setCurrentPos({ lat: latitude, lon: longitude, heading: hdg });
          });
          // ── 鏡頭命令節流（R19）──────────────────────────────────────────────
          // 同一次取樣最多只下一個置中命令與一個旋轉命令；Leaflet 端不再自行跟隨
          // （見 `components/leaflet-map.tsx` 的 setCurrentPos），避免 RN 與 WebView
          // 各自啟動一個動畫互相 cancel，造成按下開始後畫面抖動與持續卡頓。
          const cameraNowMs = Date.now();
          if (
            followUser &&
            (locationAccuracyM ?? Number.POSITIVE_INFINITY) <= 35
          ) {
            const previousCenter = lastFollowCameraCenterRef.current;
            const movementSinceCamera = previousCenter
              ? haversineDistance(
                  previousCenter.lat,
                  previousCenter.lon,
                  latitude,
                  longitude,
                )
              : Number.POSITIVE_INFINITY;
            if (
              shouldCommandCameraMove({
                nowMs: cameraNowMs,
                lastCommandedAtMs: lastCameraCommandAtRef.current,
                distanceSinceLastCommandM: movementSinceCamera,
              })
            ) {
              lastCameraCommandAtRef.current = cameraNowMs;
              lastFollowCameraCenterRef.current = {
                lat: latitude,
                lon: longitude,
              };
              mapRef.current?.animateCamera(
                { center: { latitude, longitude }, zoom: 17 },
                { duration: 280 },
              );
            }
          }
          if (
            followUser &&
            candidateHeading !== null &&
            shouldApplyCogRotation(locationCameraModeRef.current)
          ) {
            const bearingInstruction = resolveLocationCameraInstruction(
              "heading-up",
              candidateHeading,
            );
            if (
              shouldCommandBearingChange({
                nowMs: cameraNowMs,
                lastCommandedAtMs: lastBearingCommandAtRef.current,
                lastBearingDeg: lastAppliedBearingRef.current,
                nextBearingDeg: bearingInstruction.bearing,
              })
            ) {
              lastBearingCommandAtRef.current = cameraNowMs;
              lastAppliedBearingRef.current = bearingInstruction.bearing;
              requestAnimationFrame(() => {
                applyBearingForLocationMode("heading-up", hdg);
              });
            }
          }

          const wd = windDataRef.current;
          if (wd.speed > 0) {
            setRelativeWindInfo(
              getRelativeWindInfo(hdg, wd.direction, wd.speed * 3.6),
            );
          }

          lastForegroundLocationSampleAtRef.current = Date.now();
          if (mapRideActive) receivedForegroundSampleSinceRideStartRef.current = true;
          const speedKmh = normalizeAutoPauseSpeedKmh(Number(speed) * 3.6);
          const currentState = stateRef.current;

          // ── 自動暫停/恢復（改進版本）──────────────────────────────────────────────
          // 1. GPS 漂移過濾：距離小於 3m 時視為漂移，保持上一個有效速度
          // 2. 速度平滑：使用 5 點滑動平均過濾速度抖動
          // 3. 連續計數：需連續 4 次低速才暫停
          // 4. 不對稱閾值：暫停 1.5 km/h，恢復 3 km/h（避免頻繁切換）

          const displacementM = prevPosRef.current
            ? haversineDistance(
                prevPosRef.current.lat,
                prevPosRef.current.lon,
                latitude,
                longitude,
              )
            : null;
          const driftFilterM = sportTrackingPolicy.stationaryDriftThresholdM;
          const governedAutoPausePolicy = getSportTrackingPolicy(
            currentState.sportType,
          ).autoPause;
          const autoPausePolicy = governedAutoPausePolicy;
          const shouldZeroReadings =
            mapRideActive &&
            shouldZeroLiveRideReadings({
              rawSpeedKmh: speedKmh,
              displacementM,
              accuracyM: loc.coords.accuracy,
              motionStill: motionStillRef.current,
              pauseThresholdKmh: autoPausePolicy.speedBelowKmh,
              driftThresholdM: driftFilterM,
            });
          const hasReliableMovement = hasReliableRideMovement({
            speedKmh,
            distanceM: displacementM,
            accuracyM: loc.coords.accuracy,
          });
          const autoPauseSampleSec = Math.min(
            5,
            Math.max(
              1,
              resolveStatisticsIntervalSec(
                lastLocationRef.current?.timestamp ?? null,
                loc.timestamp,
                10,
              ) || LOCATION_INTERVAL_SEC,
            ),
          );
          let smoothedSpeed = speedKmh;

          // GPS 漂移過濾
          if (prevPosRef.current) {
            if (shouldZeroReadings) {
              // 停紅燈或室內時的定位漂移不可延續上一筆速度。
              smoothedSpeed = 0;
              lastValidSpeedRef.current = 0;
            } else {
              // 有效移動，更新有效速度
              lastValidSpeedRef.current = speedKmh;
            }
          }

          // 速度平滑（5 點滑動平均）
          speedWindowRef.current.push(smoothedSpeed);
          const sportSpeedWindowSize =
            stateRef.current.sportType === "running" ||
            stateRef.current.sportType === "trail_running"
              ? 3
              : 5;
          if (speedWindowRef.current.length > sportSpeedWindowSize)
            speedWindowRef.current.shift();
          const avgSpeed =
            speedWindowRef.current.reduce((a, b) => a + b, 0) /
            speedWindowRef.current.length;

          // 自動暫停/恢復邏輯
          let resumedFromAutomaticPause = false;
          const autoPauseEnabledForSport =
            currentState.sportType !== "cycling" ||
            settings.idleAutoPauseEnabled;
          const autoPauseResumeThresholdKmh =
            resolveAutoPauseResumeThresholdKmh(
              autoPausePolicy.speedBelowKmh,
              AUTO_PAUSE_RESUME_THRESHOLD,
            );
          if (currentState.status === "active") {
            const satisfiesStillness =
              !autoPausePolicy.requiresStillness || motionStillRef.current;
            const isBelowPauseThreshold =
              speedKmh < autoPausePolicy.speedBelowKmh;
            if (
              autoPauseEnabledForSport &&
              autoPausePolicy.mode === "automatic" &&
              !hasReliableMovement &&
              isBelowPauseThreshold &&
              satisfiesStillness
            ) {
              lowSpeedCountRef.current += autoPauseSampleSec;
              if (lowSpeedCountRef.current >= autoPausePolicy.stillForSeconds) {
                lowSpeedCountRef.current = 0;
                pausedElapsedRef.current = currentState.elapsed;
                dispatch({ type: "PAUSE", source: "automatic" });
                // 暫停不刪除已通過品質檢核的原始 GPS 點；僅禁止其進入移動統計。
                dispatch({
                  type: "LOCATION_UPDATE",
                  point: {
                    latitude,
                    longitude,
                    altitude: altitude ?? 0,
                    speed: speed ?? 0,
                    timestamp: loc.timestamp,
                    recordedDuringPause: true,
                  },
                  power: 0,
                  calories: 0,
                  ascent: 0,
                });
                const pausedRecoverySession = recoverySessionRef.current;
                if (pausedRecoverySession) {
                  addTrackPoint(
                    pausedRecoverySession,
                    {
                      timestamp: loc.timestamp,
                      latitude,
                      longitude,
                      altitude: altitude ?? undefined,
                      speed: speed ?? undefined,
                      accuracy: loc.coords.accuracy ?? undefined,
                      heading: hdg,
                      recordedDuringPause: true,
                    },
                    pausedRecoverySession.trackPoints.at(-1),
                  );
                  queueRecoverySnapshot(pausedRecoverySession);
                }
                dispatch({ type: "LIVE_READINGS_STATIONARY" });
                if (settings.vibrationEnabled) vibrateMedium();
                return;
              }
            } else if (
              autoPausePolicy.mode === "suggest" &&
              avgSpeed < autoPausePolicy.speedBelowKmh
            ) {
              lowSpeedCountRef.current += autoPauseSampleSec;
              if (
                lowSpeedCountRef.current >= autoPausePolicy.stillForSeconds &&
                !hikingPauseSuggestedRef.current
              ) {
                hikingPauseSuggestedRef.current = true;
                Alert.alert(
                  "登山停留提示",
                  "已偵測到長時間低速停留。登山模式不會自動暫停；若正在休息，可手動暫停以保持移動時間精確。",
                );
              }
            } else if (speedKmh >= autoPauseResumeThresholdKmh) {
              lowSpeedCountRef.current = 0;
              hikingPauseSuggestedRef.current = false;
            }
          } else if (
            currentState.status === "paused" &&
            autoPauseEnabledForSport &&
            autoPausePolicy.mode === "automatic" &&
            hasReliableMovement &&
            speedKmh >= autoPauseResumeThresholdKmh
          ) {
            lowSpeedCountRef.current = 0;
            dispatch({ type: "RESUME" });
            // reducer 狀態在此回呼內尚未更新；必須讓本次可信點繼續進入統計，
            // 不能因恢復而遺失第一個有效移動 GPS 區間。
            resumedFromAutomaticPause = true;
          }

          if (shouldZeroReadings) {
            // 不追加軌跡、不更新距離／均速／爬升／卡路里；只讓即時速度與功率安全歸零。
            powerWindowRef.current = [];
            prevSpeedMsRef.current = 0;
            // 每一筆靜止樣本都前移距離參考點，避免 GPS 漂移累積到門檻後被誤認為真正騎乘。
            lastLocationRef.current = loc;
            prevPosRef.current = { lat: latitude, lon: longitude };
            prevAltRef.current = altitude ?? null;
            setCurrentGrade(0);
            dispatch({ type: "LIVE_READINGS_STATIONARY" });
            return;
          }

          // 即時軌跡
          if (mapRideActive) {
            startTransition(() => {
              setLiveTrail((prev) => [
                ...prev,
                {
                  latitude,
                  longitude,
                  segmentStart: trackPointDecision.segmentStart || undefined,
                },
              ]);
            });
            if (trackPointDecision.segmentStart) {
              prevPosRef.current = { lat: latitude, lon: longitude };
              prevAltRef.current = altitude ?? null;
              gradeWindowRef.current = [];
              liveGradeRef.current = 0;
            }
          }

          // 即時坡度：6 m 最小區間、±20% 離群限制與 5 點滑動平均，兼顧反應性與 GPS 雜訊保護。
          if (
            prevPosRef.current &&
            prevAltRef.current !== null &&
            altitude !== null
          ) {
            const d = haversineDistance(
              prevPosRef.current.lat,
              prevPosRef.current.lon,
              latitude,
              longitude,
            );
            if (d >= 6) {
              const rawGrade = ((altitude - prevAltRef.current) / d) * 100;
              // 過濾 GPS 異常值，避免單點海拔跳動污染功率與儀表。
              if (Math.abs(rawGrade) <= 20) {
                gradeWindowRef.current.push(rawGrade);
                if (gradeWindowRef.current.length > 5)
                  gradeWindowRef.current.shift();
                const smoothed =
                  gradeWindowRef.current.reduce((a, b) => a + b, 0) /
                  gradeWindowRef.current.length;
                const nextGrade = Math.round(smoothed * 10) / 10;
                liveGradeRef.current = nextGrade;
                startTransition(() => setCurrentGrade(nextGrade));
              }
              // 更新參考點（僅在距離足夠時更新）
              prevPosRef.current = { lat: latitude, lon: longitude };
              if (altitude !== null) prevAltRef.current = altitude;
            }
          } else {
            // 初始化參考點
            prevPosRef.current = { lat: latitude, lon: longitude };
            if (altitude !== null) prevAltRef.current = altitude;
          }

          // GPX 導航
          if (isNavigating && gpxRoute && gpxRoute.points.length > 0) {
            updateRouteProgress(latitude, longitude);
          }

          // 軌跡點始終記錄，其他數據僅在 active 狀態下更新
          if (currentState.status !== "active" && !resumedFromAutomaticPause) {
            dispatch({
              type: "LOCATION_UPDATE",
              point: {
                latitude,
                longitude,
                altitude: altitude ?? 0,
                speed: speed ?? 0,
                timestamp: loc.timestamp,
                recordedDuringPause: true,
              },
              power: 0,
              calories: 0,
              ascent: 0,
            });
            const pausedRecoverySession = recoverySessionRef.current;
            if (pausedRecoverySession) {
              addTrackPoint(
                pausedRecoverySession,
                {
                  timestamp: loc.timestamp,
                  latitude,
                  longitude,
                  altitude: altitude ?? undefined,
                  speed: speed ?? undefined,
                  accuracy: loc.coords.accuracy ?? undefined,
                  heading: hdg,
                  recordedDuringPause: true,
                },
                pausedRecoverySession.trackPoints.at(-1),
              );
              queueRecoverySnapshot(pausedRecoverySession);
            }
            return;
          }

          // ─── 騎乘計算 ─────────────────────────────────────────────────────
          // 功率與 UI 讀取同一個已平滑、已限幅的即時坡度，不直接使用相鄰 GPS 原始高度差。
          let grade = liveGradeRef.current;
          let distanceM = 0;
          const previousLocation = lastLocationRef.current;
          const statisticsIntervalSec = !trackPointDecision.segmentStart
            ? resolveStatisticsIntervalSec(
                previousLocation?.timestamp ?? null,
                loc.timestamp,
              )
            : 0;
          if (
            !trackPointDecision.segmentStart &&
            lastLocationRef.current &&
            statisticsIntervalSec > 0
          ) {
            const candidateDistanceM = haversineDistance(
              lastLocationRef.current.coords.latitude,
              lastLocationRef.current.coords.longitude,
              latitude,
              longitude,
            );
            const impliedSpeedKmh =
              (candidateDistanceM / statisticsIntervalSec) * 3.6;
            if (
              Number.isFinite(candidateDistanceM) &&
              candidateDistanceM >= 0.5 &&
              impliedSpeedKmh <= 110
            ) {
              distanceM = candidateDistanceM;
            }
          }
          if (trackPointDecision.segmentStart) {
            // 背景／定位中斷後開啟新資料段，不能用舊段高度跨距離推導爬升或下降。
            liveElevationFilterRef.current = createLiveElevationFilterState();
            liveGradeRef.current = 0;
          }
          const elevationDelta = acceptLiveElevationDelta(
            liveElevationFilterRef.current,
            altitude,
            distanceM,
          );
          const ascent = elevationDelta.ascentM;
          lastLocationRef.current = loc;

          const headwindMs = getHeadwindMs(
            headingRef.current,
            windDataRef.current.direction,
            windDataRef.current.speed * 3.6,
          );
          // R44：同步給核心洞察面板（功率指導需要最新逆風分量）。
          headwindMsRef.current = headwindMs;
          const currentWeather = weatherRef.current;
          if (currentWeather) {
            const summary = environmentSummaryRef.current;
            summary.sampleCount += 1;
            summary.temperatureTotal += currentWeather.temperature;
            summary.humidityTotal += currentWeather.humidity;
            summary.windSpeedTotal += currentWeather.windSpeed;
            summary.headwindTotal += headwindMs;
            summary.precipitationTotal += currentWeather.precipitationProb;
            summary.latestWeatherCode = currentWeather.weatherCode;
            summary.hadLiveWeather = true;
          }
          // 功率、卡路里與平均功率積分使用同一條已接受的距離／時間資料鏈，
          // 不讓單筆 GPS 原始速度飆點將虛擬功率及消耗量放大。
          const currentSpeedMs = resolveStatisticsSpeedMs({
            acceptedDistanceM: distanceM,
            intervalSec: statisticsIntervalSec,
            rawSpeedMs: speed,
          });
          const statisticsSpeedKmh = currentSpeedMs * 3.6;
          // 只有同時通過 GPS 位移／精度與速度門檻的區間才能進入移動時間、距離、
          // 功率及熱量統計。原始點仍保留到 route，以供 GPX/FIT 匯出與後續重算。
          const countMovingTime =
            statisticsIntervalSec > 0 &&
            hasReliableMovement &&
            statisticsSpeedKmh >= autoPausePolicy.speedBelowKmh;
          const movingStatisticsIntervalSec = countMovingTime
            ? statisticsIntervalSec
            : 0;
          const isCyclingSport = currentState.sportType === "cycling";
          const rawPower = isCyclingSport
            ? calculatePower({
                speedMs: currentSpeedMs,
                prevSpeedMs: prevSpeedMsRef.current,
                intervalSec: movingStatisticsIntervalSec,
                gradePct: grade,
                windSpeedMs: headwindMs,
                riderMassKg: settings.weight,
                bikeMassKg: settings.bikeWeight ?? DEFAULT_ROAD_BIKE_MASS_KG,
                airDensityKgM3: airDensityRef.current,
              })
            : 0;
          const boundedVirtualPower = clampVirtualPowerForRider(
            rawPower,
            estimateFtpW,
          );
          prevSpeedMsRef.current = currentSpeedMs;
          if (isCyclingSport) powerWindowRef.current.push(boundedVirtualPower);
          if (powerWindowRef.current.length > 5) powerWindowRef.current.shift();
          const power = isCyclingSport
            ? Math.round(
                powerWindowRef.current.reduce((a, b) => a + b, 0) /
                  Math.max(1, powerWindowRef.current.length),
              )
            : 0;
          const maxPowerCandidate =
            isCyclingSport &&
            powerWindowRef.current.length >= 3 &&
            isTrustworthyVirtualPowerPeak(
              power,
              estimateFtpW,
              distanceM,
              statisticsIntervalSec,
            )
              ? power
              : 0;
          // R53：VAM 原本由主畫面的 `live` 推導；現改為在此以當前軌跡即時計算，
          // 讓主畫面不再訂閱高頻讀數（B2 效能重構）。
          const sportVam = calculateVamMPerHour(
            currentState.route.slice(-20).map((point) => ({
              altitudeM: point.altitude,
              timestamp: point.timestamp,
            })),
          );
          const calIncrement = isCyclingSport
            ? calculatePersonalizedCalories({
                powerW: power,
                hasMeasuredPower: power > 0,
                speedKmh: statisticsSpeedKmh,
                gradePct: grade,
                riderWeightKg: settings.weight,
                ftpW: estimateFtpW,
                intervalSec: movingStatisticsIntervalSec,
                temperatureC: currentWeather?.temperature,
                humidityPct: currentWeather?.humidity,
                weatherCode: currentWeather?.weatherCode,
                precipitationProb: currentWeather?.precipitationProb,
                headwindMs,
              }).kcal
            : estimateSportCalories({
                sportType: currentState.sportType,
                weightKg: settings.weight,
                durationSec: movingStatisticsIntervalSec,
                speedKmh: statisticsSpeedKmh,
                gradePct: grade,
                vamMPerHour: sportVam,
              });

          dispatch({
            type: "LOCATION_UPDATE",
            point: {
              latitude,
              longitude,
              altitude: altitude ?? 0,
              speed: speed ?? 0,
              timestamp: loc.timestamp,
              segmentStart: trackPointDecision.segmentStart || undefined,
            },
            power,
            calories: calIncrement,
            ascent,
            descent: elevationDelta.descentM,
            acceptedElevationM: elevationDelta.acceptedAltitudeM,
            distanceM,
            intervalSec: statisticsIntervalSec,
            countMovingTime,
            powerSource: isCyclingSport ? "estimated" : "unavailable",
            caloriesSource: isCyclingSport ? "power-estimate" : "met-estimate",
            maxPowerCandidate,
          });

          const sweatResult = calculateSweatLoss({
            weightKg: settings.weight,
            heightCm: settings.height,
            powerW: power,
            speedKmh,
            ascentPerInterval: ascent,
            gradePct: grade,
            intervalSec: movingStatisticsIntervalSec,
            temperatureC: currentWeather?.temperature ?? 20,
            humidityPct: currentWeather?.humidity ?? 60,
            weatherCode: currentWeather?.weatherCode ?? 3,
            isDaylight: currentWeather
              ? new Date().getHours() >= 6 && new Date().getHours() < 18
              : false,
            ftpW: estimateFtpW,
            headwindMs: currentWeather ? headwindMs : 0,
            precipitationProb: currentWeather?.precipitationProb ?? 0,
            ageYears: estimateAgeYears ?? 32,
            calibrationMultiplier: settings.sweatRateCalibrationMultiplier,
            environmentSource: currentWeather
              ? "live-weather"
              : "offline-baseline",
          });
          dispatch({
            type: "SWEAT_UPDATE",
            sweatLossMl: sweatResult.sweatLossMl,
            sweatRatePerHour: sweatResult.sweatRatePerHour,
            intensityLabel: sweatResult.intensityLabel,
          });

          const recoverySession = recoverySessionRef.current;
          if (recoverySession) {
            const trackPoint = {
              timestamp: loc.timestamp ?? Date.now(),
              latitude,
              longitude,
              altitude: altitude ?? undefined,
              speed: speed ?? undefined,
              accuracy: loc.coords.accuracy ?? undefined,
              heading: hdg,
              segmentStart: trackPointDecision.segmentStart || undefined,
            };
            addTrackPoint(
              recoverySession,
              trackPoint,
              recoverySession.trackPoints.at(-1),
            );
            recoverySession.stats.caloriesBurned += calIncrement;
            recoverySession.stats.waterLoss += sweatResult.sweatLossMl;
            queueRecoverySnapshot(recoverySession);
          }

          // 本輪強度樣本（回顧式，R26）：只累加通過移動判定的樣本，O(1) 且不觸發任何 state 更新。
          // 這些樣本**不會**改動本輪門檻，只在按下「已補給／已補水」時用來重算下一輪門檻。
          if (countMovingTime && movingStatisticsIntervalSec > 0) {
            roundEffortRef.current = accumulateRoundEffort(
              roundEffortRef.current,
              {
                movingSec: movingStatisticsIntervalSec,
                gradePct: grade,
                speedKmh: statisticsSpeedKmh,
                intensityFactor: isCyclingSport
                  ? Math.min(2, power / Math.max(1, estimateFtpW))
                  : 1,
              },
            );
          }
          const supplyPlanInput: SupplyPlanInput = {
            mode: settings.supplyCalculationMode,
            sportType: currentState.sportType,
            calorieThresholdKcal: settings.calorieThreshold,
            waterThresholdMl: hydrationThresholdMl,
            elapsedSec: currentState.elapsed,
            riderWeightKg: settings.weight,
            ftpW: estimateFtpW,
            intensityFactor: isCyclingSport
              ? Math.min(2, power / Math.max(1, estimateFtpW))
              : 1,
            sweatRatePerHour: sweatResult.sweatRatePerHour,
            environmentLoad: sweatResult.environmentLoad,
            weatherAvailable: Boolean(currentWeather),
            temperatureC: currentWeather?.temperature,
            humidityPct: currentWeather?.humidity,
            weatherCode: currentWeather?.weatherCode,
            isFirstWaterCountdown: false,
            energyServingCarbohydrateG: settings.energyServingCarbohydrateG,
            energyCarbohydrateHourlyLimitMode:
              settings.energyCarbohydrateHourlyLimitMode,
            energyCarbohydrateHourlyLimitG:
              settings.energyCarbohydrateHourlyLimitG,
          };
          // 記住這份輸入：確認補給時要用同一組條件＋上一輪騎乘強度重算下一輪門檻。
          lastSupplyPlanInputRef.current = supplyPlanInput;
          const supplyPlan = createSupplyPlan(supplyPlanInput);
          // 計畫內容不變時不建立新物件，避免每個 GPS 點都觸發一次多餘的 state 變更。
          const supplyPlanSignature = createSupplyPlanSignature(supplyPlan);
          if (supplyPlanSignature !== activeSupplyPlanSignatureRef.current) {
            activeSupplyPlanSignatureRef.current = supplyPlanSignature;
            setActiveSupplyPlan(supplyPlan);
          }
          const isSmartEnergyMode =
            settings.supplyReminderEnabled && smartEnergySupplyEnabled;
          const isSmartWaterMode =
            settings.supplyReminderEnabled && smartWaterSupplyEnabled;
          const hasSmartSupplyChannel = isSmartEnergyMode || isSmartWaterMode;
          const currentRound = supplyCountdownRoundRef.current;
          // 本輪倒數長度鎖定後保持固定，不隨環境、功率或天氣更新而飄移；
          // 只有使用者按下「已補給／已補水」時才會以當下資料重建該類別的倒數。
          const nextRound = hasSmartSupplyChannel
            ? (currentRound ??
              createSupplyCountdownRound(supplyPlan, currentState.elapsed))
            : null;
          if (hasSmartSupplyChannel && nextRound) {
            syncSupplyCountdownRound(nextRound);
          }
          const newCalories = currentState.calories + calIncrement;
          const newSweatSince =
            currentState.sweatSinceLastRefill + sweatResult.sweatLossMl;
          // 進度條以「本輪倒數已過比例」呈現；沒有本輪資料時退回 0。
          const calorieCountdownDurationSec =
            supplyCountdownDurationSec(nextRound, "calorie") ?? 0;
          const waterCountdownDurationSec =
            supplyCountdownDurationSec(nextRound, "water") ?? 0;
          const calorieCountdownElapsedSec = nextRound
            ? Math.max(0, (Date.now() - nextRound.calorieStartedAtMs) / 1_000)
            : 0;
          const waterCountdownElapsedSec = nextRound
            ? Math.max(0, (Date.now() - nextRound.waterStartedAtMs) / 1_000)
            : 0;
          const manualEnergyKind: SupplyIntervalKind | null =
            settings.supplyReminderEnabled && !isSmartEnergyMode
              ? settings.supplyEnergyTimeIntervalEnabled
                ? "energy-time"
                : settings.supplyEnergyDistanceIntervalEnabled
                  ? "energy-distance"
                  : null
              : null;
          const manualWaterKind: SupplyIntervalKind | null =
            settings.supplyReminderEnabled && !isSmartWaterMode
              ? settings.supplyWaterTimeIntervalEnabled
                ? "water-time"
                : settings.supplyWaterDistanceIntervalEnabled
                  ? "water-distance"
                  : null
              : null;
          const manualEnergyProgress =
            manualEnergyKind === "energy-time"
              ? (currentState.elapsed -
                  (intervalSupplyTrackerRef.current[manualEnergyKind] ?? 0)) /
                Math.max(1, settings.supplyEnergyTimeIntervalMinutes * 60)
              : manualEnergyKind === "energy-distance"
                ? (currentState.distance / 1000 -
                    (intervalSupplyTrackerRef.current[manualEnergyKind] ?? 0)) /
                  Math.max(0.1, settings.supplyEnergyDistanceIntervalKm)
                : 0;
          const manualWaterProgress =
            manualWaterKind === "water-time"
              ? (currentState.elapsed -
                  (intervalSupplyTrackerRef.current[manualWaterKind] ?? 0)) /
                Math.max(1, settings.supplyWaterTimeIntervalMinutes * 60)
              : manualWaterKind === "water-distance"
                ? (currentState.distance / 1000 -
                    (intervalSupplyTrackerRef.current[manualWaterKind] ?? 0)) /
                  Math.max(0.1, settings.supplyWaterDistanceIntervalKm)
                : 0;
          const calPct =
            isSmartEnergyMode && nextRound
              ? Math.min(
                  1,
                  calorieCountdownElapsedSec /
                    Math.max(1, calorieCountdownDurationSec),
                )
              : manualEnergyKind
                ? Math.min(1, Math.max(0, manualEnergyProgress))
                : Math.min(1, newCalories / supplyPlan.calorieTriggerKcal);
          const waterPct =
            isSmartWaterMode && nextRound
              ? Math.min(
                  1,
                  waterCountdownElapsedSec /
                    Math.max(1, waterCountdownDurationSec),
                )
              : manualWaterKind
                ? Math.min(1, Math.max(0, manualWaterProgress))
                : Math.min(1, newSweatSince / supplyPlan.waterTriggerMl);

          // 進度條以 setValue 直接更新，避免 Animated.timing(useNativeDriver: false)
          // 每 GPS 取樣（~3 秒）都會重啟、佔用 JS thread（R21）。
          // 再以量化值過濾：只有跨過 0.5% 一格才真的推送，因為 setValue 仍會讓
          // Animated.View 重繪一次，而倒數每秒只前進 0.055%，每個取樣都推送純屬浪費（R22）。
          const nextCalorieBar = resolveSupplyProgressUpdate(
            lastCalorieAnimTargetRef.current,
            calPct,
          );
          if (nextCalorieBar !== null) {
            lastCalorieAnimTargetRef.current = nextCalorieBar;
            calorieAnim.setValue(nextCalorieBar);
          }
          const nextWaterBar = resolveSupplyProgressUpdate(
            lastWaterAnimTargetRef.current,
            waterPct,
          );
          if (nextWaterBar !== null) {
            lastWaterAnimTargetRef.current = nextWaterBar;
            waterAnim.setValue(nextWaterBar);
          }

          // 智慧模式改由「本輪倒數歸零」觸發；提醒不因坡度而被延後或抑制。
          const calorieDue =
            settings.supplyReminderEnabled &&
            isSmartEnergyMode &&
            isSupplyCountdownDue(nextRound, "calorie");
          if (
            calorieDue &&
            !calorieReminderSentRef.current &&
            !pendingCalorieRef.current
          ) {
            calorieReminderSentRef.current = true;
            triggerSupplyReminder("calorie", supplyPlan);
          }

          const waterDue =
            settings.supplyReminderEnabled &&
            isSmartWaterMode &&
            isSupplyCountdownDue(nextRound, "water");
          if (
            waterDue &&
            !waterReminderSentRef.current &&
            !pendingWaterRef.current
          ) {
            waterReminderSentRef.current = true;
            triggerSupplyReminder("water", supplyPlan);
          }

          // ── 自訂補給品觸發 ──
          if (
            settings.supplyReminderEnabled &&
            settings.supplyItems &&
            settings.supplyItems.length > 0
          ) {
            for (const supplyItem of settings.supplyItems) {
              triggerCustomSupplyReminder(supplyItem);
            }
          }
          // 間隔補給提醒只由下方的 10 秒 timer 驅動：這裡（每個 GPS 取樣）
          // 再呼叫一次只是重複建立相同的判定物件與 reduce，對即時性毫無幫助（R22）。

          if (
            notifPermRef.current &&
            settings.notificationEnabled &&
            currentState.elapsed % 30 === 0
          ) {
          }
        },
      );
      if (!active) {
        sub.remove();
        return;
      }
      locationSubscription = sub;
      locationSubRef.current = sub;
    })();

    return () => {
      active = false;
      locationSubscription?.remove();
      if (locationSubRef.current === locationSubscription)
        locationSubRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    applyBearingForLocationMode,
    followUser,
    mapRideActive,
    isNavigating,
    gpxRoute,
    rideLocationTrackingMode,
    settings,
  ]);

  // Android 在室內、靜止或尚未鎖定 GPS 時可能完全不送出 speed 樣本。無樣本滿足既有
  // 靜止時間後，直接以 0 km/h 進入自動暫停；不依賴距離大於 0 或下一次定位回呼。
  // 但「剛按下開始」到首次定位完成之間本來就不會有樣本（權限對話框、衛星未鎖定），
  // 因此由 shouldAutoPauseOnMissingSamples 保留一段定位寬限期，避免騎乘一開始就卡在暫停。
  useEffect(() => {
    if (!mapRideActive) return;
    const watchdogStartedAtMs = Date.now();
    lastForegroundLocationSampleAtRef.current = watchdogStartedAtMs;
    rideStartedAtMsRef.current = watchdogStartedAtMs;
    receivedForegroundSampleSinceRideStartRef.current = false;
    const watchdog = setInterval(() => {
      const current = stateRef.current;
      const policy = getSportTrackingPolicy(current.sportType).autoPause;
      const autoPauseEnabledForSport =
        current.sportType !== "cycling" || settings.idleAutoPauseEnabled;
      // App 在背景時前景回呼可能被系統暫停，樣本由背景任務提供；此時暫停判定一律交給背景
      // 任務（`advanceBackgroundAutoPause`），否則背景期間的誤暫停會讓返回前景後補進來的
      // 移動點因 `status === "paused"` 只進軌跡、不進統計（R18）。
      if (
        !shouldRunMissingSampleWatchdog({
          isAppForeground: isAppForegroundRef.current,
          rideActive: current.status === "active",
          autoPauseEnabled: autoPauseEnabledForSport,
          autoPauseMode: policy.mode,
          nowMs: Date.now(),
          lastSampleAtMs: lastForegroundLocationSampleAtRef.current,
          rideStartedAtMs: rideStartedAtMsRef.current,
          receivedSampleSinceRideStart:
            receivedForegroundSampleSinceRideStartRef.current,
          stillForSeconds: policy.stillForSeconds,
        })
      )
        return;

      lowSpeedCountRef.current = 0;
      pausedElapsedRef.current = current.elapsed;
      dispatch({ type: "PAUSE", source: "automatic" });
      dispatch({ type: "LIVE_READINGS_STATIONARY" });
      if (settings.vibrationEnabled) vibrateMedium();
    }, 1_000);
    return () => clearInterval(watchdog);
  }, [
    dispatch,
    mapRideActive,
    settings.idleAutoPauseEnabled,
    settings.vibrationEnabled,
  ]);

  // ─── GPX 路線進度 ────────────────────────────────────────────────────────────
  // 僅保留已走過路段與剩餘距離的資料；不從 GPX 推導轉彎、上方提示或語音。
  const updateRouteProgress = useCallback(
    (lat: number, lon: number) => {
      if (!gpxRoute) return;
      const points = gpxRoute.points;
      // R20：整條 GPX（常見數千點）的 haversine 掃描是每個 GPS 取樣一次的主
      // 執行緒長停頓來源；帶入上一次的最近點索引後只掃描視窗內的點，提示失效
      // （偏離路線、切換路線）時函式會自動退回完整掃描。
      const nearest = findNearestRoutePoint({ lat, lon }, points, {
        hintIndex: nearestRouteIndexRef.current,
      });
      nearestRouteIndexRef.current = nearest?.index ?? null;
      setNearestIdx(nearest?.index ?? 0);
      const endPoint = points[points.length - 1];
      if (endPoint)
        setDistToEnd(haversineDistance(lat, lon, endPoint.lat, endPoint.lon));
    },
    [gpxRoute],
  );

  // ─── 開始/停止騎乘 ────────────────────────────────────────────────────────────
  const startRideInternal = useCallback(async () => {
    // R29（步驟三）：隔離排查法——逐一量測每個關鍵節點耗時（輸出於 Metro／logcat），
    // 找出真正超過 100ms 的步驟再針對它優化；每次按下開始只輸出一次，成本可忽略。
    console.time("StartRide_Permission");
    try {
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        Alert.alert(
          "定位服務未開啟",
          "請先在手機系統設定開啟定位服務，再開始騎乘紀錄。",
        );
        return;
      }
      const foregroundPermission =
        await Location.getForegroundPermissionsAsync();
      const permission =
        foregroundPermission.status === "granted"
          ? foregroundPermission
          : await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        Alert.alert(
          "需要定位權限",
          "開始騎乘需要精確定位權限，才能記錄距離、速度與軌跡。您可在系統設定中隨時重新開啟。",
        );
        return;
      }

      const backgroundLocationDisclosureAccepted =
        await requestBackgroundLocationDisclosure();
      if (!backgroundLocationDisclosureAccepted) {
        backgroundLocationDisclosureAcceptedRef.current = false;
      }
    } catch {
      Alert.alert("無法確認定位狀態", "請確認定位服務與權限後再試一次。");
      return;
    }
    console.timeEnd("StartRide_Permission");
    // R30：位置 Native API 預取必須等 active React commit 後才啟動，避免 bridge 呼叫搶占首次畫面提交。
    const rideStartSequence = rideStartSequenceRef.current;
    if (idlePauseTimerRef.current) clearTimeout(idlePauseTimerRef.current);
    idlePauseTimerRef.current = null;
    pausedAtRef.current = null;
    idleMonitorLastPositionRef.current = null;
    pausedElapsedRef.current = 0;
    // 開始按鈕的 busy 回饋已由 StartRideButton 葉節點處理；此處一次提交必要騎乘狀態，
    // 不再先讓大型 MapScreen 為 isStarting／transition pending 重繪，再提交 START。
    console.time("StartRide_Immediate");
    rideStartCommitRequestedAtRef.current = Date.now();
    console.time("StartRide_ReactCommit");
    dispatch({ type: "START", hydrationThresholdMl });
    setMapRideActive(true);
    setRideLocationTrackingMode((previous) =>
      previous === "full" ? previous : "full",
    );
    selectLocationCameraMode("heading-up", { deferRecenter: true });
    setTouchGuardEnabled(false);
    // 鏡頭計時器是副作用，放在 transition callback 外；避免排程期間漏掉相機對準。
    scheduleRideStartCameraRecenter();
    console.timeEnd("StartRide_Immediate");

    // 延遲初始化只在 active 畫面完成 React commit 後才交給 InteractionManager；
    // 僅排程 interaction 不代表畫面已提交，故不可在此處直接啟動同步初始化工作。
    pendingRideStartInitializationRef.current = async () => {
      if (rideStartSequenceRef.current !== rideStartSequence) return;
      // R39：按下開始後在通知欄顯示不可被使用者滑掉的常駐通知，直到結束騎乘才移除。
      void showRidingNotification();
      // 首次位置查詢會跨入 expo-location Native API；不可在啟動畫面 commit 前啟動。
      const initialKnownLocationPromise = Location.getLastKnownPositionAsync({
        maxAge: 2 * 60 * 1000,
        requiredAccuracy: 100,
      }).catch(() => null);
      console.time("StartRide_Deferred_Total");
      console.time("StartRide_Deferred_Sync");
      // 這些重初始化工作不需要立即完成，延遲到 UI 回饋完成後執行
      const initialAutoLapTotals: AutoLapTotals = {
      elapsedSec: 0,
      distanceM: 0,
      ascentM: 0,
      descentM: 0,
      powerWorkJ: 0,
      powerSampleDurationSec: 0,
    };
    const initialAutoLapIntervalM = Math.max(
      0,
      settings.autoLapDistanceKm * 1_000,
    );
    autoLapMilestoneStateRef.current = {
      enabled: settings.lapEnabled,
      intervalM: initialAutoLapIntervalM,
      nextDistanceM:
        settings.lapEnabled && initialAutoLapIntervalM > 0
          ? initialAutoLapIntervalM
          : null,
      laps: [],
      anchor: createAutoLapAnchor(initialAutoLapTotals),
      previousTotals: initialAutoLapTotals,
    };
    calorieReminderSentRef.current = false;
    waterReminderSentRef.current = false;
    // 先清掉上一趟的本輪倒數與強度樣本；首輪計畫改由下方 R16 區塊在快取位置與天氣回來後建立。
    roundEffortRef.current = EMPTY_ROUND_EFFORT;
    lastSupplyPlanInputRef.current = null;
    syncSupplyCountdownRound(null);
    calorieAnim.setValue(0);
    waterAnim.setValue(0);
    lastCalorieAnimTargetRef.current = 0;
    lastWaterAnimTargetRef.current = 0;
    lastLocationRef.current = null;
    lastAcceptedTrackPointRef.current = null;
    lastBgSyncTsRef.current = 0;
    setLiveTrail((previous) => (previous.length === 0 ? previous : []));
    setCurrentGrade((previous) => (previous === 0 ? previous : 0));
    prevAltRef.current = null;
    prevPosRef.current = null;
    liveElevationFilterRef.current = createLiveElevationFilterState();
    liveGradeRef.current = 0;
    powerWindowRef.current = [];
    gradeWindowRef.current = [];
    environmentSummaryRef.current = {
      sampleCount: 0,
      temperatureTotal: 0,
      humidityTotal: 0,
      windSpeedTotal: 0,
      headwindTotal: 0,
      precipitationTotal: 0,
      latestWeatherCode: undefined,
      hadLiveWeather: false,
    };
    lowSpeedCountRef.current = 0;
    nextAutoLapDistanceMRef.current = null;
    arrivedRef.current = false;
    // setMapRideActive／定位模式／觸控鎖已在按下按鈕的同步階段完成（R29），
    // 此處不再重複呼叫，避免延遲區塊又觸發一次不必要的畫面重繪。
    customSupplyAlertsRef.current = {};
    setCustomSupplyAlerts((previous) =>
      Object.keys(previous).length === 0 ? previous : {},
    ); // 重置自訂補給品提醒狀態
    recoverySessionRef.current = createNewRideSession();
    lastRecoverySnapshotAtRef.current = Date.now();
    void saveRideSessionSnapshot(recoverySessionRef.current);
    console.timeEnd("StartRide_Deferred_Sync");

    // 記錄騎乘開始座標（用於「回起點」功能）
    if (currentPos) {
      rideStartLocationRef.current = {
        lat: currentPos.lat,
        lon: currentPos.lon,
      };
    }

    // 初始化自訂補給品追蹤器
    supplyItemsTrackerRef.current = {};
    settings.supplyItems
      .filter((s) => s.enabled)
      .forEach((item) => {
        supplyItemsTrackerRef.current[item.id] = {
          lastTriggerTime: 0,
          lastTriggerDistance: 0,
          triggered: false,
          dismissTimeoutId: null,
          repeatIntervalId: null,
        };
      });
    intervalSupplyTrackerRef.current = {
      "energy-time": 0,
      "energy-distance": 0,
      "water-time": 0,
      "water-distance": 0,
    };
    intervalSupplyAlertsRef.current = {};
    intervalSupplyAlertsRef.current = {};
    setIntervalSupplyAlerts((previous) =>
      Object.keys(previous).length === 0 ? previous : {},
    );
    clearIntervalSupplyRepeatTimer();

    if (gpxRoute) setIsNavigating(true);

      // ── R16：畫面已切換為「騎乘中」，這裡才等待快取位置與天氣補上首輪補給計畫 ──
      // 位置是系統快取讀取（通常數十毫秒），天氣最多等 1.5 秒（見 resolveInitialWeather），
      // 兩者都只影響建議量，因此不得放在 dispatch({ type: "START" }) 之前。
      console.time("StartRide_Deferred_Location");
    const initialKnownLocation = await initialKnownLocationPromise;
    console.timeEnd("StartRide_Deferred_Location");
    if (rideStartSequenceRef.current !== rideStartSequence) return;
    console.time("StartRide_Deferred_Weather");
    const initialWeather = initialKnownLocation
      ? await resolveInitialWeather(
          initialKnownLocation.coords.latitude,
          initialKnownLocation.coords.longitude,
        )
      : weatherRef.current;
    console.timeEnd("StartRide_Deferred_Weather");
    if (rideStartSequenceRef.current !== rideStartSequence) return;
    // 首輪直接使用可信快取位置、快取／短時限天氣與物理功率推導；資料不足時才回退離線基準。
    // 等待期間 GPS 若已用實測位置建立本輪倒數，代表輸入更好，僅保留 GPS 的結果不覆蓋。
    if (!supplyCountdownRoundRef.current) {
      const initialSupplyPlanInput = buildInitialSupplyPlanInput({
        mode: settings.supplyCalculationMode,
        sportType: state.sportType,
        calorieThresholdKcal: settings.calorieThreshold,
        waterThresholdMl: hydrationThresholdMl,
        riderWeightKg: settings.weight,
        riderHeightCm: settings.height,
        riderAgeYears: estimateAgeYears ?? 32,
        bikeWeightKg: settings.bikeWeight ?? DEFAULT_ROAD_BIKE_MASS_KG,
        ftpW: estimateFtpW,
        sweatRateCalibrationMultiplier: settings.sweatRateCalibrationMultiplier,
        energyServingCarbohydrateG: settings.energyServingCarbohydrateG,
        energyCarbohydrateHourlyLimitMode:
          settings.energyCarbohydrateHourlyLimitMode,
        energyCarbohydrateHourlyLimitG: settings.energyCarbohydrateHourlyLimitG,
        snapshot: {
          speedMs: initialKnownLocation?.coords.speed,
          headingDeg: headingRef.current,
          gradePct: currentGrade,
          weather: initialWeather,
        },
      });
      const initialSupplyPlan = createSupplyPlan(initialSupplyPlanInput);
      setActiveSupplyPlan(initialSupplyPlan);
      lastBackgroundRoundSnapshotRef.current = "";
      if (
        settings.supplyReminderEnabled &&
        (smartEnergySupplyEnabled || smartWaterSupplyEnabled)
      ) {
        syncSupplyCountdownRound(createSupplyCountdownRound(initialSupplyPlan, 0));
      }
    }

    // 初始化背景狀態（確保背景中能計算距離和觸發補給提醒）
    console.time("StartRide_Deferred_BackgroundState");
    const lastPos =
      initialKnownLocation ?? (await Location.getLastKnownPositionAsync());
    await initBackgroundState({
      calorieThreshold: settings.calorieThreshold,
      waterThreshold: hydrationThresholdMl,
      supplyCalculationMode: settings.supplyCalculationMode,
      smartEnergySupplyEnabled,
      smartWaterSupplyEnabled,
      supplyReminderEnabled: settings.supplyReminderEnabled,
      notificationLocale: activeLanguage,
      sportType: state.sportType,
      autoLapEnabled: settings.lapEnabled,
      autoLapDistanceKm: settings.autoLapDistanceKm,
      autoPauseEnabled:
        state.sportType !== "cycling" || settings.idleAutoPauseEnabled,
      autoPauseSpeedBelowKmh: getSportTrackingPolicy(state.sportType).autoPause
        .speedBelowKmh,
      autoPauseStillForSeconds: getSportTrackingPolicy(state.sportType)
        .autoPause.stillForSeconds,
      autoPauseResumeAtOrAboveKmh: Math.max(
        AUTO_PAUSE_RESUME_THRESHOLD,
        getSportTrackingPolicy(state.sportType).autoPause.speedBelowKmh + 0.5,
      ),
      currentLat: lastPos?.coords.latitude ?? 0,
      currentLon: lastPos?.coords.longitude ?? 0,
      currentTimestamp: lastPos?.timestamp,
      currentAccuracy: lastPos?.coords.accuracy,
      supplyEnergyTimeIntervalEnabled: smartEnergySupplyEnabled
        ? false
        : settings.supplyEnergyTimeIntervalEnabled,
      supplyEnergyTimeIntervalMinutes: settings.supplyEnergyTimeIntervalMinutes,
      supplyEnergyDistanceIntervalEnabled: smartEnergySupplyEnabled
        ? false
        : settings.supplyEnergyDistanceIntervalEnabled,
      supplyEnergyDistanceIntervalKm: settings.supplyEnergyDistanceIntervalKm,
      supplyWaterTimeIntervalEnabled: smartWaterSupplyEnabled
        ? false
        : settings.supplyWaterTimeIntervalEnabled,
      supplyWaterTimeIntervalMinutes: settings.supplyWaterTimeIntervalMinutes,
      supplyWaterDistanceIntervalEnabled: smartWaterSupplyEnabled
        ? false
        : settings.supplyWaterDistanceIntervalEnabled,
      supplyWaterDistanceIntervalKm: settings.supplyWaterDistanceIntervalKm,
      riderProfile: {
        weightKg: settings.weight,
        heightCm: settings.height,
        ageYears: estimateAgeYears ?? 32,
        ftpW: estimateFtpW,
        bikeWeightKg: settings.bikeWeight ?? 10,
        sweatRateCalibrationMultiplier: settings.sweatRateCalibrationMultiplier,
        energyServingCarbohydrateG: settings.energyServingCarbohydrateG,
        energyCarbohydrateHourlyLimitMode:
          settings.energyCarbohydrateHourlyLimitMode,
        energyCarbohydrateHourlyLimitG: settings.energyCarbohydrateHourlyLimitG,
      },
      environment: weatherRef.current
        ? {
            temperatureC: weatherRef.current.temperature,
            humidityPct: weatherRef.current.humidity,
            windSpeedKmh: weatherRef.current.windSpeed,
            windDirection: weatherRef.current.windDirection,
            weatherCode: weatherRef.current.weatherCode,
            precipitationProb: weatherRef.current.precipitationProb,
          }
        : undefined,
    });
    console.timeEnd("StartRide_Deferred_BackgroundState");
    lastBackgroundRoundSnapshotRef.current = "";
    syncSupplyCountdownRound(supplyCountdownRoundRef.current);
    console.time("StartRide_Deferred_BackgroundTracking");
    const backgroundTrackingResult = backgroundLocationDisclosureAcceptedRef.current
      ? await startBackgroundLocationTrackingWithDiagnostics(
          settings.gpsAccuracy || "standard",
        )
      : null;
    const backgroundTrackingStarted = backgroundTrackingResult?.ok === true;
    console.timeEnd("StartRide_Deferred_BackgroundTracking");
    if (
      backgroundLocationDisclosureAcceptedRef.current &&
      !backgroundTrackingStarted
    ) {
      // R37：BG-4（start-error）不再彈阻斷 Alert。真正根因是 release 版 R8 移除了
      // expo-location 的 pika 內省資料（$__Pika.INSTANCE），使原生 Record 轉換
      // 退回 kotlin-reflect 路徑並拋出 NullPointerException；已由
      // android/app/proguard-rules.pro 的 keep 規則修復。此處只保留非阻斷提示，
      // 並在稍後自我修復，服務恢復後提示會自動消失。
      const needsSystemPermission =
        backgroundTrackingResult?.failure === "background-permission-denied";
      const failureCode = backgroundTrackingResult?.failure
        ? BACKGROUND_TRACKING_FAILURE_CODES[backgroundTrackingResult.failure]
        : BACKGROUND_TRACKING_FAILURE_CODES["start-error"];
      if (needsSystemPermission) {
        Alert.alert(
          "背景騎乘未啟用",
          `系統設定目前未允許背景定位，因此無法在鎖定螢幕時持續記錄。請在系統設定允許背景定位與電池不受限制，以維持完整軌跡。（診斷碼：${failureCode}）`,
          [
            { text: "稍後", style: "cancel" },
            {
              text: "前往系統設定",
              onPress: () => {
                void Linking.openSettings().catch(() => undefined);
              },
            },
          ],
        );
      } else {
        // R39：BG-4（start-error）不再顯示任何提示視窗；僅在背景靜默自我修復，
        // 服務恢復後由既有看門狗與回前景路徑維持追蹤，使用者不需被通知打擾。
        // R41：計時器存進 ref，卸載時一併清除，避免畫面已離開仍呼叫原生 API。
        if (backgroundTrackingRetryTimerRef.current)
          clearTimeout(backgroundTrackingRetryTimerRef.current);
        backgroundTrackingRetryTimerRef.current = setTimeout(() => {
          backgroundTrackingRetryTimerRef.current = null;
          if (!screenMountedRef.current) return;
          void ensureBackgroundLocationTracking(
            settings.gpsAccuracy || "standard",
          );
        }, 8_000);
      }
    }

    const loc =
      initialKnownLocation ?? (await Location.getLastKnownPositionAsync());
    if (loc) updateWeather(loc.coords.latitude, loc.coords.longitude);
    weatherTimerRef.current = setInterval(async () => {
      // R41：卸載後不得再回寫天氣 state（非同步 resolve 可能晚於 cleanup）。
      if (!screenMountedRef.current) return;
      const l = await Location.getLastKnownPositionAsync();
      if (!screenMountedRef.current) return;
      if (l) updateWeather(l.coords.latitude, l.coords.longitude);
    }, WEATHER_INTERVAL);
    console.timeEnd("StartRide_Deferred_Total");
    };
  }, [
    activeLanguage,
    clearIntervalSupplyRepeatTimer,
    currentGrade,
    currentPos,
    dispatch,
    estimateAgeYears,
    estimateFtpW,
    hydrationThresholdMl,
    gpxRoute,
    resolveInitialWeather,
    settings,
    smartEnergySupplyEnabled,
    smartWaterSupplyEnabled,
    scheduleRideStartCameraRecenter,
    selectLocationCameraMode,
    state.sportType,
    syncSupplyCountdownRound,
    updateWeather,
    calorieAnim,
    waterAnim,
    requestBackgroundLocationDisclosure,
  ]);

  /**
   * 開始騎乘入口。
   * 點擊後立即顯示「進行中」狀態（初始化含權限、位置與天氣預取，最長約 1.5 秒），
   * 並以 ref 防止重複觸發；無論流程成功、失敗或權限被拒都會解除該狀態。
   */
  const handleStart = useCallback(async (): Promise<void> => {
    if (startingRideRef.current) return;
    startingRideRef.current = true;
    try {
      await startRideInternal();
    } catch (error) {
      reportRecoverableIssue("[MapScreen] 開始騎乘失敗", error);
    } finally {
      startingRideRef.current = false;
    }
  }, [startRideInternal]);

  useEffect(() => {
    if (!mapRideActive) return;
    void updateBackgroundAutoLapSettings({
      enabled: settings.lapEnabled,
      distanceKm: settings.autoLapDistanceKm,
    });
  }, [mapRideActive, settings.autoLapDistanceKm, settings.lapEnabled]);

  const handlePause = useCallback(() => {
    pausedElapsedRef.current = state.elapsed;
    dispatch({ type: "PAUSE" });
  }, [dispatch, state.elapsed]);

  const handleResume = useCallback(() => {
    dispatch({ type: "RESUME" });
  }, [dispatch]);

  const handleSelectSportType = useCallback(
    (sportType: SportType) => {
      if (state.status === "active" || state.status === "paused") {
        Alert.alert(
          "活動進行中",
          "請先結束目前活動，再選擇不同運動模式，以維持本次紀錄的統計一致。 ",
        );
        return;
      }
      // 先更新即時 state，讓 Bottom Sheet 關閉後儀表板圖示與名稱立即同步；
      // 同步持久化為預設值，避免 idle 狀態的預設運動 effect 將選擇覆寫回去。
      setSportType(sportType);
      void updateSettings({ defaultSportType: sportType });
      setSportPickerQuery("");
      setSportPickerVisible(false);
    },
    [setSportType, state.status, updateSettings],
  );

  useEffect(() => {
    if (state.status !== "active") {
      autoLapMilestoneStateRef.current = null;
      nextAutoLapDistanceMRef.current = null;
      return;
    }
    const intervalM = Math.max(0, settings.autoLapDistanceKm * 1_000);
    const totals: AutoLapTotals = {
      elapsedSec: state.elapsed,
      distanceM: state.distance,
      ascentM: state.totalAscent,
      descentM: state.totalDescent,
      powerWorkJ: state.powerWorkJ,
      powerSampleDurationSec: state.powerSampleDurationSec,
    };
    const prior = autoLapMilestoneStateRef.current;
    const configurationChanged =
      !prior ||
      prior.enabled !== settings.lapEnabled ||
      prior.intervalM !== intervalM;
    const milestoneState: AutoLapMilestoneState = configurationChanged
      ? {
          enabled: settings.lapEnabled,
          intervalM,
          nextDistanceM:
            settings.lapEnabled && intervalM > 0
              ? (Math.floor(totals.distanceM / intervalM) + 1) * intervalM
              : null,
          laps: prior?.laps ?? state.laps,
          // 設定在活動途中變更時，從當前累計建立新錨點，不回填或重複舊分段。
          anchor: createAutoLapAnchor(
            configurationChanged && prior ? totals : (prior?.anchor ?? totals),
          ),
          previousTotals: totals,
        }
      : prior;
    const result = advanceAutoLapMilestones(totals, milestoneState);
    autoLapMilestoneStateRef.current = {
      enabled: settings.lapEnabled,
      intervalM,
      nextDistanceM: result.nextDistanceM,
      laps: result.laps,
      anchor: result.anchor,
      previousTotals: result.previousTotals,
    };
    nextAutoLapDistanceMRef.current = result.nextDistanceM;

    if (result.completedLaps.length > 0) {
      dispatch({
        type: "SYNC_AUTO_LAPS",
        laps: result.laps,
        anchor: {
          elapsedSec: result.anchor.elapsedSec,
          distanceM: result.anchor.distanceM,
          ascentM: result.anchor.ascentM,
          descentM: result.anchor.descentM,
          powerWorkJ: result.anchor.powerWorkJ,
          powerSampleDurationSec: result.anchor.powerSampleDurationSec,
        },
      });
    }
  }, [
    dispatch,
    settings.autoLapDistanceKm,
    settings.lapEnabled,
    state.distance,
    state.elapsed,
    state.laps,
    state.powerSampleDurationSec,
    state.powerWorkJ,
    state.status,
    state.totalAscent,
    state.totalDescent,
  ]);

  /**
   * 回到前景後的尾端補抓計時器。因為 `finalizeStopRide` 需要在結束騎乘時清除它們，
   * 這個 ref 與清除函式必須宣告在 `finalizeStopRide` 之前（R18）。
   */
  const backgroundTrailCatchUpTimersRef = useRef<ReturnType<typeof setTimeout>[]>(
    [],
  );

  const clearBackgroundTrailCatchUp = useCallback(() => {
    for (const timer of backgroundTrailCatchUpTimersRef.current)
      clearTimeout(timer);
    backgroundTrailCatchUpTimersRef.current = [];
  }, []);

  const finalizeStopRide = useCallback(async () => {
    // 在所有非同步儲存與後續畫面重設之前，封存這次騎乘完整統計。
    const completedRideSnapshot = createRideSummarySnapshot(stateRef.current);
    dispatch({ type: "STOP" });
    // 讓仍在等待快取位置／天氣的 R16 非阻塞初始化知道自己已失效，不得再寫入任何狀態。
    rideStartSequenceRef.current += 1;
    pendingRideStartInitializationRef.current = null;
    setMapRideActive(false);
    setIsNavigating(false);
    if (idlePauseTimerRef.current) clearTimeout(idlePauseTimerRef.current);
    idlePauseTimerRef.current = null;
    pausedAtRef.current = null;
    idleMonitorLastPositionRef.current = null;
    setRideLocationTrackingMode("full");
    locationSubRef.current?.remove();
    locationSubRef.current = null;
    await stopBackgroundLocationTracking();
    await clearBackgroundData(); // 清除背景軌跡數據避免存儲空間增長
    lastBgSyncTsRef.current = 0; // 重置去重時間戳
    clearBackgroundTrailCatchUp(); // 結束騎乘後不得再補抓背景軌跡
    // 結束騎乘時取消仍在等待中的「開始後鏡頭延遲對準」，避免對已停止的騎乘移動鏡頭（R29）。
    if (rideStartCameraTimerRef.current) {
      clearTimeout(rideStartCameraTimerRef.current);
      rideStartCameraTimerRef.current = null;
    }

    if (weatherTimerRef.current) clearInterval(weatherTimerRef.current);
    await cancelRidingNotification();
    await clearAllSmartSupplyDueNotifications();
    // R60：騎乘結束即完成課表工作階段，下次自由騎乘不再顯示。
    await clearActiveWorkout();
    setActiveWorkout(null);
    // 結束騎乘清除補給重複提醒計時器
    clearSupplyRepeatTimer();
    setCalorieAlert(false);
    setWaterAlert(false);
    syncSupplyCountdownRound(null);
    calorieReminderSentRef.current = false;
    waterReminderSentRef.current = false;
    pendingCalorieRef.current = false;
    pendingWaterRef.current = false;
    pendingSupplyPlansRef.current = {};
    supplySnoozedUntilRef.current = { calorie: 0, water: 0 };
    setSupplyRecommendedMl(undefined);
    setSupplyRecommendation(undefined);
    setActiveSupplyPlan(undefined);
    customSupplyAlertsRef.current = {};
    setCustomSupplyAlerts({}); // 重置自訂補給品提醒狀態
    supplyItemsTrackerRef.current = {}; // 重置自訂補給品追蹤器
    intervalSupplyTrackerRef.current = {
      "energy-time": 0,
      "energy-distance": 0,
      "water-time": 0,
      "water-distance": 0,
    };
    intervalSupplyAlertsRef.current = {};
    setIntervalSupplyAlerts({});
    clearIntervalSupplyRepeatTimer();

    // 結束騎乘前先保存節流中的最新恢復快照。恢復資料會保留至活動記錄確實寫入成功。
    await flushRecoverySnapshot();
    // 先不帶名稱儲存記錄，之後在摘要 Modal 取得名稱後更新；個人設定與環境摘要只保存在裝置上。
    try {
      const environmentSummary = environmentSummaryRef.current;
      const sampleCount = environmentSummary.sampleCount;
      const savedRecordId = await saveRecord(undefined, {
        riderWeightKg: settings.weight,
        bikeWeightKg: settings.bikeWeight ?? DEFAULT_ROAD_BIKE_MASS_KG,
        ftpW: estimateFtpW,
        autoRpeEnabled: settings.autoRpeEnabled,
        environment: {
          sampleCount,
          averageTemperatureC: sampleCount
            ? environmentSummary.temperatureTotal / sampleCount
            : undefined,
          averageHumidityPct: sampleCount
            ? environmentSummary.humidityTotal / sampleCount
            : undefined,
          averageWindSpeedKmh: sampleCount
            ? environmentSummary.windSpeedTotal / sampleCount
            : undefined,
          averageHeadwindMs: sampleCount
            ? environmentSummary.headwindTotal / sampleCount
            : undefined,
          averagePrecipitationProb: sampleCount
            ? environmentSummary.precipitationTotal / sampleCount
            : undefined,
          weatherCode: environmentSummary.latestWeatherCode,
          source: environmentSummary.hadLiveWeather
            ? "live-weather"
            : "offline-fallback",
        },
      });
      setSummaryRecordId(savedRecordId);
      if (!savedRecordId) throw new Error("活動記錄未建立");
      setSummarySnapshot(completedRideSnapshot);

      // 僅在歷史活動已成功保存後清除恢復資料，避免儲存空間不足時遺失本次騎乘。
      await clearSnapshot();
      if (recoverySessionRef.current) {
        await completeRideSession(recoverySessionRef.current);
        recoverySessionRef.current = null;
      }
      if (savedRecordId) {
        const calibrationResult = deriveAutomaticSweatCalibration({
          rides: [
            ...stateRef.current.records.filter(
              (record) => record.id !== savedRecordId,
            ),
            {
              id: savedRecordId,
              date: Date.now(),
              duration: stateRef.current.elapsed,
              movingTime: stateRef.current.elapsed,
              totalSweatMl: stateRef.current.totalSweatMl,
              avgPower: stateRef.current.avgPower,
              avgSpeed: stateRef.current.avgSpeed,
              totalAscent: stateRef.current.totalAscent,
              calculationProfile: {
                riderWeightKg: settings.weight,
                ftpW: estimateFtpW,
                environment: {
                  averageTemperatureC: sampleCount
                    ? environmentSummary.temperatureTotal / sampleCount
                    : undefined,
                  averageHumidityPct: sampleCount
                    ? environmentSummary.humidityTotal / sampleCount
                    : undefined,
                  averageHeadwindMs: sampleCount
                    ? environmentSummary.headwindTotal / sampleCount
                    : undefined,
                  averagePrecipitationProb: sampleCount
                    ? environmentSummary.precipitationTotal / sampleCount
                    : undefined,
                  weatherCode: environmentSummary.latestWeatherCode,
                },
              },
              supplyConfirmations: stateRef.current.supplyConfirmations,
            },
          ],
          currentMultiplier: settings.sweatRateCalibrationMultiplier,
          completedCalibrations: settings.sweatRateCalibrationCount,
          lastProcessedRideId: settings.sweatRateCalibrationLastRideId,
        });
        if (calibrationResult.applied) {
          await updateSettings({
            sweatRateCalibrationMultiplier: calibrationResult.nextMultiplier,
            sweatRateCalibrationCount: calibrationResult.nextCount,
            sweatRateCalibrationLastRideId: savedRecordId,
          });
        }
      }
      // 僅在本機儲存成功後重設本次騎乘暫態並清除當次路線、標記與即時軌跡圖層；保留目前 GPS 位置。
      setLiveTrail([]);
      clearAllNavigationLayers(true);
      setCurrentGrade(0);
      // 強度樣本屬於剛結束的那一趟騎乘：儲存後一律清空，下一趟重新累積。
      roundEffortRef.current = EMPTY_ROUND_EFFORT;
      lastSupplyPlanInputRef.current = null;
      prevAltRef.current = null;
      prevPosRef.current = null;
      liveElevationFilterRef.current = createLiveElevationFilterState();
      liveGradeRef.current = 0;
      cogSamplesRef.current = [];
      lastLocationRef.current = null;
      lastAcceptedTrackPointRef.current = null;
      speedWindowRef.current = [];
      powerWindowRef.current = [];
      gradeWindowRef.current = [];
      prevSpeedMsRef.current = 0;
      lowSpeedCountRef.current = 0;
      setShowSummary(true);
      if (settings.vibrationEnabled) vibrateSuccess();
    } catch {
      Alert.alert(
        "本機儲存失敗",
        "本次騎乘無法寫入裝置儲存空間。請確認可用空間後重新開啟 App，並避免在釋放空間前移除應用程式。",
      );
    }
  }, [
    clearAllNavigationLayers,
    clearBackgroundTrailCatchUp,
    clearIntervalSupplyRepeatTimer,
    clearSnapshot,
    clearSupplyRepeatTimer,
    dispatch,
    estimateFtpW,
    flushRecoverySnapshot,
    saveRecord,
    settings,
    syncSupplyCountdownRound,
    updateSettings,
  ]);

  const handleStop = useCallback(() => {
    Alert.alert("確認結束騎乘", "停止追蹤並儲存本次本機紀錄？", [
      { text: "繼續騎乘", style: "cancel" },
      {
        text: "結束並儲存",
        style: "destructive",
        onPress: () => {
          void finalizeStopRide();
        },
      },
    ]);
  }, [finalizeStopRide]);

  const locationModeControl = {
    "heading-up": {
      icon: "arrow.up.circle.fill" as const,
      label: t("map.headingUp"),
      accessibilityLabel: t("map.headingUpA11y"),
      color: "#34C759",
      backgroundColor: "rgba(52, 197, 89, 0.18)",
      isFreeHeading: false,
    },
    "free-heading": {
      icon: "hand.raised.fill" as const,
      label: t("map.freeHeading"),
      accessibilityLabel: t("map.freeHeadingA11y"),
      color: colorScheme === "dark" ? "#F9FAFB" : "#374151",
      backgroundColor: colorScheme === "dark" ? "#2C2C2E" : "#FFFFFF",
      isFreeHeading: true,
    },
    "north-up": {
      icon: "location.north.circle.fill" as const,
      label: t("map.northUp"),
      accessibilityLabel: t("map.northUpA11y"),
      color: "#34C759",
      backgroundColor: "rgba(52, 197, 89, 0.1)",
      isFreeHeading: false,
    },
  }[locationCameraMode];

  // R55：工具列抽離後，釘選與觸控鎖的互動邏輯留在畫面層。
  const handleToolbarPinPress = useCallback(() => {
    if (pinSelectMode) {
      if (centerPinLocation) {
        setPinnedLocation(centerPinLocation);
        setPinnedLocationLabel(null);
        setPinRouteInfo(null);
        setShowPinCard(true);
        setPinSelectMode(false);
        setCenterPinLocation(null);
      }
    } else if (currentPos) {
      setCenterPinLocation({ lat: currentPos.lat, lon: currentPos.lon });
      setPinAddress("");
      setPinnedLocationLabel(null);
      setPinAddressCandidates([]);
      setPinSelectMode(true);
    }
  }, [pinSelectMode, centerPinLocation, currentPos]);

  const handleToolbarTouchGuardPressIn = useCallback(
    (event: GestureResponderEvent) => {
      powerSavingManagerRef.current.onUserInteraction();
      if (touchGuardEnabled) beginTouchGuardHoldProgress(event);
    },
    [touchGuardEnabled, beginTouchGuardHoldProgress],
  );

  const handleToolbarClearNavigationLayers = useCallback(() => {
    Alert.alert(
      t("audit.clearNavigationLayersTitle"),
      t("audit.clearNavigationLayersBody"),
      [
        { text: t("audit.cancel"), style: "cancel" },
        {
          text: t("audit.clear"),
          style: "destructive",
          onPress: clearAllNavigationLayers,
        },
      ],
    );
  }, [t, clearAllNavigationLayers]);

  // R56：釘選地點卡片與觸控鎖遮罩抽離後，副作用留在畫面層。
  const handlePinClose = useCallback(() => {
    setShowPinCard(false);
    setPinnedLocation(null);
    setPinnedLocationLabel(null);
    setPinRouteInfo(null);
  }, []);

  const handlePinCalculateRoute = useCallback(() => {
    if (!currentPos || !pinnedLocation) return;
    setIsFetchingPinRoute(true);
    fetchBikeRoute(
      { latitude: currentPos.lat, longitude: currentPos.lon },
      { latitude: pinnedLocation.lat, longitude: pinnedLocation.lon },
      preferCycleway,
    )
      .then((result) => {
        setLastNavigationDataRefreshAt(Date.now());
        if (result) {
          setPinRouteInfo({
            distM: result.distanceM,
            durSec: result.durationSec,
            polyline: result.coordinates,
          });
        } else {
          setPinRouteInfo(null);
          Alert.alert(
            t("audit.noRoutableRouteTitle"),
            t("audit.noRoutableRouteBody"),
          );
        }
      })
      .catch(() => {
        setPinRouteInfo(null);
        Alert.alert(
          t("audit.routeServiceUnavailableTitle"),
          t("audit.routeServiceUnavailableBody"),
        );
      })
      .finally(() => {
        setIsFetchingPinRoute(false);
      });
  }, [currentPos, pinnedLocation, preferCycleway, t]);

  const handlePinStartNavigation = useCallback(() => {
    if (!pinRouteInfo || !pinnedLocation) {
      Alert.alert(t("audit.calculateRoute"), t("audit.calculateRouteFirst"));
      return;
    }
    const osmrRoute = {
      name: t("audit.pinnedNavigationName", {
        location: pinnedLocationLabel ?? t("audit.pinnedLocation"),
      }),
      points: pinRouteInfo.polyline.map((p) => ({
        lat: p.latitude,
        lon: p.longitude,
        ele: 0,
      })),
      totalDistance: pinRouteInfo.distM,
      totalAscent: 0,
      totalDescent: 0,
      estimatedDuration: pinRouteInfo.durSec,
      estimatedCalories: 0,
      elevationProfile: [],
      gradientDistribution: {},
      avgGradient: 0,
      maxGradient: 0,
    };
    startPinnedNavigationRoute(
      osmrRoute,
      t("audit.startingNavigation", {
        location: pinnedLocationLabel ?? t("audit.pinnedLocation"),
      }),
    );
    setShowPinCard(false);
  }, [
    pinRouteInfo,
    pinnedLocation,
    pinnedLocationLabel,
    startPinnedNavigationRoute,
    t,
  ]);

  const handleTouchGuardUserInteraction = useCallback(() => {
    powerSavingManagerRef.current.onUserInteraction();
  }, []);

  // R57：崩潰恢復橫幅與 POI 資訊卡抽離後，副作用留在畫面層。
  const handleRecoveryResume = useCallback(() => {
    if (!recoverySnapshot) return;
    dispatch({ type: "RESTORE", snapshot: recoverySnapshot });
    setMapRideActive(true);
    setShowRecoveryAlert(false);
    setRecoverySnapshot(null);
    void (async () => {
      if (await requestBackgroundLocationDisclosure()) {
        await startBackgroundLocationTracking(settings.gpsAccuracy || "standard");
      }
    })();
  }, [
    dispatch,
    recoverySnapshot,
    requestBackgroundLocationDisclosure,
    settings.gpsAccuracy,
  ]);

  const handleRecoveryDiscard = useCallback(() => {
    clearSnapshot();
    setShowRecoveryAlert(false);
    setRecoverySnapshot(null);
    // R39：放棄恢復即代表沒有進行中的騎乘，常駐通知必須一併移除。
    void cancelRidingNotification();
  }, [clearSnapshot]);

  const handlePoiPinDestination = useCallback(() => {
    if (!selectedPoi) return;
    setPinnedLocation({
      lat: selectedPoi.latitude,
      lon: selectedPoi.longitude,
    });
    setPinnedLocationLabel(selectedPoi.name);
    setPinRouteInfo(null);
    setShowPinCard(true);
    setSelectedPoi(null);
    mapRef.current?.animateCamera(
      {
        center: {
          latitude: selectedPoi.latitude,
          longitude: selectedPoi.longitude,
        },
        zoom: 16,
      },
      { duration: 320 },
    );
  }, [selectedPoi]);

  // 前台恢復流程（下方 AppState 監聽）需要「最新的補給計畫」來決定還原時的預設倒數長度；
  // 若把計畫放進該 effect 的依賴陣列，監聽器會隨每次計畫更新而重建，因此改用 ref 取值。
  const latestSupplyPlan =
    activeSupplyPlan ?? supplyRecommendation ?? fallbackSupplyPlan;
  const latestSupplyPlanRef = useRef<SupplyPlan>(latestSupplyPlan);
  useEffect(() => {
    latestSupplyPlanRef.current = latestSupplyPlan;
  }, [latestSupplyPlan]);

  // ─── 前台恢復背景數據（AppState 監聽） ───────────────────────────────────────────────────────
  // ─── 背景軌跡補抓（R18：背景／鎖屏期間由背景任務記錄，回前景後無縫接軌）──────────────────────
  /** 背景軌跡讀取中的重入保護；AppState 回復與尾端補抓可能幾乎同時觸發。 */
  const backgroundDrainInFlightRef = useRef(false);

  /**
   * 把背景任務在背景／鎖屏期間寫入的軌跡補進前景（含統計與恢復會話）。
   *
   * 背景任務每 5 秒才合併寫入一次 `@bike_bg_track_points`，且回到前景後任務不再執行
   * （`executionInfo.appState === "active"` 直接 return），因此單次讀取必定漏掉尾端；
   * 由 AppState 回復時呼叫，並依 `BACKGROUND_TRAIL_CATCH_UP_DELAYS_MS` 再補抓數次。
   *
   * 背景批次內的移動區間（`intervalSec > 0`）代表鎖屏期間確實有在騎；若前景因背景樣本
   * 中斷而自動暫停，必須先恢復「進行中」，否則這些點只會進軌跡、不計入距離與移動時間。
   * 手動暫停不在此限（由使用者明確決定）。
   */
  const drainBackgroundTrackPoints = useCallback(async () => {
    if (backgroundDrainInFlightRef.current) return;
    backgroundDrainInFlightRef.current = true;
    try {
      const backgroundPoints = await getBackgroundTrackPoints();
      if (backgroundPoints.length === 0) return;
      const merge = resolveBackgroundTrailMerge({
        points: backgroundPoints,
        lastSyncedTs: lastBgSyncTsRef.current,
        anchor: lastAcceptedTrackPointRef.current,
      });
      if (merge.lastSyncedTs > lastBgSyncTsRef.current)
        lastBgSyncTsRef.current = merge.lastSyncedTs;
      if (merge.accepted.length === 0) return;

      const currentRide = stateRef.current;
      if (
        currentRide.status === "paused" &&
        currentRide.pauseSource === "automatic" &&
        hasMovingBackgroundActivity(merge.accepted)
      ) {
        pausedAtRef.current = null;
        setRideLocationTrackingMode("full");
        dispatch({ type: "RESUME" });
      }

      setLiveTrail((previous) => [
        ...previous,
        ...merge.accepted.map((point) => ({
          latitude: point.latitude,
          longitude: point.longitude,
          segmentStart: point.segmentStart,
        })),
      ]);

      const recoverySession = recoverySessionRef.current;
      for (const point of merge.accepted) {
        dispatch({
          type: "LOCATION_UPDATE",
          point: {
            latitude: point.latitude,
            longitude: point.longitude,
            altitude: point.altitude ?? 0,
            speed: point.speed ?? 0,
            timestamp: point.timestamp,
            segmentStart: point.segmentStart,
          },
          power: point.powerW ?? 0,
          calories: point.caloriesKcal ?? 0,
          ascent: point.ascentM ?? 0,
          descent: point.descentM ?? 0,
          acceptedElevationM: point.acceptedElevationM,
          distanceM: point.segmentStart ? 0 : (point.distanceM ?? 0),
          intervalSec: point.intervalSec ?? 0,
          isBackgroundRecovery: true,
          powerSource: point.powerW !== undefined ? "estimated" : "unavailable",
          caloriesSource:
            point.caloriesKcal !== undefined ? "power-estimate" : "unavailable",
        });
        // 與前景路徑一致：背景段也必須寫入恢復會話，否則行程被系統終止後還原的軌跡會缺這段。
        if (recoverySession) {
          addTrackPoint(
            recoverySession,
            {
              timestamp: point.timestamp,
              latitude: point.latitude,
              longitude: point.longitude,
              altitude: point.altitude,
              speed: point.speed,
              accuracy: point.accuracy ?? undefined,
              segmentStart: point.segmentStart,
            },
            recoverySession.trackPoints.at(-1),
          );
        }
      }
      if (recoverySession) queueRecoverySnapshot(recoverySession);
      lastAcceptedTrackPointRef.current =
        merge.accepted.at(-1) ?? lastAcceptedTrackPointRef.current;
    } catch (error) {
      reportRecoverableIssue("[MapScreen] 背景軌跡補抓失敗", error);
    } finally {
      backgroundDrainInFlightRef.current = false;
    }
  }, [dispatch, queueRecoverySnapshot]);

  /** 回到前景後再補抓數次，補上背景任務尚未寫入本機的尾端軌跡。 */
  const scheduleBackgroundTrailCatchUp = useCallback(() => {
    for (const timer of backgroundTrailCatchUpTimersRef.current)
      clearTimeout(timer);
    backgroundTrailCatchUpTimersRef.current =
      BACKGROUND_TRAIL_CATCH_UP_DELAYS_MS.map((delayMs) =>
        setTimeout(() => void drainBackgroundTrackPoints(), delayMs),
      );
  }, [drainBackgroundTrackPoints]);

  useEffect(() => {
    const appStateRef = { current: AppState.currentState };
    const subscription = AppState.addEventListener(
      "change",
      async (nextState) => {
        if (
          appStateRef.current.match(/inactive|background/) &&
          nextState === "active" &&
          mapRideActive
        ) {
          try {
            // 回到前景時確保背景定位任務仍在執行；Android 可能在鎖定或省電期間終止前景服務。
            // R35：同意閘門是前提；AppState 會因權限視窗開關而變 active，未同意前不得再次啟動。
            if (backgroundLocationDisclosureAcceptedRef.current) {
              void ensureBackgroundLocationTracking(
                settings.gpsAccuracy || "standard",
              );
            }
            const bgState = await getBackgroundState();
            if (bgState?.autoPausedSec !== undefined) {
              dispatch({
                type: "SET_AUTO_PAUSED_SECONDS",
                totalSec: bgState.autoPausedSec,
              });
            }
            if (bgState?.nextAutoLapDistanceM !== undefined) {
              nextAutoLapDistanceMRef.current = bgState.nextAutoLapDistanceM;
            }
            if (
              bgState?.laps &&
              bgState.autoLapAnchor &&
              bgState.laps.length >= stateRef.current.laps.length
            ) {
              autoLapMilestoneStateRef.current = {
                enabled: bgState.autoLapEnabled === true,
                intervalM: Math.max(0, bgState.autoLapDistanceKm ?? 0) * 1_000,
                nextDistanceM: bgState.nextAutoLapDistanceM ?? null,
                laps: bgState.laps,
                anchor: bgState.autoLapAnchor,
                previousTotals: bgState.previousAutoLapTotals ?? {
                  elapsedSec: bgState.movingTimeSec ?? 0,
                  distanceM: bgState.totalDistanceM,
                  ascentM: bgState.totalAscentM ?? 0,
                  descentM: bgState.totalDescentM ?? 0,
                  powerWorkJ: bgState.powerWorkJ ?? 0,
                  powerSampleDurationSec: bgState.powerSampleDurationSec ?? 0,
                },
              };
              dispatch({
                type: "SYNC_AUTO_LAPS",
                laps: bgState.laps,
                anchor: {
                  elapsedSec: bgState.autoLapAnchor.elapsedSec,
                  distanceM: bgState.autoLapAnchor.distanceM,
                  ascentM: bgState.autoLapAnchor.ascentM,
                  descentM: bgState.autoLapAnchor.descentM,
                  powerWorkJ: bgState.autoLapAnchor.powerWorkJ,
                  powerSampleDurationSec:
                    bgState.autoLapAnchor.powerSampleDurationSec,
                },
              });
            }
            if (
              bgState?.trackingMode === "full" &&
              rideLocationTrackingMode === "idle_monitor"
            ) {
              pausedAtRef.current = null;
              setRideLocationTrackingMode("full");
              dispatch({ type: "RESUME" });
              // R40：背景任務在背景只會把模式標記為 full（不得在背景 stop／start 前景服務，
              // 否則 expo-location 原生會拋 ForegroundServiceStartNotAllowedException 並讓任務消失）。
              // 因此回到前景時必須以 full 選項重建任務，恢復完整取樣率。
              void setBackgroundLocationTrackingMode(
                settings.gpsAccuracy || "standard",
                "full",
              );
            }
            if (
              settings.supplyReminderEnabled &&
              bgState &&
              bgState.supplyReminderEnabled !== false
            ) {
              const backgroundSmartChannels =
                resolveSmartSupplyChannels(bgState);
              const restoreNowMs = Date.now();
              // 倒數制（R43）：回到前景時只看「本輪倒數是否已到期」。
              const liveRound = supplyCountdownRoundRef.current;
              // 回顧式強度樣本也要還原：行程被系統回收後前景累加器是空的，
              // 若不補上背景累加器，下一次確認補給會被誤判為「樣本不足」而失去強度修正。
              if (!liveRound) {
                roundEffortRef.current = normalizeRoundEffortAccumulator(
                  bgState.smartRoundEffortAccumulator,
                );
              }
              // 行程被系統回收後重建時，必須沿用背景保存的本輪倒數與到期點：
              // 已到期者立即維持待確認，未到期者不因為回到前景而重算成新的一輪。
              if (
                !liveRound &&
                (backgroundSmartChannels.energy || backgroundSmartChannels.water)
              ) {
                const restoredRound = seedSupplyCountdownRoundFromBackground({
                  nowMs: restoreNowMs,
                  elapsedSec: stateRef.current.elapsed,
                  plan: latestSupplyPlanRef.current,
                  calorie: {
                    durationSec: bgState.smartCalorieCountdownDurationSec,
                    dueAtMs: bgState.smartCalorieCountdownDueAtMs,
                    startedElapsedSec:
                      bgState.smartCalorieRoundStartedElapsedSec,
                  },
                  water: {
                    durationSec: bgState.smartWaterCountdownDurationSec,
                    dueAtMs: bgState.smartWaterCountdownDueAtMs,
                    startedElapsedSec: bgState.smartWaterRoundStartedElapsedSec,
                  },
                });
                if (restoredRound) syncSupplyCountdownRound(restoredRound);
              }
              const shouldSkipCalorieReminderRestore =
                backgroundNotificationConfirmationUntilRef.current.calorie >
                restoreNowMs;
              const shouldSkipWaterReminderRestore =
                backgroundNotificationConfirmationUntilRef.current.water >
                restoreNowMs;
              // 只有「本輪倒數已到期」且前景沒有同類別待確認提醒時才重新開啟彈窗；
              // 背景殘留的旗標不再單獨成為開啟條件，否則還沒到時間就會彈窗。
              if (
                !shouldSkipCalorieReminderRestore &&
                backgroundSmartChannels.energy &&
                resolveSmartSupplyCountdownRestore({
                  dueAtMs: bgState.smartCalorieCountdownDueAtMs,
                  nowMs: restoreNowMs,
                  pendingInForeground: pendingCalorieRef.current,
                })
              ) {
                calorieReminderSentRef.current = true;
                pendingCalorieRef.current = true;
                setCalorieAlert(true);
                void setBackgroundSupplyReminderPending("calorie", true);
              } else if (bgState.calorieReminderSent) {
                // 尚未到期卻殘留背景待確認旗標時必須清掉，否則每次切回前景
                // 都會讓還沒到時間的提醒提前彈出。
                void setBackgroundSupplyReminderPending("calorie", false);
              }
              if (
                !shouldSkipWaterReminderRestore &&
                backgroundSmartChannels.water &&
                resolveSmartSupplyCountdownRestore({
                  dueAtMs: bgState.smartWaterCountdownDueAtMs,
                  nowMs: restoreNowMs,
                  pendingInForeground: pendingWaterRef.current,
                })
              ) {
                waterReminderSentRef.current = true;
                pendingWaterRef.current = true;
                setWaterAlert(true);
                void setBackgroundSupplyReminderPending("water", true);
              } else if (bgState.waterReminderSent) {
                void setBackgroundSupplyReminderPending("water", false);
              }
            }
            // 軌跡恢復與補給提醒是獨立功能；即使使用者關閉提醒，也必須恢復鎖定期間的軌跡。
            // R18：合併邏輯統一抽到 `drainBackgroundTrackPoints`，尾端補抓會以相同規則再讀數次。
            await drainBackgroundTrackPoints();
            scheduleBackgroundTrailCatchUp();
            if (
              settings.supplyReminderEnabled &&
              bgState &&
              bgState.supplyReminderEnabled !== false
            ) {
              const foregroundIntervalConfig = {
                energy: {
                  timeEnabled: smartEnergySupplyEnabled
                    ? false
                    : settings.supplyEnergyTimeIntervalEnabled,
                  timeMinutes: settings.supplyEnergyTimeIntervalMinutes,
                  distanceEnabled: smartEnergySupplyEnabled
                    ? false
                    : settings.supplyEnergyDistanceIntervalEnabled,
                  distanceKm: settings.supplyEnergyDistanceIntervalKm,
                },
                water: {
                  timeEnabled: smartWaterSupplyEnabled
                    ? false
                    : settings.supplyWaterTimeIntervalEnabled,
                  timeMinutes: settings.supplyWaterTimeIntervalMinutes,
                  distanceEnabled: smartWaterSupplyEnabled
                    ? false
                    : settings.supplyWaterDistanceIntervalEnabled,
                  distanceKm: settings.supplyWaterDistanceIntervalKm,
                },
              };
              // 背景間隔旗標只有在「前景 tracker 也判定到期」時才恢復彈窗；
              // 背景時間基準若含暫停時間，會比前景更早到期，切回前景就會看到倒數未跑完的提醒。
              const dueIntervalKinds = new Set(
                getDueSupplyIntervals(
                  foregroundIntervalConfig,
                  intervalSupplyTrackerRef.current,
                  stateRef.current.elapsed,
                  stateRef.current.distance / 1000,
                  {},
                ),
              );
              const backgroundIntervalPending: [
                SupplyIntervalKind,
                boolean,
              ][] = [
                [
                  "energy-time",
                  bgState.intervalEnergyTimeReminderSent === true,
                ],
                [
                  "energy-distance",
                  bgState.intervalEnergyDistanceReminderSent === true,
                ],
                [
                  "water-time",
                  bgState.intervalWaterTimeReminderSent === true,
                ],
                [
                  "water-distance",
                  bgState.intervalWaterDistanceReminderSent === true,
                ],
              ];
              const restoredIntervalAlerts: Partial<
                Record<SupplyIntervalKind, boolean>
              > = {};
              for (const [kind, backgroundPending] of backgroundIntervalPending) {
                if (!backgroundPending) continue;
                if (dueIntervalKinds.has(kind)) {
                  restoredIntervalAlerts[kind] = true;
                } else {
                  void clearBackgroundSupplyIntervalPending(kind);
                }
              }
              if (Object.values(restoredIntervalAlerts).some(Boolean)) {
                intervalSupplyAlertsRef.current = restoredIntervalAlerts;
                setIntervalSupplyAlerts(restoredIntervalAlerts);
                setTouchGuardEnabled(false);
              }
            }
          } catch (error) {
            reportRecoverableIssue("[AppState] 恢復背景數據失敗", error);
          }
        }
        appStateRef.current = nextState;
      },
    );
    return () => {
      subscription.remove();
    };
  }, [
    mapRideActive,
    dispatch,
    rideLocationTrackingMode,
    settings.gpsAccuracy,
    settings.supplyEnergyDistanceIntervalEnabled,
    settings.supplyEnergyDistanceIntervalKm,
    settings.supplyEnergyTimeIntervalEnabled,
    settings.supplyEnergyTimeIntervalMinutes,
    settings.supplyReminderEnabled,
    settings.supplyWaterDistanceIntervalEnabled,
    settings.supplyWaterDistanceIntervalKm,
    settings.supplyWaterTimeIntervalEnabled,
    settings.supplyWaterTimeIntervalMinutes,
    settings.ttsEnabled,
    smartEnergySupplyEnabled,
    smartWaterSupplyEnabled,
    syncSupplyCountdownRound,
    drainBackgroundTrackPoints,
    scheduleBackgroundTrailCatchUp,
  ]);

  // ─── GPS 精度即時切換（騎乘中更改設定時自動重啟背景追蹤）────────────────────────────
  const prevGpsAccuracyRef = useRef<GpsAccuracyLevel>(
    settings.gpsAccuracy || "standard",
  );
  useEffect(() => {
    const currentAccuracy: GpsAccuracyLevel =
      settings.gpsAccuracy || "standard";
    if (
      mapRideActive &&
      backgroundLocationDisclosureAcceptedRef.current &&
      currentAccuracy !== prevGpsAccuracyRef.current
    ) {
      prevGpsAccuracyRef.current = currentAccuracy;
      (async () => {
        // R35：非手勢時機不得再走「會彈權限」的啟動路徑（Android 14 會以 BAL 封鎖並與揭露流程競態）。
        // 模式切換會以新精度在同一背景任務上重建（單飛、只讀權限），失敗時再由自我修復補上。
        await setBackgroundLocationTrackingMode(currentAccuracy, "full");
        await ensureBackgroundLocationTracking(currentAccuracy);
      })();
    } else {
      prevGpsAccuracyRef.current = currentAccuracy;
    }
  }, [settings.gpsAccuracy, mapRideActive]);

  // ─── 背景追蹤自我修復（騎乘中前景每 90 秒確認任務仍在執行）────────────────────────
  useEffect(() => {
    if (!mapRideActive || !isAppForeground || Platform.OS === "web") return;
    if (!backgroundLocationDisclosureAcceptedRef.current) return;
    const interval = setInterval(() => {
      void ensureBackgroundLocationTracking(settings.gpsAccuracy || "standard");
    }, 90_000);
    return () => clearInterval(interval);
  }, [mapRideActive, isAppForeground, settings.gpsAccuracy]);

  // ─── 電量低自動降級 GPS 精度 ──────────────────────────────────────────────────────
  const batteryDegradedRef = useRef(false);
  useEffect(() => {
    if (
      !mapRideActive ||
      Platform.OS === "web" ||
      !backgroundLocationDisclosureAcceptedRef.current
    )
      return;
    let cancelled = false;
    const checkBattery = async () => {
      try {
        const level = await Battery.getBatteryLevelAsync();
        const pct = Math.round(level * 100);
        if (pct > 0 && pct <= 20 && !batteryDegradedRef.current) {
          batteryDegradedRef.current = true;
          const currentAccuracy: GpsAccuracyLevel =
            settings.gpsAccuracy || "standard";
          if (currentAccuracy !== "power_saving") {
            // R35：低電量降級屬非手勢時機，改用只讀權限的模式切換，避免在被封鎖狀態下啟動前景服務。
            await setBackgroundLocationTrackingMode("power_saving", "full");
            void ensureBackgroundLocationTracking("power_saving");
            Alert.alert(
              "低電量提示",
              `電量剩餘 ${pct}%，已自動將背景 GPS 切換為省電模式以延長續航。`,
            );
          }
        } else if (pct > 30 && batteryDegradedRef.current) {
          // 電量恢復超過 30%，自動回升為用戶原本設定的精度
          batteryDegradedRef.current = false;
          const userAccuracy: GpsAccuracyLevel =
            settings.gpsAccuracy || "standard";
          // R35：同屬非手勢時機，只做模式切換；若因缺權限失敗，交由自我修復與 UI 提示接手。
          await setBackgroundLocationTrackingMode(userAccuracy, "full");
          void ensureBackgroundLocationTracking(userAccuracy);
          Alert.alert(
            "電量已恢復",
            `電量已回升至 ${pct}%，已自動恢復背景 GPS 為「${userAccuracy === "power_saving" ? "省電" : userAccuracy === "standard" ? "標準" : "高精度"}」模式。`,
          );
        }
      } catch {
        /* 忽略電量讀取失敗 */
      }
    };
    checkBattery();
    const interval = setInterval(() => {
      if (!cancelled) checkBattery();
    }, 60000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [mapRideActive, settings.gpsAccuracy]);

  // ─── Cleanup ─────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    screenMountedRef.current = true;
    return () => {
      screenMountedRef.current = false;
      locationSubRef.current?.remove();
      if (weatherTimerRef.current) clearInterval(weatherTimerRef.current);
      if (backgroundTrackingRetryTimerRef.current)
        clearTimeout(backgroundTrackingRetryTimerRef.current);
      if (autoRecenterTimerRef.current)
        clearTimeout(autoRecenterTimerRef.current);
      if (rideStartCameraTimerRef.current)
        clearTimeout(rideStartCameraTimerRef.current);
      // R41：防誤觸鎖的 4 個計時器原本不在卸載清理範圍，會持續持有已卸載畫面的閉包。
      if (touchGuardHoldTimerRef.current)
        clearInterval(touchGuardHoldTimerRef.current);
      if (touchGuardHoldSafetyTimerRef.current)
        clearTimeout(touchGuardHoldSafetyTimerRef.current);
      if (touchGuardInitialLockTimerRef.current)
        clearTimeout(touchGuardInitialLockTimerRef.current);
      if (touchGuardRelockTimerRef.current)
        clearTimeout(touchGuardRelockTimerRef.current);
      // R41：自訂補給品的重複提醒／自動關閉計時器同樣必須清除，否則會在背景
      // 持續觸發震動與音效。此處只清計時器，不動補給狀態與背景提醒開關。
      Object.values(supplyItemsTrackerRef.current).forEach((tracker) => {
        if (tracker.dismissTimeoutId) clearTimeout(tracker.dismissTimeoutId);
        if (tracker.repeatIntervalId) clearInterval(tracker.repeatIntervalId);
        tracker.dismissTimeoutId = null;
        tracker.repeatIntervalId = null;
      });
      clearBackgroundTrailCatchUp();
    };
  }, [clearBackgroundTrailCatchUp]);

  // ─── 騎乘進度快照（每 10 秒儲存一次，用於崩潰恢復）───────────────────────────────────────
  // `saveSnapshot` 的身分隨 ride state 每秒變動；必須用 ref 固定，否則此 interval 會被
  // 每秒重建，騎乘期間的進度快照實際上永遠不會寫入。
  const saveSnapshotRef = useRef(saveSnapshot);
  saveSnapshotRef.current = saveSnapshot;
  useEffect(() => {
    if (state.status !== "active" && state.status !== "paused") return;
    const timer = setInterval(() => {
      void saveSnapshotRef.current();
    }, 10000);
    return () => clearInterval(timer);
  }, [state.status]);

  // ─── 精簡導航閒置計時器（自動模式）─────────────────────────────────────────
  const resetIdleTimer = useCallback(() => {
    lastInteractionRef.current = Date.now();
    if (simplifiedNavVisible) setSimplifiedNavVisible(false);
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    if (settings.simplifiedNavMode === "auto" && isActive) {
      const idleSec = settings.simplifiedNavIdleSec ?? 30;
      idleTimerRef.current = setTimeout(() => {
        setSimplifiedNavVisible(true);
      }, idleSec * 1000);
    }
  }, [
    simplifiedNavVisible,
    settings.simplifiedNavMode,
    settings.simplifiedNavIdleSec,
    isActive,
  ]);

  // 騎乘開始時啟動閒置計時器
  useEffect(() => {
    if (isActive && settings.simplifiedNavMode === "auto") {
      resetIdleTimer();
    } else {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      setSimplifiedNavVisible(false);
    }
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, settings.simplifiedNavMode]);

  // ─── 按鍵控制補給提醒（已移除，使用 UI 按鈕替代）────────────────────────────────────────────────────────
  // react-native-key-event 與新版 Gradle 不兼容，補給提醒可通過 UI 按鈕關閉

  // ─── 計算值 ──────────────────────────────────────────────────────────────────
  const gpxPolyline = useMemo(() => {
    if (!gpxRoute) return [];
    return gpxRoute.points.map((p) => ({ latitude: p.lat, longitude: p.lon }));
  }, [gpxRoute]);

  const routeOverlays = useMemo<NavigationRouteOverlay[]>(() => {
    const overlays: NavigationRouteOverlay[] = [];
    if (sharedRoute) {
      overlays.push({
        id: "imported-gpx",
        coordinates: sharedRoute.points.map((point) => ({
          latitude: point.lat,
          longitude: point.lon,
        })),
        color: "#FF3B30",
        showDirectionArrows: activeNavigationRoute === sharedRoute,
      });
    }
    const pinColors = ["#007AFF", "#AF52DE", "#FF9500", "#34C759"];
    pinnedNavigationLayers.forEach((layer, index) => {
      overlays.push({
        id: layer.id,
        coordinates: layer.route.points.map((point) => ({
          latitude: point.lat,
          longitude: point.lon,
        })),
        color: pinColors[index % pinColors.length],
        // 釘選導航採乾淨折線顯示，避免留下難辨識的小箭頭。
        showDirectionArrows: false,
      });
    });
    return overlays;
  }, [activeNavigationRoute, pinnedNavigationLayers, sharedRoute]);

  // R23：不再為每個 GPS 取樣重建「已通過路徑」陣列。
  // 原本 `passedPolyline` 每次都要配置與整條路線等長的新陣列（數千個物件），
  // 是騎乘中持續卡頓的來源之一；改為傳出穩定身分的路線座標與已通過點數，
  // 由 LeafletMapView 只轉換新增尾段。
  const passedRouteCount = nearestIdx > 0 ? nearestIdx + 1 : 0;

  // 計算里程標記（每 1 公里一個）
  const kilometersMarkers = useMemo(() => {
    if (!gpxRoute || gpxRoute.points.length === 0) return [];
    return calculateKilometerMarkers(gpxRoute);
  }, [gpxRoute]);

  // 插值節點必須保持身分：每次 render 新建 AnimatedInterpolation 會讓
  // Animated.View 重新掛載監聽器（等於每個 GPS 取樣都白做一次，R22）。
  const calorieWidth = useMemo(
    () =>
      calorieAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ["0%", "100%"],
        extrapolate: "clamp",
      }),
    [calorieAnim],
  );

  const waterWidth = useMemo(
    () =>
      waterAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ["0%", "100%"],
        extrapolate: "clamp",
      }),
    [waterAnim],
  );

  // ── 倒數儀表（R43）───────────────────────────────────────────────────────────
  // 主數值顯示「本輪倒數剩餘時間」；倒數長度在該輪建立時以當下身體素質、環境與騎乘強度
  // 科學計算並鎖定（見 `lib/smart-supply-plan.ts` 的 `deriveCountdowns`）。
  // 倒數以絕對時間計時，暫停不停止；歸零即提醒，使用者確認後才重算下一輪。
  //
  // R52（B2 效能破口）：其餘補給顯示（流失量、手動間隔、汗率、進度條顏色）已移入
  // `components/supply-progress-panel.tsx`。該葉節點自行訂閱高頻讀數，主畫面不再
  // 因 `live` 變更而重繪；本頁只保留與 `live` 無關的倒數秒數。
  const calorieCountdownRemainingSec = supplyCountdownRemainingSec(
    supplyCountdownRound,
    "calorie",
  );
  const waterCountdownRemainingSec = supplyCountdownRemainingSec(
    supplyCountdownRound,
    "water",
  );

  const tabBarH = 60 + Math.max(insets.bottom, 8);

  // 地圖（WebView）子樹很重：這些 props 必須保持穩定身分，React.memo 才能真的擋掉
  // 每秒的計時／統計更新，否則地圖會跟著每個 tick 重新協調。
  const mapViewStyle = useMemo(
    () => [styles.map, { height: SCREEN_H - tabBarH }],
    [tabBarH],
  );
  const mapInitialRegion = useMemo(
    () => ({
      latitude: 25.0478,
      longitude: 121.5319,
      latitudeDelta: 0.05,
      longitudeDelta: 0.05,
    }),
    [],
  );
  const handleMapLongPress = useCallback(
    (lat: number, lon: number) => {
      setPinnedLocation({ lat, lon });
      setPinnedLocationLabel(null);
      setPinRouteInfo(null);
      setShowPinCard(true);
      scheduleAutoRecenter();
      // 視覺回饋：縮放到釘選位置
      mapRef.current?.animateCamera(
        { center: { latitude: lat, longitude: lon }, zoom: 18 },
        { duration: 300 },
      );
    },
    [scheduleAutoRecenter],
  );
  const handleMapPanDrag = useCallback(() => {
    // 使用者拖曳地圖＝一次互動：延後防誤觸鎖的閒置重鎖倒數（程式化鏡頭移動不會觸發）。
    noteTouchGuardInteraction();
    scheduleAutoRecenter();
  }, [noteTouchGuardInteraction, scheduleAutoRecenter]);
  // 觸控地圖（WebView 內）時由 Leaflet HTML 回報；自動調暗據此立即還原亮度。
  const handleMapUserInteraction = useCallback(() => {
    powerSavingManagerRef.current.onUserInteraction();
  }, []);
  const handleMapCenterChanged = useCallback(
    (lat: number, lon: number) => {
      if (pinSelectMode) {
        setCenterPinLocation({ lat, lon });
      }
    },
    [pinSelectMode],
  );
  const handleMapMoveEnd = useCallback(
    (bounds: PoiBounds) => {
      void loadPoiMarkersForBounds(bounds);
    },
    [loadPoiMarkersForBounds],
  );
  const handleMapRotateEnd = useCallback(
    (bearing: number) => {
      // 程式化的 COG 旋轉動畫結束時也會回報 rotateend；若回報角度與剛套用的角度相同，
      // 代表是我們自己造成的，不得因此停掉跟隨（否則騎乘中會反覆「停跟隨後又跳回」）。
      if (Date.now() < programmaticBearingUntilRef.current) return;
      if (
        lastAppliedBearingRef.current !== null &&
        resolveBearingDeltaDeg(lastAppliedBearingRef.current, bearing) <= 2
      ) {
        return;
      }
      scheduleAutoRecenter();
    },
    [scheduleAutoRecenter],
  );
  const handlePoiMarkerPress = useCallback(
    (id: string) => {
      const poi = visiblePoiMarkers.find((marker) => marker.id === id);
      if (poi) setSelectedPoi(poi);
    },
    [visiblePoiMarkers],
  );

  // ─── 渲染 ────────────────────────────────────────────────────────────────────
  return (
    <View
      style={styles.container}
      onTouchStart={() => {
        powerSavingManagerRef.current.onUserInteraction();
        noteTouchGuardInteraction();
      }}
    >
      {/* ── 崩潰恢復橫幅（R57 抽離至 components/ride-recovery-banner.tsx） ── */}
      <RideRecoveryBanner
        visible={showRecoveryAlert}
        snapshot={recoverySnapshot}
        insetsTop={insets.top}
        onResume={handleRecoveryResume}
        onDiscard={handleRecoveryDiscard}
      />

      {/* ── R61 摔車偵測警示（確認倒數／已發出警報） ── */}
      {incidentPhase !== "idle" && (
        <View
          style={[
            styles.incidentBannerWrap,
            { top: insets.top + (showRecoveryAlert ? 96 : 8) },
          ]}
        >
          <IncidentAlertBanner
            phase={incidentPhase}
            remainingSec={incidentRemainingSec}
            onCancel={handleIncidentCancel}
            onCallEmergency={handleIncidentCall}
            onSendSms={handleIncidentSendSms}
            hasEmergencyContact={settings.emergencyContactPhone.trim().length > 0}
          />
        </View>
      )}

      {/* ── 全螢幕地圖（Leaflet WebView） ── */}
      <LeafletMapView
        ref={mapRef}
        style={mapViewStyle}
        initialRegion={mapInitialRegion}
        onPanDrag={handleMapPanDrag}
        onUserInteraction={handleMapUserInteraction}
        onMapLongPress={handleMapLongPress}
        currentPos={currentPos}
        gpxPolyline={gpxPolyline}
        routeOverlays={routeOverlays}
        passedRouteCoords={gpxPolyline}
        passedRouteCount={passedRouteCount}
        liveTrail={liveTrail}
        returnPolyline={EMPTY_RETURN_POLYLINE}
        isOffRoute={isOffRoute}
        centerPinLocation={pinSelectMode ? centerPinLocation : null}
        onMapCenterChanged={handleMapCenterChanged}
        onMapMoveEnd={handleMapMoveEnd}
        kilometersMarkers={kilometersMarkers}
        poiMarkers={visiblePoiMarkers}
        onPoiMarkerPress={handlePoiMarkerPress}
        onMapRotateEnd={handleMapRotateEnd}
      />

      {/* ── 釘選地址覆蓋層（R57 抽離至 components/pin-address-overlay.tsx） ── */}
      <PinAddressOverlay
        visible={pinSelectMode}
        insetsTop={insets.top}
        address={pinAddress}
        onAddressChange={(value) => {
          setPinAddress(value);
          setPinAddressCandidates([]);
          setPinAddressNotice(null);
        }}
        isResolving={isResolvingPinAddress}
        onResolveAddress={() => {
          void handleResolvePinAddress();
        }}
        notice={pinAddressNotice}
        candidates={pinAddressCandidates}
        onSelectCandidate={selectPinAddressDestination}
        recentSearches={recentAddressSearches}
      />

      {/* ── 右側工具列（R55 抽離至 components/map-toolbar.tsx） ── */}
      <MapToolbar
        insets={insets}
        isActive={isActive}
        mapRideActive={mapRideActive}
        locationModeControl={locationModeControl}
        onCycleLocationCameraMode={cycleLocationCameraMode}
        showTouchGuard={settings.touchGuardEnabled}
        touchGuardEnabled={touchGuardEnabled}
        touchGuardUnlockHoldMs={settings.touchGuardUnlockHoldMs}
        onEnableTouchGuard={() => setTouchGuardEnabled(true)}
        onTouchGuardPressIn={handleToolbarTouchGuardPressIn}
        onTouchGuardPressOut={resetTouchGuardHoldProgress}
        onTouchGuardLongPress={completeTouchGuardUnlock}
        hasExistingRouteLayers={hasExistingRouteLayers}
        onClearNavigationLayers={handleToolbarClearNavigationLayers}
        simplifiedNavMode={settings.simplifiedNavMode}
        simplifiedNavVisible={simplifiedNavVisible}
        onShowSimplifiedNav={() => setSimplifiedNavVisible(true)}
        pinSelectMode={pinSelectMode}
        onPinPress={handleToolbarPinPress}
      />

      {/* ── 底部面板（螢幕下方三分之一，可上滑展開） ── */}
      <Animated.View
        {...panResponder.panHandlers}
        style={[styles.panel, { height: panelAnim, paddingBottom: 0 }]}
      >
        {/* 拖拉把手 */}
        <View style={styles.handleArea}>
          <View style={styles.panelHandle} />
          {/* 天氣列 */}
          {/* ── 天氣列（R57 抽離至 components/weather-strip.tsx） ── */}
          <WeatherStrip
            weather={weather}
            isActive={isActive}
            relativeWindInfo={relativeWindInfo}
            isPaused={isPaused}
          />
        </View>

        {/* ── 儀表板（R53：收縮六格 ＋ 展開溢位格 ＋ 摘要列，皆由葉節點自行訂閱高頻讀數） ── */}
        <RideDashboardPanel
          sportType={state.sportType}
          isActive={isActive}
          currentGrade={currentGrade}
          panelExpanded={panelExpanded}
          dashPanelFields={dashPanelFields}
          dashOverflowFields={dashOverflowFields}
          dashboardSummaryKeys={dashboardSummaryKeys}
          dashboardColumnCount={dashboardColumnCount}
          dashboardCellWidth={dashboardCellWidth}
          dashboardCellMinHeight={dashboardCellMinHeight}
          totalPausedSec={state.totalPausedSec}
          gradeDistribution={state.gradeDistribution}
          gradeAscentDistribution={state.gradeAscentDistribution}
        >
            {/* R52：補給進度區塊已抽成葉節點（自行訂閱高頻讀數，主畫面不再每秒重繪） */}
            <SupplyProgressPanel
              isActive={isActive}
              settings={settings}
              smartEnergySupplyEnabled={smartEnergySupplyEnabled}
              smartWaterSupplyEnabled={smartWaterSupplyEnabled}
              calorieTriggerKcal={dashboardSupplyPlan.calorieTriggerKcal}
              waterTriggerMl={dashboardSupplyPlan.waterTriggerMl}
              calorieCountdownRemainingSec={calorieCountdownRemainingSec}
              waterCountdownRemainingSec={waterCountdownRemainingSec}
              supplyItemsTrackerRef={supplyItemsTrackerRef}
              intervalSupplyTrackerRef={intervalSupplyTrackerRef}
              pendingCalorie={pendingCalorieRef.current || calorieAlert}
              pendingWater={pendingWaterRef.current || waterAlert}
              customSupplyAlerts={customSupplyAlerts}
              onConfirmCustomSupply={handleConfirmCustomSupply}
              calorieWidth={calorieWidth}
              waterWidth={waterWidth}
            />

            {/* ── R44 核心騎乘洞察（體力／功率指導／ClimbPro）── */}
            <RideInsightPanel
              isActive={isActive}
              gradePct={currentGrade}
              headwindMs={headwindMsRef.current}
              airDensityKgM3={airDensityRef.current}
            />

            {/* ── R60 結構化課表進度（ZWIFT 式提示）── */}
            {activeWorkout && (
              <WorkoutProgressPanel
                workout={activeWorkout.workout}
                ftpW={settings.ftp}
                ttsEnabled={settings.ttsEnabled}
              />
            )}
        </RideDashboardPanel>

        {/* ── 控制按鈕（R57 抽離至 components/ride-control-buttons.tsx） ── */}
        <RideControlButtons
          isActive={isActive}
          isRiding={isRiding}
          sportType={state.sportType}
          panelExpanded={panelExpanded}
          onOpenSportPicker={() => setSportPickerVisible(true)}
          onStart={handleStart}
          onPause={handlePause}
          onResume={handleResume}
          onStop={handleStop}
          onTogglePanel={() => togglePanel(!panelExpanded)}
        />
      </Animated.View>

      {/* ── 運動選擇器 Modal（R56 抽離至 components/sport-picker-modal.tsx） ── */}
      <SportPickerModal
        visible={sportPickerVisible}
        onClose={() => setSportPickerVisible(false)}
        insetsBottom={insets.bottom}
        query={sportPickerQuery}
        onQueryChange={setSportPickerQuery}
        options={sportPickerOptions}
        selectedSportType={state.sportType}
        onSelectSport={handleSelectSportType}
      />

      {/* ── 補給 Modal（R57 抽離至 components/supply-alert-modal.tsx） ── */}
      <SupplyAlertModal
        supplyReminderEnabled={settings.supplyReminderEnabled}
        calorieAlert={calorieAlert}
        waterAlert={waterAlert}
        sortedActiveAlerts={sortedActiveAlerts}
        supplyItems={settings.supplyItems}
        intervalSupplyAlerts={intervalSupplyAlerts}
        supplyEnergyTimeIntervalMinutes={settings.supplyEnergyTimeIntervalMinutes}
        supplyEnergyDistanceIntervalKm={settings.supplyEnergyDistanceIntervalKm}
        supplyWaterTimeIntervalMinutes={settings.supplyWaterTimeIntervalMinutes}
        supplyWaterDistanceIntervalKm={settings.supplyWaterDistanceIntervalKm}
        smartEnergySupplyEnabled={smartEnergySupplyEnabled}
        smartWaterSupplyEnabled={smartWaterSupplyEnabled}
        onConfirmCustomSupply={handleConfirmCustomSupply}
        onConfirmIntervalSupply={handleConfirmIntervalSupply}
        onConfirmCalorie={handleConfirmCalorieSupply}
        onConfirmWater={handleConfirmWaterSupply}
        onSnoozeSupply={handleSnoozeSupply}
        onClearAllSupplyNotifications={clearAllSupplyNotifications}
      />

      {/* ── 騎乘摘要 Modal ── */}
      <RideSummaryModal
        visible={showSummary}
        recordId={summaryRecordId}
        snapshot={summarySnapshot}
        onClose={async (routeName, mediaItems) => {
          setShowSummary(false);
          if (summaryRecordId) {
            await updateRideActivity(summaryRecordId, {
              ...(routeName?.trim() ? { name: routeName.trim() } : {}),
              ...(mediaItems !== undefined ? { mediaItems } : {}),
            });
          }
          setSummaryRecordId(null);
          setSummarySnapshot(null);
          dispatch({ type: "RESET" });
        }}
      />

      {/* ── 精簡導航模式（R53：均速由葉節點自行訂閱高頻讀數）── */}
      <SimplifiedNavOverlayLive
        visible={simplifiedNavVisible}
        onDismiss={() => {
          setSimplifiedNavVisible(false);
          resetIdleTimer();
        }}
        speed={state.currentSpeed ?? 0}
        distance={(state.distance ?? 0) / 1000}
        remainingDist={distToEnd !== null ? distToEnd / 1000 : undefined}
        currentTime={new Date().toLocaleTimeString("zh-TW", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        })}
        elapsedTime={formatDuration(state.elapsed ?? 0)}
        grade={currentGrade}
        power={state.currentPower}
        calories={Math.round(state.calories)}
        pausedTime={formatDuration(state.totalPausedSec ?? 0)}
        totalAscent={state.totalAscent}
        currentAltitude={state.currentAltitude}
        fields={settings.simplifiedModeFields}
        fieldOrder={settings.simplifiedModeFieldOrder}
      />

      {/* ── POI 資訊卡（R57 抽離至 components/poi-info-card.tsx） ── */}
      <PoiInfoCard
        poi={selectedPoi}
        bottomOffset={dynamicCollapsedH + 16}
        isRTL={isRTL}
        currentPos={currentPos}
        onClose={() => setSelectedPoi(null)}
        onPinDestination={handlePoiPinDestination}
      />

      {/* ── 釘選地點卡片（R56 抽離至 components/pin-location-card.tsx） ── */}
      <PinLocationCard
        visible={showPinCard}
        pinnedLocation={pinnedLocation}
        pinnedLocationLabel={pinnedLocationLabel}
        bottomOffset={dynamicCollapsedH + 16}
        isFetchingPinRoute={isFetchingPinRoute}
        pinRouteInfo={pinRouteInfo}
        lastNavigationDataRefreshAt={lastNavigationDataRefreshAt}
        onRefreshMapData={handleRefreshPinMapData}
        onCalculateRoute={handlePinCalculateRoute}
        onStartNavigation={handlePinStartNavigation}
        onClose={handlePinClose}
      />

      {/* ── 觸控鎖遮罩（R56 抽離至 components/touch-guard-overlay.tsx） ── */}
      <TouchGuardOverlay
        visible={touchGuardEnabled && isActive}
        insetsTop={insets.top}
        unlockHoldMs={settings.touchGuardUnlockHoldMs}
        hintOpacity={touchGuardHintOpacity}
        pointerActiveRef={touchGuardPointerActiveRef}
        holdProgress={touchGuardHoldProgress}
        holdLabel={touchGuardHoldLabel}
        showUnlockSuccess={showTouchGuardUnlockSuccess}
        unlockSuccessOpacity={touchGuardUnlockSuccessOpacity}
        unlockSuccessScale={touchGuardUnlockSuccessScale}
        onUserInteraction={handleTouchGuardUserInteraction}
        onHoldStart={beginTouchGuardHoldProgress}
        onHoldReset={resetTouchGuardHoldProgress}
        onUnlockComplete={completeTouchGuardUnlock}
      />

      {showTouchGuardUnlockSuccess && (
        <Animated.View
          style={[
            styles.touchGuardUnlockSuccess,
            {
              top: insets.top + 56,
              opacity: touchGuardUnlockSuccessOpacity,
              pointerEvents: "none",
              transform: [{ scale: touchGuardUnlockSuccessScale }],
            },
          ]}
        >
          <Text style={styles.touchGuardUnlockSuccessCheck}>✓</Text>
        </Animated.View>
      )}
      <BackgroundLocationDisclosure
        visible={backgroundLocationDisclosureVisible}
        onDecision={handleBackgroundLocationDisclosureDecision}
      />
    </View>
  );
}

// ─── 子元件 ───────────────────────────────────────────────────────────────────

/** 風強分級 → i18n key；分級來源為 lib/weather-service 的 getWindIntensity。 */


// R53：`DashMetric` 已移入 components/ride-dashboard-panel.tsx（B2 效能重構）。

// ─── 樣式 ─────────────────────────────────────────────────────────────────────
