import { describe, expect, it } from "vitest";

import type { LocationPoint, RideRecord } from "../lib/ride-context";
import {
  applyPersonalRecords,
  buildSegmentBestTimes,
  createRideSegment,
  detectSegmentEffort,
  detectSegmentEfforts,
  formatSegmentTime,
  normalizeRideSegments,
  normalizeSegmentName,
  normalizeSegmentRadiusM,
  parseSegmentTimeToSec,
  SEGMENT_DEFAULT_RADIUS_M,
  SEGMENT_MAX_RADIUS_M,
  SEGMENT_MIN_LENGTH_M,
  SEGMENT_MIN_RADIUS_M,
  segmentLengthM,
  segmentPointDistanceM,
  toSegmentAchievements,
  type RideSegment,
} from "../lib/segments";

/** 建立一條由北往南、每點間隔 `stepSec` 秒的直線軌跡。 */
function straightRoute(
  pointCount: number,
  stepSec = 10,
  startLat = 25,
  lon = 121,
  latStep = 0.001,
): LocationPoint[] {
  return Array.from({ length: pointCount }, (_, index) => ({
    latitude: startLat + index * latStep,
    longitude: lon,
    altitude: 10,
    speed: 20,
    timestamp: 1_700_000_000_000 + index * stepSec * 1_000,
  }));
}

function makeSegment(overrides: Partial<RideSegment> = {}): RideSegment {
  return {
    id: "seg-1",
    name: "測試坡",
    startLat: 25,
    startLon: 121,
    endLat: 25.01,
    endLon: 121,
    radiusM: SEGMENT_DEFAULT_RADIUS_M,
    createdAtMs: 0,
    ...overrides,
  };
}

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

describe("本機分段（segments）", () => {
  it("normalizeSegmentRadiusM 夾在 15–200 m", () => {
    expect(normalizeSegmentRadiusM(40)).toBe(40);
    expect(normalizeSegmentRadiusM(0)).toBe(SEGMENT_DEFAULT_RADIUS_M);
    expect(normalizeSegmentRadiusM(Number.NaN)).toBe(SEGMENT_DEFAULT_RADIUS_M);
    expect(normalizeSegmentRadiusM(5)).toBe(SEGMENT_MIN_RADIUS_M);
    expect(normalizeSegmentRadiusM(9_999)).toBe(SEGMENT_MAX_RADIUS_M);
  });

  it("normalizeSegmentName 去空白、壓縮並截斷", () => {
    expect(normalizeSegmentName("  風櫃嘴   坡 ")).toBe("風櫃嘴 坡");
    expect(normalizeSegmentName("x".repeat(60))).toHaveLength(40);
    expect(normalizeSegmentName(undefined)).toBe("");
  });

  it("segmentPointDistanceM 對同點回 0，對 0.01 度緯度約 1112 m", () => {
    expect(segmentPointDistanceM(25, 121, 25, 121)).toBe(0);
    const distance = segmentPointDistanceM(25, 121, 25.01, 121);
    expect(distance).toBeGreaterThan(1_000);
    expect(distance).toBeLessThan(1_200);
  });

  it("createRideSegment 拒絕非法座標、空名稱與過短分段", () => {
    expect(
      createRideSegment({
        id: "s1",
        name: "坡",
        startLat: 25,
        startLon: 121,
        endLat: 25.01,
        endLon: 121,
        createdAtMs: 0,
      }),
    ).not.toBeNull();
    expect(
      createRideSegment({
        id: "",
        name: "坡",
        startLat: 25,
        startLon: 121,
        endLat: 25.01,
        endLon: 121,
        createdAtMs: 0,
      }),
    ).toBeNull();
    expect(
      createRideSegment({
        id: "s1",
        name: "   ",
        startLat: 25,
        startLon: 121,
        endLat: 25.01,
        endLon: 121,
        createdAtMs: 0,
      }),
    ).toBeNull();
    expect(
      createRideSegment({
        id: "s1",
        name: "坡",
        startLat: 91,
        startLon: 121,
        endLat: 25.01,
        endLon: 121,
        createdAtMs: 0,
      }),
    ).toBeNull();
    // 起終點太近（< 200 m）。
    expect(
      createRideSegment({
        id: "s1",
        name: "坡",
        startLat: 25,
        startLon: 121,
        endLat: 25.0005,
        endLon: 121,
        createdAtMs: 0,
      }),
    ).toBeNull();
  });

  it("segmentLengthM 與 SEGMENT_MIN_LENGTH_M 一致", () => {
    expect(segmentLengthM(makeSegment())).toBeGreaterThan(SEGMENT_MIN_LENGTH_M);
  });

  it("normalizeRideSegments 略過壞資料", () => {
    expect(normalizeRideSegments(null)).toEqual([]);
    expect(normalizeRideSegments("nope")).toEqual([]);
    const segments = normalizeRideSegments([
      { id: "ok", name: "坡", startLat: 25, startLon: 121, endLat: 25.01, endLon: 121 },
      { id: "bad", name: "坡", startLat: 25, startLon: 121, endLat: 25.0001, endLon: 121 },
      null,
    ]);
    expect(segments).toHaveLength(1);
    expect(segments[0].id).toBe("ok");
  });

  it("detectSegmentEffort 偵測正向通過並計算時間與均速", () => {
    const segment = makeSegment();
    // 21 點、每點 10 秒、每點 0.001 度（約 111 m）→ 起點 index 0、終點 index 10。
    const route = straightRoute(21);
    const effort = detectSegmentEffort(segment, route);
    expect(effort).not.toBeNull();
    expect(effort?.segmentId).toBe("seg-1");
    expect(effort?.elapsedSec).toBe(100);
    expect(effort?.avgSpeedKmh).toBeGreaterThan(30);
    expect(effort?.isPR).toBe(false);
  });

  it("detectSegmentEffort 對反向通過回 null", () => {
    const segment = makeSegment();
    // 由南往北：先經過終點，再經過起點。
    const route = straightRoute(21, 10, 25.02, 121, -0.001);
    expect(detectSegmentEffort(segment, route)).toBeNull();
  });

  it("detectSegmentEffort 對未通過、點數不足與時間異常回 null", () => {
    const segment = makeSegment();
    expect(detectSegmentEffort(segment, [])).toBeNull();
    expect(detectSegmentEffort(segment, straightRoute(1))).toBeNull();
    // 完全在別處。
    expect(
      detectSegmentEffort(segment, straightRoute(21, 10, 24, 120, 0.001)),
    ).toBeNull();
    // 時間戳不遞增。
    const broken = straightRoute(21).map((point) => ({ ...point, timestamp: 0 }));
    expect(detectSegmentEffort(segment, broken)).toBeNull();
  });

  it("detectSegmentEffort 計算平均功率（僅取有效樣本）", () => {
    const segment = makeSegment();
    const route = straightRoute(21).map((point, index) => ({
      ...point,
      power: index <= 10 ? 200 : 100,
    }));
    const effort = detectSegmentEffort(segment, route);
    expect(effort?.avgPowerW).toBe(200);
  });

  it("detectSegmentEffort 無功率樣本時 avgPowerW 為 undefined", () => {
    const effort = detectSegmentEffort(makeSegment(), straightRoute(21));
    expect(effort?.avgPowerW).toBeUndefined();
  });

  it("detectSegmentEfforts 依分段順序回傳所有通過紀錄", () => {
    const segments = [
      makeSegment({ id: "a", name: "A" }),
      makeSegment({ id: "b", name: "B", startLat: 24, endLat: 24.01 }),
    ];
    const efforts = detectSegmentEfforts(segments, straightRoute(21));
    expect(efforts.map((effort) => effort.segmentId)).toEqual(["a"]);
  });

  it("applyPersonalRecords 首次通過即為 PR，之後依歷史比較", () => {
    const efforts = [
      { segmentId: "a", segmentName: "A", elapsedSec: 100, avgSpeedKmh: 30, isPR: false },
    ];
    const first = applyPersonalRecords(efforts, {});
    expect(first[0].isPR).toBe(true);
    expect(first[0].deltaSec).toBeUndefined();

    const slower = applyPersonalRecords(efforts, { a: 90 });
    expect(slower[0].isPR).toBe(false);
    expect(slower[0].deltaSec).toBe(10);

    const faster = applyPersonalRecords(efforts, { a: 120 });
    expect(faster[0].isPR).toBe(true);
    expect(faster[0].deltaSec).toBe(-20);
  });

  it("applyPersonalRecords 不變更輸入陣列", () => {
    const efforts = [
      { segmentId: "a", segmentName: "A", elapsedSec: 100, avgSpeedKmh: 30, isPR: false },
    ];
    const result = applyPersonalRecords(efforts, { a: 90 });
    expect(efforts[0].isPR).toBe(false);
    expect(result[0].isPR).toBe(false);
    expect(result).not.toBe(efforts);
  });

  it("parseSegmentTimeToSec 解析 mm:ss 與 h:mm:ss", () => {
    expect(parseSegmentTimeToSec("10:33")).toBe(633);
    expect(parseSegmentTimeToSec("1:02:03")).toBe(3_723);
    expect(parseSegmentTimeToSec("bad")).toBeNull();
    expect(parseSegmentTimeToSec("1:2:3:4")).toBeNull();
    expect(parseSegmentTimeToSec("-1:00")).toBeNull();
    expect(parseSegmentTimeToSec(undefined)).toBeNull();
  });

  it("formatSegmentTime 產生 mm:ss 與 h:mm:ss", () => {
    expect(formatSegmentTime(633)).toBe("10:33");
    expect(formatSegmentTime(3_723)).toBe("1:02:03");
    expect(formatSegmentTime(0)).toBe("0:00");
    expect(formatSegmentTime(Number.NaN)).toBe("0:00");
  });

  it("buildSegmentBestTimes 取各分段歷史最佳", () => {
    const best = buildSegmentBestTimes([
      makeRecord({
        id: "r1",
        segmentAchievements: [
          { id: "a", segmentName: "A", distance: 1, time: "10:00", avgSpeed: 30, avgPower: 200, isPR: true, date: "" },
          { id: "b", segmentName: "B", distance: 1, time: "5:00", avgSpeed: 30, avgPower: 200, isPR: true, date: "" },
        ],
      }),
      makeRecord({
        id: "r2",
        segmentAchievements: [
          { id: "a", segmentName: "A", distance: 1, time: "9:30", avgSpeed: 31, avgPower: 210, isPR: true, date: "" },
        ],
      }),
    ]);
    expect(best).toEqual({ a: 570, b: 300 });
  });

  it("toSegmentAchievements 轉成 RideRecord 的欄位格式", () => {
    const segments = [makeSegment()];
    const achievements = toSegmentAchievements(
      [
        {
          segmentId: "seg-1",
          segmentName: "測試坡",
          elapsedSec: 633,
          avgSpeedKmh: 32.5,
          avgPowerW: 210,
          isPR: true,
        },
      ],
      segments,
      new Date(2026, 7, 10).getTime(),
    );
    expect(achievements).toHaveLength(1);
    expect(achievements[0].id).toBe("seg-1");
    expect(achievements[0].time).toBe("10:33");
    expect(achievements[0].avgSpeed).toBe(32.5);
    expect(achievements[0].avgPower).toBe(210);
    expect(achievements[0].isPR).toBe(true);
    expect(achievements[0].distance).toBeGreaterThan(1);
  });
});
