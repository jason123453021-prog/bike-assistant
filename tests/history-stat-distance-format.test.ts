import { describe, expect, it } from "vitest";

import {
  calculateWeeklySportStats,
  formatStatDistanceKm,
  resolveRecordMovingTimeSec,
} from "../lib/activity-stats";
import type { RideRecord } from "../lib/ride-context";

function record(overrides: Partial<RideRecord>): RideRecord {
  return {
    id: "r",
    date: Date.now(),
    name: "r",
    duration: 1800,
    distance: 20_000,
    avgSpeed: 20,
    maxSpeed: 30,
    totalAscent: 100,
    calories: 200,
    avgPower: 0,
    maxPower: 0,
    powerZones: [],
    powerHistory: [],
    route: [],
    totalSweatMl: 0,
    refillCount: 0,
    totalPausedSec: 0,
    ...overrides,
  };
}

describe("統計距離格式與移動時間基準", () => {
  it("未滿 1 km 以公尺呈現，避免 40 m 顯示成 0.0 km", () => {
    expect(formatStatDistanceKm(0.04)).toBe("40 m");
    expect(formatStatDistanceKm(0.999)).toBe("999 m");
    expect(formatStatDistanceKm(1)).toBe("1.0 km");
    expect(formatStatDistanceKm(20)).toBe("20.0 km");
    expect(formatStatDistanceKm(0)).toBe("0.0 km");
    expect(formatStatDistanceKm(Number.NaN)).toBe("0.0 km");
    expect(formatStatDistanceKm(-3)).toBe("0.0 km");
  });

  it("移動時間優先採 movingTime，缺少時以總時長扣除暫停回推", () => {
    expect(resolveRecordMovingTimeSec(record({ movingTime: 42 }))).toBe(42);
    expect(
      resolveRecordMovingTimeSec(record({ duration: 160, totalPausedSec: 118 })),
    ).toBe(42);
    expect(
      resolveRecordMovingTimeSec(record({ duration: 160, totalPausedSec: 200 })),
    ).toBe(0);
    expect(
      resolveRecordMovingTimeSec(
        record({ movingTime: Number.NaN, duration: 100, totalPausedSec: 10 }),
      ),
    ).toBe(90);
  });

  it("週統計均速以移動時間為分母，與單筆 avgSpeed 基準一致", () => {
    const now = new Date("2026-10-07T12:00:00Z");
    const ride = record({
      date: new Date("2026-10-07T10:00:00Z").getTime(),
      distance: 40,
      duration: 160,
      totalPausedSec: 118,
      movingTime: 42,
    });
    const stats = calculateWeeklySportStats([ride], "cycling", now);
    // 40 m / 42 s = 3.43 km/h；若誤用含暫停的 160 s 會得到 0.9 km/h。
    expect(stats.averageSpeed).toBe(3.4);
    expect(stats.totalTime).toBe(160);
  });
});
