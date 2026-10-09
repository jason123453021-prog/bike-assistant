/**
 * ClimbPro 坡度剖面圖資料（R45）
 *
 * 把 `lib/climb-pro.ts` 的爬坡剖面轉成可直接繪製的圖表資料：
 * - 只取該爬坡段範圍內的點，並降採樣到 `maxPoints`（避免長爬坡產生上千個 View）。
 * - 正規化為 0–1 的 `x`（距離）與 `y`（海拔），讓 UI 不需再算座標。
 * - 提供目前位置的正規化 `x`，供 UI 畫「你在這裡」的標記。
 *
 * 本模組為純函式、零 I/O。
 */

import type { ClimbProfilePoint, ClimbSegment } from "./climb-pro";

/** 圖表預設最大取樣點數。 */
export const CLIMB_CHART_MAX_POINTS = 48;

export interface ClimbChartPoint {
  /** 相對爬坡起點的距離（m）。 */
  distanceM: number;
  /** 海拔（m）。 */
  elevationM: number;
  /** 相對爬坡起點的高度差（m）。 */
  elevationGainM: number;
  /** 正規化 X（0–1）。 */
  x: number;
  /** 正規化 Y（0–1；0 = 最低點、1 = 最高點）。 */
  y: number;
}

export interface ClimbChartData {
  points: ClimbChartPoint[];
  /** 目前位置的正規化 X（0–1）；不在爬坡段內時為 `null`。 */
  currentX: number | null;
  minElevationM: number;
  maxElevationM: number;
  /** 爬坡長度（m）。 */
  lengthM: number;
  /** 總爬升（m）。 */
  ascentM: number;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

/**
 * 由剖面與爬坡段建立圖表資料。
 *
 * 剖面點不足（少於 2 點）或長度為 0 時回 `null`。
 */
export function buildClimbChartData(input: {
  profile: ClimbProfilePoint[];
  segment: ClimbSegment;
  currentDistanceM: number;
  maxPoints?: number;
}): ClimbChartData | null {
  const { segment } = input;
  const lengthM = segment.lengthM;
  if (!Number.isFinite(lengthM) || lengthM <= 0) return null;

  const inRange = input.profile.filter(
    (point) =>
      point.distanceM >= segment.startDistanceM &&
      point.distanceM <= segment.endDistanceM,
  );
  if (inRange.length < 2) return null;

  const maxPoints = Math.max(
    2,
    Number.isFinite(input.maxPoints)
      ? Math.floor(input.maxPoints as number)
      : CLIMB_CHART_MAX_POINTS,
  );
  const step = Math.max(1, Math.ceil(inRange.length / maxPoints));
  const sampled: ClimbProfilePoint[] = [];
  for (let index = 0; index < inRange.length; index += step) {
    sampled.push(inRange[index]);
  }
  // 一定要包含終點，否則圖表尾端會被截掉。
  const last = inRange[inRange.length - 1];
  if (sampled[sampled.length - 1] !== last) sampled.push(last);

  const baseElevationM = sampled[0].elevationM;
  let minElevationM = Number.POSITIVE_INFINITY;
  let maxElevationM = Number.NEGATIVE_INFINITY;
  for (const point of sampled) {
    if (point.elevationM < minElevationM) minElevationM = point.elevationM;
    if (point.elevationM > maxElevationM) maxElevationM = point.elevationM;
  }
  const elevationSpan = Math.max(1, maxElevationM - minElevationM);

  const points: ClimbChartPoint[] = sampled.map((point) => {
    const distanceM = clamp(point.distanceM - segment.startDistanceM, 0, lengthM);
    return {
      distanceM,
      elevationM: point.elevationM,
      elevationGainM: point.elevationM - baseElevationM,
      x: distanceM / lengthM,
      y: clamp((point.elevationM - minElevationM) / elevationSpan, 0, 1),
    };
  });

  const currentDistanceM = Number.isFinite(input.currentDistanceM)
    ? input.currentDistanceM
    : null;
  const currentX =
    currentDistanceM === null
      ? null
      : clamp((currentDistanceM - segment.startDistanceM) / lengthM, 0, 1);

  return {
    points,
    currentX,
    minElevationM,
    maxElevationM,
    lengthM,
    ascentM: segment.ascentM,
  };
}
