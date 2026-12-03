/**
 * R41 計時器清理與靜默失敗守衛（C1～C6／B3）。
 *
 * 以原始碼契約掃描確認：
 * - `map.tsx` 卸載時清除天氣輪詢、BG-4 重試、防誤觸鎖 4 個計時器與自訂補給計時器
 * - 天氣輪詢與 BG-4 重試都以 `screenMountedRef` 擋掉卸載後的回寫
 * - `leaflet-map.tsx` 的 `handleMessage` 以 useCallback 穩定身分
 * - 會造成功能靜默失效的 `catch {}` 已改走 `reportRecoverableIssue`
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const mapSource = readFileSync(
  resolve(process.cwd(), "app/(tabs)/map.tsx"),
  "utf8",
).replace(/\r\n/g, "\n");
const leafletSource = readFileSync(
  resolve(process.cwd(), "components/leaflet-map.tsx"),
  "utf8",
).replace(/\r\n/g, "\n");
const feedbackSource = readFileSync(
  resolve(process.cwd(), "lib/feedback-service.ts"),
  "utf8",
).replace(/\r\n/g, "\n");
const backgroundStateSource = readFileSync(
  resolve(process.cwd(), "lib/background-state.ts"),
  "utf8",
).replace(/\r\n/g, "\n");

describe("map.tsx 卸載清理", () => {
  it("天氣輪詢與 BG-4 重試都受 screenMountedRef 保護", () => {
    expect(mapSource).toContain("const screenMountedRef = useRef(true);");
    expect(mapSource).toContain("screenMountedRef.current = false;");
    expect(mapSource).toContain("if (!screenMountedRef.current) return;");
    expect(mapSource).toContain("const backgroundTrackingRetryTimerRef = useRef<ReturnType<");
  });

  it("BG-4 的 8 秒重試計時器存進 ref 並在卸載時清除", () => {
    expect(mapSource).toContain("backgroundTrackingRetryTimerRef.current = setTimeout(() => {");
    expect(mapSource).toContain("if (backgroundTrackingRetryTimerRef.current)\n        clearTimeout(backgroundTrackingRetryTimerRef.current);");
  });

  it("防誤觸鎖的 4 個計時器全部納入卸載清理", () => {
    expect(mapSource).toContain("if (touchGuardHoldTimerRef.current)\n        clearInterval(touchGuardHoldTimerRef.current);");
    expect(mapSource).toContain("if (touchGuardHoldSafetyTimerRef.current)\n        clearTimeout(touchGuardHoldSafetyTimerRef.current);");
    expect(mapSource).toContain("if (touchGuardInitialLockTimerRef.current)\n        clearTimeout(touchGuardInitialLockTimerRef.current);");
    expect(mapSource).toContain("if (touchGuardRelockTimerRef.current)\n        clearTimeout(touchGuardRelockTimerRef.current);");
  });

  it("自訂補給品的重複提醒與自動關閉計時器在卸載時清除", () => {
    expect(mapSource).toContain("Object.values(supplyItemsTrackerRef.current).forEach((tracker) => {");
    expect(mapSource).toContain("if (tracker.dismissTimeoutId) clearTimeout(tracker.dismissTimeoutId);");
    expect(mapSource).toContain("if (tracker.repeatIntervalId) clearInterval(tracker.repeatIntervalId);");
  });
});

describe("leaflet-map.tsx 事件處理身分", () => {
  it("handleMessage 以 useCallback 包住並列出完整依賴", () => {
    expect(leafletSource).toContain(
      "const handleMessage = useCallback((event: { nativeEvent: { data: string } }) => {",
    );
    expect(leafletSource).toContain(
      "      onPoiMarkerPress,\n      onUserInteraction,\n    ]);",
    );
  });
});

describe("靜默失敗改為可診斷", () => {
  it("feedback-service 的關鍵通知路徑都有回報", () => {
    expect(feedbackSource).toContain('reportRecoverableIssue("[Feedback] 建立通知頻道失敗", error);');
    expect(feedbackSource).toContain('reportRecoverableIssue("[Feedback] 顯示補給通知失敗", error);');
    expect(feedbackSource).toContain('reportRecoverableIssue("[Feedback] 重建多語系補給通知失敗", error);');
    expect(feedbackSource).toContain('reportRecoverableIssue("[Feedback] 顯示騎乘常駐通知失敗", error);');
  });

  it("background-location 的背景狀態同步失敗都有回報", () => {
    expect(backgroundStateSource).toContain('reportRecoverableIssue("[BackgroundLocation] 背景補給狀態寫入失敗", error);');
    expect(backgroundStateSource).toContain('reportRecoverableIssue("[BackgroundLocation] 重設背景補給提醒失敗", error);');
    expect(backgroundStateSource).toContain('reportRecoverableIssue("[BackgroundLocation] 同步背景智慧通道失敗", error);');
    expect(backgroundStateSource).toContain('reportRecoverableIssue("[BackgroundLocation] 同步自動計圈設定失敗", error);');
    expect(backgroundStateSource).toContain('reportRecoverableIssue("[BackgroundLocation] 背景騎乘檢查點交接失敗", error);');
    expect(backgroundStateSource).toContain('reportRecoverableIssue("[BackgroundLocation] 同步背景個人設定失敗", error);');
    expect(backgroundStateSource).toContain('reportRecoverableIssue("[BackgroundLocation] 同步背景環境摘要失敗", error);');
    expect(backgroundStateSource).toContain('reportRecoverableIssue("[BackgroundLocation] 停止背景狀態失敗", error);');
  });
});
