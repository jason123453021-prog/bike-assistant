/**
 * 跨活動功率曲線（Power-Duration Curve，R48）
 *
 * 純函式、零 I/O：對每筆活動的 `powerHistory` 以滑動窗口計算各時距的最大平均功率，
 * 再跨活動取各時距最佳值，形成 mean-maximal power curve。
 *
 * 與 `lib/local-activity-insights.ts` 的 `calculateBestPowerEfforts` 關係：
 * 後者只服務單一活動的「本機亮點」；本模組額外提供跨活動聚合與來源標記，
 * 供訓練分析頁與活動詳情共用。兩者採同一套滑動窗口法，不重複實作兩套算法。
 *
 * 依 `.clinerules` §3.1：顯式型別、不使用 `any`。
 */

import type { RideRecord } from "./ride-context";
import { resolveRecordMovingTimeSec } from "./activity-stats";

/** 預設時距（秒）：1s 到 60min。 */
export const POWER_CURVE_DURATIONS_SEC = [
  1, 5, 15, 30, 60, 120, 300, 600, 1_200, 3_600,
] as const;

export interface PowerCurvePoint {
  /** 時距（秒）。 */
  seconds: number;
  /** 該時距的最大平均功率（W）。 */
  watts: number;
  /** 產生此最佳值的活動 id；跨活動聚合時才有值。 */
  rideId?: string;
  /** 產生此最佳值的活動日期（ms）；跨活動聚合時才有值。 */
  rideDateMs?: number;
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/**
 * 計算單筆活動在指定時距的最大平均功率。
 *
 * `powerHistory` 是等間隔取樣；取樣間隔由「移動時間 ÷ 取樣數」推得，
 * 因此時距會換算成窗口點數。窗口超過可用點數時該時距不產生結果
 * （不偽造資料，呼叫端應顯示「資料不足」）。
 */
export function calculateRidePowerCurve(
  record: RideRecord,
  durations: readonly number[] = POWER_CURVE_DURATIONS_SEC,
): PowerCurvePoint[] {
  const samples = (record.powerHistory ?? []).filter(
    (value) => Number.isFinite(value) && value >= 0,
  );
  const movingSeconds = resolveRecordMovingTimeSec(record);
  if (samples.length < 2 || movingSeconds <= 0) return [];
  const secondsPerSample = Math.max(1, movingSeconds / samples.length);

  const points: PowerCurvePoint[] = [];
  for (const seconds of durations) {
    if (!Number.isFinite(seconds) || seconds <= 0) continue;
    const window = Math.max(1, Math.round(seconds / secondsPerSample));
    if (window > samples.length) continue;

    let rolling = 0;
    for (let index = 0; index < window; index += 1) rolling += samples[index];
    let best = rolling / window;
    for (let index = window; index < samples.length; index += 1) {
      rolling += samples[index] - samples[index - window];
      const average = rolling / window;
      if (average > best) best = average;
    }
    points.push({ seconds, watts: Math.round(best) });
  }
  return points;
}

export interface RidePowerCurve {
  rideId: string;
  rideDateMs: number;
  points: PowerCurvePoint[];
}

/**
 * 跨活動合併功率曲線：每個時距取所有活動的最大值，並保留來源活動。
 *
 * 輸入順序不影響結果；同值時保留較早出現者（呼叫端通常依日期升冪傳入）。
 */
export function mergePowerCurves(
  curves: readonly RidePowerCurve[],
): PowerCurvePoint[] {
  const best = new Map<number, PowerCurvePoint>();
  for (const curve of curves) {
    for (const point of curve.points) {
      if (!Number.isFinite(point.seconds) || !Number.isFinite(point.watts)) {
        continue;
      }
      const current = best.get(point.seconds);
      if (!current || point.watts > current.watts) {
        best.set(point.seconds, {
          seconds: point.seconds,
          watts: point.watts,
          rideId: curve.rideId,
          rideDateMs: curve.rideDateMs,
        });
      }
    }
  }
  return [...best.values()].sort((a, b) => a.seconds - b.seconds);
}

/** 由多筆活動直接建立跨活動功率曲線。 */
export function buildPowerCurve(
  records: readonly RideRecord[],
  durations: readonly number[] = POWER_CURVE_DURATIONS_SEC,
): PowerCurvePoint[] {
  const curves: RidePowerCurve[] = records.map((record) => ({
    rideId: record.id,
    rideDateMs: finiteOr(record.date, 0),
    points: calculateRidePowerCurve(record, durations),
  }));
  return mergePowerCurves(curves);
}

/** 是否有任何可用的功率曲線資料。 */
export function hasPowerCurveData(
  points: readonly PowerCurvePoint[],
): boolean {
  return points.some((point) => Number.isFinite(point.watts) && point.watts > 0);
}

/** 時距的顯示標籤（1s／5m／1h）。 */
export function formatPowerCurveDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0s";
  if (seconds < 60) return `${Math.round(seconds)}s`;
  if (seconds < 3_600) return `${Math.round(seconds / 60)}m`;
  return `${Math.round(seconds / 3_600)}h`;
}

/** 取功率曲線的最大瓦數；無資料時回 `undefined`。 */
export function peakPowerCurveWatts(
  points: readonly PowerCurvePoint[],
): number | undefined {
  let peak: number | undefined;
  for (const point of points) {
    if (!Number.isFinite(point.watts)) continue;
    if (peak === undefined || point.watts > peak) peak = point.watts;
  }
  return peak;
}
