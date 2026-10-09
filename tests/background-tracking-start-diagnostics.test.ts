import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8").replace(/\s+/g, " ");

const backgroundSource = source("lib/background-location.ts");
const mapSource = source("app/(tabs)/map.tsx");

describe("背景騎乘啟動結果與提示準確性", () => {
  it("提供結構化啟動結果，讓 UI 能區分權限被拒與其他錯誤", () => {
    expect(backgroundSource).toContain("export type BackgroundTrackingStartFailure =");
    expect(backgroundSource).toContain("background-permission-denied");
    expect(backgroundSource).toContain("foreground-permission-denied");
    expect(backgroundSource).toContain("unsupported-accuracy");
    expect(backgroundSource).toContain("start-error");
    expect(backgroundSource).toContain("export async function startBackgroundLocationTrackingWithDiagnostics");
    expect(backgroundSource).toContain("export interface BackgroundTrackingStartResult");
  });

  it("已在追蹤時直接回報成功，不再誤判為未啟用", () => {
    const diagnosticsStart = backgroundSource.indexOf("startBackgroundLocationTrackingWithDiagnostics(");
    const hasStartedIdx = backgroundSource.indexOf("hasStartedLocationUpdatesAsync", diagnosticsStart);
    const foregroundIdx = backgroundSource.indexOf("requestForegroundPermissionsAsync", diagnosticsStart);
    const backgroundIdx = backgroundSource.indexOf("requestBackgroundPermissionsAsync", diagnosticsStart);

    expect(hasStartedIdx).toBeGreaterThan(-1);
    // 必須先確認任務已在執行，才去請求權限，避免 Android 不重複彈窗時被誤判失敗。
    expect(hasStartedIdx).toBeLessThan(foregroundIdx);
    expect(hasStartedIdx).toBeLessThan(backgroundIdx);
    expect(backgroundSource).toContain("if (isTracking) { return { ok: true, alreadyTracking: true, backgroundPermissionGranted:");
  });

  it("未知 GPS 精度不再拋出例外導致啟動失敗", () => {
    expect(backgroundSource).toContain("ACCURACY_CONFIG[gpsAccuracy] ?? ACCURACY_CONFIG.standard");
  });

  it("boolean 介面保留，既有呼叫端不需改動", () => {
    expect(backgroundSource).toContain(
      "return (await startBackgroundLocationTrackingWithDiagnostics(gpsAccuracy)).ok",
    );
  });

  it("只有真的缺少背景定位權限時才引導前往系統設定", () => {
    expect(mapSource).toContain("startBackgroundLocationTrackingWithDiagnostics");
    expect(mapSource).toContain('backgroundTrackingResult?.failure === "background-permission-denied"');
    expect(mapSource).toContain("Linking.openSettings()");
    // 既有提示文字必須保留，維持使用者可見的說明完整。
    expect(mapSource).toContain("背景騎乘未啟用");
    expect(mapSource).toContain("允許背景定位與電池不受限制");
  });

  it("缺少『一律允許』不再直接判定失敗，改為盡力啟動並回報權限狀態", () => {
    const diagnosticsStart = backgroundSource.indexOf(
      "startBackgroundLocationTrackingWithDiagnostics(",
    );
    const backgroundPermissionIdx = backgroundSource.indexOf(
      "const backgroundPermissionGranted =",
      diagnosticsStart,
    );
    expect(backgroundPermissionIdx).toBeGreaterThan(-1);
    // 舊版會在缺少背景權限時直接 return，導致在前景可正常啟動的情境被誤報為未啟用。
    expect(backgroundSource).not.toContain(
      'if (backgroundPermission.status !== "granted")',
    );
    expect(backgroundSource).toContain("backgroundPermissionGranted,");
    expect(backgroundSource).toContain("failure: backgroundPermissionGranted");
  });

  it("啟動失敗會退避重試，且提供自我修復入口與可回報的診斷碼", () => {
    expect(backgroundSource).toContain(
      "BACKGROUND_START_RETRY_BACKOFF_MS = [400, 1_200, 3_000]",
    );
    expect(backgroundSource).toContain("startLocationUpdatesWithRetry");
    expect(backgroundSource).toContain(
      "export async function ensureBackgroundLocationTracking",
    );
    expect(backgroundSource).toContain("BACKGROUND_TRACKING_FAILURE_CODES");
    expect(mapSource).toContain("ensureBackgroundLocationTracking(");
    expect(mapSource).toContain("BACKGROUND_TRACKING_FAILURE_CODES");
  });

  it("成功啟動時不再顯示『背景騎乘未啟用』，失敗時附上診斷碼", () => {
    expect(mapSource).toContain(
      "const backgroundTrackingStarted = backgroundTrackingResult?.ok === true",
    );
    const guardIdx = mapSource.indexOf("!backgroundTrackingStarted");
    const alertIdx = mapSource.indexOf("背景騎乘未啟用");
    expect(guardIdx).toBeGreaterThan(-1);
    expect(guardIdx).toBeLessThan(alertIdx);
    expect(mapSource).toContain("（診斷碼：${failureCode}）");
  });

  it("R39：BG-4 不再顯示任何提示視窗，僅保留靜默自我修復", () => {
    // 需求 1：使用者要求刪除「背景定位啟動中，將自動重試（診斷碼：BG-4）」彈出視窗。
    expect(mapSource).not.toContain("backgroundTrackingNotice");
    expect(mapSource).not.toContain("setBackgroundTrackingNotice(");
    expect(mapSource).not.toContain("styles.backgroundTrackingBanner");
    expect(mapSource).not.toContain("背景定位啟動中");
    // 靜默自我修復仍必須存在（8 秒後補啟動），服務恢復後由既有看門狗維持追蹤。
    expect(mapSource).toContain("void ensureBackgroundLocationTracking(");
    // BG-3（真的缺少系統權限）仍保留可前往系統設定的 Alert 與診斷碼。
    expect(mapSource).toContain("（診斷碼：${failureCode}）");
  });

  it("R37：原生堆疊會寫入 logcat，讓 Record 轉換失敗可被定位", () => {
    expect(backgroundSource).toContain("nativeStackAndroid");
    expect(backgroundSource).toContain("native stack:");
    expect(backgroundSource).toContain(
      "export async function isBackgroundLocationTaskActive",
    );
  });
});
