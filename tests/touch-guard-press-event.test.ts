import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  canStartTouchGuardHold,
  isSingleTouchLongPressEvent,
  resolveTouchGuardTouchCount,
} from "../lib/touch-guard";

describe("防誤觸鎖觸控事件解析", () => {
  it("事件缺少 touches 時仍視為單指按下（否則長按解鎖永遠無法開始）", () => {
    expect(resolveTouchGuardTouchCount({})).toBe(1);
    expect(resolveTouchGuardTouchCount({ touches: null, changedTouches: null })).toBe(1);
    expect(
      resolveTouchGuardTouchCount({ changedTouches: [{ identifier: 7 }] }),
    ).toBe(1);
    expect(resolveTouchGuardTouchCount({ touches: [] })).toBe(1);
  });

  it("沿用原生回報的多指數量（僅在 ≥1 個觸控點時才可開始長按）", () => {
    expect(resolveTouchGuardTouchCount({ touches: [1, 2] })).toBe(2);
    expect(resolveTouchGuardTouchCount({ touches: [], changedTouches: [1, 2, 3] })).toBe(3);
    expect(
      canStartTouchGuardHold({
        isLocked: true,
        isRideActive: true,
        activeTouchCount: resolveTouchGuardTouchCount({ touches: [1, 2] }),
        pointerIdentifier: 1,
      }),
    ).toBe(true);
  });

  it("單指按下可開始長按計時；沒有觸控點時仍不得開始", () => {
    expect(
      canStartTouchGuardHold({
        isLocked: true,
        isRideActive: true,
        activeTouchCount: resolveTouchGuardTouchCount({
          changedTouches: [{ identifier: 3 }],
        }),
        pointerIdentifier: 3,
      }),
    ).toBe(true);
    expect(
      canStartTouchGuardHold({
        isLocked: true,
        isRideActive: true,
        activeTouchCount: 0,
        pointerIdentifier: 3,
      }),
    ).toBe(false);
  });

  it("原生長按事件在缺少觸控資訊時仍可作為解鎖證據", () => {
    expect(isSingleTouchLongPressEvent({})).toBe(true);
    expect(isSingleTouchLongPressEvent({ touches: null })).toBe(true);
    expect(
      isSingleTouchLongPressEvent({ changedTouches: [{ identifier: 1 }] }),
    ).toBe(true);
  });

  it("原生長按事件明確回報多指時不得解鎖", () => {
    expect(isSingleTouchLongPressEvent({ touches: [1, 2] })).toBe(false);
    expect(isSingleTouchLongPressEvent({ changedTouches: [1, 2] })).toBe(false);
  });

  it("map.tsx 長按處理器會把手勢事件交給解鎖判定", () => {
    const source = readFileSync(
      resolve(process.cwd(), "app/(tabs)/map.tsx"),
      "utf8",
    );
    // R56：觸控鎖遮罩已抽離；遮罩把手勢事件交給 `onUnlockComplete` 回呼。
    const touchGuardSource = readFileSync(
      resolve(process.cwd(), "components/touch-guard-overlay.tsx"),
      "utf8",
    );
    expect(touchGuardSource).toContain("onUnlockComplete(event)");
    expect(source).not.toContain("nativeEvent.touches?.length ?? 0");
    expect(source).toContain("resolveTouchGuardTouchCount(nativeEvent)");
  });
});
