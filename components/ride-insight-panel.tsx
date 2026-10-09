/**
 * RideInsightPanel（R44）
 *
 * 核心騎乘洞察葉節點：**即時體力（W′bal）**、**功率指導**、**ClimbPro 爬坡規劃**。
 *
 * 依 `.clinerules` §4.1「畫面與邏輯分離」：所有計算都在 `lib/` 的純函式模組，
 * 本元件只負責呈現與呼叫。並依 `components/ride-live-readings.tsx` 的既有模式，
 * 獨立訂閱高頻讀數 ＋ 自帶 1 秒節拍，避免 8,800 行的 `map.tsx` 主頁面每秒重繪。
 */
import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/use-colors";
import { useRideLiveReadings } from "@/components/ride-live-readings";
import { useSettings } from "@/lib/settings-context";
import {
  createStaminaState,
  estimateWPrimeJ,
  resolveStaminaLevel,
  staminaDistanceToDepletionM,
  updateStamina,
  type StaminaLevel,
  type StaminaState,
} from "@/lib/stamina-model";
import { resolvePowerGuide, type PowerGuideResult } from "@/lib/power-guide";
import {
  buildClimbProfile,
  detectClimbs,
  resolveActiveClimb,
  resolveUpcomingClimbInfo,
  type ActiveClimbProgress,
  type ClimbProfilePoint,
  type ClimbSegment,
  type UpcomingClimbInfo,
} from "@/lib/climb-pro";
import {
  buildClimbChartData,
  type ClimbChartData,
} from "@/lib/climb-profile-chart";
import { ClimbProfileChart } from "@/components/climb-profile-chart";
import {
  buildRoutePowerPlan,
  type RoutePowerPlan,
} from "@/lib/route-power-plan";

/** 爬坡剖面取樣間距（m）。 */
export const CLIMB_PROFILE_SAMPLE_M = 20;
/** 重新偵測爬坡段的距離間距（m）。 */
export const CLIMB_DETECT_INTERVAL_M = 200;
/** 剖面保留的最大點數（20 m × 3000 = 60 km）。 */
export const CLIMB_PROFILE_MAX_POINTS = 3_000;

export interface RideInsightPanelProps {
  /** 騎乘進行中（含暫停）。 */
  isActive: boolean;
  /** 目前坡度（%）。 */
  gradePct: number;
  /** 逆風分量（m/s）。 */
  headwindMs: number;
  /** 空氣密度（kg/m³）。 */
  airDensityKgM3: number;
}

const STAMINA_LEVEL_COLORS: Record<StaminaLevel, string> = {
  full: "#00C896",
  good: "#34C759",
  moderate: "#F59E0B",
  low: "#FF9500",
  critical: "#FF3B30",
};

function RideInsightPanelInner({
  isActive,
  gradePct,
  headwindMs,
  airDensityKgM3,
}: RideInsightPanelProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const { settings } = useSettings();
  const live = useRideLiveReadings();

  const staminaEnabled = settings.staminaEnabled !== false;
  const powerGuideEnabled = settings.powerGuideEnabled !== false;
  const climbProEnabled = settings.climbProEnabled !== false;

  const ftpW = Math.max(1, settings.ftp || 200);
  const cpW = settings.criticalPowerW ?? ftpW;
  const wPrimeJ = settings.wPrimeJ ?? estimateWPrimeJ(cpW);

  const [stamina, setStamina] = useState<StaminaState | null>(null);
  const [powerGuide, setPowerGuide] = useState<PowerGuideResult | null>(null);
  const [activeClimb, setActiveClimb] = useState<ActiveClimbProgress | null>(null);
  const [upcomingClimb, setUpcomingClimb] = useState<UpcomingClimbInfo | null>(null);
  const [climbChart, setClimbChart] = useState<ClimbChartData | null>(null);
  const [routePowerPlan, setRoutePowerPlan] = useState<RoutePowerPlan | null>(null);

  const staminaRef = useRef<StaminaState | null>(null);
  const climbProfileRef = useRef<ClimbProfilePoint[]>([]);
  const climbsRef = useRef<ClimbSegment[]>([]);
  const lastDetectDistanceRef = useRef(0);
  // 每秒節拍需要讀取最新功率與坡度，但不應因此重建 interval。
  const liveRef = useRef({
    power: live.power,
    speedKmh: live.speed,
    gradePct,
    headwindMs,
    airDensityKgM3,
  });
  liveRef.current = {
    power: live.power,
    speedKmh: live.speed,
    gradePct,
    headwindMs,
    airDensityKgM3,
  };

  // 騎乘結束後清空本輪洞察，下一趟重新起算。
  useEffect(() => {
    if (isActive) return;
    staminaRef.current = null;
    climbProfileRef.current = [];
    climbsRef.current = [];
    lastDetectDistanceRef.current = 0;
    setStamina(null);
    setPowerGuide(null);
    setActiveClimb(null);
    setUpcomingClimb(null);
    setClimbChart(null);
    setRoutePowerPlan(null);
  }, [isActive]);

  // 每秒推進體力並更新功率指導。
  useEffect(() => {
    if (!isActive || (!staminaEnabled && !powerGuideEnabled)) return;
    if (!staminaRef.current) {
      staminaRef.current = createStaminaState(wPrimeJ, Date.now());
    }
    const tick = () => {
      const nowMs = Date.now();
      const previous = staminaRef.current;
      if (!previous) return;
      const deltaSec = Math.max(0, (nowMs - previous.updatedAtMs) / 1_000);
      const next = updateStamina(
        previous,
        liveRef.current.power,
        cpW,
        deltaSec,
        nowMs,
      );
      staminaRef.current = next;
      if (staminaEnabled) setStamina(next);
      if (powerGuideEnabled) {
        setPowerGuide(
          resolvePowerGuide({
            gradePct: liveRef.current.gradePct,
            speedMs: Math.max(0, liveRef.current.speedKmh) / 3.6,
            headwindMs: liveRef.current.headwindMs,
            riderWeightKg: settings.weight,
            bikeWeightKg: settings.bikeWeight,
            ftpW,
            cpW,
            wBalJ: next.wBalJ,
            remainingTargetSec: null,
            airDensityKgM3: liveRef.current.airDensityKgM3,
          }),
        );
      }
    };
    tick();
    const timer = setInterval(tick, 1_000);
    return () => clearInterval(timer);
  }, [
    isActive,
    staminaEnabled,
    powerGuideEnabled,
    cpW,
    wPrimeJ,
    ftpW,
    settings.weight,
    settings.bikeWeight,
  ]);

  // 累積爬坡剖面並偵測爬坡段（每 20 m 取樣、每 200 m 重新偵測）。
  useEffect(() => {
    if (!isActive || !climbProEnabled) return;
    const distance = live.distance;
    const profile = climbProfileRef.current;
    const last = profile[profile.length - 1];
    if (last && distance - last.distanceM < CLIMB_PROFILE_SAMPLE_M) return;

    const nextProfile = [
      ...profile,
      { distanceM: distance, elevationM: live.altitude },
    ];
    climbProfileRef.current =
      nextProfile.length > CLIMB_PROFILE_MAX_POINTS
        ? nextProfile.slice(-CLIMB_PROFILE_MAX_POINTS)
        : nextProfile;

    if (distance - lastDetectDistanceRef.current >= CLIMB_DETECT_INTERVAL_M) {
      lastDetectDistanceRef.current = distance;
      climbsRef.current = detectClimbs(buildClimbProfile(climbProfileRef.current));
    }
    const active = resolveActiveClimb(
      climbsRef.current,
      distance,
      climbProfileRef.current,
    );
    setActiveClimb(active);
    // R45：無須匯入路線也能預告前方爬坡，並在爬坡中顯示坡度剖面圖。
    setUpcomingClimb(resolveUpcomingClimbInfo(climbsRef.current, distance));
    setClimbChart(
      active
        ? buildClimbChartData({
            profile: climbProfileRef.current,
            segment: active.segment,
            currentDistanceM: distance,
          })
        : null,
    );
    // R45：依前方路線剖面提前規劃各段建議功率（動態 Power Guide）。
    if (powerGuideEnabled) {
      setRoutePowerPlan(
        buildRoutePowerPlan({
          profile: climbProfileRef.current,
          currentDistanceM: distance,
          wBalJ: staminaRef.current?.wBalJ ?? wPrimeJ,
          cpW,
          ftpW,
          riderWeightKg: settings.weight,
          bikeWeightKg: settings.bikeWeight,
          headwindMs: liveRef.current.headwindMs,
          airDensityKgM3: liveRef.current.airDensityKgM3,
        }),
      );
    }
  }, [
    isActive,
    climbProEnabled,
    powerGuideEnabled,
    cpW,
    wPrimeJ,
    ftpW,
    settings.weight,
    settings.bikeWeight,
    live.distance,
    live.altitude,
  ]);

  const staminaLevel = stamina ? resolveStaminaLevel(stamina.remainingRatio) : null;
  const staminaColor = staminaLevel
    ? STAMINA_LEVEL_COLORS[staminaLevel]
    : colors.border;
  const staminaPercent = stamina ? Math.round(stamina.remainingRatio * 100) : 0;
  const depletionDistanceM = useMemo(() => {
    if (!stamina || !powerGuide) return null;
    const speedMs = Math.max(0, live.speed) / 3.6;
    return staminaDistanceToDepletionM(
      stamina.wBalJ,
      Math.max(powerGuide.targetPowerW, cpW + 1),
      cpW,
      speedMs,
    );
  }, [stamina, powerGuide, cpW, live.speed]);

  const showStamina = staminaEnabled && stamina !== null;
  const showPowerGuide = powerGuideEnabled && powerGuide !== null;
  const upcomingPowerSegment = useMemo(() => {
    if (!routePowerPlan || routePowerPlan.segments.length === 0) return null;
    return (
      routePowerPlan.segments.find((segment) => segment.startDistanceM > 0) ??
      routePowerPlan.segments[0]
    );
  }, [routePowerPlan]);
  const showClimb = climbProEnabled && activeClimb !== null;
  const showUpcomingClimb =
    climbProEnabled && !showClimb && upcomingClimb !== null;
  if (
    !isActive ||
    (!showStamina && !showPowerGuide && !showClimb && !showUpcomingClimb)
  ) {
    return null;
  }

  return (
    <View style={[styles.card, { borderColor: colors.border }]}>
      {showStamina && (
        <>
          <View style={styles.row}>
            <Text style={[styles.label, { color: colors.muted }]}>
              {t("insight.staminaLabel")}
            </Text>
            <Text style={[styles.value, { color: staminaColor }]}>
              {staminaPercent}%
            </Text>
            {depletionDistanceM !== null && depletionDistanceM > 0 ? (
              <Text style={[styles.hint, { color: colors.muted }]}>
                {t("insight.staminaRemaining", {
                  distance: (depletionDistanceM / 1_000).toFixed(1),
                })}
              </Text>
            ) : null}
          </View>
          <View style={[styles.track, { backgroundColor: colors.border }]}>
            <View
              style={[
                styles.fill,
                { width: `${staminaPercent}%`, backgroundColor: staminaColor },
              ]}
            />
          </View>
        </>
      )}
      {showPowerGuide && (
        <View style={styles.row}>
          <Text style={[styles.label, { color: colors.muted }]}>
            {t("insight.powerGuideLabel")}
          </Text>
          <Text style={[styles.value, { color: colors.foreground }]}>
            {powerGuide.targetPowerW} W
          </Text>
          <Text style={[styles.hint, { color: colors.muted }]}>
            {t("insight.powerGuideRange", {
              min: powerGuide.minPowerW,
              max: powerGuide.maxPowerW,
            })}
          </Text>
        </View>
      )}
      {showPowerGuide && upcomingPowerSegment && (
        <View style={styles.row}>
          <Text style={[styles.label, { color: colors.muted }]}>
            {t("insight.routePowerLabel")}
          </Text>
          <Text style={[styles.value, { color: colors.foreground }]}>
            {upcomingPowerSegment.targetPowerW} W
          </Text>
          <Text style={[styles.hint, { color: colors.muted }]}>
            {t("insight.routePowerAhead", {
              distance: Math.round(upcomingPowerSegment.lengthM),
              grade: upcomingPowerSegment.gradePct.toFixed(1),
            })}
          </Text>
        </View>
      )}
      {showClimb && activeClimb && (
        <>
          <View style={styles.row}>
            <Text style={[styles.label, { color: colors.muted }]}>
              {t("insight.climbLabel")}
            </Text>
            <Text style={[styles.value, { color: colors.foreground }]}>
              {t("insight.climbCategory", {
                category: activeClimb.segment.category,
              })}
            </Text>
            <Text style={[styles.hint, { color: colors.muted }]}>
              {t("insight.climbRemaining", {
                distance: (activeClimb.remainingM / 1_000).toFixed(1),
                grade: activeClimb.remainingGradePct.toFixed(1),
              })}
            </Text>
          </View>
          <View style={[styles.track, { backgroundColor: colors.border }]}>
            <View
              style={[
                styles.fill,
                {
                  width: `${Math.round(activeClimb.progressRatio * 100)}%`,
                  backgroundColor: "#F59E0B",
                },
              ]}
            />
          </View>
          {climbChart && (
            <ClimbProfileChart
              data={climbChart}
              accentColor="#F59E0B"
              trackColor={colors.border}
            />
          )}
        </>
      )}
      {showUpcomingClimb && upcomingClimb && (
        <View style={styles.row}>
          <Text style={[styles.label, { color: colors.muted }]}>
            {t("insight.climbAheadLabel")}
          </Text>
          <Text style={[styles.value, { color: colors.foreground }]}>
            {t("insight.climbCategory", {
              category: upcomingClimb.segment.category,
            })}
          </Text>
          <Text style={[styles.hint, { color: colors.muted }]}>
            {t("insight.climbAhead", {
              distance: (upcomingClimb.distanceToStartM / 1_000).toFixed(1),
              grade: upcomingClimb.segment.averageGradePct.toFixed(1),
            })}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 10,
    gap: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  label: { fontSize: 12, fontWeight: "600" },
  value: { fontSize: 14, fontWeight: "700" },
  hint: { fontSize: 11, flexShrink: 1 },
  track: {
    height: 5,
    borderRadius: 3,
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: 3 },
});

export const RideInsightPanel = memo(RideInsightPanelInner);
RideInsightPanel.displayName = "RideInsightPanel";
