import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";


const source = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8").replace(/\s+/g, " ");

const backgroundSource = source("lib/background-location.ts");
const mapSource = source("app/(tabs)/map.tsx");
const maintenanceSource = source("lib/use-background-tracking-maintenance.ts");
const backgroundStateSource = source("lib/background-state.ts");

describe("背景追蹤自我修復", () => {
  it("維持既有失敗分類，並提供對使用者可見的穩定診斷碼", () => {
    // 診斷碼表：四種失敗各自對應 BG-1..BG-4，方便 release 版回報時指出真因。
    expect(backgroundSource).toContain("export const BACKGROUND_TRACKING_FAILURE_CODES");
    const codes = [
      ...backgroundSource.matchAll(
        /"(unsupported-accuracy|foreground-permission-denied|background-permission-denied|start-error)": "(BG-[1-4])"/g,
      ),
    ].map((match) => match[2]);
    expect(codes).toEqual(["BG-1", "BG-2", "BG-3", "BG-4"]);
    for (const failure of [
      "unsupported-accuracy",
      "foreground-permission-denied",
      "background-permission-denied",
      "start-error",
    ]) {
      expect(backgroundSource).toContain(failure);
    }
  });

  it("ensureBackgroundLocationTracking 只在騎乘中且任務未執行時才補啟動", () => {
    const startIdx = backgroundSource.indexOf(
      "export async function ensureBackgroundLocationTracking",
    );
    expect(startIdx).toBeGreaterThan(-1);
    const body = backgroundSource.slice(startIdx, startIdx + 700);
    expect(body).toContain("hasStartedLocationUpdatesAsync");
    expect(body).toContain("if (isTracking) return true");
    expect(body).toContain("if (!state?.isRiding) return false");
    expect(body).toContain("startBackgroundLocationTrackingSingleFlight(");
    expect(body).toContain("gpsAccuracy, false");
  });

  it("前景自我修復不得重複發出權限請求，且啟動流程採 single-flight", () => {
    expect(backgroundSource).toContain(
      "let backgroundTrackingStartInFlight: Promise<BackgroundTrackingStartResult> | null = null;",
    );
    expect(backgroundSource).toContain(
      "if (backgroundTrackingStartInFlight) return backgroundTrackingStartInFlight;",
    );
    expect(backgroundSource).toContain(
      "startBackgroundLocationTrackingSingleFlight(gpsAccuracy, true)",
    );
    expect(backgroundSource).toContain(
      "requestPermissions ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync()",
    );
    expect(backgroundSource).toContain(
      "requestPermissions ? await Location.requestBackgroundPermissionsAsync() : await Location.getBackgroundPermissionsAsync()",
    );
    const ensureIndex = backgroundSource.indexOf(
      "export async function ensureBackgroundLocationTracking",
    );
    const ensureBody = backgroundSource.slice(ensureIndex, ensureIndex + 850);
    expect(ensureBody).toContain("startBackgroundLocationTrackingSingleFlight(");
    expect(ensureBody).toContain("gpsAccuracy, false");
    expect(ensureBody).toContain("權限 Activity 每次開關都回到 active");
  });

  it("回到前景、GPS 精度切換、低電量降級與定期看門狗都會呼叫自我修復", () => {
    // R109：精度切換／90 秒看門狗／電量降級已抽離至 lib/use-background-tracking-maintenance.ts；
    // map.tsx 保留 Hook 接線與「回到前景」的補啟動呼叫。
    expect(mapSource).toContain("useBackgroundTrackingMaintenance({");
    expect(mapSource).toContain(
      "// 回到前景時確保背景定位任務仍在執行；Android 可能在鎖定或省電期間終止前景服務。",
    );
    expect(mapSource).toContain("void ensureBackgroundLocationTracking(");
    expect(maintenanceSource).toContain('void ensureBackgroundLocationTracking("power_saving")');
    expect(maintenanceSource).toContain("void ensureBackgroundLocationTracking(userAccuracy)");
    expect(maintenanceSource).toContain("背景追蹤自我修復（騎乘中前景每 90 秒確認任務仍在執行）");
    expect(maintenanceSource).toContain("}, 90_000);");
  });

  it("背景追蹤停止後不得被自我修復誤啟動", () => {
    // stopBackgroundState 會把 isRiding 設回 false，ensure 據此拒絕補啟動。
    // R132：stopBackgroundState（含 state.isRiding = false）已抽離至 lib/background-state.ts。
    expect(backgroundStateSource).toContain("state.isRiding = false");
  });
});