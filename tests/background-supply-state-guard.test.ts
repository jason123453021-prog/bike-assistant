import { describe, expect, it } from "vitest";
import {
  getSupplyReminderMutationVersion,
  preserveLatestSupplyReminderMutation,
  type BackgroundSupplyStateGuard,
} from "../lib/background-supply-state-guard";

function createSupplyState(overrides: Partial<BackgroundSupplyStateGuard> = {}): BackgroundSupplyStateGuard {
  return {
    supplyReminderMutationVersion: 4,
    calorieReminderSent: true,
    waterReminderSent: false,
    smartCalorieCountdownDurationSec: 45 * 60,
    smartWaterCountdownDurationSec: 20 * 60,
    smartCalorieCountdownDueAtMs: 1_700_000_000_000,
    smartWaterCountdownDueAtMs: 1_700_000_600_000,
    smartCalorieRoundStartedElapsedSec: 50,
    smartWaterRoundStartedElapsedSec: 20,
    smartCalorieLossKcal: 210,
    smartWaterLossMl: 120,
    calories: 250,
    sweatLossMl: 400,
    intervalLastEnergyTimeSec: 0,
    intervalLastEnergyDistanceKm: 0,
    intervalLastWaterTimeSec: 0,
    intervalLastWaterDistanceKm: 0,
    intervalEnergyTimeReminderSent: false,
    intervalEnergyDistanceReminderSent: false,
    intervalWaterTimeReminderSent: false,
    intervalWaterDistanceReminderSent: false,
    ...overrides,
  };
}

describe("背景補給狀態競爭保護", () => {
  it("前景已確認補給時，舊背景批次不得以舊倒數與舊累計流失量重新覆寫它", () => {
    const backgroundBatch = createSupplyState({
      calorieReminderSent: true,
      smartCalorieCountdownDurationSec: 45 * 60,
      smartCalorieRoundStartedElapsedSec: 50,
      smartCalorieLossKcal: 210,
    });
    const latestConfirmation = createSupplyState({
      supplyReminderMutationVersion: 5,
      calorieReminderSent: false,
      smartCalorieCountdownDurationSec: 60 * 60,
      smartCalorieCountdownDueAtMs: 1_700_000_900_000,
      smartCalorieRoundStartedElapsedSec: 180,
      smartCalorieLossKcal: 0,
      calories: 0,
    });

    const merged = preserveLatestSupplyReminderMutation(backgroundBatch, latestConfirmation, 4);

    expect(merged.calorieReminderSent).toBe(false);
    // 確認後重算的倒數與起算點必須勝出，否則下一輪會沿用舊倒數。
    expect(merged.smartCalorieCountdownDurationSec).toBe(60 * 60);
    expect(merged.smartCalorieCountdownDueAtMs).toBe(1_700_000_900_000);
    expect(merged.smartCalorieRoundStartedElapsedSec).toBe(180);
    // 累計流失量歸零也要勝出，否則回到前景會立刻判定「已達標」。
    expect(merged.smartCalorieLossKcal).toBe(0);
    expect(merged.calories).toBe(0);
    expect(merged.supplyReminderMutationVersion).toBe(5);
  });

  it("若沒有較新的前景確認，背景批次保留它自己的更新", () => {
    const backgroundBatch = createSupplyState({ calories: 320 });
    const latestState = createSupplyState({ calories: 250 });

    expect(preserveLatestSupplyReminderMutation(backgroundBatch, latestState, 4)).toBe(backgroundBatch);
  });

  it("將遺留或損壞的版本值安全視為零", () => {
    expect(getSupplyReminderMutationVersion({ supplyReminderMutationVersion: undefined })).toBe(0);
    expect(getSupplyReminderMutationVersion({ supplyReminderMutationVersion: Number.NaN })).toBe(0);
  });

  it("前景確認後，最新快照的本輪強度樣本累加器必須勝出", () => {
    const backgroundBatch = createSupplyState({
      smartRoundEffortAccumulator: {
        movingSec: 900,
        gradeSecProduct: 5_400,
        speedSecProduct: 21_600,
        intensitySecProduct: 720,
        climbSec: 900,
        descentSec: 0,
      },
    });
    const latestConfirmation = createSupplyState({
      supplyReminderMutationVersion: 5,
      smartRoundEffortAccumulator: {
        movingSec: 0,
        gradeSecProduct: 0,
        speedSecProduct: 0,
        intensitySecProduct: 0,
        climbSec: 0,
        descentSec: 0,
      },
    });

    const merged = preserveLatestSupplyReminderMutation(
      backgroundBatch,
      latestConfirmation,
      4,
    );

    // 舊批次不得把「已歸零的強度樣本」蓋回新視窗，否則下一輪門檻會被上一輪的舊樣本污染。
    expect(merged.smartRoundEffortAccumulator?.movingSec).toBe(0);
    expect(merged.supplyReminderMutationVersion).toBe(5);
  });
});
