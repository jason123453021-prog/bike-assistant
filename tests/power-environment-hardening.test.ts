import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { calcAirDensity, calculatePower } from "../lib/power-calc";
import {





  POWER_GUIDE_HEAT_STRESS_MIN_FACTOR,
  resolveHeatStressPowerFactor,
  resolvePowerGuide,
} from "../lib/power-guide";






const projectRoot = resolve(__dirname, "..");
const mapSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/map.tsx"),
  "utf8",
);
const backgroundSource = readFileSync(
  resolve(projectRoot, "lib/background-location.ts"),
  "utf8",
);
const weatherSource = readFileSync(
  resolve(projectRoot, "lib/weather-service.ts"),
  "utf8",
);

describe("R94：氣壓納入空氣密度", () => {
  it("低氣壓（高海拔）讓空氣密度低於海平面；非有限值回海平面標準", () => {
    const sea = calcAirDensity(20, 60, 101_325);
    const high = calcAirDensity(20, 60, 90_000); // 約 1000 m 海拔
    expect(high).toBeLessThan(sea);
    // 不傳氣壓＝海平面標準（向後相容）。
    expect(calcAirDensity(20, 60)).toBeCloseTo(sea, 9);
    expect(calcAirDensity(20, 60, Number.NaN)).toBeCloseTo(sea, 9);
    // 極端氣壓仍被夾制在合理範圍。
    expect(calcAirDensity(20, 60, 10)).toBeGreaterThanOrEqual(0.9);
    expect(calcAirDensity(20, 60, 500_000)).toBeLessThanOrEqual(1.4);
  });

  it("低氣壓下維持同速度所需的空氣阻力功率較低", () => {
    const shared = {
      speedMs: 8,
      prevSpeedMs: 8,
      gradePct: 0,
      windSpeedMs: 0,
      riderMassKg: 70,
      bikeMassKg: 9,
    };
    const seaPower = calculatePower({
      ...shared,
      airDensityKgM3: calcAirDensity(20, 60, 101_325),
    });
    const highPower = calculatePower({
      ...shared,
      airDensityKgM3: calcAirDensity(20, 60, 90_000),
    });
    expect(highPower).toBeLessThan(seaPower);
  });

  it("原始碼守衛：天氣抓取 surface_pressure，前景／背景都帶實際氣壓", () => {
    expect(weatherSource).toContain("surface_pressure");
    expect(weatherSource).toContain("pressurePa");
    expect(mapSource).toContain(
      "calcAirDensity(w.temperature, w.humidity, w.pressurePa)",
    );
    expect(backgroundSource).toContain("environment.pressurePa");
  });
});

describe("R94：體感溫度熱應力下修建議功率", () => {
  it("熱應力係數邊界：≤30°C 為 1、40°C 以上為 0.9、中間線性、無資料為 1", () => {
    expect(resolveHeatStressPowerFactor(25)).toBe(1);
    expect(resolveHeatStressPowerFactor(30)).toBe(1);
    expect(resolveHeatStressPowerFactor(35)).toBeCloseTo(0.95, 9);
    expect(resolveHeatStressPowerFactor(40)).toBe(
      POWER_GUIDE_HEAT_STRESS_MIN_FACTOR,
    );
    expect(resolveHeatStressPowerFactor(45)).toBe(
      POWER_GUIDE_HEAT_STRESS_MIN_FACTOR,
    );
    expect(resolveHeatStressPowerFactor(null)).toBe(1);
    expect(resolveHeatStressPowerFactor(undefined)).toBe(1);
    expect(resolveHeatStressPowerFactor(Number.NaN)).toBe(1);
  });

  it("高體感溫度下修建議功率（平路），且結果帶出熱應力係數", () => {
    const base = {
      gradePct: 0,
      speedMs: 6,
      headwindMs: 0,
      riderWeightKg: 70,
      bikeWeightKg: 9,
      ftpW: 250,
      cpW: 250,
      wBalJ: 20_000,
      remainingTargetSec: null,
      airDensityKgM3: 1.225,
    };
    const cool = resolvePowerGuide({ ...base, apparentTemperatureC: 20 });
    const hot = resolvePowerGuide({ ...base, apparentTemperatureC: 38 });
    expect(cool.targetPowerW).toBe(Math.round(250 * 0.85));
    expect(hot.targetPowerW).toBeLessThan(cool.targetPowerW);
    expect(hot.heatStressFactor).toBeLessThan(1);
    expect(cool.heatStressFactor).toBe(1);
    // 無體感資料時行為與舊版完全一致。
    const noData = resolvePowerGuide(base);
    expect(noData.targetPowerW).toBe(cool.targetPowerW);
    expect(noData.heatStressFactor).toBe(1);
  });

  it("原始碼守衛：R100 建議功率顯示已移除——熱應力只存在於 lib（路線功率規劃仍可用）", () => {
    // 面板不得再引用功率指導／體感溫度（顯示已依使用者要求移除）。
    const insightPanelSource = readFileSync(
      resolve(projectRoot, "components/ride-insight-panel.tsx"),
      "utf8",
    );
    expect(insightPanelSource).not.toContain("resolvePowerGuide");
    expect(insightPanelSource).not.toContain("apparentTemperatureC");
    expect(mapSource).not.toContain(
      "apparentTemperatureC={weather?.apparentTemperature ?? null}",
    );
    // lib 純函式保留（route-power-plan 仍使用 resolvePowerGuide）。
    const powerGuideSource = readFileSync(
      resolve(projectRoot, "lib/power-guide.ts"),
      "utf8",
    );
    expect(powerGuideSource).toContain("resolveHeatStressPowerFactor");
  });
});
