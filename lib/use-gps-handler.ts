/**
 * useGpsHandler - GPS 訂閱與軌跡處理 Hook (從 map.tsx 抽離)
 *
 * 負責：
 * - GPS 訂閱 (Location.watchPositionAsync)
 * - 軌跡品質評估 (evaluateTrackPointWithStartConfirmation)
 * - COG 航向計算與鏡頭命令節流
 * - 自動暫停/恢復邏輯
 * - 即時坡度計算（6 m 區間、±20% 離群限制、5 點滑動平均）
 * - 功率、卡路里、汗量、補給計畫即時更新
 * - 崩潰恢復 session 軌跡點累加
 * - 偏離路線、重新規劃、抵達目的地偵測
 * - 降雨臨近語音警示
 */

import { useEffect, startTransition } from "react";
import * as Location from "expo-location";
import { Alert } from "react-native";
import { evaluateTrackPointWithStartConfirmation, type TrackQualityPoint } from "@/lib/track-point-quality";
import {
  calculateCourseOverGround,
  findNextRouteTurn,
  resolveNavigationCog,
  stabilizeCogHeading,
  shouldWakeForUpcomingTurn,
  TURN_SPEAK_DISTANCE_M,
  type CogPoint,
} from "@/lib/cog-navigation";
import { resolveTurnIndicatorDisplay, type TurnIndicatorDisplay } from "@/lib/turn-indicator";
import { resolveLocationCameraInstruction, shouldApplyCogRotation, type LocationCameraMode } from "@/lib/map-location-mode";
import { shouldCommandBearingChange, shouldCommandCameraMove } from "@/lib/map-camera-throttle";
import { normalizeAutoPauseSpeedKmh, resolveAutoPauseResumeThresholdKmh } from "@/lib/background-auto-pause";
import { resolveMovingGapIntervalSec, resolveStatisticsIntervalSec, resolveStatisticsSpeedMs } from "@/lib/activity-statistics";
import { getHeadwindMs, getRelativeWindInfo, type WeatherData } from "@/lib/weather-service";
import type { AppSettings, SupplyItem } from "@/lib/settings-context";
import type { RideSession, RideTrackPoint } from "@/lib/ride-recovery/ride-session-recovery";
import { calculatePower, DEFAULT_ROAD_BIKE_MASS_KG, haversineDistance } from "@/lib/power-calc";
import { calculateVamMPerHour, estimateSportCalories, getSportTrackingPolicy } from "@/lib/sport-metrics";
import { calculatePersonalizedCalories } from "@/lib/personalized-ride-calculations";
import { calculateSweatLoss } from "@/lib/hydration-calc";
import { createSupplyPlan, createSupplyPlanSignature, type SupplyPlan, type SupplyPlanInput } from "@/lib/smart-supply-plan";
import { resolveSupplyProgressUpdate } from "@/lib/supply-progress";
import { createSupplyCountdownRound, isSupplyCountdownDue, supplyCountdownDurationSec, type SupplyCountdownRound } from "@/lib/supply-countdown-round";
import { accumulateRoundEffort, type RoundEffortAccumulator } from "@/lib/supply-round-effort";
import { acceptLiveElevationDelta, clampVirtualPowerForRider, createLiveElevationFilterState, isTrustworthyVirtualPowerPeak, type LiveElevationFilterState } from "@/lib/live-elevation-filter";
import { createLiveGradeState, pushLiveGradeSample, type LiveGradeState } from "@/lib/live-grade";
import { shouldTrackRideLocation } from "@/lib/ride-tracking-lifecycle";
import type { SupplyIntervalTracker } from "@/lib/supply-interval";
import type { RideAction, RideState } from "@/lib/ride-context";
import type { LeafletMapHandle } from "@/components/leaflet-map";
import type { BackgroundState } from "@/lib/background-state";
import type { SmartPowerSavingManager } from "@/lib/power-saving/smart-power-saving-system";
import { hasReliableRideMovement, shouldZeroLiveRideReadings } from "@/lib/live-ride-readings";
import { IDLE_MONITOR_DISTANCE_INTERVAL_M, IDLE_MONITOR_SAMPLE_INTERVAL_MS, shouldResumeFromIdleMonitor, type RideLocationTrackingMode } from "@/lib/idle-auto-pause";
import type { GpsAccuracyLevel, BackgroundTrackingMode } from "@/lib/background-location";

const LOCATION_INTERVAL_SEC = 3;
const AUTO_PAUSE_RESUME_THRESHOLD = 1.8;
const WEATHER_MOVE_TRIGGER_M = 3_000;
const DEFAULT_FOLLOW_ZOOM = 17;
const TURN_ZOOM_BOOST = 18;
const OFF_ROUTE_ALERT_COOLDOWN_MS = 30_000;
const OFF_ROUTE_REROUTE_TRIGGER_MS = 30_000;
const OFF_ROUTE_REROUTE_DISPLACEMENT_M = 80;
const ARRIVAL_RADIUS_M = 30;
const ARRIVAL_CONFIRM_SAMPLES = 3;
/** map.tsx 自訂補給品觸發追蹤器；與 CustomSupplyTracker 結構一致。 */
type SupplyItemTracker = {
  lastTriggerTime: number;
  lastTriggerDistance: number;
  triggered: boolean;
  dismissTimeoutId: ReturnType<typeof setTimeout> | null;
  repeatIntervalId: ReturnType<typeof setInterval> | null;
};
/** map.tsx 即時軌跡點元素；與 liveTrail state 的元素型別一致。 */
type LiveTrailPoint = {
  latitude: number;
  longitude: number;
  segmentStart?: boolean;
};
interface Refs {
  mapRideActiveRef: React.MutableRefObject<boolean>;
  isNavigatingRef: React.MutableRefObject<boolean>;
  gpxRouteRef: React.MutableRefObject<{ points: { lat: number; lon: number; altitude?: number }[] } | null>;
  stateRef: React.MutableRefObject<RideState>;
  mapRef: React.RefObject<LeafletMapHandle | null>;
  followUserRef: React.MutableRefObject<boolean>;
  locationCameraModeRef: React.MutableRefObject<"heading-up" | "free-heading" | "north-up">;
  headingRef: React.MutableRefObject<number>;
  lastLocationRef: React.MutableRefObject<Location.LocationObject | null>;
  lastAcceptedTrackPointRef: React.MutableRefObject<TrackQualityPoint | null>;
  prevPosRef: React.MutableRefObject<{ lat: number; lon: number } | null>;
  prevAltRef: React.MutableRefObject<number | null>;
  cogSamplesRef: React.MutableRefObject<CogPoint[]>;
  speedWindowRef: React.MutableRefObject<number[]>;
  powerWindowRef: React.MutableRefObject<number[]>;
  gradeWindowRef: React.MutableRefObject<LiveGradeState>;
  liveGradeRef: React.MutableRefObject<number>;
  liveElevationFilterRef: React.MutableRefObject<LiveElevationFilterState>;
  lastForegroundLocationSampleAtRef: React.MutableRefObject<number>;
  receivedForegroundSampleSinceRideStartRef: React.MutableRefObject<boolean>;
  lowSpeedCountRef: React.MutableRefObject<number>;
  pausedAtRef: React.MutableRefObject<number | null>;
  idlePauseTimerRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  idleMonitorLastPositionRef: React.MutableRefObject<{ lat: number; lon: number } | null>;
  motionStillRef: React.MutableRefObject<boolean>;
  backgroundLocationDisclosureAcceptedRef: React.MutableRefObject<boolean>;
  lastAppliedBearingRef: React.MutableRefObject<number | null>;
  lastBearingCommandAtRef: React.MutableRefObject<number>;
  lastCameraCommandAtRef: React.MutableRefObject<number>;
  lastFollowCameraCenterRef: React.MutableRefObject<{ lat: number; lon: number } | null>;
  windDataRef: React.MutableRefObject<{ speed: number; direction: number }>;
  weatherRef: React.MutableRefObject<WeatherData | null>;
  lastWeatherFetchRef: React.MutableRefObject<{ lat: number; lon: number; at?: number } | null>;
  airDensityRef: React.MutableRefObject<number>;
  headwindMsRef: React.MutableRefObject<number>;
  environmentSummaryRef: React.MutableRefObject<{
    sampleCount: number;
    temperatureTotal: number;
    humidityTotal: number;
    windSpeedTotal: number;
    headwindTotal: number;
    precipitationTotal: number;
    latestWeatherCode: number | undefined;
    hadLiveWeather: boolean;
  }>;
  recoverySessionRef: React.MutableRefObject<RideSession | null>;
  lastSupplyPlanInputRef: React.MutableRefObject<SupplyPlanInput | null>;
  activeSupplyPlanSignatureRef: React.MutableRefObject<string>;
  supplyCountdownRoundRef: React.MutableRefObject<SupplyCountdownRound | null>;
  intervalSupplyTrackerRef: React.MutableRefObject<SupplyIntervalTracker>;
  supplyItemsTrackerRef: React.MutableRefObject<Record<string, SupplyItemTracker>>;
  roundEffortRef: React.MutableRefObject<RoundEffortAccumulator>;
  checkRainProximityRef: React.MutableRefObject<((lat: number, lon: number) => Promise<void>) | null>;
  rainAlertCooldownRef: React.MutableRefObject<number>;
  nearestRouteIndexRef: React.MutableRefObject<number | null>;
  lastValidSpeedRef: React.MutableRefObject<number>;
  prevSpeedMsRef: React.MutableRefObject<number>;
  /** 僅使用 setValue 推送量化進度（結構型別，不依賴 RN Animated 匯出細節）。 */
  calorieAnim: { setValue: (value: number) => void };
  waterAnim: { setValue: (value: number) => void };
  lastCalorieAnimTargetRef: React.MutableRefObject<number>;
  lastWaterAnimTargetRef: React.MutableRefObject<number>;
  calorieReminderSentRef: React.MutableRefObject<boolean>;
  waterReminderSentRef: React.MutableRefObject<boolean>;
  pendingCalorieRef: React.MutableRefObject<boolean>;
  pendingWaterRef: React.MutableRefObject<boolean>;
  hikingPauseSuggestedRef: React.MutableRefObject<boolean>;
  rideStartedAtMsRef: React.MutableRefObject<number>;
  notifPermRef: React.MutableRefObject<boolean>;
  arrivedRef: React.MutableRefObject<boolean>;
  arrivalConfirmCountRef: React.MutableRefObject<number>;
  offRouteSinceMsRef: React.MutableRefObject<number | null>;
  offRouteAnchorRef: React.MutableRefObject<{ lat: number; lon: number } | null>;
  reroutePromptShownRef: React.MutableRefObject<boolean>;
  offRouteAlertSuppressedRef: React.MutableRefObject<boolean>;
  offRouteAlertCooldownAtRef: React.MutableRefObject<number | null>;
  handleRerouteFromOffRouteRef: React.MutableRefObject<(() => Promise<void>) | null>;
  finalizeStopRideRef: React.MutableRefObject<(() => Promise<void>) | null>;
  turnIndicatorRef: React.MutableRefObject<TurnIndicatorDisplay | null>;
  foregroundTrailHoldRef: React.MutableRefObject<boolean>;
  isAppForegroundRef: React.MutableRefObject<boolean>;
  screenMountedRef: React.MutableRefObject<boolean>;
  backgroundTrackingRetryTimerRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  autoRecenterTimerRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  rideStartCameraTimerRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  touchGuardHoldTimerRef: React.MutableRefObject<ReturnType<typeof setInterval> | null>;
  touchGuardHoldSafetyTimerRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  touchGuardInitialLockTimerRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  touchGuardRelockTimerRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  pendingStartTrackPointRef: React.MutableRefObject<TrackQualityPoint | null>;
  pausedElapsedRef: React.MutableRefObject<number>;
  powerSavingManagerRef: React.MutableRefObject<SmartPowerSavingManager>;
  lastSpokenTurnIndexRef: React.MutableRefObject<number | null>;
  turnZoomBoostActiveRef: React.MutableRefObject<boolean>;
  locationSubRef: React.MutableRefObject<Location.LocationSubscription | null>;
}
export interface UseGpsHandlerProps {
  mapRideActive: boolean;
  isAppForeground: boolean;
  rideLocationTrackingMode: RideLocationTrackingMode;
  refs: Refs;
  settings: AppSettings;
  dispatch: React.Dispatch<RideAction>;
  followUser: boolean;
  applyBearingForLocationMode: (mode: LocationCameraMode, bearing: number) => void;
  setCurrentPos: (pos: { lat: number; lon: number; heading: number } | null) => void;
  setCurrentGrade: (grade: number) => void;
  setRelativeWindInfo: (
    info: ReturnType<typeof getRelativeWindInfo> | null,
  ) => void;
  setWeather: (weather: WeatherData | null) => void;
  setLiveTrail: (updater: (prev: LiveTrailPoint[]) => LiveTrailPoint[]) => void;
  setIsOffRoute: (offRoute: boolean) => void;
  setRideLocationTrackingMode: (mode: RideLocationTrackingMode) => void;
  setBackgroundLocationTrackingMode: (accuracy: GpsAccuracyLevel, mode: BackgroundTrackingMode) => void;
  setActiveSupplyPlan: (plan: SupplyPlan | undefined) => void;
  updateRouteProgress: (lat: number, lon: number) => void;
  scheduleAutoRecenter: () => void;
  updateBackgroundEnvironment: (env: NonNullable<BackgroundState["environment"]>) => void;
  updateWeather: (lat: number, lon: number) => void;
  speakRainAlert: (text: string, enabled: boolean) => void;
  speakTurnAlert: (text: string, enabled: boolean) => void;
  speakOffRouteAlert: (text: string, enabled: boolean) => void;
  speakArrivalAlert: (text: string, enabled: boolean) => void;
  t: (key: string, options?: Record<string, unknown>) => string;
  vibrateMedium: () => void;
  estimateFtpW: number;
  estimateAgeYears: number | null;
  hydrationThresholdMl: number;
  smartEnergySupplyEnabled: boolean;
  smartWaterSupplyEnabled: boolean;
  syncSupplyCountdownRound: (round: SupplyCountdownRound | null) => void;
  triggerSupplyReminder: (kind: string, plan: SupplyPlan) => void;
  triggerCustomSupplyReminder: (item: SupplyItem) => void;
  queueRecoverySnapshot: (session: RideSession) => void;
  addTrackPoint: (
    session: RideSession,
    point: RideTrackPoint,
    lastPoint: RideTrackPoint | undefined,
  ) => void;
  setNearestIdx: (idx: number) => void;
  setDistToEnd: (dist: number) => void;
}

/** Hook 目前無對外回傳值（所有副作用經 refs 與 props 傳遞）。 */
export type UseGpsHandlerReturn = Record<string, never>;
export function useGpsHandler(props: UseGpsHandlerProps): UseGpsHandlerReturn {
  const {
    mapRideActive,
    isAppForeground,
    rideLocationTrackingMode,
    refs,
    settings,
    dispatch,
    followUser,
    applyBearingForLocationMode,
    setCurrentPos,
    setCurrentGrade,
    setRelativeWindInfo,
    setLiveTrail,
    setIsOffRoute,
    setRideLocationTrackingMode,
    setBackgroundLocationTrackingMode,
    setActiveSupplyPlan,
    updateRouteProgress,
    updateWeather,
    speakTurnAlert,
    speakOffRouteAlert,
    speakArrivalAlert,
    t,
    vibrateMedium,
    estimateFtpW,
    estimateAgeYears,
    hydrationThresholdMl,
    smartEnergySupplyEnabled,
    smartWaterSupplyEnabled,
    syncSupplyCountdownRound,
    triggerSupplyReminder,
    triggerCustomSupplyReminder,
    queueRecoverySnapshot,
    addTrackPoint,
  } = props;

  // GPS 訂閱
  useEffect(() => {
    if (!shouldTrackRideLocation(mapRideActive, isAppForeground)) {
      refs.locationSubRef.current?.remove();
      refs.locationSubRef.current = null;
      return;
    }
    let active = true;
    let locationSubscription: Location.LocationSubscription | null = null;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      refs.notifPermRef.current = true;

      const isIdleMonitor = rideLocationTrackingMode === "idle_monitor";
      const sportTrackingPolicy = getSportTrackingPolicy(refs.stateRef.current?.sportType || "cycling");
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
            ? evaluateTrackPointWithStartConfirmation({
                confirmed: refs.lastAcceptedTrackPointRef.current !== null,
                pending: refs.pendingStartTrackPointRef?.current,
                anchor: refs.lastAcceptedTrackPointRef.current,
                candidate: {
                  latitude,
                  longitude,
                  timestamp: loc.timestamp,
                  accuracy: loc.coords.accuracy,
                  speed,
                },
              })
            : { decision: { accepted: true, segmentStart: false }, confirmed: true, pending: null };

          if (trackPointDecision.decision.reason === "start-pending") {
            refs.pendingStartTrackPointRef.current = {
              latitude,
              longitude,
              timestamp: loc.timestamp,
              accuracy: loc.coords.accuracy,
              speed,
            };
            refs.lastForegroundLocationSampleAtRef.current = Date.now();
            refs.receivedForegroundSampleSinceRideStartRef.current = true;
            return;
          }
          if (trackPointDecision.confirmed) {
            refs.pendingStartTrackPointRef.current = null;
          }

          if (mapRideActive && !trackPointDecision.decision.accepted) {
            refs.lastForegroundLocationSampleAtRef.current = Date.now();
            refs.receivedForegroundSampleSinceRideStartRef.current = true;
            const rejectedState = refs.stateRef.current;
            const rejectedPolicy = getSportTrackingPolicy(rejectedState.sportType).autoPause;
            const rejectedAutoPauseEnabled =
              rejectedState.sportType !== "cycling" || settings.idleAutoPauseEnabled;
            if (
              rejectedState.status === "paused" &&
              rejectedAutoPauseEnabled &&
              rejectedPolicy.mode === "automatic" &&
              normalizeAutoPauseSpeedKmh(Number(speed) * 3.6) >=
                AUTO_PAUSE_RESUME_THRESHOLD
            ) {
              refs.pausedAtRef.current = null;
              dispatch({ type: "RESUME" });
            }
            return;
          }
          if (mapRideActive) {
            refs.lastAcceptedTrackPointRef.current = {
              latitude,
              longitude,
              timestamp: loc.timestamp,
              accuracy: loc.coords.accuracy,
              speed,
            };
            refs.checkRainProximityRef.current?.(latitude, longitude);
          }

          if (isIdleMonitor) {
            const previous = refs.idleMonitorLastPositionRef.current;
            const movementM = previous
              ? haversineDistance(previous.lat, previous.lon, latitude, longitude)
              : 0;
            refs.idleMonitorLastPositionRef.current = {
              lat: latitude,
              lon: longitude,
            };
            if (shouldResumeFromIdleMonitor(speedKmhRaw, movementM)) {
              refs.pausedAtRef.current = null;
              setRideLocationTrackingMode("full");
              dispatch({ type: "RESUME" });
              if (refs.backgroundLocationDisclosureAcceptedRef.current) {
                void setBackgroundLocationTrackingMode(
                  settings.gpsAccuracy || "standard",
                  "full",
                );
              }
            }
            return;
          }
          const locationAccuracyM = loc.coords.accuracy;
          if (
            locationAccuracyM !== null &&
            locationAccuracyM !== undefined &&
            locationAccuracyM <= 35
          ) {
            refs.cogSamplesRef.current.push({
              lat: latitude,
              lon: longitude,
              timestamp: loc.timestamp,
              accuracyM: locationAccuracyM,
            });
            refs.cogSamplesRef.current = refs.cogSamplesRef.current.filter(
              (sample) => sample.timestamp >= loc.timestamp - 10_000,
            );
          }
          const freeRideCog = calculateCourseOverGround(refs.cogSamplesRef.current);
          const routeCog =
            refs.isNavigatingRef.current && refs.gpxRouteRef.current
              ? resolveNavigationCog({
                  position: { lat: latitude, lon: longitude },
                  route: refs.gpxRouteRef.current.points,
                  fallbackCog: freeRideCog,
                  hintIndex: refs.nearestRouteIndexRef.current,
                })
              : { heading: freeRideCog, onTrack: false, nearestIndex: null };
          if (refs.isNavigatingRef.current && refs.gpxRouteRef.current) {
            refs.nearestRouteIndexRef.current = routeCog.nearestIndex;
          }
          const candidateHeading = routeCog.heading;
          const hdg =
            candidateHeading === null
              ? refs.headingRef.current
              : stabilizeCogHeading(refs.headingRef.current, candidateHeading);
          refs.headingRef.current = hdg;
          const lastWeatherFetch = refs.lastWeatherFetchRef.current;
          if (
            lastWeatherFetch &&
            haversineDistance(
              lastWeatherFetch.lat,
              lastWeatherFetch.lon,
              latitude,
              longitude,
            ) >= WEATHER_MOVE_TRIGGER_M
          ) {
            refs.lastWeatherFetchRef.current = { lat: latitude, lon: longitude, at: Date.now() };
            updateWeather(latitude, longitude);
          }
          startTransition(() => {
            if (refs.isNavigatingRef.current && refs.gpxRouteRef.current) setIsOffRoute(!routeCog.onTrack);
            setCurrentPos({ lat: latitude, lon: longitude, heading: hdg });
          });
          const cameraNowMs = Date.now();
          if (
            followUser &&
            (locationAccuracyM ?? Number.POSITIVE_INFINITY) <= 35
          ) {
            const previousCenter = refs.lastFollowCameraCenterRef.current;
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
                lastCommandedAtMs: refs.lastCameraCommandAtRef.current,
                distanceSinceLastCommandM: movementSinceCamera,
              })
            ) {
              refs.lastCameraCommandAtRef.current = cameraNowMs;
              refs.lastFollowCameraCenterRef.current = {
                lat: latitude,
                lon: longitude,
              };
              refs.mapRef.current?.animateCamera(
                // R81：跟隨命令不得帶 zoom——保持使用者手勢縮放（只有指北／車頭朝前按鈕回預設）。
                { center: { latitude, longitude } },
                { duration: 280 },
              );
            }
          }
          if (
            followUser &&
            candidateHeading !== null &&
            shouldApplyCogRotation(refs.locationCameraModeRef.current)
          ) {
            const bearingInstruction = resolveLocationCameraInstruction(
              "heading-up",
              candidateHeading,
            );
            if (
              shouldCommandBearingChange({
                nowMs: cameraNowMs,
                lastCommandedAtMs: refs.lastBearingCommandAtRef.current,
                lastBearingDeg: refs.lastAppliedBearingRef.current,
                nextBearingDeg: bearingInstruction.bearing,
              })
            ) {
              refs.lastBearingCommandAtRef.current = cameraNowMs;
              refs.lastAppliedBearingRef.current = bearingInstruction.bearing;
              requestAnimationFrame(() => {
                applyBearingForLocationMode("heading-up", hdg);
              });
            }
          }

          const wd = refs.windDataRef.current;
          if (wd) {
            setRelativeWindInfo(
              getRelativeWindInfo(hdg, wd.direction, wd.speed * 3.6),
            );
          }

          refs.lastForegroundLocationSampleAtRef.current = Date.now();
          if (mapRideActive) refs.receivedForegroundSampleSinceRideStartRef.current = true;
          const speedKmh = normalizeAutoPauseSpeedKmh(Number(speed) * 3.6);
          const currentState = refs.stateRef.current;
          const displacementM = refs.prevPosRef.current
            ? haversineDistance(
                refs.prevPosRef.current.lat,
                refs.prevPosRef.current.lon,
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
              motionStill: refs.motionStillRef.current,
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
                refs.lastLocationRef.current?.timestamp ?? null,
                loc.timestamp,
                10,
              ) || LOCATION_INTERVAL_SEC,
            ),
          );
          let smoothedSpeed = speedKmh;

          if (refs.prevPosRef.current) {
            if (shouldZeroReadings) {
              smoothedSpeed = 0;
              refs.lastValidSpeedRef.current = 0;
            } else {
              refs.lastValidSpeedRef.current = speedKmh;
            }
          }

          refs.speedWindowRef.current.push(smoothedSpeed);
          const sportSpeedWindowSize =
            refs.stateRef.current.sportType === "running" ||
            refs.stateRef.current.sportType === "trail_running"
              ? 3
              : 5;
          if (refs.speedWindowRef.current.length > sportSpeedWindowSize)
            refs.speedWindowRef.current.shift();
          const avgSpeed =
            refs.speedWindowRef.current.reduce((a: number, b: number) => a + b, 0) /
            refs.speedWindowRef.current.length;

          let resumedFromAutomaticPause = false;
          const autoPauseEnabledForSport =
            currentState.sportType !== "cycling" ||
            settings.idleAutoPauseEnabled;
          const autoPauseResumeThresholdKmh =
            resolveAutoPauseResumeThresholdKmh(
              autoPausePolicy.speedBelowKmh,
              AUTO_PAUSE_RESUME_THRESHOLD,
            );
          if (refs.isAppForegroundRef.current && currentState.status === "active") {
            const satisfiesStillness =
              !autoPausePolicy.requiresStillness || refs.motionStillRef.current;
            const isBelowPauseThreshold =
              speedKmh < autoPausePolicy.speedBelowKmh;
            if (
              autoPauseEnabledForSport &&
              autoPausePolicy.mode === "automatic" &&
              !hasReliableMovement &&
              isBelowPauseThreshold &&
              satisfiesStillness
            ) {
              refs.lowSpeedCountRef.current += autoPauseSampleSec;
              if (refs.lowSpeedCountRef.current >= autoPausePolicy.stillForSeconds) {
                refs.lowSpeedCountRef.current = 0;
                refs.pausedElapsedRef.current = currentState.elapsed;
                dispatch({ type: "PAUSE", source: "automatic" });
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
                const pausedRecoverySession = refs.recoverySessionRef.current;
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
              refs.lowSpeedCountRef.current += autoPauseSampleSec;
              if (
                refs.lowSpeedCountRef.current >= autoPausePolicy.stillForSeconds &&
                !refs.hikingPauseSuggestedRef.current
              ) {
                refs.hikingPauseSuggestedRef.current = true;
                Alert.alert(
                  "登山停留提示",
                  "已偵測到長時間低速停留。登山模式不會自動暫停；若正在休息，可手動暫停以保持移動時間精確。",
                );
              }
            } else if (speedKmh >= autoPauseResumeThresholdKmh) {
              refs.lowSpeedCountRef.current = 0;
              refs.hikingPauseSuggestedRef.current = false;
            }
          } else if (
            refs.isAppForegroundRef.current && currentState.status === "paused" &&
            autoPauseEnabledForSport &&
            autoPausePolicy.mode === "automatic" &&
            hasReliableMovement &&
            speedKmh >= autoPauseResumeThresholdKmh
          ) {
            refs.lowSpeedCountRef.current = 0;
            dispatch({ type: "RESUME" });
            resumedFromAutomaticPause = true;
          }

          if (shouldZeroReadings) {
            refs.powerWindowRef.current = [];
            refs.prevSpeedMsRef.current = 0;
            refs.lastLocationRef.current = loc;
            refs.prevPosRef.current = { lat: latitude, lon: longitude };
            refs.prevAltRef.current = altitude ?? null;
            setCurrentGrade(0);
            dispatch({ type: "LIVE_READINGS_STATIONARY" });
            return;
          }
          if (mapRideActive) {
            startTransition(() => {
              setLiveTrail((prev) => [
                ...prev,
                {
                  latitude,
                  longitude,
                  segmentStart: trackPointDecision.decision.segmentStart || undefined,
                },
              ]);
            });
            if (trackPointDecision.decision.segmentStart) {
              refs.prevPosRef.current = { lat: latitude, lon: longitude };
              refs.prevAltRef.current = altitude ?? null;
              refs.gradeWindowRef.current = createLiveGradeState();
              refs.liveGradeRef.current = 0;
            }
          }

          if (refs.prevPosRef.current) {
            const d = haversineDistance(
              refs.prevPosRef.current.lat,
              refs.prevPosRef.current.lon,
              latitude,
              longitude,
            );
            if (d > 0) {
              const gradeReading = pushLiveGradeSample(refs.gradeWindowRef.current, {
                distanceM: d,
                altitudeM: altitude,
                timestampMs: loc.timestamp,
              });
              if (gradeReading) {
                const nextGrade = Math.round(gradeReading.gradePct * 100) / 100;
                refs.liveGradeRef.current = nextGrade;
                startTransition(() => setCurrentGrade(nextGrade));
              }
            }
          }
          refs.prevPosRef.current = { lat: latitude, lon: longitude };
          if (altitude !== null) refs.prevAltRef.current = altitude;

          if (refs.isNavigatingRef.current && refs.gpxRouteRef.current && refs.gpxRouteRef.current.points.length > 0) {
            updateRouteProgress(latitude, longitude);
          }

          // R116：前方岔路 → 轉彎指示橫幅（畫面層讀 ref，隨每秒 tick 重繪）
          if (refs.isNavigatingRef.current && refs.gpxRouteRef.current) {
            const upcomingTurn = findNextRouteTurn(
              refs.gpxRouteRef.current.points,
              refs.nearestRouteIndexRef.current ?? 0,
            );
            refs.turnIndicatorRef.current = resolveTurnIndicatorDisplay(upcomingTurn);
            // R87：≤100m 喚醒＋鏡頭放大；過彎後恢復預設縮放
            if (shouldWakeForUpcomingTurn(upcomingTurn)) {
              if (refs.powerSavingManagerRef.current) {
                refs.powerSavingManagerRef.current.wakeUp();
              }
              if (followUser) {
                refs.mapRef.current?.animateCamera(
                  { center: { latitude, longitude }, zoom: TURN_ZOOM_BOOST },
                  { duration: 280 },
                );
              }
              refs.turnZoomBoostActiveRef.current = true;
            } else if (refs.turnZoomBoostActiveRef.current) {
              refs.turnZoomBoostActiveRef.current = false;
              refs.mapRef.current?.animateCamera(
                { center: { latitude, longitude }, zoom: DEFAULT_FOLLOW_ZOOM },
                { duration: 280 },
              );
            }
            // R87：≤50m 轉彎語音（同一彎只播一次）
            if (
              upcomingTurn &&
              upcomingTurn.distanceM <= TURN_SPEAK_DISTANCE_M &&
              refs.lastSpokenTurnIndexRef.current !== upcomingTurn.index
            ) {
              refs.lastSpokenTurnIndexRef.current = upcomingTurn.index;
              speakTurnAlert(
                t(upcomingTurn.direction === "right" ? "nav.turnRight" : "nav.turnLeft"),
                settings.ttsEnabled,
              );
            }
          } else {
            refs.turnIndicatorRef.current = null;
            refs.lastSpokenTurnIndexRef.current = null;
          }


          // R89：持續偏離 → 詢問重新規劃（每次偏離事件只問一次）
          if (refs.isNavigatingRef.current && refs.gpxRouteRef.current) {
            if (!routeCog.onTrack) {
              if (refs.offRouteSinceMsRef.current === null) {
                refs.offRouteSinceMsRef.current = Date.now();
                refs.offRouteAnchorRef.current = { lat: latitude, lon: longitude };
              } else if (
                Date.now() - refs.offRouteSinceMsRef.current >=
                  OFF_ROUTE_REROUTE_TRIGGER_MS
              ) {
                const anchorPoint = refs.offRouteAnchorRef.current;
                const displacementM = anchorPoint
                  ? haversineDistance(anchorPoint.lat, anchorPoint.lon, latitude, longitude)
                  : 0;
                if (displacementM >= OFF_ROUTE_REROUTE_DISPLACEMENT_M && !refs.reroutePromptShownRef.current) {
                  refs.reroutePromptShownRef.current = true;
                  Alert.alert(t("nav.rerouteTitle"), t("nav.rerouteBody"), [
                    { text: t("nav.rerouteCancel"), style: "cancel" },
                    {
                      text: t("nav.rerouteConfirm"),
                      onPress: () => {
                        void refs.handleRerouteFromOffRouteRef.current?.();
                      },
                    },
                  ]);
                }
              }
            } else {
              refs.offRouteSinceMsRef.current = null;
              refs.reroutePromptShownRef.current = false;
            }
          }

          // R89：抵達目的地偵測（連續 3 筆在 30m 內）
          if (refs.isNavigatingRef.current && refs.gpxRouteRef.current) {
            const endPoint = refs.gpxRouteRef.current.points.at(-1);
            if (endPoint) {
              const distanceToEndM = haversineDistance(
                endPoint.lat,
                endPoint.lon,
                latitude,
                longitude,
              );
              if (distanceToEndM <= ARRIVAL_RADIUS_M) {
                refs.arrivalConfirmCountRef.current += 1;
                if (
                  refs.arrivalConfirmCountRef.current >= ARRIVAL_CONFIRM_SAMPLES &&
                  !refs.arrivedRef.current
                ) {
                  refs.arrivedRef.current = true;
                  speakArrivalAlert(t("nav.arrivedTitle"), settings.ttsEnabled);
                  Alert.alert(t("nav.arrivedTitle"), t("nav.arrivedBody"), [
                    { text: t("nav.arrivedContinue"), style: "cancel" },
                    {
                      text: t("nav.arrivedEndRide"),
                      onPress: () => {
                        void refs.finalizeStopRideRef.current?.();
                      },
                    },
                  ]);
                }
              } else {
                refs.arrivalConfirmCountRef.current = 0;
              }
            }
          }          // R87：偏離路線提醒（30 秒冷卻；可在彈窗中暫停本次騎乘的提醒）
          if (refs.isNavigatingRef.current && refs.gpxRouteRef.current) {
            if (!routeCog.onTrack) {
              if (
                !refs.offRouteAlertSuppressedRef.current &&
                Date.now() - (refs.offRouteAlertCooldownAtRef.current ?? 0) >=
                  OFF_ROUTE_ALERT_COOLDOWN_MS
              ) {
                refs.offRouteAlertCooldownAtRef.current = Date.now();
                speakOffRouteAlert(t("nav.offRouteBody"), settings.ttsEnabled);
                Alert.alert(t("nav.offRouteTitle"), t("nav.offRouteBody"), [
                  { text: t("nav.offRouteDismiss"), style: "cancel" },
                  {
                    text: t("nav.offRouteSuppress"),
                    onPress: () => {
                      refs.offRouteAlertSuppressedRef.current = true;
                    },
                  },
                ]);
              }
            } else {
              refs.offRouteAlertCooldownAtRef.current = 0;
            }
          }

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
            const pausedRecoverySession = refs.recoverySessionRef.current;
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
          let grade = refs.liveGradeRef.current;
          let distanceM = 0;
          const previousLocation = refs.lastLocationRef.current;
          const contiguousIntervalSec = !trackPointDecision.decision.segmentStart
            ? resolveStatisticsIntervalSec(
                previousLocation?.timestamp ?? null,
                loc.timestamp,
              )
            : 0;
          const gapRawIntervalSec =
            previousLocation && contiguousIntervalSec === 0
              ? (loc.timestamp - previousLocation.timestamp) / 1000
              : 0;
          const gapDistanceM =
            previousLocation && contiguousIntervalSec === 0
              ? haversineDistance(
                  previousLocation.coords.latitude,
                  previousLocation.coords.longitude,
                  latitude,
                  longitude,
                )
              : 0;
          const gapIntervalSec =
            contiguousIntervalSec === 0 && previousLocation
              ? resolveMovingGapIntervalSec({
                  intervalSec: gapRawIntervalSec,
                  distanceM: gapDistanceM,
                })
              : 0;
          const statisticsIntervalSec = contiguousIntervalSec > 0 ? contiguousIntervalSec : gapIntervalSec;
          if (
            !trackPointDecision.decision.segmentStart &&
            refs.lastLocationRef.current &&
            statisticsIntervalSec > 0
          ) {
            const candidateDistanceM = haversineDistance(
              refs.lastLocationRef.current.coords.latitude,
              refs.lastLocationRef.current.coords.longitude,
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
          if (trackPointDecision.decision.segmentStart) {
            refs.liveElevationFilterRef.current = createLiveElevationFilterState();
            refs.liveGradeRef.current = 0;
          }
          const elevationDelta = acceptLiveElevationDelta(
            refs.liveElevationFilterRef.current,
            altitude,
            distanceM,
          );
          const ascent = elevationDelta.ascentM;
          refs.lastLocationRef.current = loc;

          const headwindMs = getHeadwindMs(
            refs.headingRef.current,
            refs.windDataRef.current.direction,
            refs.windDataRef.current.speed * 3.6,
          );
          refs.headwindMsRef.current = headwindMs;
          const currentWeather = refs.weatherRef.current;
          if (currentWeather) {
            const summary = refs.environmentSummaryRef.current;
            summary.sampleCount += 1;
            summary.temperatureTotal += currentWeather.temperature;
            summary.humidityTotal += currentWeather.humidity;
            summary.windSpeedTotal += currentWeather.windSpeed;
            summary.headwindTotal += headwindMs;
            summary.precipitationTotal += currentWeather.precipitationProb;
            summary.latestWeatherCode = currentWeather.weatherCode;
            summary.hadLiveWeather = true;
          }
          const currentSpeedMs = resolveStatisticsSpeedMs({
            acceptedDistanceM: distanceM,
            intervalSec: statisticsIntervalSec,
            rawSpeedMs: speed,
          });
          const statisticsSpeedKmh = currentSpeedMs * 3.6;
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
                prevSpeedMs: refs.prevSpeedMsRef.current,
                intervalSec: movingStatisticsIntervalSec,
                gradePct: grade,
                windSpeedMs: headwindMs,
                riderMassKg: settings.weight,
                bikeMassKg: settings.bikeWeight ?? DEFAULT_ROAD_BIKE_MASS_KG,
                airDensityKgM3: refs.airDensityRef.current,
              })
            : 0;
          const boundedVirtualPower = clampVirtualPowerForRider(
            rawPower,
            estimateFtpW,
          );
          refs.prevSpeedMsRef.current = currentSpeedMs;
          if (isCyclingSport) refs.powerWindowRef.current.push(boundedVirtualPower);
          if (refs.powerWindowRef.current.length > 5) refs.powerWindowRef.current.shift();
          const power = isCyclingSport
            ? Math.round(
                (refs.powerWindowRef.current.reduce((a: number, b: number) => a + b, 0) /
                  Math.max(1, refs.powerWindowRef.current.length)) *
                  10,
              ) / 10
            : 0;
          const maxPowerCandidate =
            isCyclingSport &&
            refs.powerWindowRef.current.length >= 3 &&
            isTrustworthyVirtualPowerPeak(
              power,
              estimateFtpW,
              distanceM,
              statisticsIntervalSec,
            )
              ? power
              : 0;
          const recentRoute = currentState.route as
            | { altitude: number; timestamp: number }[]
            | undefined;
          const sportVam = calculateVamMPerHour(
            (recentRoute ?? []).slice(-20).map((point) => ({
              altitudeM: point.altitude,
              timestamp: point.timestamp,
            })),
          );
          const calIncrement = isCyclingSport
            ? calculatePersonalizedCalories({
                powerW: power,
                hasMeasuredPower: true,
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

// R79：前景軌跡寫入閘門——背景期間（或補抓未完成）不寫入軌跡，只更新看門狗基準
          if (!refs.isAppForegroundRef.current || refs.foregroundTrailHoldRef.current) {
            refs.lastForegroundLocationSampleAtRef.current = Date.now();
            refs.receivedForegroundSampleSinceRideStartRef.current = true;
          } else {
            dispatch({
              type: "LOCATION_UPDATE",
              point: {
                latitude,
                longitude,
                altitude: altitude ?? 0,
                speed: speed ?? 0,
                timestamp: loc.timestamp,
                segmentStart: trackPointDecision.decision.segmentStart || undefined,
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
          }

          const sweatResult = calculateSweatLoss({
            weightKg: settings.weight,
            heightCm: settings.height,
            powerW: power,
            speedKmh,
            ascentPerInterval: ascent,
            gradePct: grade,
            intervalSec: movingStatisticsIntervalSec,
            apparentTemperatureC: currentWeather?.apparentTemperature,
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
            environmentLoad: sweatResult.environmentLoad,
          });

          const recoverySession = refs.recoverySessionRef.current;
          if (recoverySession) {
            const trackPoint = {
              timestamp: loc.timestamp ?? Date.now(),
              latitude,
              longitude,
              altitude: altitude ?? undefined,
              speed: speed ?? undefined,
              accuracy: loc.coords.accuracy ?? undefined,
              heading: hdg,
              segmentStart: trackPointDecision.decision.segmentStart || undefined,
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

          if (countMovingTime && movingStatisticsIntervalSec > 0) {
            refs.roundEffortRef.current = accumulateRoundEffort(
              refs.roundEffortRef.current,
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
            gradePct: grade,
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
          refs.lastSupplyPlanInputRef.current = supplyPlanInput;
          const supplyPlan = createSupplyPlan(supplyPlanInput);
          const supplyPlanSignature = createSupplyPlanSignature(supplyPlan);
          if (supplyPlanSignature !== refs.activeSupplyPlanSignatureRef.current) {
            refs.activeSupplyPlanSignatureRef.current = supplyPlanSignature;
            setActiveSupplyPlan(supplyPlan);
          }
          const isSmartEnergyMode =
            settings.supplyReminderEnabled && smartEnergySupplyEnabled;
          const isSmartWaterMode =
            settings.supplyReminderEnabled && smartWaterSupplyEnabled;
          const hasSmartSupplyChannel = isSmartEnergyMode || isSmartWaterMode;
          const currentRound = refs.supplyCountdownRoundRef.current;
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
          const manualEnergyKind: "energy-time" | "energy-distance" | null =
            settings.supplyReminderEnabled && !isSmartEnergyMode
              ? settings.supplyEnergyTimeIntervalEnabled
                ? "energy-time"
                : settings.supplyEnergyDistanceIntervalEnabled
                  ? "energy-distance"
                  : null
              : null;
          const manualWaterKind: "water-time" | "water-distance" | null =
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
                  (refs.intervalSupplyTrackerRef.current[manualEnergyKind] ?? 0)) /
                Math.max(1, settings.supplyEnergyTimeIntervalMinutes * 60)
              : manualEnergyKind === "energy-distance"
                ? (currentState.distance / 1000 -
                    (refs.intervalSupplyTrackerRef.current[manualEnergyKind] ?? 0)) /
                  Math.max(0.1, settings.supplyEnergyDistanceIntervalKm)
                : 0;
          const manualWaterProgress =
            manualWaterKind === "water-time"
              ? (currentState.elapsed -
                  (refs.intervalSupplyTrackerRef.current[manualWaterKind] ?? 0)) /
                Math.max(1, settings.supplyWaterTimeIntervalMinutes * 60)
              : manualWaterKind === "water-distance"
                ? (currentState.distance / 1000 -
                    (refs.intervalSupplyTrackerRef.current[manualWaterKind] ?? 0)) /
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
          const nextCalorieBar = resolveSupplyProgressUpdate(
            refs.lastCalorieAnimTargetRef.current,
            calPct,
          );
          if (nextCalorieBar !== null) {
            refs.lastCalorieAnimTargetRef.current = nextCalorieBar;
            refs.calorieAnim.setValue(nextCalorieBar);
          }
          const nextWaterBar = resolveSupplyProgressUpdate(
            refs.lastWaterAnimTargetRef.current,
            waterPct,
          );
          if (nextWaterBar !== null) {
            refs.lastWaterAnimTargetRef.current = nextWaterBar;
            refs.waterAnim.setValue(nextWaterBar);
          }

          const calorieDue =
            settings.supplyReminderEnabled &&
            isSmartEnergyMode &&
            isSupplyCountdownDue(nextRound, "calorie");
          if (
            calorieDue &&
            !refs.calorieReminderSentRef.current &&
            !refs.pendingCalorieRef.current
          ) {
            refs.calorieReminderSentRef.current = true;
            triggerSupplyReminder("calorie", supplyPlan);
          }

          const waterDue =
            settings.supplyReminderEnabled &&
            isSmartWaterMode &&
            isSupplyCountdownDue(nextRound, "water");
          if (
            waterDue &&
            !refs.waterReminderSentRef.current &&
            !refs.pendingWaterRef.current
          ) {
            refs.waterReminderSentRef.current = true;
            triggerSupplyReminder("water", supplyPlan);
          }

          if (
            settings.supplyReminderEnabled &&
            settings.supplyItems &&
            settings.supplyItems.length > 0
          ) {
            for (const supplyItem of settings.supplyItems) {
              triggerCustomSupplyReminder(supplyItem);
            }
          }
        },
      );
      if (!active) {
        sub.remove();
        return;
      }
      locationSubscription = sub;
      refs.locationSubRef.current = sub;
    })();

    return () => {
      active = false;
      locationSubscription?.remove();
      if (refs.locationSubRef.current === locationSubscription)
        refs.locationSubRef.current = null;
    };
    // 刻意不在依賴中：mapRideActive、isNavigating、gpxRoute 以 ref 讀取，避免騎乘開始／導航狀態變更時拆除重建 GPS watch（R76）。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    applyBearingForLocationMode,
    followUser,
    refs.mapRideActiveRef.current,
    refs.isNavigatingRef.current,
    refs.gpxRouteRef.current,
    rideLocationTrackingMode,
    settings,
  ]);

  return {};
}
