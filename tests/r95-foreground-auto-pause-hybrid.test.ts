import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8");

const projectRoot = resolve(__dirname, "..");
const mapSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/map.tsx"),
  "utf8",
);
const backgroundSource = readFileSync(
  resolve(projectRoot, "lib/background-location.ts"),
  "utf8",
);
const settingsContextSource = readFileSync(
  resolve(projectRoot, "lib/settings-context.tsx"),
  "utf8",
);
const settingsPageSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/settings.tsx"),
  "utf8",
);

describe("R95：前景自動暫停／背景連續記錄混合契約", () => {
  it("前景自動暫停已還原：低速累積達門檻 dispatch PAUSE automatic", () => {
    expect(gpsHandlerSource).toContain('dispatch({ type: "PAUSE", source: "automatic" })');
    expect(gpsHandlerSource).toContain("refs.lowSpeedCountRef.current >= autoPausePolicy.stillForSeconds");
    expect(gpsHandlerSource).toContain("resolveAutoPauseResumeThresholdKmh(");
  });

  it("暫停與恢復一律以前景閘門——App 在背景時前景 GPS 樣本不得觸發", () => {
    // R92 的背景中斷根因：背景稀疏樣本誤觸自動暫停。R95 以 isAppForegroundRef 閘門防復發。
    expect(gpsHandlerSource).toContain(
      'refs.isAppForegroundRef.current && currentState.status === "active"',
    );
    expect(gpsHandlerSource).toMatch(
      /refs\.isAppForegroundRef\.current &&\s+currentState\.status === "paused"/,
    );
    // 看門狗經 shouldRunMissingSampleWatchdog 內建前景閘門（effect 留在畫面層）。
    expect(mapSource).toContain("isAppForeground: isAppForegroundRef.current,");
  });


  it("背景任務維持 R92：不自動暫停——時間永遠累積", () => {
    expect(backgroundSource).not.toContain("advanceBackgroundAutoPause");
    expect(backgroundSource).toMatch(
      /state\.movingTimeSec\s*=\s*\(state\.movingTimeSec\s*\?\?\s*0\)\s*\+\s*statisticsIntervalSec/,
    );
  });


  it("背景→前景接軌保留：automatic 暫停且背景有移動時先 RESUME", () => {
    expect(mapSource).toContain('currentRide.pauseSource === "automatic"');
    expect(mapSource).toContain("hasMovingBackgroundActivity(merge.accepted)");
  });


  it("設定：idleAutoPauseEnabled 開關還原（前景自動暫停總閘門）", () => {
    expect(settingsContextSource).toContain("idleAutoPauseEnabled: boolean;");
    expect(settingsContextSource).toContain("idleAutoPauseEnabled: true,");
    expect(settingsPageSource).toContain("updateSettings({ idleAutoPauseEnabled: enabled })");
    expect(gpsHandlerSource).toContain("settings.idleAutoPauseEnabled");
  });

  it("idle_monitor 省電監測不還原：map 不得引用 IDLE_MONITOR 常數", () => {
    expect(mapSource).not.toContain("IDLE_MONITOR_SAMPLE_INTERVAL_MS");
    expect(mapSource).not.toContain("IDLE_MONITOR_DISTANCE_INTERVAL_M");
    expect(mapSource).not.toContain("idleAutoPauseSeconds");
  });
});
