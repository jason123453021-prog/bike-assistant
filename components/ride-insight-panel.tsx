/**
 * RideInsightPanel（R44；R83 移除即時體力）
 *
 * 核心騎乘洞察葉節點：**路線功率規劃**、**ClimbPro 爬坡規劃**。
 * R100：建議功率（Power Guide）顯示已依使用者要求移除——lib 的功率指導純函式
 * 保留供 lib/route-power-plan.ts 使用。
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
import { estimateWPrimeJ } from "@/lib/power-guide";
import {
  buildClimbProfile,
  detectClimbs,
  resolveActiveClimb,
  resolveUpcomingClimbInfo,
  CLIMB_SENSITIVITY_THRESHOLDS,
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

  const climbProEnabled = settings.climbProEnabled !== false;
  const minScore = CLIMB_SENSITIVITY_THRESHOLDS[settings.climbProSensitivity ?? "medium"];

  const ftpW = Math.max(1, settings.ftp || 200);
  const cpW = settings.criticalPowerW ?? ftpW;
  const wPrimeJ = settings.wPrimeJ ?? estimateWPrimeJ(cpW);

  const [activeClimb, setActiveClimb] = useState<ActiveClimbProgress | null>(null);
  const [upcomingClimb, setUpcomingClimb] = useState<UpcomingClimbInfo | null>(null);
  const [climbChart, setClimbChart] = useState<ClimbChartData | null>(null);
  const [routePowerPlan, setRoutePowerPlan] = useState<RoutePowerPlan | null>(null);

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
    climbProfileRef.current = [];
    climbsRef.current = [];
    lastDetectDistanceRef.current = 0;
    setActiveClimb(null);
    setUpcomingClimb(null);
    setClimbChart(null);
    setRoutePowerPlan(null);
  }, [isActive]);

  // R100：建議功率（Power Guide）顯示已移除——每秒功率指導節拍一併刪除。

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
      climbsRef.current = detectClimbs(buildClimbProfile(climbProfileRef.current), minScore);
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
    // R45：依前方路線剖面提前規劃各段功率（R100：建議功率顯示移除後仍保留路線功率規劃）。
    setRoutePowerPlan(
      buildRoutePowerPlan({
        profile: climbProfileRef.current,
        currentDistanceM: distance,
        wBalJ: wPrimeJ,
        cpW,
        ftpW,
        riderWeightKg: settings.weight,
        bikeWeightKg: settings.bikeWeight,
        headwindMs: liveRef.current.headwindMs,
        airDensityKgM3: liveRef.current.airDensityKgM3,
      }),
    );
  }, [
    isActive,
    climbProEnabled,
    minScore,
    cpW,
    wPrimeJ,
    ftpW,
    settings.weight,
    settings.bikeWeight,
    live.distance,
    live.altitude,
  ]);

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
    (!upcomingPowerSegment && !showClimb && !showUpcomingClimb)
  ) {
    return null;
  }

  return (
    <View style={[styles.card, { borderColor: colors.border }]}>
      {upcomingPowerSegment && (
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
