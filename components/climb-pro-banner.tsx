/**
 * ClimbProBanner（R84）
 *
 * Garmin 式爬坡橫幅：浮動在**地圖上方**，騎乘中自動偵測爬坡段並即時顯示
 * 分級、剩餘距離、剩餘爬升與剩餘坡度——不需展開底部面板、不需預先匯入路線。
 *
 * 依 `.clinerules` §4.1 與 R44/R53 葉節點模式：本元件為 `React.memo` 葉節點，
 * 自行訂閱 `useRideLiveReadings()` 並自帶剖面累積（每 20 m 取樣、每 200 m
 * 重新偵測），不讓主畫面因每秒更新而重繪。偵測演算法完全重用
 * `lib/climb-pro.ts` 的純函式（與 `RideInsightPanel` 同一組函式）。
 */
import React, { memo, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useRideLiveReadings } from "@/components/ride-live-readings";
import {
  CLIMB_DETECT_INTERVAL_M,
  CLIMB_PROFILE_MAX_POINTS,
  CLIMB_PROFILE_SAMPLE_M,
} from "@/components/ride-insight-panel";
import { useSettings } from "@/lib/settings-context";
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

export interface ClimbProBannerProps {
  /** 騎乘進行中（含暫停）。 */
  isActive: boolean;
  /** 橫幅的絕對 top（px）；由主畫面傳入以避開課表浮動卡片。 */
  topOffset: number;
}

function formatKm(meters: number): string {
  return (meters / 1_000).toFixed(1);
}

function ClimbProBannerInner({ isActive, topOffset }: ClimbProBannerProps) {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const live = useRideLiveReadings();

  const climbProEnabled = settings.climbProEnabled !== false;
  const minScore = CLIMB_SENSITIVITY_THRESHOLDS[settings.climbProSensitivity ?? "medium"];

  const [activeClimb, setActiveClimb] = useState<ActiveClimbProgress | null>(null);
  const [upcomingClimb, setUpcomingClimb] = useState<UpcomingClimbInfo | null>(null);

  const climbProfileRef = useRef<ClimbProfilePoint[]>([]);
  const climbsRef = useRef<ClimbSegment[]>([]);
  const lastDetectDistanceRef = useRef(0);

  // 騎乘結束後清空本輪剖面，下一趟重新偵測。
  useEffect(() => {
    if (isActive) return;
    climbProfileRef.current = [];
    climbsRef.current = [];
    lastDetectDistanceRef.current = 0;
    setActiveClimb(null);
    setUpcomingClimb(null);
  }, [isActive]);

  // 累積剖面並偵測爬坡段（與 RideInsightPanel 相同的取樣/重偵測節奏）。
  useEffect(() => {
    if (!isActive || !climbProEnabled) return;
    const distance = live.distance;
    const profile = climbProfileRef.current;
    const last = profile[profile.length - 1];
    if (last && distance - last.distanceM < CLIMB_PROFILE_SAMPLE_M) return;

    const nextProfile = [...profile, { distanceM: distance, elevationM: live.altitude }];
    climbProfileRef.current =
      nextProfile.length > CLIMB_PROFILE_MAX_POINTS
        ? nextProfile.slice(-CLIMB_PROFILE_MAX_POINTS)
        : nextProfile;

    if (distance - lastDetectDistanceRef.current >= CLIMB_DETECT_INTERVAL_M) {
      lastDetectDistanceRef.current = distance;
      climbsRef.current = detectClimbs(buildClimbProfile(climbProfileRef.current), minScore);
    }
    setActiveClimb(
      resolveActiveClimb(climbsRef.current, distance, climbProfileRef.current),
    );
    setUpcomingClimb(resolveUpcomingClimbInfo(climbsRef.current, distance));
  }, [isActive, climbProEnabled, minScore, live.distance, live.altitude]);

  if (!isActive || !climbProEnabled) return null;

  const showActive = activeClimb !== null;
  const showUpcoming = !showActive && upcomingClimb !== null;
  if (!showActive && !showUpcoming) return null;

  return (
    <View style={[styles.wrap, { top: topOffset }]}>
      {showActive && activeClimb && (
        <>
          <View style={styles.row}>
            <Text style={styles.label}>{t("insight.climbLabel")}</Text>
            <Text style={styles.category}>
              {t("insight.climbCategory", { category: activeClimb.segment.category })}
            </Text>
            <Text style={styles.stats}>
              {t("insight.climbRemaining", {
                distance: formatKm(activeClimb.remainingM),
                grade: activeClimb.remainingGradePct.toFixed(1),
              })}
            </Text>
            <Text style={styles.ascent}>
              {t("insight.climbRemainingAscent", {
                ascent: Math.round(activeClimb.remainingAscentM),
              })}
            </Text>
          </View>
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                { width: `${Math.round(activeClimb.progressRatio * 100)}%` },
              ]}
            />
          </View>
        </>
      )}
      {showUpcoming && upcomingClimb && (
        <View style={styles.row}>
          <Text style={styles.label}>{t("insight.climbAheadLabel")}</Text>
          <Text style={styles.category}>
            {t("insight.climbCategory", { category: upcomingClimb.segment.category })}
          </Text>
          <Text style={styles.stats}>
            {t("insight.climbAhead", {
              distance: formatKm(upcomingClimb.distanceToStartM),
              grade: upcomingClimb.segment.averageGradePct.toFixed(1),
            })}
          </Text>
        </View>
      )}
    </View>
  );
}

export const ClimbProBanner = memo(ClimbProBannerInner);
ClimbProBanner.displayName = "ClimbProBanner";

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 16,
    right: 76,
    backgroundColor: "rgba(20, 24, 32, 0.92)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
    zIndex: 36,
    elevation: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  label: {
    color: "#F59E0B",
    fontSize: 12,
    fontWeight: "800",
  },
  category: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
    backgroundColor: "rgba(245, 158, 11, 0.22)",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    overflow: "hidden",
  },
  stats: {
    color: "rgba(255,255,255,0.92)",
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  ascent: {
    color: "#34C759",
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.16)",
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 2,
    backgroundColor: "#F59E0B",
  },
});
