import { describe, expect, it } from "vitest";
import {
  hasCompletedTouchGuardHold,
  TOUCH_GUARD_HOLD_COMPLETION_TOLERANCE_MS,
} from "../lib/touch-guard";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("觸控鎖長按解鎖判定", () => {
  const base = {
    pointerActive: true,
    pointerIdentifier: 1,
    startedAtMs: 1_000,
    requiredHoldMs: 400,
  };

  it("完成完整長按時間即可解鎖", () => {
    expect(hasCompletedTouchGuardHold({ ...base, nowMs: 1_400 })).toBe(true);
  });

  it("容忍原生長按事件早於 JS 量測的數十毫秒誤差", () => {
    expect(hasCompletedTouchGuardHold({ ...base, nowMs: 1_400 - 60 })).toBe(true);
    expect(
      hasCompletedTouchGuardHold({
        ...base,
        nowMs: 1_400 - TOUCH_GUARD_HOLD_COMPLETION_TOLERANCE_MS,
      }),
    ).toBe(true);
  });

  it("明顯未達長按時間仍不得解鎖", () => {
    expect(hasCompletedTouchGuardHold({ ...base, nowMs: 1_200 })).toBe(false);
    expect(hasCompletedTouchGuardHold({ ...base, nowMs: 1_000 })).toBe(false);
  });

  it("指標已放開或缺少有效指標時不得解鎖", () => {
    expect(
      hasCompletedTouchGuardHold({ ...base, nowMs: 2_000, pointerActive: false }),
    ).toBe(false);
    expect(
      hasCompletedTouchGuardHold({ ...base, nowMs: 2_000, pointerIdentifier: null }),
    ).toBe(false);
    expect(
      hasCompletedTouchGuardHold({ ...base, nowMs: 2_000, startedAtMs: null }),
    ).toBe(false);
  });

  it("長按事件延遲抵達時，安全計時器不得提前作廢長按", () => {
    const source = readFileSync(resolve(process.cwd(), "app/(tabs)/map.tsx"), "utf8");
    expect(source).toContain("settings.touchGuardUnlockHoldMs + 1_500");
    expect(source).not.toContain("settings.touchGuardUnlockHoldMs + 350");
  });
});
