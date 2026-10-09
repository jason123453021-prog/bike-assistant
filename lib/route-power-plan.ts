/**
 * 路線功率指引（Route Power Guide，R45）
 *
 * 依**前方路線剖面**提前規劃各段的建議出力瓦數，並即時納入體力（W′bal）與風速。
 *
 * 與 `lib/power-guide.ts` 的關係：
 * - `power-guide.ts` 回答「**現在**該出多少瓦」。
 * - 本模組回答「**接下來**每一段該出多少瓦」（前瞻規劃），每段都呼叫 `resolvePowerGuide`，
 *   因此坡度、體力與風的處理邏輯完全一致，不會出現兩套算法。
 *
 * 本模組為純函式、零 I/O。
 */

import { resolvePowerGuide, type PowerGuideResult } from "./power-guide";
import type { ClimbProfilePoint } from "./climb-pro";

/** 預設前瞻距離（m）。 */
export const ROUTE_POWER_HORIZON_M = 3_000;
/** 預設分段長度（m）。 */
export const ROUTE_POWER_SEGMENT_M = 500;
/** 最多規劃段數（避免長路線產生過多段）。 */
export const ROUTE_POWER_MAX_SEGMENTS = 12;

/** 平路基準速度（km/h）。 */
export const ROUTE_POWER_FLAT_SPEED_KMH = 25;
/** 每 1% 上坡減速（km/h）。 */
export const ROUTE_POWER_CLIMB_SPEED_PENALTY_KMH = 1.2;
/** 每 1% 下坡加速（km/h）。 */
export const ROUTE_POWER_DESCENT_SPEED_BONUS_KMH = 1.5;
/** 目標速度上下限（km/h）。 */
export const ROUTE_POWER_MIN_SPEED_KMH = 8;
export const ROUTE_POWER_MAX_SPEED_KMH = 45;

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/**
 * 依坡度估算合理目標速度（m/s）。
 *
 * 這是「規劃用」的參考速度，不是實際速度；用途是讓坡度需求功率落在合理範圍。
 */
export function estimateTargetSpeedMs(gradePct: number): number {
  const grade = finiteOr(gradePct, 0);
  const kmh =
    grade >= 0
      ? ROUTE_POWER_FLAT_SPEED_KMH - grade * ROUTE_POWER_CLIMB_SPEED_PENALTY_KMH
      : ROUTE_POWER_FLAT_SPEED_KMH - grade * ROUTE_POWER_DESCENT_SPEED_BONUS_KMH;
  return (
    clamp(kmh, ROUTE_POWER_MIN_SPEED_KMH, ROUTE_POWER_MAX_SPEED_KMH) / 3.6
  );
}

export interface RoutePowerPlanSegment {
  /** 相對目前位置的起點距離（m）。 */
  startDistanceM: number;
  /** 段長（m）。 */
  lengthM: number;
  /** 該段平均坡度（%）。 */
  gradePct: number;
  /** 建議目標功率（W）。 */
  targetPowerW: number;
  minPowerW: number;
  maxPowerW: number;
  /** 該段的完整功率指導結果（供 UI 取用 IF／區間）。 */
  guide: PowerGuideResult;
}

export interface RoutePowerPlan {
  segments: RoutePowerPlanSegment[];
  /** 目前所在段的建議功率（W）；沒有資料時為 `null`。 */
  currentTargetPowerW: number | null;
}

export interface RoutePowerPlanInput {
  /** 路線剖面（累計距離 ＋ 海拔）；需涵蓋目前位置之後的點。 */
  profile: ClimbProfilePoint[];
  /** 目前累計距離（m）。 */
  currentDistanceM: number;
  wBalJ: number;
  cpW: number;
  ftpW: number;
  riderWeightKg: number;
  bikeWeightKg: number;
  headwindMs: number;
  airDensityKgM3: number;
  horizonM?: number;
  segmentM?: number;
}

/**
 * 建立前瞻功率計畫。
 *
 * 剖面在目前位置之後不足一段時回空計畫（`segments: []`、`currentTargetPowerW: null`）。
 */
export function buildRoutePowerPlan(
  input: RoutePowerPlanInput,
): RoutePowerPlan {
  const currentDistanceM = finiteOr(input.currentDistanceM, 0);
  const horizonM = Math.max(
    ROUTE_POWER_SEGMENT_M,
    finiteOr(input.horizonM, ROUTE_POWER_HORIZON_M),
  );
  const segmentM = Math.max(
    50,
    finiteOr(input.segmentM, ROUTE_POWER_SEGMENT_M),
  );
  const maxSegments = Math.min(
    ROUTE_POWER_MAX_SEGMENTS,
    Math.ceil(horizonM / segmentM),
  );

  const ahead = input.profile.filter(
    (point) => point.distanceM >= currentDistanceM,
  );
  if (ahead.length < 2) {
    return { segments: [], currentTargetPowerW: null };
  }

  const segments: RoutePowerPlanSegment[] = [];
  for (let index = 0; index < maxSegments; index += 1) {
    const startDistanceM = index * segmentM;
    const endDistanceM = startDistanceM + segmentM;
    const from = ahead.find((point) => point.distanceM >= currentDistanceM + startDistanceM);
    const to = ahead.find((point) => point.distanceM >= currentDistanceM + endDistanceM);
    if (!from || !to || to.distanceM <= from.distanceM) break;

    const lengthM = to.distanceM - from.distanceM;
    const gradePct = ((to.elevationM - from.elevationM) / lengthM) * 100;
    const guide = resolvePowerGuide({
      gradePct,
      speedMs: estimateTargetSpeedMs(gradePct),
      headwindMs: input.headwindMs,
      riderWeightKg: input.riderWeightKg,
      bikeWeightKg: input.bikeWeightKg,
      ftpW: input.ftpW,
      cpW: input.cpW,
      wBalJ: input.wBalJ,
      remainingTargetSec: null,
      airDensityKgM3: input.airDensityKgM3,
    });
    segments.push({
      startDistanceM,
      lengthM,
      gradePct,
      targetPowerW: guide.targetPowerW,
      minPowerW: guide.minPowerW,
      maxPowerW: guide.maxPowerW,
      guide,
    });
  }

  return {
    segments,
    currentTargetPowerW: segments.length > 0 ? segments[0].targetPowerW : null,
  };
}
