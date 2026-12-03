import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8").replace(/\s+/g, " ");

const backgroundSource = source("lib/background-location.ts");
const mapSource = source("app/(tabs)/map.tsx");
const maintenanceSource = source("lib/use-background-tracking-maintenance.ts");

/** 取出指定函式主體（以原始碼片段界定，避免相依行數）。 */
const sliceBetween = (text: string, startMarker: string, endMarker: string) => {
  const start = text.indexOf(startMarker);
  expect(start).toBeGreaterThan(-1);
  const end = text.indexOf(endMarker, start);
  expect(end).toBeGreaterThan(start);
  return text.slice(start, end);
};

describe("背景定位同意閘門與 Android 14 BAL 防護（R35）", () => {
  it("同意狀態由 lib 模組持有，並提供可同步的讀寫介面", () => {
    expect(backgroundSource).toContain(
      "let backgroundLocationConsentAccepted = false;",
    );
    expect(backgroundSource).toContain(
      "export function setBackgroundLocationConsentAccepted(",
    );
    expect(backgroundSource).toContain(
      "export function isBackgroundLocationConsentAccepted(",
    );
  });

  it("尚未同意前不得啟動背景追蹤，也不得向系統請求定位權限", () => {
    const startIdx = backgroundSource.indexOf(
      "startBackgroundLocationTrackingInternal(",
    );
    const guardIdx = backgroundSource.indexOf(
      "if (!backgroundLocationConsentAccepted)",
      startIdx,
    );
    const foregroundIdx = backgroundSource.indexOf(
      "Location.requestForegroundPermissionsAsync()",
      startIdx,
    );
    const backgroundIdx = backgroundSource.indexOf(
      "Location.requestBackgroundPermissionsAsync()",
      startIdx,
    );
    expect(guardIdx).toBeGreaterThan(startIdx);
    // 同意檢查必須早於任何 request 權限呼叫，否則未同意時仍會彈出系統權限視窗。
    expect(guardIdx).toBeLessThan(foregroundIdx);
    expect(guardIdx).toBeLessThan(backgroundIdx);
  });

  it("非手勢路徑的模式切換只讀取權限，不再自行彈出權限視窗", () => {
    const body = sliceBetween(
      backgroundSource,
      "export async function setBackgroundLocationTrackingMode(",
      "export async function stopBackgroundLocationTracking(",
    );
    expect(body).toContain("Location.getForegroundPermissionsAsync()");
    expect(body).toContain("if (!backgroundLocationConsentAccepted) return false;");
    expect(body).not.toContain("requestForegroundPermissionsAsync");
    expect(body).not.toContain("requestBackgroundPermissionsAsync");
  });

  it("啟動前景服務前先確認 App 位於前景（Android 14 BAL）", () => {
    expect(backgroundSource).toContain(
      "function canStartForegroundService(): boolean",
    );
    expect(backgroundSource).toContain('return AppState.currentState === "active";');
    const ensureBody = sliceBetween(
      backgroundSource,
      "export async function ensureBackgroundLocationTracking(",
      "保持既有 boolean 介面",
    );
    expect(ensureBody).toContain("if (!canStartForegroundService()) return false;");
    const modeBody = sliceBetween(
      backgroundSource,
      "export async function setBackgroundLocationTrackingMode(",
      "export async function stopBackgroundLocationTracking(",
    );
    expect(modeBody).toContain("if (!canStartForegroundService()) return false;");
  });

  it("揭露流程的同意與拒絕都會同步到 lib 閘門", () => {
    expect(mapSource).toContain("setBackgroundLocationConsentAccepted(true)");
    expect(mapSource).toContain("setBackgroundLocationConsentAccepted(false)");
    // 已有同意紀錄時（例如崩潰恢復後重新進入畫面）也要同步，否則自我修復會被 lib 拒絕。
    const persistedIdx = mapSource.indexOf("崩潰恢復或重新進入畫面時");
    const syncIdx = mapSource.indexOf(
      "setBackgroundLocationConsentAccepted(true)",
      persistedIdx,
    );
    expect(persistedIdx).toBeGreaterThan(-1);
    expect(syncIdx).toBeGreaterThan(persistedIdx);
  });

  it("回到前景的自我修復以同意閘門為前提", () => {
    const resumeIdx = mapSource.indexOf("回到前景時確保背景定位任務仍在執行");
    const gateIdx = mapSource.indexOf(
      "backgroundLocationDisclosureAcceptedRef.current",
      resumeIdx,
    );
    const ensureIdx = mapSource.indexOf(
      "void ensureBackgroundLocationTracking(",
      resumeIdx,
    );
    expect(gateIdx).toBeGreaterThan(resumeIdx);
    expect(ensureIdx).toBeGreaterThan(gateIdx);
  });

  it("GPS 精度切換與低電量降級只做模式切換，不再走會彈權限的啟動路徑", () => {
    // R109：這兩個效果已抽離至 lib/use-background-tracking-maintenance.ts。
    const accuracyBody = sliceBetween(
      maintenanceSource,
      "GPS 精度即時切換",
      "背景追蹤自我修復（騎乘中前景每 90 秒確認任務仍在執行）",
    );
    expect(accuracyBody).toContain(
      'setBackgroundLocationTrackingMode(currentAccuracy, "full")',
    );
    expect(accuracyBody).not.toContain("startBackgroundLocationTracking(");

    // 電量降級區塊位於 Hook 檔尾，直接以全文斷言（標記皆唯一）。
    expect(maintenanceSource).toContain("電量低自動降級 GPS 精度");
    expect(maintenanceSource).toContain(
      'setBackgroundLocationTrackingMode("power_saving", "full")',
    );
    expect(maintenanceSource).toContain(
      'setBackgroundLocationTrackingMode(userAccuracy, "full")',
    );
    expect(maintenanceSource).not.toContain("startBackgroundLocationTracking(");
  });

  it("正式開始騎乘仍由使用者手勢驅動，並保留結構化啟動結果", () => {
    const deferredIdx = mapSource.indexOf("StartRide_Deferred_BackgroundTracking");
    const gateIdx = mapSource.indexOf(
      "backgroundLocationDisclosureAcceptedRef.current",
      deferredIdx,
    );
    const callIdx = mapSource.indexOf(
      "await startBackgroundLocationTrackingWithDiagnostics(",
      deferredIdx,
    );
    expect(gateIdx).toBeGreaterThan(deferredIdx);
    expect(callIdx).toBeGreaterThan(gateIdx);
    expect(mapSource).toContain("? await startBackgroundLocationTrackingWithDiagnostics(");
  });
});
