import { describe, expect, it } from "vitest";

import {
  SUPPLY_PROGRESS_STEPS,
  clampSupplyProgress,
  quantizeSupplyProgress,
  resolveSupplyProgressUpdate,
} from "../lib/supply-progress";

describe("補給進度條推送節流", () => {
  it("把進度值夾在 0～1，非有限數值視為 0", () => {
    expect(clampSupplyProgress(-0.5)).toBe(0);
    expect(clampSupplyProgress(0)).toBe(0);
    expect(clampSupplyProgress(0.42)).toBeCloseTo(0.42, 10);
    expect(clampSupplyProgress(1)).toBe(1);
    expect(clampSupplyProgress(1.7)).toBe(1);
    expect(clampSupplyProgress(Number.NaN)).toBe(0);
    // 無限大不是可用的進度值，一律視為「尚無資料」。
    expect(clampSupplyProgress(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it("量化到 0.5% 一格，邊界值精準落在 0 與 1", () => {
    expect(SUPPLY_PROGRESS_STEPS).toBe(200);
    expect(quantizeSupplyProgress(0)).toBe(0);
    expect(quantizeSupplyProgress(1)).toBe(1);
    expect(quantizeSupplyProgress(0.0024)).toBe(0);
    expect(quantizeSupplyProgress(0.0026)).toBeCloseTo(0.005, 10);
    // 30 分鐘倒數每 3 秒取樣一次的變化量（0.165%）必須被吸掉，
    // 否則等於每個取樣都推送一次（R21 之前的卡頓來源）。
    const perSampleDelta = 3 / (30 * 60);
    expect(resolveSupplyProgressUpdate(0.2, 0.2 + perSampleDelta)).toBeNull();
  });

  it("量化後與上次相同時不推送（回傳 null）", () => {
    expect(resolveSupplyProgressUpdate(0, 0)).toBeNull();
    expect(resolveSupplyProgressUpdate(0.5, 0.5001)).toBeNull();
    expect(resolveSupplyProgressUpdate(1, 1)).toBeNull();
    // 上次是量化值、這次是原始值：仍以量化值比較。
    expect(resolveSupplyProgressUpdate(0.005, 0.007)).toBeNull();
  });

  it("跨過一格才回傳新的量化值", () => {
    expect(resolveSupplyProgressUpdate(0, 0.005)).toBeCloseTo(0.005, 10);
    expect(resolveSupplyProgressUpdate(0, 0.51)).toBeCloseTo(0.51, 10);
    // 0.5% 一格：0.612 會落在 0.61（向下取到最近的格線）。
    expect(resolveSupplyProgressUpdate(0.5, 0.612)).toBeCloseTo(0.61, 10);
    expect(resolveSupplyProgressUpdate(0.61, 0.611)).toBeNull();
    // 0.613 已經跨到下一格（0.615）。
    expect(resolveSupplyProgressUpdate(0.61, 0.613)).toBeCloseTo(0.615, 10);
  });

  it("倒數歸零／重設後仍能再次推送（守衛與實際值同步的合約）", () => {
    // 進度條在 setValue(0) 時會把 last 值一併歸零；之後必須能重新開始成長。
    const firstPush = resolveSupplyProgressUpdate(0, 0.3);
    expect(firstPush).toBeCloseTo(0.3, 10);
    // 第二次相同目標值不得重複推送。
    expect(resolveSupplyProgressUpdate(firstPush ?? 0, 0.3)).toBeNull();
  });

  it("30 分鐘智慧倒數一小時的推送次數遠低於 GPS 取樣次數", () => {
    const durationSec = 30 * 60;
    const sampleIntervalSec = 3;
    const samples = durationSec / sampleIntervalSec;
    let last = 0;
    let pushes = 0;
    for (let i = 1; i <= samples; i += 1) {
      const progress = (i * sampleIntervalSec) / durationSec;
      const next = resolveSupplyProgressUpdate(last, progress);
      if (next !== null) {
        pushes += 1;
        last = next;
      }
    }
    // 每一格 0.5% ⇒ 600 格 ⇒ 600 次；取樣 600 次但推送必須明顯更少。
    expect(pushes).toBeLessThanOrEqual(SUPPLY_PROGRESS_STEPS);
    expect(pushes).toBeGreaterThan(0);
    expect(pushes).toBeLessThan(samples);
  });
});
