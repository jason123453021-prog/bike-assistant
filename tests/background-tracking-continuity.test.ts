import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8").replace(/\s+/g, " ");

const backgroundSource = source("lib/background-location.ts");
const mapSource = source("app/(tabs)/map.tsx");
const layoutSource = source("app/_layout.tsx");

/** 背景定位任務本體（`TaskManager.defineTask` 到 `initBackgroundState` 之間）。 */
const taskBody = backgroundSource.slice(
  backgroundSource.indexOf("TaskManager.defineTask("),
  backgroundSource.indexOf("export async function initBackgroundState"),
);

/** `setBackgroundLocationTrackingMode` 函式本體。 */
const modeSwitchBody = backgroundSource.slice(
  backgroundSource.indexOf("export async function setBackgroundLocationTrackingMode"),
  backgroundSource.indexOf("export async function stopBackgroundLocationTracking"),
);

describe("R40：按下開始後背景追蹤必須持續到按下結束騎乘", () => {
  it("背景任務不得在背景 stop／start 前景服務任務", () => {
    // expo-location 原生 startLocationUpdatesAsync 在 App 不在前景時會拋
    // ForegroundServiceStartNotAllowedException；先 stop 再 start 會讓任務永久消失。
    expect(taskBody.length).toBeGreaterThan(0);
    expect(taskBody).not.toContain("Location.stopLocationUpdatesAsync(");
    expect(taskBody).not.toContain("Location.startLocationUpdatesAsync(");
  });

  it("省電監測恢復移動時只標記模式，交由回到前景時重建任務", () => {
    expect(backgroundSource).toContain(
      'import { shouldResumeFromIdleMonitor } from "@/lib/idle-auto-pause"',
    );
    expect(taskBody).toContain(
      "if (!shouldResumeFromIdleMonitor(speedKmh, movementM)) {",
    );
    expect(taskBody).toContain('state.trackingMode = "full";');
    expect(taskBody).toContain("resumedFromIdleMonitor = true;");
    // 恢復點必須另起軌跡分段，避免跨越暫停畫出直線。
    expect(taskBody).toContain(
      "const segmentStart = acceptedSegmentStart || resumedFromIdleMonitor;",
    );
  });

  it("回到前景時以 full 選項重建背景任務，恢復完整取樣率", () => {
    expect(mapSource).toContain('bgState?.trackingMode === "full"');
    expect(mapSource).toContain('rideLocationTrackingMode === "idle_monitor"');
    expect(mapSource).toContain("void setBackgroundLocationTrackingMode(");
    expect(mapSource).toContain('settings.gpsAccuracy || "standard",');
  });

  it("模式切換失敗時以先前模式重建，不留下已停止的任務", () => {
    expect(modeSwitchBody.length).toBeGreaterThan(0);
    expect(modeSwitchBody).toContain("let previousMode: BackgroundTrackingMode");
    expect(modeSwitchBody).toContain("previousMode = state.trackingMode ?? \"full\";");
    expect(modeSwitchBody).toContain("if (started) return true;");
    expect(modeSwitchBody).toContain(
      "locationTaskOptions(previousAccuracy, previousMode)",
    );
    expect(modeSwitchBody).toContain("Tracking mode restore failed");
    expect(modeSwitchBody).toContain("restoredState.trackingMode = previousMode;");
    expect(modeSwitchBody).toContain("return restored.started;");
  });

  it("App 啟動即註冊背景定位任務（行程被系統重啟時仍可執行）", () => {
    expect(layoutSource).toContain('from "@/lib/background-location"');
    expect(layoutSource).toContain("必須在頂層引入以確保 TaskManager 任務被定義");
  });
});
