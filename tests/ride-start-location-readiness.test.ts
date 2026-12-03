import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(process.cwd(), "app/(tabs)/map.tsx"), "utf8");
const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8");

describe("ride start location readiness", () => {
  it("does not create a ride when device location services are disabled", () => {
    expect(source).toContain("Location.hasServicesEnabledAsync()");
    expect(source).toContain("定位服務未開啟");
    expect(source).toContain("請先在手機系統設定開啟定位服務，再開始騎乘紀錄。");
  });

  it("requests foreground location before starting and clearly reports a denial", () => {
    expect(source).toContain("Location.getForegroundPermissionsAsync()");
    expect(source).toContain("Location.requestForegroundPermissionsAsync()");
    expect(source).toContain("開始騎乘需要精確定位權限");
  });

  it("keeps the foreground ride usable and requests background tracking only after a disclosure decision", () => {
    expect(source).toContain("await requestBackgroundLocationDisclosure()");
    expect(source).toContain("const backgroundTrackingStarted =");
    expect(source).toContain("backgroundLocationDisclosureAcceptedRef.current &&");
    expect(source).toContain("await startBackgroundLocationTracking");
    expect(source).toContain("背景騎乘未啟用");
    expect(source).toContain("允許背景定位與電池不受限制");
  });
});

describe("R76：按下開始後不得有紀錄空窗期", () => {
  it("GPS watch 不因騎乘開始／導航狀態變更而拆除重建（回呼以 ref 讀取）", () => {
    // 根因：`mapRideActive` 在 watch effect 的依賴陣列中，每次按下開始都會拆除已暖機的
    // watch 再重建；新 watch 的第一筆回呼要等定位提供者再次交付（暖 GPS 約 3–10 秒），
    // 這段期間完全沒有紀錄＝「開始後空窗期」。GPX 導航的延遲 `setIsNavigating(true)`
    // 與路線載入（`gpxRoute`）同理。
    expect(gpsHandlerSource).toContain(
      "shouldTrackRideLocation(mapRideActive, isAppForeground)",
    );
    // R78：決策改經 evaluateTrackPointWithStartConfirmation（起點確認），
    // 再以 trackPointDecision 進入既有接受／拒絕路徑。
    expect(gpsHandlerSource).toContain(
      "evaluateTrackPointWithStartConfirmation({",
    );
    // The return value is used directly as trackPointDecision
    expect(gpsHandlerSource).toContain(
      "const trackPointDecision = mapRideActive",
    );
    expect(gpsHandlerSource).toContain(
      "if (mapRideActive && !trackPointDecision.decision.accepted)",
    );
    expect(gpsHandlerSource).toContain("refs.isNavigatingRef.current && refs.gpxRouteRef.current");

    // 依賴陣列不得再包含這三個「開始流程會翻轉」的值。
    const depsCommentIndex = gpsHandlerSource.indexOf("刻意不在依賴中");
    expect(depsCommentIndex).toBeGreaterThan(-1);
    const depsEnd = gpsHandlerSource.indexOf("]);", depsCommentIndex);
    const depsBody = gpsHandlerSource.slice(depsCommentIndex, depsEnd);
    expect(depsBody).not.toContain("mapRideActive,");
    expect(depsBody).not.toContain("isNavigating,");
    expect(depsBody).not.toContain("gpxRoute,");
    expect(depsBody).toContain("rideLocationTrackingMode,");
  });

  it("錨點與去重時間戳在同步階段重置（早於 START dispatch，不得留在延遲初始化）", () => {
    // watch 沿用後，第一筆樣本可能在延遲初始化前抵達；若錨點重置留在延遲區塊，
    // 快速重新開始且距離遠時，首點會被上一趟的最後一點以 impossible-speed 錯誤拒絕。
    const syncStart = source.indexOf(
      "const rideStartSequence = rideStartSequenceRef.current;",
    );
    const dispatchStart = source.indexOf(
      'dispatch({ type: "START", hydrationThresholdMl })',
    );
    expect(syncStart).toBeGreaterThan(-1);
    expect(dispatchStart).toBeGreaterThan(syncStart);
    const syncBody = source.slice(syncStart, dispatchStart);
    expect(syncBody).toContain("lastLocationRef.current = null;");
    expect(syncBody).toContain("lastAcceptedTrackPointRef.current = null;");
    expect(syncBody).toContain("lastBgSyncTsRef.current = 0;");
    // R78：起點確認的暫存候選也必須在同步階段重置。
    expect(syncBody).toContain("pendingStartTrackPointRef.current = null;");
    // 同步寫入騎乘狀態 ref，讓第一筆樣本立即以騎乘中處理。
    expect(source).toContain("mapRideActiveRef.current = true;");

    // 延遲初始化不得再重置（會覆寫已開始的紀錄錨點）。
    const deferredStart = source.indexOf(
      "pendingRideStartInitializationRef.current = async () => {",
    );
    const deferredEnd = source.indexOf(
      'console.timeEnd("StartRide_Deferred_Sync")',
      deferredStart,
    );
    const deferredBody = source.slice(deferredStart, deferredEnd);
    expect(deferredBody).not.toContain("lastAcceptedTrackPointRef.current = null;");
  });

  it("結束騎乘不拆除前景 watch（地圖仍需要目前位置，重建只會製造空窗）", () => {
    const stopStart = source.indexOf("const finalizeStopRide = useCallback");
    const stopEnd = source.indexOf(
      "clearBackgroundTrailCatchUp(); // 結束騎乘後不得再補抓背景軌跡",
      stopStart,
    );
    expect(stopStart).toBeGreaterThan(-1);
    expect(stopEnd).toBeGreaterThan(stopStart);
    const stopBody = source.slice(stopStart, stopEnd);
    expect(stopBody).not.toContain("locationSubRef.current?.remove();");
    expect(stopBody).toContain("mapRideActiveRef.current = false;");
  });
});
