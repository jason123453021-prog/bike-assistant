/**
 * LiveSegmentBanner（R89）
 *
 * 即時分段計時葉節點（Strava Live Segment 的本機等效）：
 * 騎乘中偵測「進入分段起點半徑」→ 即時顯示計時與「領先／落後 PR 幾秒」＋進度條；
 * 通過終點半徑後消失（正式成績由結算時的 `buildRideSegmentAchievements` 寫入）。
 *
 * 依 `.clinerules` §4.1「畫面與邏輯分離」：判定都在 `lib/live-segment-tracker.ts`
 * 的純函式。依 §4.2 葉節點契約：`React.memo`、**不得自帶 `setInterval`**
 * （更新由 `useRideLiveReadings()` 的高頻讀數驅動）。
 */
import React, { memo, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/use-colors";
import { useRideLiveReadings } from "@/lib/ride-context";
import {
  findLiveSegmentStart,
  isLiveSegmentEndReached,
  resolveLiveSegmentDeltaSec,
  resolveLiveSegmentProgressRatio,
} from "@/lib/live-segment-tracker";
import {
  formatSegmentTime,
  segmentLengthM,
  segmentPointDistanceM,
  type RideSegment,
} from "@/lib/segments";

interface ActiveLiveSegment {
  segment: RideSegment;
  startElapsedSec: number;
  prSec: number | null;
}

export interface LiveSegmentBannerProps {
  /** 騎乘是否進行中。 */
  isActive: boolean;
  /** 本機分段清單（由父層載入）。 */
  segments: RideSegment[];
  /** 各分段的目前 PR（秒）；由 `buildSegmentBestTimes` 產生。 */
  prTimes: Record<string, number>;
  /** 距畫面頂端的偏移（讓位給課表卡片／爬坡橫幅）。 */
  topOffset: number;
}

function LiveSegmentBannerInner({
  isActive,
  segments,
  prTimes,
  topOffset,
}: LiveSegmentBannerProps) {
  const colors = useColors();
  const { t } = useTranslation();
  const live = useRideLiveReadings();
  const [active, setActive] = useState<ActiveLiveSegment | null>(null);
  /** 進入分段後的累計覆蓋距離（m）；只在 effect 內寫入、render 內讀取。 */
  const coveredDistanceMRef = useRef(0);
  const lastPointRef = useRef<{ lat: number; lon: number } | null>(null);

  const route = live.route;
  const lastPoint = route.length > 0 ? route[route.length - 1] : null;
  const lastTimestamp = lastPoint?.timestamp ?? null;

  useEffect(() => {
    if (!isActive || segments.length === 0) {
      if (active) setActive(null);
      coveredDistanceMRef.current = 0;
      lastPointRef.current = null;
      return;
    }
    if (!lastPoint) return;
    const current = { lat: lastPoint.latitude, lon: lastPoint.longitude };
    if (active) {
      // 累計覆蓋距離（單步 >500m 視為 GPS 跳點，不計入）。
      const previous = lastPointRef.current;
      if (previous) {
        const step = segmentPointDistanceM(
          previous.lat,
          previous.lon,
          current.lat,
          current.lon,
        );
        if (step > 0 && step < 500) coveredDistanceMRef.current += step;
      }
      lastPointRef.current = current;
      // 通過終點半徑 → 分段完成，交給結算時的批次偵測寫入正式成績。
      if (isLiveSegmentEndReached(active.segment, current.lat, current.lon)) {
        setActive(null);
        coveredDistanceMRef.current = 0;
        lastPointRef.current = null;
      }
      return;
    }
    const started = findLiveSegmentStart(segments, current.lat, current.lon);
    if (started) {
      setActive({
        segment: started,
        startElapsedSec: live.elapsed,
        prSec: prTimes[started.id] ?? null,
      });
      coveredDistanceMRef.current = 0;
      lastPointRef.current = current;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, segments, prTimes, lastTimestamp, live.elapsed, active]);

  if (!isActive || !active) return null;
  const segment = active.segment;
  const lengthM = segmentLengthM(segment);
  const elapsedInSegment = Math.max(0, live.elapsed - active.startElapsedSec);
  const deltaSec = resolveLiveSegmentDeltaSec({
    prSec: active.prSec,
    segmentLengthM: lengthM,
    coveredDistanceM: coveredDistanceMRef.current,
    elapsedInSegmentSec: elapsedInSegment,
  });
  const ratio = resolveLiveSegmentProgressRatio(coveredDistanceMRef.current, lengthM);
  const isAhead = deltaSec !== null && deltaSec <= 0;
  const deltaText =
    deltaSec === null
      ? t("segments.liveFirstAttempt")
      : isAhead
        ? t("segments.liveAhead", { seconds: Math.abs(deltaSec) })
        : t("segments.liveBehind", { seconds: deltaSec });

  return (
    <View style={[styles.wrap, { top: topOffset }]}>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.primary },
        ]}
      >
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: colors.primary }]}>
            {t("segments.liveTitle")}
          </Text>
          <Text
            style={[styles.name, { color: colors.foreground }]}
            numberOfLines={1}
          >
            {segment.name}
          </Text>
        </View>
        <View style={styles.metricRow}>
          <View style={styles.metric}>
            <Text style={[styles.metricLabel, { color: colors.muted }]}>
              {t("segments.liveElapsed")}
            </Text>
            <Text style={[styles.metricValue, { color: colors.foreground }]}>
              {formatSegmentTime(elapsedInSegment)}
            </Text>
          </View>
          <View style={styles.metric}>
            <Text style={[styles.metricLabel, { color: colors.muted }]}>
              {t("segments.liveDelta")}
            </Text>
            <Text
              style={[
                styles.metricValue,
                { color: isAhead ? "#34C759" : colors.primary },
              ]}
            >
              {deltaText}
            </Text>
          </View>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor: colors.primary,
                width: `${Math.round(ratio * 100)}%`,
              },
            ]}
          />
        </View>
      </View>
    </View>
  );
}

export const LiveSegmentBanner = memo(LiveSegmentBannerInner);

const styles = StyleSheet.create({
  // 覆蓋在地圖上方的純顯示橫幅：不得攔截地圖觸控（pointerEvents 寫在 style）。
  wrap: {
    position: "absolute",
    left: 16,
    right: 76,
    zIndex: 35,
    pointerEvents: "none",
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
    elevation: 6,
    shadowColor: "#000",
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: { fontSize: 11, fontWeight: "800" },
  name: { fontSize: 14, fontWeight: "800", flex: 1 },
  metricRow: { flexDirection: "row", gap: 16 },
  metric: { flex: 1, gap: 2 },
  metricLabel: { fontSize: 11, fontWeight: "600" },
  metricValue: { fontSize: 17, fontWeight: "800" },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
});
