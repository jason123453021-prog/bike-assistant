import { describe, expect, it } from "vitest";

import type { RideRecord } from "../lib/ride-context";
import {
  buildPowerCurve,
  calculateRidePowerCurve,
  formatPowerCurveDuration,
  hasPowerCurveData,
  mergePowerCurves,
  peakPowerCurveWatts,
  POWER_CURVE_DURATIONS_SEC,
} from "../lib/power-curve";

function makeRecord(overrides: Partial<RideRecord> = {}): RideRecord {
  return {
    id: "ride-1",
    date: new Date(2026, 7, 10).getTime(),
    name: "河濱路線",
    duration: 3_600,
    distance: 20_000,
    avgSpeed: 20,
    maxSpeed: 42,
    totalAscent: 250,
    calories: 900,
    avgPower: 160,
    maxPower: 430,
    powerZones: [1, 2, 3, 4, 5],
    powerHistory: [],
    route: [],
    totalSweatMl: 700,
    refillCount: 1,
    totalPausedSec: 0,
    ...overrides,
  };
}

describe("跨活動功率曲線（power-curve）", () => {
  it("資料不足時回空陣列（不偽造數值）", () => {
    expect(calculateRidePowerCurve(makeRecord({ powerHistory: [] }))).toEqual([]);
    expect(calculateRidePowerCurve(makeRecord({ powerHistory: [200] }))).toEqual([]);
    expect(
      calculateRidePowerCurve(makeRecord({ powerHistory: [200, 210], movingTime: 0 })),
    ).toEqual([]);
  });

  it("等功率序列的每個時距都回相同瓦數", () => {
    const points = calculateRidePowerCurve(
      makeRecord({ powerHistory: new Array(60).fill(200), movingTime: 60 }),
    );
    expect(points.length).toBeGreaterThan(0);
    for (const point of points) expect(point.watts).toBe(200);
  });

  it("取滑動窗口的最大平均，而非整體平均", () => {
    // 60 筆、移動 60 秒 → 每筆 1 秒。前 10 秒 400 W，其餘 100 W。
    const history = [...new Array(10).fill(400), ...new Array(50).fill(100)];
    const points = calculateRidePowerCurve(
      makeRecord({ powerHistory: history, movingTime: 60 }),
      [5, 30],
    );
    const five = points.find((point) => point.seconds === 5);
    const thirty = points.find((point) => point.seconds === 30);
    expect(five?.watts).toBe(400);
    // 30 秒窗口最佳為前 10 秒 400 + 後 20 秒 100 = 6000 / 30 = 200。
    expect(thirty?.watts).toBe(200);
  });

  it("窗口超過可用點數時該時距不產生結果", () => {
    const points = calculateRidePowerCurve(
      makeRecord({ powerHistory: new Array(10).fill(200), movingTime: 10 }),
      [5, 60],
    );
    expect(points.map((point) => point.seconds)).toEqual([5]);
  });

  it("非有限與負值樣本會被略過", () => {
    const points = calculateRidePowerCurve(
      makeRecord({
        powerHistory: [200, Number.NaN, -50, 200, Number.POSITIVE_INFINITY, 200],
        movingTime: 3,
      }),
      [1],
    );
    expect(points).toEqual([{ seconds: 1, watts: 200 }]);
  });

  it("mergePowerCurves 每個時距取最大值並保留來源活動", () => {
    const merged = mergePowerCurves([
      {
        rideId: "a",
        rideDateMs: 1_000,
        points: [
          { seconds: 5, watts: 300 },
          { seconds: 60, watts: 200 },
        ],
      },
      {
        rideId: "b",
        rideDateMs: 2_000,
        points: [
          { seconds: 5, watts: 250 },
          { seconds: 60, watts: 260 },
        ],
      },
    ]);
    expect(merged).toEqual([
      { seconds: 5, watts: 300, rideId: "a", rideDateMs: 1_000 },
      { seconds: 60, watts: 260, rideId: "b", rideDateMs: 2_000 },
    ]);
  });

  it("mergePowerCurves 同值時保留較早出現者，並依時距升冪排序", () => {
    const merged = mergePowerCurves([
      { rideId: "first", rideDateMs: 1, points: [{ seconds: 60, watts: 200 }] },
      { rideId: "second", rideDateMs: 2, points: [{ seconds: 60, watts: 200 }] },
      { rideId: "third", rideDateMs: 3, points: [{ seconds: 5, watts: 400 }] },
    ]);
    expect(merged.map((point) => point.seconds)).toEqual([5, 60]);
    expect(merged[1].rideId).toBe("first");
  });

  it("buildPowerCurve 由多筆活動建立跨活動曲線", () => {
    const points = buildPowerCurve(
      [
        makeRecord({
          id: "a",
          powerHistory: new Array(60).fill(150),
          movingTime: 60,
        }),
        makeRecord({
          id: "b",
          date: new Date(2026, 7, 11).getTime(),
          powerHistory: new Array(60).fill(250),
          movingTime: 60,
        }),
      ],
      [5, 60],
    );
    expect(points).toEqual([
      { seconds: 5, watts: 250, rideId: "b", rideDateMs: new Date(2026, 7, 11).getTime() },
      { seconds: 60, watts: 250, rideId: "b", rideDateMs: new Date(2026, 7, 11).getTime() },
    ]);
  });

  it("hasPowerCurveData 與 peakPowerCurveWatts 對空資料安全", () => {
    expect(hasPowerCurveData([])).toBe(false);
    expect(peakPowerCurveWatts([])).toBeUndefined();
    expect(hasPowerCurveData([{ seconds: 5, watts: 0 }])).toBe(false);
    expect(peakPowerCurveWatts([{ seconds: 5, watts: 120 }, { seconds: 60, watts: 300 }])).toBe(
      300,
    );
  });

  it("formatPowerCurveDuration 產生 s／m／h 標籤", () => {
    expect(formatPowerCurveDuration(1)).toBe("1s");
    expect(formatPowerCurveDuration(59)).toBe("59s");
    expect(formatPowerCurveDuration(60)).toBe("1m");
    expect(formatPowerCurveDuration(1_200)).toBe("20m");
    expect(formatPowerCurveDuration(3_600)).toBe("1h");
    expect(formatPowerCurveDuration(0)).toBe("0s");
    expect(formatPowerCurveDuration(Number.NaN)).toBe("0s");
  });

  it("預設時距涵蓋 1 秒到 60 分鐘", () => {
    expect(POWER_CURVE_DURATIONS_SEC[0]).toBe(1);
    expect(POWER_CURVE_DURATIONS_SEC.at(-1)).toBe(3_600);
  });
});
