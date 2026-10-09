import { describe, expect, it } from "vitest";

import {
  MAP_BEARING_MIN_DELTA_DEG,
  MAP_CAMERA_MIN_DISTANCE_M,
  MAP_CAMERA_MIN_INTERVAL_MS,
  resolveBearingDeltaDeg,
  shouldCommandBearingChange,
  shouldCommandCameraMove,
} from "../lib/map-camera-throttle";

describe("騎乘鏡頭命令節流", () => {
  it("以最短角距比較方位角，不會把 359°→1° 當成大幅轉向", () => {
    expect(resolveBearingDeltaDeg(359, 1)).toBeCloseTo(2, 5);
    expect(resolveBearingDeltaDeg(1, 359)).toBeCloseTo(2, 5);
    expect(resolveBearingDeltaDeg(0, 180)).toBeCloseTo(180, 5);
    expect(resolveBearingDeltaDeg(10, 350)).toBeCloseTo(20, 5);
    expect(resolveBearingDeltaDeg(null, 90)).toBe(0);
    expect(resolveBearingDeltaDeg(90, null)).toBe(0);
  });

  it("置中命令需要同時滿足位移與間隔門檻", () => {
    // 位移不足：靜止漂移不得觸發置中。
    expect(
      shouldCommandCameraMove({
        nowMs: 10_000,
        lastCommandedAtMs: 0,
        distanceSinceLastCommandM: MAP_CAMERA_MIN_DISTANCE_M - 0.1,
      }),
    ).toBe(false);
    // 位移足夠但間隔未到：不重新啟動動畫。
    expect(
      shouldCommandCameraMove({
        nowMs: 500,
        lastCommandedAtMs: 0,
        distanceSinceLastCommandM: 40,
      }),
    ).toBe(false);
    // 兩者皆滿足。
    expect(
      shouldCommandCameraMove({
        nowMs: MAP_CAMERA_MIN_INTERVAL_MS,
        lastCommandedAtMs: 0,
        distanceSinceLastCommandM: MAP_CAMERA_MIN_DISTANCE_M,
      }),
    ).toBe(true);
  });

  it("首次定位（沒有位移參考點）允許立即置中，時間無效時不下命令", () => {
    expect(
      shouldCommandCameraMove({
        nowMs: 1_000,
        lastCommandedAtMs: 900,
        distanceSinceLastCommandM: Number.POSITIVE_INFINITY,
      }),
    ).toBe(true);
    expect(
      shouldCommandCameraMove({
        nowMs: Number.NaN,
        lastCommandedAtMs: 0,
        distanceSinceLastCommandM: 50,
      }),
    ).toBe(false);
  });

  it("旋轉命令：首次套用、明顯轉向立即套用、小幅變化需等間隔", () => {
    // 首次取得可信航向。
    expect(
      shouldCommandBearingChange({
        nowMs: 1_000,
        lastCommandedAtMs: 0,
        lastBearingDeg: null,
        nextBearingDeg: 90,
      }),
    ).toBe(true);
    // 航向不可信時不旋轉。
    expect(
      shouldCommandBearingChange({
        nowMs: 5_000,
        lastCommandedAtMs: 0,
        lastBearingDeg: 90,
        nextBearingDeg: null,
      }),
    ).toBe(false);
    // 明顯轉向（大於門檻）即使剛命令過也要立即跟上。
    expect(
      shouldCommandBearingChange({
        nowMs: 1_100,
        lastCommandedAtMs: 1_000,
        lastBearingDeg: 90,
        nextBearingDeg: 90 + MAP_BEARING_MIN_DELTA_DEG + 5,
      }),
    ).toBe(true);
    // 小幅變化且間隔未到：不重繪旋轉地圖。
    expect(
      shouldCommandBearingChange({
        nowMs: 1_100,
        lastCommandedAtMs: 1_000,
        lastBearingDeg: 90,
        nextBearingDeg: 92,
      }),
    ).toBe(false);
    // 小幅變化但間隔已到：仍要更新，避免看起來卡住。
    expect(
      shouldCommandBearingChange({
        nowMs: 60_000,
        lastCommandedAtMs: 1_000,
        lastBearingDeg: 90,
        nextBearingDeg: 92,
      }),
    ).toBe(true);
    // 角度完全相同：即使間隔已到也不重複下命令。
    expect(
      shouldCommandBearingChange({
        nowMs: 60_000,
        lastCommandedAtMs: 1_000,
        lastBearingDeg: 90,
        nextBearingDeg: 90,
      }),
    ).toBe(false);
  });

  it("節流門檻維持足以降低騎乘中重繪的強度", () => {
    // 這些門檻是 R19 修正的核心：若被調低到接近每次取樣，卡頓會立刻回來。
    expect(MAP_CAMERA_MIN_INTERVAL_MS).toBeGreaterThanOrEqual(1_000);
    expect(MAP_CAMERA_MIN_DISTANCE_M).toBeGreaterThanOrEqual(8);
    expect(MAP_BEARING_MIN_DELTA_DEG).toBeGreaterThanOrEqual(5);
  });
});
