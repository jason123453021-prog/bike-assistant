import { describe, expect, it } from "vitest";
import {
  createSupplyCountdownRound,
  isSupplyCountdownDue,
  restartSupplyCountdownRound,
  seedSupplyCountdownRoundFromBackground,
  supplyCountdownDurationFor,
  supplyCountdownDurationSec,
  supplyCountdownRemainingSec,
  SUPPLY_COUNTDOWN_MAX_SEC,
  SUPPLY_COUNTDOWN_MIN_SEC,
} from "../lib/supply-countdown-round";
import type { SupplyPlan } from "../lib/smart-supply-plan";

/** 依型別建立完整的計畫測試資料；倒數長度一律由科學模型推導。 */
const basePlan = (overrides: Partial<SupplyPlan> = {}): SupplyPlan => ({
  calorieTriggerKcal: 240,
  waterTriggerMl: 180,
  energyCountdownSec: 45 * 60,
  waterCountdownSec: 20 * 60,
  energyRecommendationKcal: 200,
  carbohydrateRecommendationG: 40,
  carbohydrateHourlyLimitG: 60,
  carbohydrateHourlyLimitMode: "science",
  waterRecommendationMl: 200,
  source: "smart",
  reason: "test-plan",
  ...overrides,
});

const NOW = 1_700_000_000_000;

describe("supply countdown round（倒數制 R43）", () => {
  it("以計畫的科學倒數長度建立本輪到期點", () => {
    const round = createSupplyCountdownRound(basePlan(), 0, NOW);
    expect(round.calorieDurationSec).toBe(45 * 60);
    expect(round.waterDurationSec).toBe(20 * 60);
    expect(round.calorieDueAtMs).toBe(NOW + 45 * 60 * 1_000);
    expect(round.waterDueAtMs).toBe(NOW + 20 * 60 * 1_000);
    expect(round.calorieStartedAtMs).toBe(NOW);
    expect(round.waterStartedAtMs).toBe(NOW);
  });

  it("倒數長度一律夾在安全區間內，避免壞資料造成 0 秒或超長倒數", () => {
    expect(
      supplyCountdownDurationFor("calorie", basePlan({ energyCountdownSec: 0 })),
    ).toBe(45 * 60);
    expect(
      supplyCountdownDurationFor(
        "water",
        basePlan({ waterCountdownSec: 10 * 60 * 60 }),
      ),
    ).toBe(SUPPLY_COUNTDOWN_MAX_SEC);
    expect(
      supplyCountdownDurationFor(
        "water",
        basePlan({ waterCountdownSec: 1 }),
      ),
    ).toBe(SUPPLY_COUNTDOWN_MIN_SEC);
  });

  it("剩餘秒數以絕對時間計算，歸零後為 0 且視為到期", () => {
    const round = createSupplyCountdownRound(basePlan(), 0, NOW);
    expect(supplyCountdownRemainingSec(round, "water", NOW)).toBe(20 * 60);
    expect(
      supplyCountdownRemainingSec(round, "water", NOW + 19 * 60 * 1_000),
    ).toBe(60);
    expect(
      supplyCountdownRemainingSec(round, "water", NOW + 20 * 60 * 1_000),
    ).toBe(0);
    expect(
      supplyCountdownRemainingSec(round, "water", NOW + 30 * 60 * 1_000),
    ).toBe(0);
    expect(isSupplyCountdownDue(round, "water", NOW + 19 * 60 * 1_000)).toBe(
      false,
    );
    expect(isSupplyCountdownDue(round, "water", NOW + 20 * 60 * 1_000)).toBe(
      true,
    );
  });

  it("暫停不停止倒數：到期判定只看絕對時間，與碼錶無關", () => {
    const round = createSupplyCountdownRound(basePlan(), 0, NOW);
    // 即使碼錶完全沒有前進（暫停中），只要絕對時間到了就必須提醒。
    expect(isSupplyCountdownDue(round, "calorie", NOW + 45 * 60 * 1_000)).toBe(
      true,
    );
  });

  it("確認後只重設該類別，另一類別的到期點不得被覆寫", () => {
    const round = createSupplyCountdownRound(basePlan(), 0, NOW);
    const restarted = restartSupplyCountdownRound(
      round,
      "water",
      basePlan({ waterCountdownSec: 15 * 60 }),
      600,
      NOW + 10 * 60 * 1_000,
    );
    expect(restarted.waterDurationSec).toBe(15 * 60);
    expect(restarted.waterDueAtMs).toBe(NOW + 25 * 60 * 1_000);
    expect(restarted.waterStartedElapsedSec).toBe(600);
    // 能量側完全不受影響。
    expect(restarted.calorieDurationSec).toBe(round.calorieDurationSec);
    expect(restarted.calorieDueAtMs).toBe(round.calorieDueAtMs);
  });

  it("沒有本輪資料時剩餘秒數與倒數長度皆為 null", () => {
    expect(supplyCountdownRemainingSec(null, "calorie", NOW)).toBeNull();
    expect(supplyCountdownDurationSec(null, "water")).toBeNull();
    expect(isSupplyCountdownDue(null, "water", NOW)).toBe(false);
  });

  it("自背景還原時沿用已鎖定的倒數與到期點，且到期點不得早於現在", () => {
    const restored = seedSupplyCountdownRoundFromBackground({
      nowMs: NOW,
      elapsedSec: 1_200,
      plan: basePlan(),
      calorie: {
        durationSec: 40 * 60,
        dueAtMs: NOW + 5 * 60 * 1_000,
        startedElapsedSec: 300,
      },
      water: {
        durationSec: 18 * 60,
        // 已過期：還原時必須夾到「現在」，避免回到前景立刻連彈。
        dueAtMs: NOW - 60 * 1_000,
        startedElapsedSec: 100,
      },
    });
    expect(restored).not.toBeNull();
    expect(restored?.calorieDurationSec).toBe(40 * 60);
    expect(restored?.calorieDueAtMs).toBe(NOW + 5 * 60 * 1_000);
    expect(restored?.waterDurationSec).toBe(18 * 60);
    expect(restored?.waterDueAtMs).toBe(NOW);
    expect(restored?.calorieStartedElapsedSec).toBe(300);
  });

  it("背景沒有本輪資料時回傳 null，由呼叫端建立新的一輪", () => {
    expect(
      seedSupplyCountdownRoundFromBackground({
        nowMs: NOW,
        elapsedSec: 0,
        plan: basePlan(),
        calorie: null,
        water: null,
      }),
    ).toBeNull();
  });
});
