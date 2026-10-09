import { describe, expect, it } from "vitest";

import type { RideRecord } from "../lib/ride-context";
import {
  buildDailyRideAggregates,
  hasTrainingLoadData,
  MS_PER_DAY,
  sliceDailyAggregatesByRange,
  startOfLocalDayMs,
  sumDailyAggregates,
  toTrainingLoadInput,
} from "../lib/ride-history-index";

function makeRecord(overrides: Partial<RideRecord> = {}): RideRecord {
  return {
    id: "ride-1",
    date: new Date(2026, 7, 10, 9, 30).getTime(),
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

describe("騎乘歷史逐日索引（ride-history-index）", () => {
  it("startOfLocalDayMs 取本機當日 00:00，非法日期回 NaN", () => {
    const day = startOfLocalDayMs(new Date(2026, 7, 10, 23, 59, 59));
    const expected = new Date(2026, 7, 10, 0, 0, 0, 0).getTime();
    expect(day).toBe(expected);
    expect(startOfLocalDayMs(Number.NaN)).toBeNaN();
  });

  it("同日多筆會合併成單一逐日統計", () => {
    const day = new Date(2026, 7, 10, 8, 0).getTime();
    const aggregates = buildDailyRideAggregates([
      makeRecord({ id: "a", date: day, distance: 10_000, tss: 40, totalAscent: 100 }),
      makeRecord({
        id: "b",
        date: day + 3 * 3_600_000,
        distance: 5_000,
        tss: 20,
        totalAscent: 50,
      }),
    ]);
    expect(aggregates).toHaveLength(1);
    expect(aggregates[0].rideCount).toBe(2);
    expect(aggregates[0].distanceM).toBe(15_000);
    expect(aggregates[0].tss).toBe(60);
    expect(aggregates[0].elevationGainM).toBe(150);
  });

  it("結果依日期升冪排序", () => {
    const aggregates = buildDailyRideAggregates([
      makeRecord({ id: "late", date: new Date(2026, 7, 12).getTime() }),
      makeRecord({ id: "early", date: new Date(2026, 7, 10).getTime() }),
    ]);
    expect(aggregates.map((entry) => new Date(entry.dayStartMs).getDate())).toEqual([
      10, 12,
    ]);
  });

  it("移動時間優先採 movingTime，缺少時以 duration − totalPausedSec 回退", () => {
    const aggregates = buildDailyRideAggregates([
      makeRecord({ id: "with-moving", movingTime: 1_800, duration: 3_600 }),
      makeRecord({
        id: "without-moving",
        date: new Date(2026, 7, 11).getTime(),
        duration: 3_600,
        totalPausedSec: 600,
      }),
    ]);
    expect(aggregates[0].movingTimeSec).toBe(1_800);
    expect(aggregates[1].movingTimeSec).toBe(3_000);
  });

  it("非有限日期與非有限數值會被安全略過", () => {
    const aggregates = buildDailyRideAggregates([
      makeRecord({ id: "bad-date", date: Number.NaN }),
      makeRecord({
        id: "bad-values",
        distance: Number.NaN,
        tss: Number.POSITIVE_INFINITY,
        totalAscent: Number.NaN,
      }),
    ]);
    expect(aggregates).toHaveLength(1);
    expect(aggregates[0].distanceM).toBe(0);
    expect(aggregates[0].tss).toBe(0);
    expect(aggregates[0].elevationGainM).toBe(0);
  });

  it("sportType 篩選只保留指定運動", () => {
    const aggregates = buildDailyRideAggregates(
      [
        makeRecord({ id: "bike", sportType: "cycling" }),
        makeRecord({
          id: "run",
          sportType: "running",
          date: new Date(2026, 7, 11).getTime(),
        }),
      ],
      { sportType: "running" },
    );
    expect(aggregates).toHaveLength(1);
    expect(aggregates[0].rideCount).toBe(1);
  });

  it("toTrainingLoadInput 只保留日期與 TSS", () => {
    const aggregates = buildDailyRideAggregates([makeRecord({ tss: 55 })]);
    expect(toTrainingLoadInput(aggregates)).toEqual([
      { dayStartMs: aggregates[0].dayStartMs, tss: 55 },
    ]);
  });

  it("hasTrainingLoadData 只在有 TSS 時為 true", () => {
    expect(hasTrainingLoadData([])).toBe(false);
    expect(hasTrainingLoadData(buildDailyRideAggregates([makeRecord({ tss: 0 })]))).toBe(
      false,
    );
    expect(hasTrainingLoadData(buildDailyRideAggregates([makeRecord({ tss: 12 })]))).toBe(
      true,
    );
  });

  it("sliceDailyAggregatesByRange 取含頭不含尾的區間", () => {
    const day0 = startOfLocalDayMs(new Date(2026, 0, 1));
    const aggregates = buildDailyRideAggregates([
      makeRecord({ id: "d0", date: day0 }),
      makeRecord({ id: "d1", date: day0 + MS_PER_DAY }),
      makeRecord({ id: "d2", date: day0 + 2 * MS_PER_DAY }),
    ]);
    const sliced = sliceDailyAggregatesByRange(
      aggregates,
      day0,
      day0 + 2 * MS_PER_DAY,
    );
    expect(sliced).toHaveLength(2);
    expect(sliceDailyAggregatesByRange(aggregates, day0, day0)).toEqual([]);
    expect(sliceDailyAggregatesByRange(aggregates, Number.NaN, day0)).toEqual([]);
  });

  it("sumDailyAggregates 加總所有欄位，空陣列回全零", () => {
    const aggregates = buildDailyRideAggregates([
      makeRecord({ id: "a", distance: 10_000, tss: 40, totalAscent: 100 }),
      makeRecord({
        id: "b",
        date: new Date(2026, 7, 11).getTime(),
        distance: 5_000,
        tss: 20,
        totalAscent: 50,
      }),
    ]);
    const totals = sumDailyAggregates(aggregates);
    expect(totals.distanceM).toBe(15_000);
    expect(totals.tss).toBe(60);
    expect(totals.elevationGainM).toBe(150);
    expect(totals.rideCount).toBe(2);
    expect(sumDailyAggregates([])).toEqual({
      distanceM: 0,
      movingTimeSec: 0,
      elevationGainM: 0,
      tss: 0,
      rideCount: 0,
    });
  });
});
