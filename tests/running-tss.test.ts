import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { calculateRunningTSS } from "../lib/tss-calc";
import { DEFAULT_THRESHOLD_PACE_SEC_PER_KM } from "../lib/workout-builder";

const rideContextSource = readFileSync(
  resolve(process.cwd(), "lib/ride-context.tsx"),
  "utf8",
);
const mapSource = readFileSync(
  resolve(process.cwd(), "app/(tabs)/map.tsx"),
  "utf8",
);

describe("跑步訓練負荷 rTSS（R89）", () => {
  it("以閾值配速跑一小時 → rTSS 100、IF 1", () => {
    // 閾值配速 300 秒/km = 12 km/h。
    expect(calculateRunningTSS(3600, 12, 300)).toBe(100);
  });

  it("比閾值快 → rTSS > 100；比閾值慢 → rTSS < 100", () => {
    const fast = calculateRunningTSS(3600, 13, 300);
    const slow = calculateRunningTSS(3600, 10, 300);
    expect(fast).toBeGreaterThan(100);
    expect(slow).toBeLessThan(100);
    // IF = 300 / (3600/13) ≈ 1.083 → rTSS = 100 × 1.083² ≈ 117.4。
    expect(fast).toBeCloseTo(117.4, 0);
  });

  it("非法輸入（0 秒／0 速／0 閾值）回 0", () => {
    expect(calculateRunningTSS(0, 12, 300)).toBe(0);
    expect(calculateRunningTSS(3600, 0, 300)).toBe(0);
    expect(calculateRunningTSS(3600, 12, 0)).toBe(0);
    expect(calculateRunningTSS(Number.NaN, 12, 300)).toBe(0);
  });

  it("saveRecord 對跑步紀錄改用 rTSS（原始碼接線守衛）", () => {
    expect(rideContextSource).toContain("calculateRunningTSS");
    expect(rideContextSource).toContain('state.sportType === "running"');
    expect(rideContextSource).toContain("thresholdPaceSecPerKm ??");
    expect(rideContextSource).toContain("DEFAULT_THRESHOLD_PACE_SEC_PER_KM");
    expect(rideContextSource).toContain("tss: effectiveTraining.tss");
  });

  it("map.tsx 結算時帶入閾值配速（原始碼接線守衛）", () => {
    expect(mapSource).toContain(
      "thresholdPaceSecPerKm: settings.thresholdPaceSecPerKm",
    );
  });

  it("預設閾值配速為 300 秒/km（5:00）", () => {
    expect(DEFAULT_THRESHOLD_PACE_SEC_PER_KM).toBe(300);
  });
});
