import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {






  RAIN_FORECAST_SLOTS,
  resolveRainAlertMinutes,
} from "../lib/weather-service";






const mapSource = readFileSync(
  resolve(process.cwd(), "app/(tabs)/map.tsx"),
  "utf8",
)
;

const feedbackSource = readFileSync(
  resolve(process.cwd(), "lib/feedback-service.ts"),
  "utf8",
);

describe("降雨臨近預報（R89）", () => {
  it("resolveRainAlertMinutes：第一個達門檻的時距上界", () => {
    // 第 0 個時距（0–15 分）有雨 → 15 分鐘內。
    expect(resolveRainAlertMinutes([0.5, 0, 0, 0, 0, 0, 0, 0])).toBe(15);
    // 第 1 個時距（15–30 分）有雨 → 30 分鐘內。
    expect(resolveRainAlertMinutes([0, 0.2, 0, 0, 0, 0, 0, 0])).toBe(30);
    // 完全沒有雨 → null。
    expect(resolveRainAlertMinutes([0, 0, 0, 0, 0, 0, 0, 0])).toBeNull();
    // 低於門檻的毛毛雨不觸發。
    expect(resolveRainAlertMinutes([0.05, 0, 0, 0, 0, 0, 0, 0])).toBeNull();
  });

  it("預報時距數為 8（共 2 小時）", () => {
    expect(RAIN_FORECAST_SLOTS).toBe(8);
  });

  it("map.tsx 接線：騎乘中檢查降雨、冷卻與語音（原始碼守衛）", () => {
    // 降雨檢查主體（fetchRainForecast／resolveRainAlertMinutes）在 map.tsx 的 checkRainProximity。
    expect(mapSource).toContain("fetchRainForecast");
    expect(mapSource).toContain("resolveRainAlertMinutes");
    expect(mapSource).toContain("RAIN_ALERT_COOLDOWN_MS");
    expect(mapSource).toContain("RAIN_ALERT_MAX_MINUTES");
    expect(mapSource).toContain('t("nav.rainAlert", { minutes })');
    expect(mapSource).toContain("checkRainProximityRef.current?.(lat, lon)");
  });

  it("語音走獨立函式 speakRainAlert（不觸碰導航語音守衛）", () => {
    expect(feedbackSource).toContain(
      "export async function speakRainAlert",
    );
    expect(mapSource).not.toContain("speakNavigationGuidance");
  });
});
