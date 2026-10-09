import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  nextTouchGuardRelockDelayMs,
  shouldScheduleTouchGuardRelock,
} from "../lib/live-ride-readings";

describe("防誤觸鎖閒置重鎖純函式", () => {
  it("尚無互動紀錄時以 now 起算：回傳完整重鎖等待時間", () => {
    expect(
      nextTouchGuardRelockDelayMs({
        nowMs: 1_000,
        lastUserInteractionAtMs: null,
        relockAfterMs: 3_000,
      }),
    ).toBe(3_000);
  });

  it("剛互動完（now == last）也回傳完整等待時間，操作中不會倒數歸零", () => {
    expect(
      nextTouchGuardRelockDelayMs({
        nowMs: 1_000,
        lastUserInteractionAtMs: 1_000,
        relockAfterMs: 3_000,
      }),
    ).toBe(3_000);
  });

  it("已閒置一段時間時只回傳剩餘等待時間", () => {
    expect(
      nextTouchGuardRelockDelayMs({
        nowMs: 2_500,
        lastUserInteractionAtMs: 1_000,
        relockAfterMs: 3_000,
      }),
    ).toBe(1_500);
  });

  it("閒置超過門檻時回傳 0（立即重鎖），不產生負數延遲", () => {
    expect(
      nextTouchGuardRelockDelayMs({
        nowMs: 10_000,
        lastUserInteractionAtMs: 1_000,
        relockAfterMs: 3_000,
      }),
    ).toBe(0);
  });

  it("時間戳或門檻出現 NaN／負值時安全收斂，不回傳 NaN 或 Infinity", () => {
    // nowMs 為 NaN：無法判斷閒置 → 保守視為剛互動（完整等待），setTimeout 不吃 NaN。
    expect(
      nextTouchGuardRelockDelayMs({
        nowMs: Number.NaN,
        lastUserInteractionAtMs: 0,
        relockAfterMs: 3_000,
      }),
    ).toBe(3_000);
    expect(
      nextTouchGuardRelockDelayMs({
        nowMs: 1_000,
        lastUserInteractionAtMs: Number.NaN,
        relockAfterMs: 3_000,
      }),
    ).toBe(3_000);
    expect(
      nextTouchGuardRelockDelayMs({
        nowMs: 1_000,
        lastUserInteractionAtMs: 2_000,
        relockAfterMs: -5,
      }),
    ).toBe(0);
  });

  it("只有偏好開啟且騎乘進行中才允許排定重鎖計時", () => {
    expect(shouldScheduleTouchGuardRelock(true, true)).toBe(true);
    expect(shouldScheduleTouchGuardRelock(true, false)).toBe(false);
    expect(shouldScheduleTouchGuardRelock(false, true)).toBe(false);
    expect(shouldScheduleTouchGuardRelock(false, false)).toBe(false);
  });
});

describe("防誤觸鎖閒置重鎖畫面接線", () => {
  const mapScreenSource = readFileSync(
    resolve(process.cwd(), "app/(tabs)/map.tsx"),
    "utf8",
  );

  it("重鎖排程改用閒置基準的剩餘時間，而非解鎖後固定秒數", () => {
    expect(mapScreenSource).toContain("nextTouchGuardRelockDelayMs({");
    expect(mapScreenSource).toContain(
      "lastUserInteractionAtMs: touchGuardLastInteractionAtRef.current",
    );
  });

  it("記錄互動的 callback 不得依賴畫面鎖定 state（避免上鎖後 effect 重跑立即解鎖）", () => {
    expect(mapScreenSource).toContain(
      "const noteTouchGuardInteraction = useCallback(() => {",
    );
    // noteTouchGuardInteraction 的依賴陣列只允許 scheduleTouchGuardRelock。
    const noteBody = mapScreenSource.slice(
      mapScreenSource.indexOf("const noteTouchGuardInteraction"),
      mapScreenSource.indexOf("const noteTouchGuardInteraction") + 600,
    );
    const depsMatch = noteBody.match(
      /\}, \[([^\]]*)\]\);/,
    );
    expect(depsMatch).not.toBeNull();
    expect(depsMatch?.[1]?.trim()).toBe("scheduleTouchGuardRelock");
  });

  it("使用者觸控（根容器）與地圖拖曳都會重置閒置計時", () => {
    expect(
      /onTouchStart=\{\(\) => \{\s*powerSavingManagerRef\.current\.onUserInteraction\(\);\s*noteTouchGuardInteraction\(\);/.test(
        mapScreenSource,
      ),
    ).toBe(true);
    expect(mapScreenSource).toContain("const handleMapPanDrag = useCallback");
    expect(mapScreenSource).toContain("onPanDrag={handleMapPanDrag}");
  });

  it("長按解鎖視為一次互動，不再直接排固定秒數重鎖", () => {
    const unlockBody = mapScreenSource.slice(
      mapScreenSource.indexOf("const completeTouchGuardUnlock"),
      mapScreenSource.indexOf("const completeTouchGuardUnlock") + 1_400,
    );
    expect(unlockBody).toContain("noteTouchGuardInteraction();");
    expect(unlockBody).not.toContain("scheduleTouchGuardRelock();");
  });

  it("初次上鎖同樣走閒置基準：不再以固定 setTimeout 直接排初次鎖定", () => {
    expect(mapScreenSource).not.toContain(
      "touchGuardInitialLockTimerRef.current = setTimeout",
    );
    // 開始騎乘的 effect 會以 noteTouchGuardInteraction 作為初次閒置起點；
    // 以 initial-lock ref 的清除區塊作為錨點，避免同名判斷出現在其他 effect。
    const initialEffectAnchor = mapScreenSource.indexOf(
      "if (touchGuardInitialLockTimerRef.current) {",
    );
    expect(initialEffectAnchor).toBeGreaterThan(-1);
    const initialEffectBody = mapScreenSource.slice(
      initialEffectAnchor,
      initialEffectAnchor + 700,
    );
    expect(initialEffectBody).toContain("noteTouchGuardInteraction();");
    expect(initialEffectBody).not.toContain("setTimeout(");
  });
});
