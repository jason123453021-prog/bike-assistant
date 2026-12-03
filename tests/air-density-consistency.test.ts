import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { calcAirDensity } from "../lib/power-calc";


const projectRoot = resolve(__dirname, "..");
const mapSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/map.tsx"),
  "utf8",
);
const navigateSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/navigate.tsx"),
  "utf8",
);

describe("空氣密度與濕度連動", () => {
  it("高濕度會讓空氣密度低於同溫度的乾空氣", () => {
    expect(calcAirDensity(26, 100)).toBeLessThan(calcAirDensity(26, 0));
  });

  it("省略濕度時沿用 60% 預設，與明確傳入 60 相同", () => {
    expect(calcAirDensity(26)).toBe(calcAirDensity(26, 60));
  });

  it("26°C／54% 的密度落在合理範圍，且與 60% 預設值不同", () => {
    const value = calcAirDensity(26, 54);
    expect(value).toBeGreaterThan(1.1);
    expect(value).toBeLessThan(1.25);
    expect(Math.abs(value - calcAirDensity(26, 60))).toBeGreaterThan(1e-4);
  });

  it("極端溫度與濕度仍被夾制在 0.9–1.4", () => {
    expect(calcAirDensity(-237.3, 50)).toBeGreaterThanOrEqual(0.9);
    expect(calcAirDensity(1_000, 50)).toBeLessThanOrEqual(1.4);
    expect(calcAirDensity(Number.NaN, Number.NaN)).toBeGreaterThanOrEqual(0.9);
  });
});

describe("顯示層空氣密度一致性守門", () => {
  it("導航頁每次天氣更新都以溫度、濕度與氣壓計算空氣密度", () => {
    expect(mapSource).toContain(
      "calcAirDensity(w.temperature, w.humidity, w.pressurePa)",
    );
    expect(mapSource).not.toContain("calcAirDensity(w.temperature);");
  });

  it("路線頁顯示的空氣密度與卡片顯示的即時溫濕度同源", () => {
    const normalized = navigateSource.replace(/\s+/g, " ");
    expect(normalized).toContain(
      "calcAirDensity( routeWeather?.temperature ?? routeTempC, routeWeather?.humidity ?? forecastEnvironment.humidity, routeWeather?.pressurePa ?? 101_325, )",
    );
    expect(navigateSource).toContain("routeAirDensity.toFixed(3)");
    expect(navigateSource).not.toContain("routeAirDensity.toFixed(4)");
  });

  it("路線頁標示 FTP 來源，風向以路線行進方向呈現相對風向（無路線退回風速）", () => {
    expect(navigateSource).toContain('t("routes.automaticFtpDefault")');
    expect(navigateSource).toContain('t("routes.automaticFtpFromHistory"');
    // R77：有導航路線時以順風／逆風呈現。
    expect(navigateSource).toContain("getRelativeWindInfo(");
    expect(navigateSource).toContain("routeLookaheadHeading(");
    // R93：沒有路線時退回風速顯示，不得再出現方位（getCompassLabel 已移除）。
    expect(navigateSource).not.toContain("getCompassLabel");
  });
});
