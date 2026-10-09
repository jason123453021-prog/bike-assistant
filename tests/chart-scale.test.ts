import { describe, expect, it } from "vitest";

import {
  buildChartPath,
  buildChartPoints,
  buildGridRatios,
  chartValueAtRatio,
  normalizeChartSeries,
  normalizeChartValue,
  resolveChartScale,
} from "../lib/chart-scale";

describe("圖表座標正規化（chart-scale）", () => {
  it("空序列或全部非有限值時回傳回退範圍", () => {
    expect(resolveChartScale([])).toEqual({ min: 0, max: 1 });
    expect(resolveChartScale([Number.NaN, Number.POSITIVE_INFINITY])).toEqual({
      min: 0,
      max: 1,
    });
    expect(
      resolveChartScale([Number.NaN], { fallback: { min: -5, max: 5 } }),
    ).toEqual({ min: -5, max: 5 });
  });

  it("忽略非有限值並取有限值範圍", () => {
    expect(resolveChartScale([1, Number.NaN, 9, Number.POSITIVE_INFINITY])).toEqual({
      min: 1,
      max: 9,
    });
  });

  it("includeZero 會把 0 納入範圍（TSB 正負分佈）", () => {
    expect(resolveChartScale([10, 20], { includeZero: true })).toEqual({
      min: 0,
      max: 20,
    });
    expect(resolveChartScale([-30, -10], { includeZero: true })).toEqual({
      min: -30,
      max: 0,
    });
  });

  it("完全平坦的序列會展開成非零範圍，避免除以零", () => {
    const scale = resolveChartScale([50, 50, 50]);
    expect(scale.max).toBeGreaterThan(scale.min);
    expect(scale.min).toBeLessThan(50);
    expect(scale.max).toBeGreaterThan(50);
  });

  it("paddingRatio 會上下留白，且被夾在 0–0.5", () => {
    const padded = resolveChartScale([0, 100], { paddingRatio: 0.1 });
    expect(padded.min).toBeCloseTo(-10, 6);
    expect(padded.max).toBeCloseTo(110, 6);

    const clamped = resolveChartScale([0, 100], { paddingRatio: 5 });
    expect(clamped.min).toBeCloseTo(-50, 6);
    expect(clamped.max).toBeCloseTo(150, 6);
  });

  it("normalizeChartValue 夾在 [0,1]，非有限值回 null", () => {
    const scale = { min: 0, max: 100 };
    expect(normalizeChartValue(0, scale)).toBe(0);
    expect(normalizeChartValue(50, scale)).toBe(0.5);
    expect(normalizeChartValue(100, scale)).toBe(1);
    expect(normalizeChartValue(-20, scale)).toBe(0);
    expect(normalizeChartValue(500, scale)).toBe(1);
    expect(normalizeChartValue(Number.NaN, scale)).toBeNull();
  });

  it("normalizeChartSeries 以 null 標示斷點", () => {
    expect(normalizeChartSeries([0, Number.NaN, 100], { min: 0, max: 100 })).toEqual([
      0,
      null,
      1,
    ]);
  });

  it("buildChartPoints 反轉 y 軸並平均分布 x", () => {
    const points = buildChartPoints([0, 100], { min: 0, max: 100 }, 200, 100);
    expect(points[0]).toEqual({ x: 0, y: 100 });
    expect(points[1]).toEqual({ x: 200, y: 0 });
  });

  it("buildChartPoints 對單點與零尺寸安全", () => {
    const single = buildChartPoints([50], { min: 0, max: 100 }, 100, 100);
    expect(single[0]).toEqual({ x: 0, y: 50 });
    const zero = buildChartPoints([50], { min: 0, max: 100 }, 0, 0);
    expect(zero[0]).toEqual({ x: 0, y: 0 });
  });

  it("buildChartPath 在斷點處另起一段", () => {
    const path = buildChartPath([
      { x: 0, y: 10 },
      { x: 10, y: 20 },
      null,
      { x: 30, y: 5 },
    ]);
    expect(path).toBe("M 0 10 L 10 20 M 30 5");
    expect(buildChartPath([])).toBe("");
    expect(buildChartPath([null, null])).toBe("");
  });

  it("buildGridRatios 至少兩條且含 0 與 1", () => {
    expect(buildGridRatios(1)).toEqual([0, 1]);
    expect(buildGridRatios(3)).toEqual([0, 0.5, 1]);
    expect(buildGridRatios(Number.NaN)).toEqual([0, 1]);
  });

  it("chartValueAtRatio 依比例取刻度值並夾制", () => {
    const scale = { min: -20, max: 80 };
    expect(chartValueAtRatio(scale, 0)).toBe(-20);
    expect(chartValueAtRatio(scale, 1)).toBe(80);
    expect(chartValueAtRatio(scale, 0.5)).toBe(30);
    expect(chartValueAtRatio(scale, 5)).toBe(80);
    expect(chartValueAtRatio(scale, Number.NaN)).toBe(-20);
  });
});
