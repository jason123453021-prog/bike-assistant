import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { calculatePersonalizedCalories } from "../lib/personalized-ride-calculations";

const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8");

const projectRoot = resolve(__dirname, "..");
const mapSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/map.tsx"),
  "utf8",
);
const weatherStripSource = readFileSync(
  resolve(projectRoot, "components/weather-strip.tsx"),
  "utf8",
);
const panelSource = readFileSync(
  resolve(projectRoot, "components/ride-insight-panel.tsx"),
  "utf8",
);
const settingsContextSource = readFileSync(
  resolve(projectRoot, "lib/settings-context.tsx"),
  "utf8",
);
const localeDir = resolve(projectRoot, "lib/i18n/locales");
const localeFiles = readdirSync(localeDir).filter(
  (name) => name.startsWith("core-ui.") && name.endsWith(".json"),
);

describe("R100：Strava 對齊修正", () => {
  it("卡路里：功率 0（下坡滑行）＝0 kcal，不落入速度 MET 回退", () => {
    const base = {
      powerW: 200,
      hasMeasuredPower: true,
      speedKmh: 25,
      gradePct: 0,
      riderWeightKg: 70,
      ftpW: 220,
      intervalSec: 60,
    };
    // 正常踩踏：kcal ≈ kJ × 1.14（21% 機械效率）。
    const riding = calculatePersonalizedCalories(base);
    expect(riding.kcal).toBeCloseTo((200 * 60) / (4184 * 0.21), 6);
    // 下坡滑行（功率 0、速度高）：0 kcal——舊版誤走 12 MET 回退。
    const coasting = calculatePersonalizedCalories({
      ...base,
      powerW: 0,
      speedKmh: 40,
    });
    expect(coasting.kcal).toBe(0);
    // 功率路徑不受熱環境影響（Strava 不加計熱調節成本）。
    const hot = calculatePersonalizedCalories({
      ...base,
      temperatureC: 35,
      humidityPct: 90,
      weatherCode: 0,
    });
    expect(hot.kcal).toBe(riding.kcal);
  });

  it("卡路里接線：前景與背景都以 hasMeasuredPower: true 呼叫（虛擬功率永遠有估計值）", () => {
    expect(gpsHandlerSource).toContain("hasMeasuredPower: true");
    expect(gpsHandlerSource).not.toContain("hasMeasuredPower: power > 0");
  });

  it("爬升：結算摘要套用 DEM 修正（與存檔一致），失敗退回 GPS", () => {
    expect(mapSource).toContain("applyDemElevationCorrection");
    expect(mapSource).toContain("摘要 DEM 海拔修正失敗");
    expect(mapSource).toContain(
      "completedRideSnapshot.totalAscent = demCorrection.totalAscentM",
    );
  });


  it("順逆風：不論風速都更新相對風向；天氣缺失時騎乘中仍顯示", () => {
    // 舊版只在 wd.speed > 0 時更新——無風時顯示時有時無。
    expect(mapSource).not.toContain("if (wd.speed > 0)");
    expect(weatherStripSource).toContain(
      "weather || (isActive && relativeWindInfo)",
    );
  });


  it("鎖屏中斷偵測：騎乘中進背景 ≥5 分鐘無背景點時明確警示", () => {
    expect(mapSource).toContain("BG_GAP_ALERT_MIN_MS");
    expect(mapSource).toContain("backgroundedWhileActiveRef");
    expect(mapSource).toContain('t("dashboard.bgGapTitle")');
    expect(mapSource).toContain('t("dashboard.bgGapBody")');
  });

  it("建議功率顯示已移除：面板／設定不得殘留；路線功率規劃保留", () => {
    expect(panelSource).not.toContain("resolvePowerGuide");
    expect(panelSource).not.toContain("showPowerGuide");
    expect(panelSource).toContain("buildRoutePowerPlan");
    expect(panelSource).toContain('t("insight.routePowerLabel")');
    expect(settingsContextSource).not.toContain("powerGuideEnabled");
  });


  it("i18n：13 語系不得殘留建議功率鍵，且都有鎖屏警示鍵", () => {
    expect(localeFiles.length).toBe(13);
    for (const file of localeFiles) {
      const parsed = JSON.parse(
        readFileSync(resolve(localeDir, file), "utf8"),
      ) as {
        insight?: Record<string, string>;
        dashboard?: Record<string, string>;
      };
      expect(parsed.insight?.powerGuideLabel, `${file} 殘留 powerGuideLabel`).toBeUndefined();
      expect(parsed.insight?.powerGuideRange, `${file} 殘留 powerGuideRange`).toBeUndefined();
      expect(parsed.dashboard?.bgGapTitle, `${file} 缺少 bgGapTitle`).toBeTruthy();
      expect(parsed.dashboard?.bgGapBody, `${file} 缺少 bgGapBody`).toBeTruthy();
    }
  });
});
