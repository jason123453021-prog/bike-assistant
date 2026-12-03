import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { calculateSweatLoss } from "../lib/hydration-calc";

const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8");

const projectRoot = resolve(__dirname, "..");
const weatherServiceSource = readFileSync(
  resolve(projectRoot, "lib/weather-service.ts"),
  "utf8",
);
const hydrationSource = readFileSync(
  resolve(projectRoot, "lib/hydration-calc.ts"),
  "utf8",
);
const weatherStripSource = readFileSync(
  resolve(projectRoot, "components/weather-strip.tsx"),
  "utf8",
);
const navigateSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/navigate.tsx"),
  "utf8",
);
const mapSource = readFileSync(resolve(projectRoot, "app/(tabs)/map.tsx"), "utf8");
const backgroundSource = readFileSync(
  resolve(projectRoot, "lib/background-location.ts"),
  "utf8",
);
const initialPlanSource = readFileSync(
  resolve(projectRoot, "lib/initial-supply-plan.ts"),
  "utf8",
);
const routeEstimateSource = readFileSync(
  resolve(projectRoot, "lib/route-estimate-snapshot.ts"),
  "utf8",
);
const localeDir = resolve(projectRoot, "lib/i18n/locales");
const coreUiFiles = readdirSync(localeDir).filter(
  (name) => name.startsWith("core-ui.") && name.endsWith(".json"),
);

const BASE_INPUT = {
  weightKg: 70,
  heightCm: 175,
  powerW: 180,
  speedKmh: 25,
  ascentPerInterval: 0,
  intervalSec: 60,
  temperatureC: 28,
  humidityPct: 70,
  weatherCode: 1,
  isDaylight: true,
} as const;

describe("R85：體感溫度帶入補水模型", () => {
  it("體感高於環境溫度（悶熱）時汗率與環境負荷上升", () => {
    const baseline = calculateSweatLoss({ ...BASE_INPUT });
    const muggy = calculateSweatLoss({
      ...BASE_INPUT,
      apparentTemperatureC: 34,
    });
    expect(muggy.sweatRatePerHour).toBeGreaterThan(baseline.sweatRatePerHour);
    expect(muggy.environmentLoad).toBeGreaterThan(baseline.environmentLoad);
  });

  it("體感低於環境溫度（風寒）時汗率下降，但環境負荷不低于基準", () => {
    const baseline = calculateSweatLoss({ ...BASE_INPUT });
    const windChill = calculateSweatLoss({
      ...BASE_INPUT,
      apparentTemperatureC: 22,
    });
    expect(windChill.sweatRatePerHour).toBeLessThan(baseline.sweatRatePerHour);
    // 溫度負荷取 max(環境, 體感)：風寒不會讓熱負荷低於環境溫度基準。
    expect(windChill.environmentLoad).toBe(baseline.environmentLoad);
  });

  it("未提供體感溫度時行為與舊版完全一致（向後相容）", () => {
    const without = calculateSweatLoss({ ...BASE_INPUT });
    const sameAsAmbient = calculateSweatLoss({
      ...BASE_INPUT,
      apparentTemperatureC: 28,
    });
    expect(sameAsAmbient.sweatRatePerHour).toBe(without.sweatRatePerHour);
    expect(sameAsAmbient.environmentLoad).toBe(without.environmentLoad);
    expect(sameAsAmbient.sweatLossMl).toBe(without.sweatLossMl);
  });

  it("離線基準忽略體感溫度（中性 20°C）", () => {
    const offline = calculateSweatLoss({
      ...BASE_INPUT,
      apparentTemperatureC: 38,
      environmentSource: "offline-baseline",
    });
    const offlineNoApparent = calculateSweatLoss({
      ...BASE_INPUT,
      environmentSource: "offline-baseline",
    });
    expect(offline.sweatRatePerHour).toBe(offlineNoApparent.sweatRatePerHour);
  });
});

describe("R85：體感溫度資料鏈與顯示守衛", () => {
  it("weather-service 向 Open-Meteo 要求 apparent_temperature 並解析", () => {
    expect(weatherServiceSource).toContain("apparent_temperature");
    expect(weatherServiceSource).toContain("apparentTemperature");
    expect(weatherServiceSource).toMatch(
      /apparentTemperature: Math\.round\(c\.apparent_temperature/,
    );
  });

  it("天氣列在目前溫度隔壁顯示體感溫度（相同時省略）", () => {
    expect(weatherStripSource).toContain("dashboard.feelsLike");
    expect(weatherStripSource).toContain("weather.apparentTemperature");
    expect(weatherStripSource).toContain(
      "Math.round(weather.apparentTemperature) !== weather.temperature",
    );
  });

  it("導航頁溫度格與路線估算都帶入體感溫度", () => {
    expect(navigateSource).toContain("dashboard.feelsLike");
    expect(navigateSource).toContain('average("apparentTemperature")');
    expect(navigateSource).toContain(
      "apparentTemperatureC: forecastEnvironment.apparentTemperature",
    );
  });

  it("所有補水模型呼叫端都傳體感溫度", () => {
    // 前景：updateWeather 路徑、GPS 樣本、背景環境同步。
    expect(mapSource).toContain(
      "apparentTemperatureC: nextWeather.apparentTemperature",
    );
    expect(gpsHandlerSource).toContain(
      "apparentTemperatureC: currentWeather?.apparentTemperature",
    );
    expect(mapSource).toContain(
      "apparentTemperatureC: w.apparentTemperature",
    );
    // 背景：任務內計算與環境快取。
    expect(backgroundSource).toContain(
      "apparentTemperatureC: environment.apparentTemperatureC",
    );
    // 騎乘開始前的初始計畫。
    expect(initialPlanSource).toContain(
      "apparentTemperatureC: weather?.apparentTemperature",
    );
    // 路線估算快照。
    expect(routeEstimateSource).toContain(
      "apparentTemperatureC: input.apparentTemperatureC",
    );
    expect(hydrationSource).toContain("apparentTemperatureC");
  });


  it("13 個語系的 dashboard 區塊都有 feelsLike 且插值變數齊全", () => {
    expect(coreUiFiles.length).toBe(13);
    for (const file of coreUiFiles) {
      const parsed = JSON.parse(
        readFileSync(resolve(localeDir, file), "utf8"),
      ) as { dashboard?: Record<string, string> };
      expect(
        parsed.dashboard?.feelsLike,
        `${file} 缺少 dashboard.feelsLike`,
      ).toBeTruthy();
      expect(parsed.dashboard?.feelsLike).toContain("{{temp}}");
      // R84 教訓：插入不得破壞既有鍵。
      expect(parsed.dashboard?.holdInProgress, `${file} holdInProgress 遺失`).toBeTruthy();
      expect(parsed.dashboard?.rideTime, `${file} rideTime 遺失`).toBeTruthy();
    }
  });
});
