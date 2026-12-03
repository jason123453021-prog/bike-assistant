import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8");

const projectRoot = resolve(__dirname, "..");
const mapSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/map.tsx"),
  "utf8",
);
// R53：儀表格（含功率顯示）已移入葉節點，主畫面不再訂閱高頻讀數。
const dashboardPanelSource = readFileSync(
  resolve(projectRoot, "components/ride-dashboard-panel.tsx"),
  "utf8",
);

describe("天氣更新策略與天氣列呈現", () => {
  it("固定輪詢縮短為 5 分鐘，並在跨區移動時提前更新", () => {
    expect(mapSource).toContain("const WEATHER_INTERVAL = 5 * 60 * 1000;");
    // GPS 回呼中以移動距離觸發更新天氣（在 hook 中）
    expect(gpsHandlerSource).toContain("const WEATHER_MOVE_TRIGGER_M = 3_000;");
    expect(gpsHandlerSource).toContain("lastWeatherFetchRef");
    expect(gpsHandlerSource).toContain("WEATHER_MOVE_TRIGGER_M");
    // GPS 回呼中觸發更新天氣（移動超過門檻時直接呼叫 props 傳入的 updateWeather）
    expect(gpsHandlerSource).toContain("updateWeather(latitude, longitude);");
  });

  it("未騎乘時以路線行進方向顯示相對風向（無路線退回風速），並補上降雨機率", () => {
    // R57：天氣列已抽離到 `components/weather-strip.tsx`。
    const weatherStripSource = readFileSync(
      resolve(projectRoot, "components/weather-strip.tsx"),
      "utf8",
    );
    // R77：未騎乘時若有導航路線，以路線行進方向分類順風／逆風。
    expect(weatherStripSource).toContain("routeHeadingDeg");
    expect(weatherStripSource).toContain("getRelativeWindInfo(");
    // 沒有路線時退回風速顯示（R93：不再顯示方位）。
    expect(weatherStripSource).toContain("getAbsoluteWindLabel(");
    // R93：風強文字（微風／和風／強風）已移除，不得再引用。
    expect(weatherStripSource).not.toContain("windIntensityI18nKey");
    expect(weatherStripSource).toContain('t("dashboard.rainChance"');
  });

  it("未開始騎乘時功率顯示 -- 而非綠色 0 W", () => {
    // R80：功率顯示改為一位小數（toFixed(1)）。
    expect(dashboardPanelSource).toContain(
      'value={isActive ? s.currentPower.toFixed(1) : "--"}',
    );
  });
});
