import { describe, expect, it } from "vitest";

import {
  accumulateRoundEffort,
  EMPTY_ROUND_EFFORT,
  MIN_ROUND_EFFORT_SEC,
  normalizeRoundEffortAccumulator,
  resolveRoundEffortLoads,
  resolveRoundEffortSummary,
  type RoundEffortAccumulator,
  type RoundEffortSample,
} from "../lib/supply-round-effort";

function accumulateAll(samples: RoundEffortSample[]): RoundEffortAccumulator {
  return samples.reduce<RoundEffortAccumulator>(
    (accumulator, sample) => accumulateRoundEffort(accumulator, sample),
    EMPTY_ROUND_EFFORT,
  );
}

describe("本輪騎乘強度樣本（回顧式）", () => {
  it("非移動樣本不列入統計，且不建立新的累加器物件", () => {
    const start = accumulateRoundEffort(EMPTY_ROUND_EFFORT, {
      movingSec: 0,
      gradePct: 12,
      speedKmh: 40,
      intensityFactor: 1.4,
    });
    expect(start).toBe(EMPTY_ROUND_EFFORT);

    const negative = accumulateRoundEffort(EMPTY_ROUND_EFFORT, {
      movingSec: -5,
      gradePct: 12,
      speedKmh: 40,
      intensityFactor: 1.4,
    });
    expect(negative).toBe(EMPTY_ROUND_EFFORT);
    expect(negative.movingSec).toBe(0);
  });

  it("以移動秒數做時間加權平均，並分別累計上坡與下坡時數", () => {
    const accumulator = accumulateAll([
      { movingSec: 60, gradePct: 6, speedKmh: 12, intensityFactor: 0.8 },
      { movingSec: 180, gradePct: 0, speedKmh: 24, intensityFactor: 0.6 },
    ]);
    const summary = resolveRoundEffortSummary(accumulator);
    expect(summary).not.toBeNull();
    expect(summary?.movingSec).toBe(240);
    // (6×60 + 0×180) / 240 = 1.5；(12×60 + 24×180) / 240 = 21
    expect(summary?.averageGradePct).toBeCloseTo(1.5, 3);
    expect(summary?.averageSpeedKmh).toBeCloseTo(21, 3);
    expect(summary?.averageIntensityFactor).toBeCloseTo(0.65, 3);
    expect(summary?.climbRatio).toBeCloseTo(0.25, 3);
    expect(summary?.descentRatio).toBe(0);

    const descending = accumulateAll([
      { movingSec: 300, gradePct: -7, speedKmh: 48, intensityFactor: 0.2 },
    ]);
    expect(resolveRoundEffortSummary(descending)?.descentRatio).toBe(1);
    expect(resolveRoundEffortSummary(descending)?.climbRatio).toBe(0);
  });

  it("樣本不足時回傳 null，門檻得以維持原本的天氣與個人檔案模型", () => {
    const short = accumulateAll([
      { movingSec: MIN_ROUND_EFFORT_SEC - 1, gradePct: 10, speedKmh: 8, intensityFactor: 1 },
    ]);
    expect(resolveRoundEffortSummary(short)).toBeNull();

    const enough = accumulateAll([
      { movingSec: MIN_ROUND_EFFORT_SEC, gradePct: 10, speedKmh: 8, intensityFactor: 1 },
    ]);
    expect(resolveRoundEffortSummary(enough)?.movingSec).toBe(MIN_ROUND_EFFORT_SEC);
    // 明確指定 0 秒門檻時可用於測試或除錯，但仍不得對「完全沒有樣本」回傳摘要。
    expect(resolveRoundEffortSummary(enough, 0)?.movingSec).toBe(MIN_ROUND_EFFORT_SEC);
    expect(resolveRoundEffortSummary(EMPTY_ROUND_EFFORT, 0)).toBeNull();
  });

  it("持久化資料損壞或為舊格式時安全退化為空累加器", () => {
    expect(normalizeRoundEffortAccumulator(null)).toBe(EMPTY_ROUND_EFFORT);
    expect(normalizeRoundEffortAccumulator("nope")).toBe(EMPTY_ROUND_EFFORT);
    expect(normalizeRoundEffortAccumulator({ movingSec: Number.NaN })).toBe(
      EMPTY_ROUND_EFFORT,
    );
    expect(normalizeRoundEffortAccumulator({ movingSec: -30 })).toBe(
      EMPTY_ROUND_EFFORT,
    );

    const restored = normalizeRoundEffortAccumulator({
      movingSec: 600,
      gradeSecProduct: 3_000,
      speedSecProduct: 12_000,
      intensitySecProduct: 480,
      climbSec: 900,
      descentSec: -10,
    });
    // 上／下坡時數不得超過總移動時間。
    expect(restored.climbSec).toBe(600);
    expect(restored.descentSec).toBe(0);
    expect(resolveRoundEffortSummary(restored)?.averageGradePct).toBeCloseTo(5, 3);
  });

  it("把上一輪強度換算成爬坡負荷與下坡減免，缺樣本時兩者皆為 0", () => {
    expect(resolveRoundEffortLoads(null)).toEqual({
      effortLoad: 0,
      reliefLoad: 0,
    });

    const flat = resolveRoundEffortLoads({
      movingSec: 600,
      averageGradePct: 0,
      averageSpeedKmh: 18,
      averageIntensityFactor: 0.6,
      climbRatio: 0,
      descentRatio: 0,
    });
    expect(flat).toEqual({ effortLoad: 0, reliefLoad: 0 });

    const climb = resolveRoundEffortLoads({
      movingSec: 600,
      averageGradePct: 8,
      averageSpeedKmh: 10,
      averageIntensityFactor: 0.9,
      climbRatio: 1,
      descentRatio: 0,
    });
    expect(climb.effortLoad).toBeCloseTo(0.62, 3);
    expect(climb.reliefLoad).toBe(0);

    const descent = resolveRoundEffortLoads({
      movingSec: 600,
      averageGradePct: -6,
      averageSpeedKmh: 45,
      averageIntensityFactor: 0.2,
      climbRatio: 0,
      descentRatio: 1,
    });
    // 下坡滑行：仍有高速風阻（速度項），但減免已滿載。
    expect(descent.effortLoad).toBeCloseTo(0.38, 3);
    expect(descent.reliefLoad).toBe(1);
  });
});
