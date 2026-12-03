import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  MAX_MOVING_GAP_STATISTICS_INTERVAL_SEC,
  MIN_MOVING_GAP_DISTANCE_M,
  MIN_MOVING_GAP_SPEED_KMH,
  resolveMovingGapIntervalSec,
} from "../lib/activity-statistics";
import {
  calculateRouteMovingTime,
  normalizeRideRecord,
} from "../lib/ride-record-normalizer";
import { buildStoredActivityStatistics } from "../lib/ride-detail-helpers";
import type { LocationPoint, RideRecord } from "../lib/ride-context";


const projectRoot = resolve(__dirname, "..");
const readSource = (relativePath: string) =>
  readFileSync(resolve(projectRoot, relativePath), "utf8").replace(/\s+/g, " ");

describe("R85：長區間移動時間判定（對標 Strava moving time 語意）", () => {
  it("位移速度合理的長區間計入移動時間（鎖屏節流場景）", () => {
    // 2 分鐘一筆、位移 500 m → 15 km/h：計入完整 120 秒。
    expect(
      resolveMovingGapIntervalSec({ intervalSec: 120, distanceM: 500 }),
    ).toBe(120);
    // 5 分鐘一筆、位移 1 km → 12 km/h：計入完整 300 秒。
    expect(
      resolveMovingGapIntervalSec({ intervalSec: 300, distanceM: 1_000 }),
    ).toBe(300);
  });


  it("靜止漂移、低速逗留與速度暴衝的長區間不計入", () => {
    // 靜置 5 分鐘、GPS 漂移 10 m → 0.12 km/h：不計。
    expect(
      resolveMovingGapIntervalSec({ intervalSec: 300, distanceM: 10 }),
    ).toBe(0);
    // 位移不足最小門檻：不計。
    expect(
      resolveMovingGapIntervalSec({
        intervalSec: 300,
        distanceM: MIN_MOVING_GAP_DISTANCE_M - 1,
      }),
    ).toBe(0);
    // 平均速度低於門檻（25 m / 1800 s ≈ 0.05 km/h）：不計。
    expect(
      resolveMovingGapIntervalSec({
        intervalSec: 1_800,
        distanceM: MIN_MOVING_GAP_DISTANCE_M,
      }),
    ).toBe(0);
    // 定位跳點（60 秒跳 3 km → 180 km/h）：不計。
    expect(
      resolveMovingGapIntervalSec({ intervalSec: 60, distanceM: 3_000 }),
    ).toBe(0);
  });

  it("單一長區間有絕對上限，且 30 秒內的連續區間交由既有邏輯處理", () => {
    expect(
      resolveMovingGapIntervalSec({ intervalSec: 7_200, distanceM: 30_000 }),
    ).toBe(MAX_MOVING_GAP_STATISTICS_INTERVAL_SEC);
    // 短區間一律回 0（由 resolveStatisticsIntervalSec 與品質閘門負責）。
    expect(resolveMovingGapIntervalSec({ intervalSec: 30, distanceM: 500 })).toBe(0);
    expect(resolveMovingGapIntervalSec({ intervalSec: 10, distanceM: 500 })).toBe(0);
    expect(MIN_MOVING_GAP_SPEED_KMH).toBe(2);
  });


  it("稀疏軌跡（5 分鐘一點）可重建出完整移動時間，靜止段不計", () => {
    // 88 個點、每 300 秒一點、每段 1,000 m（12 km/h）→ 87 段全計 = 26,100 秒。
    const sparseRoute: LocationPoint[] = Array.from(
      { length: 88 },
      (_, index) => ({
        latitude: 25 + index * 0.009,
        longitude: 121,
        altitude: 10,
        speed: 12 / 3.6,
        timestamp: 1_000 + index * 300_000,
      }),
    );
    expect(calculateRouteMovingTime(sparseRoute)).toBe(26_100);

    // 尾段靜止漂移（300 秒只移約 5 m）不得計入時間。
    const withStationaryTail: LocationPoint[] = [
      ...sparseRoute,
      {
        latitude: 25 + 87 * 0.009,
        longitude: 121.000_05,
        altitude: 10,
        speed: 0,
        timestamp: 1_000 + 88 * 300_000,
      },
    ];
    expect(calculateRouteMovingTime(withStationaryTail)).toBe(26_100);
  });

  it("declared moving time 塌縮的歷史紀錄以軌跡重建修復（均速不再暴衝）", () => {
    // 重現使用者案例：7 小時騎乘、移動時間只剩 55 秒、距離由軌跡重建。
    const sparseRoute: LocationPoint[] = Array.from(
      { length: 88 },
      (_, index) => ({
        latitude: 25 + index * 0.009,
        longitude: 121,
        altitude: 10,
        speed: 12 / 3.6,
        timestamp: 1_000 + index * 300_000,
      }),
    );
    const record = normalizeRideRecord({
      id: "collapsed",
      date: "2026-10-12T00:00:00.000Z",
      name: "塌縮紀錄",
      duration: 55,
      movingTime: 55,
      totalPausedSec: 0,
      distance: 87_000,
      avgSpeed: 5_695, // 舊版算出的暴衝均速
      maxSpeed: 40,
      totalAscent: 300,
      calories: 2_000,
      avgPower: 90,
      maxPower: 400,
      powerSource: "estimated",
      powerHistory: [],
      route: sparseRoute,
      totalSweatMl: 1_000,
      refillCount: 0,
      calculationProfile: {
        riderWeightKg: 70,
        bikeWeightKg: 10,
        ftpW: 250,
      },
    });
    expect(record).not.toBeNull();
    // 移動時間以軌跡重建（26,100 秒 ≈ 7.25 小時），不再是 55 秒。
    expect(record?.movingTime).toBe(26_100);
    // 均速回歸合理值（12 km/h），且被夾在 120 km/h 上限內。
    expect(record?.avgSpeed).toBeCloseTo(12, 0);
    expect(record?.avgSpeed).toBeLessThanOrEqual(120);
  });

  it("buildStoredActivityStatistics 不再以塌縮移動時間當功率分母（26,672W 暴衝修正）", () => {
    // 重現使用者案例：totalWorkKj 是全程功率積分（1,467 kJ），
    // movingTime 卻塌縮成 55 秒；顯示的平均功率必須等於紀錄值（108W）。
    const record = {
      id: "r85",
      name: "暴衝紀錄",
      date: "2026-10-12T00:00:00.000Z",
      distance: 119_530,
      duration: 55,
      movingTime: 55,
      totalPausedSec: 0,
      totalAscent: 1_648,
      avgSpeed: 7_823.7,
      maxSpeed: 60,
      avgPower: 108,
      maxPower: 620,
      calories: 3_687,
      powerSource: "estimated",
      totalWorkKj: 1_467,
    } as unknown as RideRecord;
    const stats = buildStoredActivityStatistics(record);
    expect(stats.movingTimeSec).toBe(55);
    expect(stats.averagePowerW).toBe(108);
    expect(stats.totalWorkKj).toBeCloseTo(1_467, 5);
  });
});

describe("R85：長區間判定的原始碼接線守衛", () => {
  it("前景 GPS 統計以 gap 判定放寬長區間", () => {
    const hookSource = readSource("lib/use-gps-handler.ts");
    expect(hookSource).toContain("resolveMovingGapIntervalSec({");
    expect(hookSource).toContain(
      "const statisticsIntervalSec = contiguousIntervalSec > 0 ? contiguousIntervalSec : gapIntervalSec;",
    );
  });

  it("背景任務統計同樣以 gap 判定放寬長區間", () => {
    const backgroundSource = readSource("lib/background-location.ts");
    expect(backgroundSource).toContain("resolveMovingGapIntervalSec({");
    expect(backgroundSource).toContain(
      "const rawStatisticsIntervalSec = contiguousStatisticsIntervalSec > 0 ? contiguousStatisticsIntervalSec : gapStatisticsIntervalSec;",
    );
  });


  it("崩潰恢復 session 的時間累積不再受 30 秒硬上限限制", () => {
    const recoverySource = readSource(
      "lib/ride-recovery/ride-session-recovery.ts",
    );
    expect(recoverySource).not.toContain("intervalMs <= 30_000");
    expect(recoverySource).toContain("resolveMovingGapIntervalSec({");
  });


  it("normalizer 具備 declared moving time 塌縮修復路徑", () => {
    const normalizerSource = readSource("lib/ride-record-normalizer.ts");
    expect(normalizerSource).toContain("declaredMovingTimeCollapsed");
    expect(normalizerSource).toContain(
      "routeTimingIsComparable || declaredMovingTimeCollapsed",
    );
  });
});
