import { describe, expect, it } from "vitest";
import {
  calculateTrainingLoad,
  estimateDurationSecForTss,
  recommendAdaptiveTraining,
  resolveTrainingStatus,
  TRAINING_CTL_DAYS,
  TRAINING_MAX_WEEKLY_RAMP,
  type TrainingLoadInput,
} from "../lib/training-load";

const MS_PER_DAY = 24 * 60 * 60 * 1_000;
const DAY0 = Date.UTC(2026, 0, 1);

function dailyTss(values: number[]): TrainingLoadInput[] {
  return values.map((tss, index) => ({ dayStartMs: DAY0 + index * MS_PER_DAY, tss }));
}

describe("適應性訓練計畫（CTL／ATL／TSB）", () => {
  it("沒有紀錄時回全零並視為停滯", () => {
    const summary = calculateTrainingLoad([]);
    expect(summary.ctl).toBe(0);
    expect(summary.atl).toBe(0);
    expect(summary.tsb).toBe(0);
    expect(summary.status).toBe("detraining");
    expect(summary.series).toEqual([]);
  });

  it("CTL 以 42 日時間常數收斂，ATL 以 7 日收斂", () => {
    // 連續 42 天每日 100 TSS：CTL 應接近 100，ATL 亦接近 100。
    const summary = calculateTrainingLoad(dailyTss(new Array(42).fill(100)));
    expect(summary.ctl).toBeGreaterThan(60);
    expect(summary.ctl).toBeLessThan(100);
    expect(summary.atl).toBeGreaterThan(90);
    expect(summary.atl).toBeLessThan(100);
    // 單日公式驗證：第一天 CTL = 100 / 42。
    expect(summary.series[0].ctl).toBeCloseTo(100 / TRAINING_CTL_DAYS, 6);
  });

  it("同日多筆會先合併，且缺日以 0 計（衰減連續）", () => {
    const summary = calculateTrainingLoad([
      { dayStartMs: DAY0, tss: 50 },
      { dayStartMs: DAY0, tss: 50 },
      { dayStartMs: DAY0 + 2 * MS_PER_DAY, tss: 100 },
    ]);
    expect(summary.series).toHaveLength(3);
    expect(summary.series[0].tss).toBe(100);
    expect(summary.series[1].tss).toBe(0);
    expect(summary.series[2].tss).toBe(100);
  });

  it("TSB = CTL − ATL，且高負荷後為負值", () => {
    const summary = calculateTrainingLoad(dailyTss(new Array(10).fill(150)));
    expect(summary.tsb).toBeCloseTo(summary.ctl - summary.atl, 6);
    expect(summary.tsb).toBeLessThan(0);
  });

  it("訓練狀態依 TSB 與近兩週負荷判定", () => {
    expect(
      resolveTrainingStatus({ ctl: 80, atl: 120, tsb: -40, weeklyTss: 800, previousWeeklyTss: 700 }),
    ).toBe("overreaching");
    expect(
      resolveTrainingStatus({ ctl: 80, atl: 95, tsb: -15, weeklyTss: 600, previousWeeklyTss: 600 }),
    ).toBe("fatigued");
    expect(
      resolveTrainingStatus({ ctl: 10, atl: 5, tsb: 5, weeklyTss: 50, previousWeeklyTss: 40 }),
    ).toBe("detraining");
    expect(
      resolveTrainingStatus({ ctl: 80, atl: 40, tsb: 40, weeklyTss: 300, previousWeeklyTss: 400 }),
    ).toBe("fresh");
    expect(
      resolveTrainingStatus({ ctl: 80, atl: 75, tsb: 5, weeklyTss: 500, previousWeeklyTss: 500 }),
    ).toBe("neutral");
  });

  it("過度訓練時建議休息（TSS 0）", () => {
    const summary = calculateTrainingLoad(dailyTss(new Array(14).fill(200)));
    const recommendation = recommendAdaptiveTraining(summary);
    expect(recommendation.status).toBe("overreaching");
    expect(recommendation.workoutType).toBe("rest");
    expect(recommendation.targetTss).toBe(0);
    expect(recommendation.targetDurationSec).toBe(0);
  });

  it("每週 TSS 增幅上限會下修建議並標記 limitedByRamp", () => {
    // 前一週 100 TSS、本週已 100 TSS → 上限 108，只剩 8。
    const summary = calculateTrainingLoad([
      ...dailyTss(new Array(7).fill(100 / 7)),
      ...dailyTss(new Array(7).fill(100 / 7)).map((entry) => ({
        dayStartMs: entry.dayStartMs + 7 * MS_PER_DAY,
        tss: entry.tss,
      })),
    ]);
    const recommendation = recommendAdaptiveTraining(summary);
    expect(recommendation.limitedByRamp).toBe(true);
    expect(recommendation.targetTss).toBeLessThanOrEqual(
      Math.ceil(100 * TRAINING_MAX_WEEKLY_RAMP - summary.weeklyTss),
    );
    expect(recommendation.targetDurationSec).toBeLessThan(90 * 60);
  });

  it("前一週沒有資料時不設增幅上限", () => {
    const summary = calculateTrainingLoad(dailyTss([80]));
    const recommendation = recommendAdaptiveTraining(summary);
    expect(recommendation.limitedByRamp).toBe(false);
    expect(recommendation.targetTss).toBeGreaterThan(0);
  });

  it("由 TSS 與強度反推時長", () => {
    // 100 TSS、IF 1.0 → 3600 s。
    expect(estimateDurationSecForTss(100, 1)).toBe(3_600);
    // 100 TSS、IF 0.5 → 14400 s。
    expect(estimateDurationSecForTss(100, 0.5)).toBe(14_400);
    expect(estimateDurationSecForTss(0, 0.8)).toBe(0);
  });
});
