/**
 * R57：自 `app/(tabs)/map.tsx` 抽離的精簡導航覆蓋層即時讀數葉節點。
 *
 * `avgSpeed` 由高頻讀數推導（騎乘中約每秒變動）；若在 `MapScreen` 計算，
 * 會讓主畫面每秒整體重繪。這裡自行訂閱，主畫面只傳與 `live` 無關的 props。
 * 未顯示時直接回傳 `null`，連訂閱都不建立。
 */
import React, { useMemo } from "react";

import { SimplifiedNavOverlay } from "@/components/simplified-nav-overlay";
import { useRideLiveReadings } from "@/lib/ride-context";

export type SimplifiedNavOverlayLiveProps = Omit<
  React.ComponentProps<typeof SimplifiedNavOverlay>,
  "avgSpeed"
>;

function SimplifiedNavOverlayLiveInner(props: SimplifiedNavOverlayLiveProps) {
  const readings = useRideLiveReadings();
  const avgSpeed = useMemo(() => {
    if (readings.elapsed < 5 || readings.distance < 10) return 0;
    return readings.distance / 1000 / (readings.elapsed / 3600);
  }, [readings.elapsed, readings.distance]);
  return <SimplifiedNavOverlay {...props} avgSpeed={avgSpeed} />;
}

export const SimplifiedNavOverlayLive = React.memo(
  function SimplifiedNavOverlayLive(props: SimplifiedNavOverlayLiveProps) {
    if (!props.visible) return null;
    return <SimplifiedNavOverlayLiveInner {...props} />;
  },
);
