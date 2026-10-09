/**
 * 圖表座標正規化（R48）
 *
 * 純函式、零 I/O：把任意數值序列轉成圖表可用的 [0,1] 比例、畫布座標與 SVG path。
 * 供 `components/line-chart.tsx` 與訓練分析頁共用，可單獨單元測試。
 *
 * 依 `.clinerules` §3.1：所有函式顯式宣告型別，不使用 `any`。
 * 依 `cline_docs/systemPatterns.md`：聚合一律走 `lib/numeric-aggregate.ts`，
 * 不使用 `Math.max(...values)`（長序列會拋 `RangeError`）。
 */

import { maxOf, minOf } from "./numeric-aggregate";

export interface ChartScale {
  min: number;
  max: number;
}

export interface ChartScaleOptions {
  /** 是否把 0 納入範圍（用於 TSB 這類有正負意義的序列）。 */
  includeZero?: boolean;
  /** 上下留白比例（0–0.5）。 */
  paddingRatio?: number;
  /** 全部非有限值時的回退範圍。 */
  fallback?: ChartScale;
}

const DEFAULT_FALLBACK: ChartScale = { min: 0, max: 1 };

function clampRatio(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(0.5, Math.max(0, value));
}

/**
 * 由數值序列推導 Y 軸範圍。
 *
 * - 空序列或全部非有限值 → 回傳 `fallback`（預設 `{ min: 0, max: 1 }`）。
 * - 完全平坦（`max === min`）→ 以 ±10%（至少 ±1）展開，避免除以零。
 * - `includeZero` 會把 0 納入範圍，讓 TSB 的正負分佈可讀。
 */
export function resolveChartScale(
  values: readonly number[],
  options: ChartScaleOptions = {},
): ChartScale {
  const fallback = options.fallback ?? DEFAULT_FALLBACK;
  const finite = values.filter((value) => Number.isFinite(value));
  if (finite.length === 0) return { ...fallback };

  let min = minOf(finite) ?? fallback.min;
  let max = maxOf(finite) ?? fallback.max;

  if (options.includeZero) {
    min = Math.min(min, 0);
    max = Math.max(max, 0);
  }

  if (max === min) {
    const delta = Math.max(1, Math.abs(max) * 0.1);
    return { min: min - delta, max: max + delta };
  }

  const paddingRatio = clampRatio(options.paddingRatio ?? 0);
  if (paddingRatio > 0) {
    const padding = (max - min) * paddingRatio;
    min -= padding;
    max += padding;
  }

  return { min, max };
}

/** 把單一數值轉成 [0,1] 比例；超出範圍會被夾住，非有限值回 `null`。 */
export function normalizeChartValue(
  value: number,
  scale: ChartScale,
): number | null {
  if (!Number.isFinite(value)) return null;
  const range = scale.max - scale.min;
  if (!Number.isFinite(range) || range <= 0) return 0;
  return Math.min(1, Math.max(0, (value - scale.min) / range));
}

/** 把整個序列轉成 [0,1] 比例；非有限值以 `null` 表示斷點。 */
export function normalizeChartSeries(
  values: readonly number[],
  scale: ChartScale,
): (number | null)[] {
  return values.map((value) => normalizeChartValue(value, scale));
}

export interface ChartPoint {
  x: number;
  y: number;
}

/**
 * 把序列轉成畫布座標。
 *
 * `x` 依索引平均分布；`y` 由 `normalizeChartValue` 反轉（SVG y 軸向下）。
 * 非有限值回 `null`，代表折線斷點。
 */
export function buildChartPoints(
  values: readonly number[],
  scale: ChartScale,
  width: number,
  height: number,
): (ChartPoint | null)[] {
  const safeWidth = Number.isFinite(width) && width > 0 ? width : 0;
  const safeHeight = Number.isFinite(height) && height > 0 ? height : 0;
  const denominator = Math.max(1, values.length - 1);
  return values.map((value, index) => {
    const ratio = normalizeChartValue(value, scale);
    if (ratio === null) return null;
    return {
      x: (index / denominator) * safeWidth,
      y: safeHeight - ratio * safeHeight,
    };
  });
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** 由畫布座標建立 SVG path；`null` 代表斷點，會另起一段（`M`）。 */
export function buildChartPath(points: readonly (ChartPoint | null)[]): string {
  let path = "";
  let penDown = false;
  for (const point of points) {
    if (!point) {
      penDown = false;
      continue;
    }
    path += `${penDown ? "L" : "M"} ${round2(point.x)} ${round2(point.y)} `;
    penDown = true;
  }
  return path.trim();
}

/** 產生 `count` 條水平格線的 [0,1] 比例（含 0 與 1）；`count` 至少為 2。 */
export function buildGridRatios(count: number): number[] {
  const safeCount = Number.isFinite(count) ? Math.max(2, Math.floor(count)) : 2;
  return Array.from({ length: safeCount }, (_, index) => index / (safeCount - 1));
}

/** 依比例取 Y 軸刻度值（`ratio` 0 = 底部、1 = 頂部）。 */
export function chartValueAtRatio(scale: ChartScale, ratio: number): number {
  const safeRatio = Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0;
  return scale.min + (scale.max - scale.min) * safeRatio;
}
