import { describe, expect, it } from "vitest";
import {
  findLiveSegmentStart,
  isLiveSegmentEndReached,
  resolveLiveSegmentDeltaSec,
  resolveLiveSegmentProgressRatio,
} from "../lib/live-segment-tracker";
import type { RideSegment } from "../lib/segments";

const segment: RideSegment = {
  id: "seg-1",
  name: "河濱衝刺",
  startLat: 25.0,
  startLon: 121.0,
  endLat: 25.01,
  endLon: 121.01,
  radiusM: 40,
  createdAtMs: 0,
};

describe("即時分段追蹤（R89）", () => {
  it("findLiveSegmentStart：起點半徑內命中、半徑外 miss", () => {
    // ~0 m：正起點。
    expect(findLiveSegmentStart([segment], 25.0, 121.0)?.id).toBe("seg-1");
    // ~30 m 內。
    expect(
      findLiveSegmentStart([segment], 25.0001, 121.0001)?.id,
    ).toBe("seg-1");
    // 遠處（>1 km）。
    expect(findLiveSegmentStart([segment], 25.1, 121.1)).toBeNull();
    expect(findLiveSegmentStart([], 25.0, 121.0)).toBeNull();
  });

  it("isLiveSegmentEndReached：終點半徑判定", () => {
    expect(isLiveSegmentEndReached(segment, 25.01, 121.01)).toBe(true);
    expect(isLiveSegmentEndReached(segment, 25.0, 121.0)).toBe(false);
  });

  it("resolveLiveSegmentDeltaSec：領先為負、落後為正、無 PR 回 null", () => {
    // PR 600 秒跑 1000 m；走到一半（500 m）的期望時間 300 秒。
    // 只花 280 秒 → -20（領先 20 秒）；花 320 秒 → +20（落後 20 秒）。
    expect(
      resolveLiveSegmentDeltaSec({
        prSec: 600,
        segmentLengthM: 1000,
        coveredDistanceM: 500,
        elapsedInSegmentSec: 280,
      }),
    ).toBe(-20);
    expect(
      resolveLiveSegmentDeltaSec({
        prSec: 600,
        segmentLengthM: 1000,
        coveredDistanceM: 500,
        elapsedInSegmentSec: 320,
      }),
    ).toBe(20);
    expect(
      resolveLiveSegmentDeltaSec({
        prSec: null,
        segmentLengthM: 1000,
        coveredDistanceM: 500,
        elapsedInSegmentSec: 300,
      }),
    ).toBeNull();
  });

  it("resolveLiveSegmentProgressRatio：夾在 0–1", () => {
    expect(resolveLiveSegmentProgressRatio(500, 1000)).toBe(0.5);
    expect(resolveLiveSegmentProgressRatio(2000, 1000)).toBe(1);
    expect(resolveLiveSegmentProgressRatio(-10, 1000)).toBe(0);
    expect(resolveLiveSegmentProgressRatio(100, 0)).toBe(0);
  });
});
