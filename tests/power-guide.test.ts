import { describe, expect, it } from "vitest";
import {
  POWER_GUIDE_ENDURANCE_FTP_RATIO,
  resolvePowerGuide,
  resolvePowerZoneIndex,
  type PowerGuideInput,
} from "../lib/power-guide";

const baseInput: PowerGuideInput = {
  gradePct: 0,
  speedMs: 6.9, // 約 25 km/h
  headwindMs: 0,
  riderWeightKg: 70,
  bikeWeightKg: 9,
  ftpW: 250,
  cpW: 250,
  wBalJ: 20_000,
  remainingTargetSec: null,
  airDensityKgM3: 1.225,
};

describe("功率指導（Power Guide）", () => {
  it("沒有目標時間時以 FTP 比例作為配速基準", () => {
    const result = resolvePowerGuide(baseInput);
    expect(result.targetPowerW).toBe(
      Math.round(250 * POWER_GUIDE_ENDURANCE_FTP_RATIO),
    );
    expect(result.intensityFactor).toBeCloseTo(
      result.targetPowerW / 250,
      6,
    );
    expect(result.zoneIndex).toBe(2);
    expect(result.limitedByStamina).toBe(false);
  });

  it("上坡時建議值不得低於坡度物理需求", () => {
    const flat = resolvePowerGuide(baseInput);
    const climb = resolvePowerGuide({ ...baseInput, gradePct: 8, speedMs: 3.3 });
    expect(climb.targetPowerW).toBeGreaterThan(flat.targetPowerW);
    expect(climb.limitedByGrade).toBe(true);
  });

  it("下坡時建議值可低於坡度需求（滑行）", () => {
    const descent = resolvePowerGuide({ ...baseInput, gradePct: -8, speedMs: 11 });
    expect(descent.targetPowerW).toBeLessThan(
      Math.round(250 * POWER_GUIDE_ENDURANCE_FTP_RATIO),
    );
    expect(descent.targetPowerW).toBeGreaterThanOrEqual(0);
  });

  it("剩餘體力不足時下修建議值並標記 limitedByStamina", () => {
    const result = resolvePowerGuide({
      ...baseInput,
      gradePct: 10,
      speedMs: 3,
      wBalJ: 1_000,
      remainingTargetSec: 3_600,
    });
    // CP 250 + 1000/3600 ≈ 250 W；坡度需求遠高於此 → 必須被體力上限壓住。
    expect(result.targetPowerW).toBeLessThanOrEqual(251);
    expect(result.limitedByStamina).toBe(true);
  });

  it("建議區間以建議值為中心且不為負", () => {
    const result = resolvePowerGuide(baseInput);
    expect(result.minPowerW).toBeLessThan(result.targetPowerW);
    expect(result.maxPowerW).toBeGreaterThan(result.targetPowerW);
    expect(result.minPowerW).toBeGreaterThanOrEqual(0);
  });

  it("輸入含非有限值時不得產生 NaN", () => {
    const result = resolvePowerGuide({
      ...baseInput,
      gradePct: Number.NaN,
      speedMs: Number.NaN,
      headwindMs: Number.NaN,
      riderWeightKg: Number.NaN,
      ftpW: Number.NaN,
      cpW: Number.NaN,
      wBalJ: Number.NaN,
      airDensityKgM3: Number.NaN,
    });
    expect(Number.isFinite(result.targetPowerW)).toBe(true);
    expect(Number.isFinite(result.intensityFactor)).toBe(true);
    expect(result.targetPowerW).toBe(0);
  });

  it("功率區間索引依 IF 分級", () => {
    expect(resolvePowerZoneIndex(0.5)).toBe(0);
    expect(resolvePowerZoneIndex(0.7)).toBe(1);
    expect(resolvePowerZoneIndex(0.85)).toBe(2);
    expect(resolvePowerZoneIndex(1.0)).toBe(3);
    expect(resolvePowerZoneIndex(1.5)).toBe(4);
  });
});
