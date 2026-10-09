/**
 * R41 球面距離邊界守衛（A2）。
 *
 * Haversine 最後一步是 `Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))`；浮點誤差可能讓
 * `a` 略大於 1，`Math.sqrt(1 - a)` 便得到 `NaN`，整個距離連帶污染坡度、功率與分段統計。
 * 本檔驗證共用夾制函式，以及所有 Haversine 實作在極端座標下都回傳有限值。
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

import { clampHaversineTerm } from "../lib/geo-distance";
import { haversineDistance } from "../lib/power-calc";
import { trackPointDistanceM } from "../lib/track-point-quality";
import { distanceMeters as cogDistanceMeters } from "../lib/cog-navigation";
import { buildElevationSamples } from "../lib/activity-analysis-data";
import { buildRideSplits } from "../lib/ride-splits";
import type { LocationPoint, RideRecord } from "../lib/ride-context";

/** 涵蓋對蹠點、極點、跨換日線與零位移等容易觸發浮點邊界的座標組合。 */
const EXTREME_PAIRS: [number, number, number, number][] = [
  [90, 0, -90, 180],
  [90, 0, -90, 0],
  [0, 0, 0, 180],
  [-90, -180, 90, 180],
  [89.9999999, 179.9999999, -89.9999999, -179.9999999],
  [25.033, 121.5654, 25.033, 121.5654],
];

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "");
}

describe("clampHaversineTerm", () => {
  it("把浮點溢出的中間項夾回 [0, 1]", () => {
    expect(clampHaversineTerm(1.0000000001)).toBe(1);
    expect(clampHaversineTerm(-1e-12)).toBe(0);
    expect(clampHaversineTerm(0.25)).toBe(0.25);
  });

  it("非有限值一律視為 0，不讓 NaN 傳播", () => {
    expect(clampHaversineTerm(Number.NaN)).toBe(0);
    expect(clampHaversineTerm(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clampHaversineTerm(Number.NEGATIVE_INFINITY)).toBe(0);
  });

  it("未夾制時 Math.sqrt(1 - 1.0000000001) 會得到 NaN，這正是原本的失效路徑", () => {
    expect(Number.isNaN(Math.sqrt(1 - 1.0000000001))).toBe(true);
    expect(Math.sqrt(1 - clampHaversineTerm(1.0000000001))).toBe(0);
  });
});

describe("極端座標下的距離計算", () => {
  it("haversineDistance 對所有極端座標組合都回傳有限值", () => {
    for (const [lat1, lon1, lat2, lon2] of EXTREME_PAIRS) {
      const distance = haversineDistance(lat1, lon1, lat2, lon2);
      expect(Number.isFinite(distance)).toBe(true);
      expect(distance).toBeGreaterThanOrEqual(0);
    }
  });

  it("trackPointDistanceM 與 cog-navigation 的 distanceMeters 同樣保持有限", () => {
    for (const [lat1, lon1, lat2, lon2] of EXTREME_PAIRS) {
      const trackDistance = trackPointDistanceM(
        { latitude: lat1, longitude: lon1 },
        { latitude: lat2, longitude: lon2 },
      );
      const cogDistance = cogDistanceMeters(
        { lat: lat1, lon: lon1 },
        { lat: lat2, lon: lon2 },
      );
      expect(Number.isFinite(trackDistance)).toBe(true);
      expect(Number.isFinite(cogDistance)).toBe(true);
    }
  });

  it("buildElevationSamples 對極端座標不產生 NaN 累積距離", () => {
    const points: LocationPoint[] = EXTREME_PAIRS.map(([lat, lon], index) => ({
      latitude: lat,
      longitude: lon,
      altitude: 100 + index,
      speed: 5,
      timestamp: 1_725_000_000_000 + index * 1_000,
    }));
    const samples = buildElevationSamples(points);
    expect(samples.length).toBeGreaterThan(0);
    for (const sample of samples) {
      expect(Number.isFinite(sample.distanceKm)).toBe(true);
      expect(Number.isFinite(sample.elevationM)).toBe(true);
    }
  });

  it("buildRideSplits 對極端座標不產生 NaN 分段", () => {
    const route: LocationPoint[] = EXTREME_PAIRS.map(([lat, lon], index) => ({
      latitude: lat,
      longitude: lon,
      altitude: 100 + index,
      speed: 5,
      timestamp: 1_725_000_000_000 + index * 600_000,
    }));
    const record = {
      id: "r41-splits",
      date: 1_725_000_000_000,
      name: "極端座標",
      duration: 3_600,
      distance: 10_000,
      avgSpeed: 10,
      maxSpeed: 20,
      totalAscent: 10,
      calories: 100,
      avgPower: 100,
      maxPower: 200,
      powerZones: [],
      powerHistory: [],
      totalSweatMl: 100,
      refillCount: 0,
      totalPausedSec: 0,
      route,
    } satisfies RideRecord;
    const splits = buildRideSplits(record);
    for (const split of splits) {
      expect(Number.isFinite(split.distanceM)).toBe(true);
      expect(Number.isFinite(split.movingTimeSeconds)).toBe(true);
    }
  });
});

describe("lib 內不得殘留未夾制的 Haversine 開根號", () => {
  it("所有 lib 檔案（去除註解後）都沒有 Math.sqrt(1 - 直接取自未夾制變數)", () => {
    const libDirectory = resolve(process.cwd(), "lib");
    const offenders: string[] = [];
    for (const entry of readdirSync(libDirectory, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith(".ts")) continue;
      const source = stripComments(
        readFileSync(resolve(libDirectory, entry.name), "utf8"),
      );
      // 允許 `Math.sqrt(1 - term)`／`Math.sqrt(1 - clamped)` 這類已夾制的寫法。
      const matches = source.match(/Math\.sqrt\(1 - [A-Za-z_$][\w$]*\)/g) ?? [];
      for (const match of matches) {
        const variable = match.slice("Math.sqrt(1 - ".length, -1);
        if (variable === "term" || variable === "clamped") continue;
        offenders.push(`${entry.name}: ${match}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
