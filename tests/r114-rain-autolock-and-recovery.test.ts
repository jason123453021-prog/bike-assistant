import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { isRainyWeatherCode } from "../lib/weather-service";
import { shouldAutoLockTouchGuardForRain } from "../lib/touch-guard";


const projectRoot = resolve(__dirname, "..");
const mapSource = readFileSync(resolve(projectRoot, "app/(tabs)/map.tsx"), "utf8");

describe("R114：降雨天氣代碼判定", () => {
  it("雨／毛毛雨／陣雨／雷雨／雪判定為降水", () => {
    for (const code of [51, 53, 55, 61, 63, 65, 71, 73, 75, 80, 81, 82, 95, 96, 99]) {
      expect(isRainyWeatherCode(code), `code ${code} 應為降水`).toBe(true);
    }
  });

  it("晴天／多雲／霧與非有限值不判定為降水", () => {
    for (const code of [0, 1, 2, 3, 45, 48]) {
      expect(isRainyWeatherCode(code), `code ${code} 不應為降水`).toBe(false);
    }
    expect(isRainyWeatherCode(null)).toBe(false);
    expect(isRainyWeatherCode(undefined)).toBe(false);
    expect(isRainyWeatherCode(Number.NaN)).toBe(false);
  });
});

describe("R114→R117：降雨自動上鎖純函式", () => {
  it("騎乘中＋未上鎖＋有雨 → 上鎖（R117：不再要求已啟用防誤觸設定）", () => {
    expect(
      shouldAutoLockTouchGuardForRain({
        isRideActive: true,
        currentlyLocked: false,
        isRainy: true,
      }),
    ).toBe(true);
  });

  it("任一條件不成立都不上鎖", () => {
    expect(
      shouldAutoLockTouchGuardForRain({
        isRideActive: false,
        currentlyLocked: false,
        isRainy: true,
      }),
    ).toBe(false);
    expect(
      shouldAutoLockTouchGuardForRain({
        isRideActive: true,
        currentlyLocked: true,
        isRainy: true,
      }),
    ).toBe(false);
    expect(
      shouldAutoLockTouchGuardForRain({
        isRideActive: true,
        currentlyLocked: false,
        isRainy: false,
      }),
    ).toBe(false);
  });
});

describe("R114→R117：map.tsx 接線守衛", () => {
  it("updateWeather 內接上降雨自動上鎖（refs 鏡像＋同一場雨只鎖一次）", () => {
    expect(mapSource).toContain("isRainyWeatherCode(w.weatherCode)");
    expect(mapSource).toContain("shouldAutoLockTouchGuardForRain({");
    expect(mapSource).toContain("rainAutoLockAppliedRef");
    expect(mapSource).toContain("touchGuardEnabledRef");
    // R117：降雨防誤觸是保護機制，不再讀取使用者的防誤觸設定。
    expect(mapSource).not.toContain("touchGuardSettingRef");
    expect(mapSource).not.toContain("touchGuardSettingEnabled");
  });

  it("進背景（鎖屏）前強制落盤恢復快照", () => {
    expect(mapSource).toContain("void flushRecoverySnapshot();");
    expect(mapSource).toContain("R114：進背景（鎖屏）前強制落盤恢復快照");
  });
});
