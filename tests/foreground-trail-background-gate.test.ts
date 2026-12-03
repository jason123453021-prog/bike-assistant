import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8");

const source = readFileSync(resolve(process.cwd(), "app/(tabs)/map.tsx"), "utf8");

describe("R79：鎖屏期間前景軌跡寫入閘門", () => {
  it("前景 GPS 回呼在背景期間（或補抓未完成）不寫入軌跡，只更新看門狗基準", () => {
    // 根因：前景 watch 在背景被 Android 節流成稀疏樣本（數分鐘一筆），寫入後
    // 每筆間隔 ≥75 秒被品質閘門強制分段＝斷點，且讓補抓的密集背景點被去重丟棄。
    expect(source).toContain("const foregroundTrailHoldRef = useRef(false);");
    // GPS 回呼在 lib/use-gps-handler.ts，使用 props 解構的 mapRideActive
    expect(gpsHandlerSource).toContain(
      "mapRideActive &&",
    );
    expect(gpsHandlerSource).toContain(
      "refs.backgroundLocationDisclosureAcceptedRef.current",
    );
    expect(gpsHandlerSource).toContain(
      "(!refs.isAppForegroundRef.current || refs.foregroundTrailHoldRef.current)",
    );
    // 閘門路徑必須更新看門狗基準，否則「缺樣本自動暫停」會誤判定位中斷。
    const gateStart = gpsHandlerSource.indexOf(
      "(!refs.isAppForegroundRef.current || refs.foregroundTrailHoldRef.current)",
    );
    const gateBody = gpsHandlerSource.slice(gateStart, gateStart + 600);
    expect(gateBody).toContain("refs.lastForegroundLocationSampleAtRef.current = Date.now();");
    expect(gateBody).toContain(
      "refs.receivedForegroundSampleSinceRideStartRef.current = true;",
    );
  });

  it("App 進入背景時設下閘門，由背景任務接管紀錄", () => {
    const backgroundBranchStart = source.indexOf(
      'nextState.match(/inactive|background/)',
    );
    expect(backgroundBranchStart).toBeGreaterThan(-1);
    const backgroundBranch = source.slice(
      backgroundBranchStart,
      backgroundBranchStart + 900,
    );
    expect(backgroundBranch).toContain("foregroundTrailHoldRef.current = true;");
  });

  it("背景軌跡補抓完成（或失敗）後在 finally 解除閘門", () => {
    const drainStart = source.indexOf(
      "const drainBackgroundTrackPoints = useCallback",
    );
    const drainEnd = source.indexOf(
      "const scheduleBackgroundTrailCatchUp = useCallback",
    );
    expect(drainStart).toBeGreaterThan(-1);
    expect(drainEnd).toBeGreaterThan(drainStart);
    const drainBody = source.slice(drainStart, drainEnd);
    const finallyStart = drainBody.indexOf("} finally {");
    const finallyBody = drainBody.slice(finallyStart);
    expect(finallyBody).toContain("foregroundTrailHoldRef.current = false;");
  });

  it("開始騎乘的同步段與結束騎乘都重置閘門（不得殘留上一趟的背景狀態）", () => {
    const syncStart = source.indexOf(
      "const rideStartSequence = rideStartSequenceRef.current;",
    );
    const dispatchStart = source.indexOf(
      'dispatch({ type: "START", hydrationThresholdMl })',
    );
    expect(syncStart).toBeGreaterThan(-1);
    expect(dispatchStart).toBeGreaterThan(syncStart);
    const syncBody = source.slice(syncStart, dispatchStart);
    expect(syncBody).toContain("foregroundTrailHoldRef.current = false;");

    const stopStart = source.indexOf("const finalizeStopRide = useCallback");
    const stopEnd = source.indexOf(
      "clearBackgroundTrailCatchUp(); // 結束騎乘後不得再補抓背景軌跡",
      stopStart,
    );
    expect(stopStart).toBeGreaterThan(-1);
    expect(stopEnd).toBeGreaterThan(stopStart);
    const stopBody = source.slice(stopStart, stopEnd);
    expect(stopBody).toContain("foregroundTrailHoldRef.current = false;");
  });
});
