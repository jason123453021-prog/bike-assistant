/**
 * 即時分段追蹤（Live Segment，R89）
 *
 * 騎乘中偵測「進入分段起點半徑」→ 即時計時與「領先／落後 PR 幾秒」
 * （Strava Live Segment 體驗的本機等效）。結算時的批次偵測
 * （`lib/segments.ts` 的 `buildRideSegmentAchievements`）維持不變——
 * 本模組只負責「騎乘中的顯示」，不寫入紀錄。
 *
 * 純函式、零 I/O；可單獨單元測試。
 */
import type { RideSegment } from "./segments";
import { segmentPointDistanceM } from "./segments";

/**
 * 判定目前位置是否進入某分段的起點半徑。
 * 回傳第一個命中的分段（依傳入順序）；沒有命中回 `null`。
 */
export function findLiveSegmentStart(
  segments: readonly RideSegment[],
  lat: number,
  lon: number,
): RideSegment | null {
  for (const segment of segments) {
    if (
      segmentPointDistanceM(lat, lon, segment.startLat, segment.startLon) <=
      segment.radiusM
    ) {
      return segment;
    }
  }
  return null;
}

/** 判定目前位置是否進入指定分段的終點半徑（完成該分段）。 */
export function isLiveSegmentEndReached(
  segment: RideSegment,
  lat: number,
  lon: number,
): boolean {
  return (
    segmentPointDistanceM(lat, lon, segment.endLat, segment.endLon) <=
    segment.radiusM
  );
}

/**
 * 依「目前為止的等效進度」與 PR 換算領先／落後秒數。
 *
 * 以 PR 配速（`prSec / segmentLengthM`）推算「走到目前覆蓋距離應花的時間」，
 * 與實際已過時間相減：負數＝領先、正數＝落後。沒有 PR 時回 `null`
 * （顯示端改顯示「首次挑戰」）。
 */
export function resolveLiveSegmentDeltaSec(input: {
  prSec: number | null | undefined;
  segmentLengthM: number;
  coveredDistanceM: number;
  elapsedInSegmentSec: number;
}): number | null {
  const prSec = input.prSec;
  if (
    prSec === null ||
    prSec === undefined ||
    !Number.isFinite(prSec) ||
    prSec <= 0 ||
    !Number.isFinite(input.segmentLengthM) ||
    input.segmentLengthM <= 0
  ) {
    return null;
  }
  const covered = Math.max(0, Math.min(input.segmentLengthM, input.coveredDistanceM));
  const expectedSec = (prSec * covered) / input.segmentLengthM;
  return Math.round(input.elapsedInSegmentSec - expectedSec);
}

/** 分段進度比例（0–1），供進度條顯示。 */
export function resolveLiveSegmentProgressRatio(
  coveredDistanceM: number,
  segmentLengthM: number,
): number {
  if (!Number.isFinite(segmentLengthM) || segmentLengthM <= 0) return 0;
  const ratio = coveredDistanceM / segmentLengthM;
  if (!Number.isFinite(ratio)) return 0;
  return Math.min(1, Math.max(0, ratio));
}
