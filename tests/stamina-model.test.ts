import { describe, expect, it } from "vitest";
import {
  createStaminaState,
  estimateWPrimeJ,
  resolveStaminaLevel,
  staminaDistanceToDepletionM,
  staminaRecoveryTauSec,
  staminaTimeToDepletionSec,
  sustainablePowerForDurationW,
  updateStamina,
  W_PRIME_MAX_J,
  W_PRIME_MIN_J,
} from "../lib/stamina-model";

const NOW = 1_700_000_000_000;

describe("即時體力洞察（W′bal 模型）", () => {
  it("由 FTP 估算 W′ 並夾在 10–30 kJ", () => {
    expect(estimateWPrimeJ(250)).toBe(25_000);
    expect(estimateWPrimeJ(50)).toBe(W_PRIME_MIN_J);
    expect(estimateWPrimeJ(500)).toBe(W_PRIME_MAX_J);
    expect(estimateWPrimeJ(0)).toBe(20_000);
    expect(estimateWPrimeJ(Number.NaN)).toBe(20_000);
  });

  it("初始狀態為體力全滿", () => {
    const state = createStaminaState(20_000, NOW);
    expect(state.wBalJ).toBe(20_000);
    expect(state.remainingRatio).toBe(1);
    expect(state.updatedAtMs).toBe(NOW);
  });

  it("功率高於 CP 時以 (P − CP) 的速率消耗", () => {
    const state = createStaminaState(20_000, NOW);
    const next = updateStamina(state, 300, 250, 60, NOW + 60_000);
    expect(next.wBalJ).toBeCloseTo(20_000 - 50 * 60, 6);
    expect(next.remainingRatio).toBeCloseTo(0.85, 6);
  });

  it("功率低於 CP 時指數恢復，且不超過 W′", () => {
    const depleted = { ...createStaminaState(20_000, NOW), wBalJ: 10_000, remainingRatio: 0.5 };
    const recovered = updateStamina(depleted, 150, 250, 60, NOW + 60_000);
    expect(recovered.wBalJ).toBeGreaterThan(10_000);
    expect(recovered.wBalJ).toBeLessThan(20_000);

    // 長時間恢復後不得超過 W′。
    const full = updateStamina(depleted, 0, 250, 3_600, NOW + 3_600_000);
    expect(full.wBalJ).toBeLessThanOrEqual(20_000);
    expect(full.remainingRatio).toBeLessThanOrEqual(1);
  });

  it("恢復時間常數隨強度接近 CP 而變大（恢復更慢）", () => {
    expect(staminaRecoveryTauSec(0, 250)).toBeLessThan(
      staminaRecoveryTauSec(200, 250),
    );
  });

  it("單次更新時間差夾在 0–600 秒，避免凍結後一次扣光", () => {
    const state = createStaminaState(20_000, NOW);
    const huge = updateStamina(state, 400, 250, 100_000, NOW + 1);
    // 600 秒 × (400 − 250) = 90 kJ > W′ → 直接歸零（不得為負）。
    expect(huge.wBalJ).toBe(0);
    expect(huge.remainingRatio).toBe(0);
    const negative = updateStamina(state, 400, 250, -5, NOW + 1);
    expect(negative.wBalJ).toBe(20_000);
  });

  it("體力等級依剩餘比例分級", () => {
    expect(resolveStaminaLevel(1)).toBe("full");
    expect(resolveStaminaLevel(0.75)).toBe("good");
    expect(resolveStaminaLevel(0.4)).toBe("moderate");
    expect(resolveStaminaLevel(0.15)).toBe("low");
    expect(resolveStaminaLevel(0.05)).toBe("critical");
    expect(resolveStaminaLevel(Number.NaN)).toBe("critical");
  });

  it("功率 ≤ CP 時不會耗盡（回 null）", () => {
    expect(staminaTimeToDepletionSec(20_000, 250, 250)).toBeNull();
    expect(staminaTimeToDepletionSec(20_000, 200, 250)).toBeNull();
    expect(staminaTimeToDepletionSec(20_000, 300, 250)).toBeCloseTo(400, 6);
    expect(staminaTimeToDepletionSec(0, 300, 250)).toBe(0);
  });

  it("可估算「還能全力騎多遠」", () => {
    // 20 kJ ÷ (300 − 250) = 400 s；10 m/s → 4000 m。
    expect(staminaDistanceToDepletionM(20_000, 300, 250, 10)).toBeCloseTo(4_000, 6);
    expect(staminaDistanceToDepletionM(20_000, 200, 250, 10)).toBeNull();
    expect(staminaDistanceToDepletionM(20_000, 300, 250, 0)).toBeNull();
  });

  it("可反推指定時長內不耗盡的功率", () => {
    // CP 250 + 20 kJ / 1000 s = 270 W。
    expect(sustainablePowerForDurationW(20_000, 250, 1_000)).toBeCloseTo(270, 6);
    expect(sustainablePowerForDurationW(20_000, 250, 0)).toBe(250);
  });
});
