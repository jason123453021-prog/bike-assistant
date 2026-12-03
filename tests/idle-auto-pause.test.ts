import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  IDLE_MONITOR_DISTANCE_INTERVAL_M,
  IDLE_MONITOR_SAMPLE_INTERVAL_MS,
  RIDE_START_GPS_GRACE_SEC,
  shouldAutoPauseOnMissingSamples,
  shouldEnterIdleMonitor,
  shouldResumeFromIdleMonitor,
} from "../lib/idle-auto-pause";

const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8");
const mapSource = readFileSync(resolve(process.cwd(), "app/(tabs)/map.tsx"), "utf8");

describe("idle auto-pause power saving", () => {
  const config = { enabled: true, idleTimeoutSeconds: 120 };

  it("only changes to low-power monitoring after the configured paused duration", () => {
    expect(shouldEnterIdleMonitor(config, true, 1_000, 120_999)).toBe(false);

    expect(shouldEnterIdleMonitor(config, true, 1_000, 121_000)).toBe(true);
    expect(shouldEnterIdleMonitor(config, false, 1_000, 200_000)).toBe(false);
  });



  it("does not enter low-power monitoring while the feature is disabled", () => {
    expect(shouldEnterIdleMonitor({ enabled: false, idleTimeoutSeconds: 60 }, true, 0, 100_000)).toBe(false);
  });



  it("automatically resumes full tracking from speed or confirmed movement", () => {
    expect(shouldResumeFromIdleMonitor(3, 0)).toBe(true);
    expect(shouldResumeFromIdleMonitor(0, 18)).toBe(true);
    expect(shouldResumeFromIdleMonitor(1.5, 8)).toBe(false);
  });



  it("keeps the low-power sampling window short enough to resume promptly", () => {
    expect(IDLE_MONITOR_SAMPLE_INTERVAL_MS).toBeLessThanOrEqual(20_000);
    expect(IDLE_MONITOR_DISTANCE_INTERVAL_M).toBe(18);
    expect(gpsHandlerSource).toContain("IDLE_MONITOR_SAMPLE_INTERVAL_MS");
    expect(gpsHandlerSource).toContain("IDLE_MONITOR_DISTANCE_INTERVAL_M");
  });


});

describe("看不見定位樣本時的自動暫停", () => {
  const base = {
    rideActive: true,
    autoPauseEnabled: true,
    autoPauseMode: "automatic" as const,
    rideStartedAtMs: 0,
    lastSampleAtMs: 0,
    receivedSampleSinceRideStart: true,
    stillForSeconds: 10,
  };

  it("樣本中斷超過靜止時間才自動暫停", () => {
    expect(shouldAutoPauseOnMissingSamples({ ...base, nowMs: 9_999 })).toBe(false);
    expect(shouldAutoPauseOnMissingSamples({ ...base, nowMs: 10_000 })).toBe(true);
  });


  it("按下開始後的首次定位寬限期內不自動暫停", () => {
    const pending = {
      ...base,
      receivedSampleSinceRideStart: false,
      lastSampleAtMs: 0,
    };
    expect(shouldAutoPauseOnMissingSamples({ ...pending, nowMs: 10_000 })).toBe(false);
    expect(
      shouldAutoPauseOnMissingSamples({
        ...pending,
        nowMs: RIDE_START_GPS_GRACE_SEC * 1_000 - 1,
      }),
    ).toBe(false);
    expect(
      shouldAutoPauseOnMissingSamples({
        ...pending,
        nowMs: RIDE_START_GPS_GRACE_SEC * 1_000,
      }),
    ).toBe(true);
  });



  it("騎乘未進行中、未啟用或建議模式都不會自動暫停", () => {
    expect(shouldAutoPauseOnMissingSamples({ ...base, nowMs: 60_000, rideActive: false })).toBe(false);
    expect(shouldAutoPauseOnMissingSamples({ ...base, nowMs: 60_000, autoPauseEnabled: false })).toBe(false);
    expect(shouldAutoPauseOnMissingSamples({ ...base, nowMs: 60_000, autoPauseMode: "suggest" })).toBe(false);
  });


  it("看門狗以每一筆前景定位回呼為樣本，不受軌跡品質檢核影響", () => {
    expect(gpsHandlerSource).toContain("if (mapRideActive && !trackPointDecision.decision.accepted) {");
    expect(gpsHandlerSource).toContain("refs.receivedForegroundSampleSinceRideStartRef.current = true;");
    // 看門狗 effect 留在畫面層（map.tsx）——它輪詢整體狀態而非單一 GPS 回呼。
    expect(mapSource).toContain("shouldRunMissingSampleWatchdog({");
    expect(mapSource).toContain("isAppForeground: isAppForegroundRef.current");
  });
});
