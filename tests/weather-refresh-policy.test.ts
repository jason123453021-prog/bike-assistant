import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const projectRoot = resolve(__dirname, "..");
const mapSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/map.tsx"),
  "utf8",
);
// R55：`map.tsx` 的樣式表已抽離到 `components/map-styles.ts`。
const mapStylesSource = readFileSync(
  resolve(projectRoot, "components/map-styles.ts"),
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
    expect(mapSource).toContain("const WEATHER_MOVE_TRIGGER_M = 3_000;");
    expect(mapSource).toContain("lastWeatherFetchRef");
    expect(mapSource).toContain("void updateWeather(latitude, longitude);");
  });

  it("未騎乘時顯示絕對風向，並補上風強與降雨機率", () => {
    // R57：天氣列已抽離到 `components/weather-strip.tsx`。
    const weatherStripSource = readFileSync(
      resolve(projectRoot, "components/weather-strip.tsx"),
      "utf8",
    );
    expect(weatherStripSource).toContain("getAbsoluteWindLabel(");
    expect(weatherStripSource).toContain("windIntensityI18nKey(windIntensity)");
    expect(weatherStripSource).toContain('t("dashboard.rainChance"');
    expect(mapStylesSource).toContain("weatherIntensity: {");
  });

  it("未開始騎乘時功率顯示 -- 而非綠色 0 W", () => {
    expect(dashboardPanelSource).toContain(
      'value={isActive ? `${s.currentPower}` : "--"}',
    );
  });
});
