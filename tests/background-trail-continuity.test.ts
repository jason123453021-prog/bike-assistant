import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  BACKGROUND_TRAIL_CATCH_UP_DELAYS_MS,
  hasMovingBackgroundActivity,
  resolveBackgroundTrailMerge,
  shouldRunMissingSampleWatchdog,
  type BackgroundTrailPoint,
} from "../lib/background-trail-continuity";
import { RIDE_START_GPS_GRACE_SEC } from "../lib/idle-auto-pause";

const mapSource = readFileSync(
  resolve(process.cwd(), "app/(tabs)/map.tsx"),
  "utf8",
);
/** 原始碼守衛統一比對「已壓縮空白」的內容，避免縮排或換行調整造成假失敗。 */
const compactMapSource = mapSource.replace(/\s+/g, " ");
const backgroundSource = readFileSync(
  resolve(process.cwd(), "lib/background-location.ts"),
  "utf8",
).replace(/\s+/g, " ");

function point(
  overrides: Partial<BackgroundTrailPoint> = {},
): BackgroundTrailPoint {
  return { lat: 25, lon: 121, ts: 1_000, accuracy: 5, ...overrides };
}

describe("背景軌跡接軌（R18）", () => {
  it("只補進尚未同步的背景點，依時間排序並推進同步時間戳", () => {
    const merge = resolveBackgroundTrailMerge({
      points: [
        point({ ts: 12_000, lat: 25.0004 }),
        point({ ts: 500, lat: 24.9 }),
        point({ ts: 3_000, lat: 25.0002 }),
        point({ ts: 20_000, lat: 25.4, accuracy: 50 }),
        point({ ts: 2_000 }),
      ],
      lastSyncedTs: 1_500,
      anchor: null,
    });

    expect(merge.accepted.map((accepted) => accepted.timestamp)).toEqual([
      2_000, 3_000, 12_000,
    ]);
    expect(merge.accepted[0]).toMatchObject({
      latitude: 25,
      longitude: 121,
      accuracy: 5,
    });
    // 精度不合格的 20_000 點不會補進軌跡，但仍要推進同步時間戳，避免每次重複處理同一批。
    expect(merge.lastSyncedTs).toBe(20_000);
  });

  it("重複點、瞬間跳點與精度不合格的點都會被品質閘門擋下", () => {
    const merge = resolveBackgroundTrailMerge({
      points: [
        point({ ts: 2_000 }),
        point({ ts: 3_000, lat: 25, lon: 121.00002 }),
        point({ ts: 4_000, lat: 25.9, lon: 121 }),
        point({ ts: 5_000, lat: 25.0003, lon: 121.00002, accuracy: 80 }),
      ],
      lastSyncedTs: 1_500,
      anchor: { latitude: 25, longitude: 121, timestamp: 1_000, accuracy: 5 },
    });

    expect(merge.accepted.map((accepted) => accepted.timestamp)).toEqual([
      3_000,
    ]);
  });

  it("長時間中斷後補上的第一點會標記為新分段，避免畫出跨區直線", () => {
    const merge = resolveBackgroundTrailMerge({
      points: [point({ ts: 1_000 + 75_000, lat: 25.001 })],
      lastSyncedTs: 0,
      anchor: { latitude: 25, longitude: 121, timestamp: 1_000, accuracy: 5 },
    });

    expect(merge.accepted).toHaveLength(1);
    expect(merge.accepted[0].segmentStart).toBe(true);
  });

  it("只有背景實際累計移動時間的批次才被視為有移動", () => {
    expect(
      hasMovingBackgroundActivity([
        { latitude: 25, longitude: 121, timestamp: 1_000 },
        { latitude: 25.001, longitude: 121, timestamp: 4_000, intervalSec: 0 },
      ]),
    ).toBe(false);
    expect(
      hasMovingBackgroundActivity([
        { latitude: 25, longitude: 121, timestamp: 1_000 },
        { latitude: 25.001, longitude: 121, timestamp: 4_000, intervalSec: 3 },
      ]),
    ).toBe(true);
  });

  it("尾端補抓排程足以涵蓋背景任務 5 秒合併寫入週期，且不會拖太久", () => {
    const delays = [...BACKGROUND_TRAIL_CATCH_UP_DELAYS_MS];
    expect(delays.length).toBeGreaterThanOrEqual(2);
    expect(delays).toEqual([...delays].sort((left, right) => left - right));
    expect(delays[0]).toBeGreaterThanOrEqual(1_000);
    expect(Math.max(...delays)).toBeLessThanOrEqual(15_000);
    expect(backgroundSource).toContain("BG_TRACK_FLUSH_INTERVAL_MS = 5_000");
  });

  it("App 不在前景時，缺樣本看門狗不得以前景樣本判定自動暫停", () => {
    const base = {
      rideActive: true,
      autoPauseEnabled: true,
      autoPauseMode: "automatic" as const,
      rideStartedAtMs: 0,
      lastSampleAtMs: 0,
      receivedSampleSinceRideStart: true,
      stillForSeconds: 10,
    };

    // 背景期間樣本由背景任務提供，即使前景回呼全中斷也不得暫停。
    expect(
      shouldRunMissingSampleWatchdog({
        ...base,
        nowMs: 600_000,
        isAppForeground: false,
      }),
    ).toBe(false);
    // 回到前景後仍維持既有語意：樣本中斷超過靜止時間才暫停。
    expect(
      shouldRunMissingSampleWatchdog({
        ...base,
        nowMs: 10_000,
        isAppForeground: true,
      }),
    ).toBe(true);
    expect(
      shouldRunMissingSampleWatchdog({
        ...base,
        nowMs: 9_999,
        isAppForeground: true,
      }),
    ).toBe(false);
    // 按下開始後的首次定位寬限期不分前景背景都成立。
    expect(
      shouldRunMissingSampleWatchdog({
        ...base,
        receivedSampleSinceRideStart: false,
        nowMs: RIDE_START_GPS_GRACE_SEC * 1_000 - 1,
        isAppForeground: true,
      }),
    ).toBe(false);
  });
});

describe("背景軌跡接軌的時候接線（原始碼守衛）", () => {
  it("回到前景改以 drainBackgroundTrackPoints 合併，並排程尾端補抓", () => {
    expect(compactMapSource).toContain(
      "const drainBackgroundTrackPoints = useCallback(async () => {",
    );
    expect(compactMapSource).toContain(
      "await drainBackgroundTrackPoints(); scheduleBackgroundTrailCatchUp();",
    );
    expect(compactMapSource).toContain(
      "clearBackgroundTrailCatchUp(); // 結束騎乘後不得再補抓背景軌跡",
    );
    expect(compactMapSource).toContain(
      "BACKGROUND_TRAIL_CATCH_UP_DELAYS_MS.map(",
    );
    // 合併邏輯已抽離成純函式模組，App 不再直接呼叫 filterTrackPointBatch。
    expect(compactMapSource).not.toContain("filterTrackPointBatch(");
  });

  it("背景有可信移動時先恢復進行中，再套用該批點", () => {
    expect(compactMapSource).toContain(
      'currentRide.pauseSource === "automatic"',
    );
    expect(compactMapSource).toContain(
      "hasMovingBackgroundActivity(merge.accepted)",
    );
    expect(
      compactMapSource.indexOf("hasMovingBackgroundActivity(merge.accepted)"),
    ).toBeLessThan(compactMapSource.indexOf("isBackgroundRecovery: true"));
  });

  it("背景段除了進軌跡與統計，也同步寫入恢復會話", () => {
    expect(compactMapSource).toContain("addTrackPoint( recoverySession,");
    expect(compactMapSource).toContain(
      "if (recoverySession) queueRecoverySnapshot(recoverySession);",
    );
  });

  it("看門狗只在 App 位於前景時生效", () => {
    expect(compactMapSource).toContain("shouldRunMissingSampleWatchdog({");
    expect(compactMapSource).toContain(
      "isAppForeground: isAppForegroundRef.current",
    );
    expect(compactMapSource).toContain(
      'isAppForegroundRef.current = nextState === "active";',
    );
  });

  it("背景任務本身仍是鎖屏期間的紀錄來源", () => {
    expect(backgroundSource).toContain("appendBackgroundTrackBatch(");
    expect(backgroundSource).toContain(
      'if (executionInfo?.appState === "active") return;',
    );
    expect(backgroundSource).toContain(
      "acceptedLocations .filter((point) => !point.isStationary) .map",
    );
  });
});
