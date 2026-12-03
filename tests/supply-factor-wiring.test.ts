import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { createSupplyPlan } from "../lib/smart-supply-plan";

const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8");

const projectRoot = resolve(__dirname, "..");
const rawMapSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/map.tsx"),
  "utf8",
);
const rideContextSource = readFileSync(
  resolve(projectRoot, "lib/ride-context.tsx"),
  "utf8",
);
// map.tsx 為 CRLF；多行斷言先正規化為 LF。
const mapSource = rawMapSource.replace(/\r\n/g, "\n");

const baseInput = {
  mode: "smart" as const,
  sportType: "cycling" as const,
  calorieThresholdKcal: 260,
  waterThresholdMl: 200,
  elapsedSec: 3_600,
  riderWeightKg: 70,
  ftpW: 245,
  intensityFactor: 0.8,
  sweatRatePerHour: 900,
  environmentLoad: 0.3,
  weatherAvailable: true,
  temperatureC: 26,
  humidityPct: 70,
  weatherCode: 3,
  isFirstWaterCountdown: false,
  energyServingCarbohydrateG: 25,
  energyCarbohydrateHourlyLimitMode: "science" as const,
};

describe("R82：坡度與環境負荷帶入補水補給邏輯", () => {
  it("坡度提高 → 補水倒數縮短、單次建議量增加", () => {
    const flat = createSupplyPlan({ ...baseInput, gradePct: 0 });
    const climb = createSupplyPlan({ ...baseInput, gradePct: 8 });
    expect(climb.waterCountdownSec).toBeLessThan(flat.waterCountdownSec);
    expect(climb.waterRecommendationMl).toBeGreaterThan(flat.waterRecommendationMl);
  });


  it("環境熱負荷提高 → 補水倒數縮短", () => {
    const mild = createSupplyPlan({ ...baseInput, environmentLoad: 0.1 });
    const hot = createSupplyPlan({ ...baseInput, environmentLoad: 0.9 });
    expect(hot.waterCountdownSec).toBeLessThan(mild.waterCountdownSec);
  });


  it("GPS 樣本的補給計畫輸入必須帶當下坡度（主要缺口修正）", () => {
    const inputStart = gpsHandlerSource.indexOf("const supplyPlanInput: SupplyPlanInput = {");
    expect(inputStart).toBeGreaterThan(-1);
    const inputEnd = gpsHandlerSource.indexOf("lastSupplyPlanInputRef.current = supplyPlanInput;", inputStart);
    expect(inputEnd).toBeGreaterThan(inputStart);
    const inputBody = gpsHandlerSource.slice(inputStart, inputEnd);
    expect(inputBody).toContain("gradePct: grade,");
    expect(inputBody).toContain("environmentLoad: sweatResult.environmentLoad,");
    expect(inputBody).toContain("intensityFactor: isCyclingSport");
  });


  it("SWEAT_UPDATE 把環境熱負荷存入 state，補給確認與 fallback 不再硬編 0", () => {
    expect(rideContextSource).toContain("currentEnvironmentLoad: number;");
    expect(rideContextSource).toContain("environmentLoad?: number;");
    expect(rideContextSource).toContain(
      "currentEnvironmentLoad:",
    );
    // GPS 樣本的 SWEAT_UPDATE dispatch 必須帶 environmentLoad。
    expect(gpsHandlerSource).toContain(
      "environmentLoad: sweatResult.environmentLoad,",
    );
    // fallback 與確認補水的過渡計畫都改用 state 的實際值。
    expect(mapSource).toContain("environmentLoad: current.currentEnvironmentLoad,");
    expect(mapSource).not.toContain("environmentLoad: 0,");
  });



  it("fallback 補給計畫使用實際天氣與坡度", () => {
    const fallbackStart = mapSource.indexOf(
      "const resolveConfirmedSupplyPlan = useCallback(",
    );
    expect(fallbackStart).toBeGreaterThan(-1);
    const fallbackEnd = mapSource.indexOf(
      "const suppressSupplyUntilNextRound = useCallback(",
      fallbackStart,
    );
    const fallbackBody = mapSource.slice(fallbackStart, fallbackEnd);
    expect(fallbackBody).toContain("const fallbackWeather = weatherRef.current;");
    expect(fallbackBody).toContain("weatherAvailable: Boolean(fallbackWeather),");
    expect(fallbackBody).toContain("gradePct: liveGradeRef.current,");
  });

});
