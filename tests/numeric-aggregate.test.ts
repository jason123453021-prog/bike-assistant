/**
 * R41 數值聚合守衛（A1）。
 *
 * `Math.max(...arr)`／`Math.min(...arr)` 在陣列長度超過 JS 引擎參數上限時會拋
 * `RangeError: Maximum call stack size exceeded`，讓紀錄正規化、GPX 匯出、分享卡
 * 與路線排行整筆失敗。本檔同時驗證純函式行為、實際呼叫端可處理超長陣列，
 * 以及 lib／app／components 已無殘留的展開運算子寫法（R124 擴大守衛範圍）。
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { relative, resolve } from "node:path";

import { maxOf, maxOfOr, minOf, minOfOr } from "../lib/numeric-aggregate";
import { calculateRouteRankings } from "../lib/activity-stats";
import { deriveAutoPersonalMetrics } from "../lib/auto-personal-metrics";
import { recommendFtp } from "../lib/ftp-recommendation";
import { calculatePersonalBests } from "../lib/personal-bests";
import { calculateTerrainMetrics } from "../lib/ride-record-normalizer";
import { createGpxContent } from "../lib/gpx-export";
import type { LocationPoint, RideRecord } from "../lib/ride-context";

/** 已實測會讓 `Math.max(...arr)` 拋 RangeError 的長度（Node 22／V8）。 */
const OVER_SPREAD_LIMIT = 200_000;

function makeRecord(overrides: Partial<RideRecord> = {}): RideRecord {
  return {
    id: "r41-1",
    date: 1_725_000_000_000,
    name: "測試路線",
    duration: 1800,
    distance: 8000,
    avgSpeed: 16,
    maxSpeed: 25,
    totalAscent: 35,
    calories: 220,
    avgPower: 120,
    maxPower: 240,
    powerZones: [],
    powerHistory: [],
    totalSweatMl: 300,
    refillCount: 0,
    totalPausedSec: 0,
    route: [
      { latitude: 25.01, longitude: 121.5, altitude: 10, speed: 5, timestamp: 1_725_000_000_000 },
      { latitude: 25.02, longitude: 121.51, altitude: 20, speed: 6, timestamp: 1_725_000_600_000 },
    ],
    ...overrides,
  };
}

function makeRoute(count: number): LocationPoint[] {
  const route: LocationPoint[] = [];
  for (let index = 0; index < count; index += 1) {
    route.push({
      latitude: 25 + index * 0.00001,
      longitude: 121 + index * 0.00001,
      altitude: 10 + (index % 50),
      speed: 5,
      timestamp: 1_725_000_000_000 + index * 1_000,
    });
  }
  return route;
}

/** 移除註解後再掃描，避免把說明文字中的 `Math.max(...arr)` 誤判為程式碼。 */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "");
}

describe("numeric-aggregate 純函式", () => {
  it("maxOf／minOf 取得極值並略過非有限值", () => {
    expect(maxOf([3, 1, 2])).toBe(3);
    expect(minOf([3, 1, 2])).toBe(1);
    expect(maxOf([Number.NaN, 5, Number.POSITIVE_INFINITY])).toBe(5);
    expect(minOf([Number.NaN, 5, Number.NEGATIVE_INFINITY])).toBe(5);
  });

  it("空陣列或全部無效值回傳 undefined，不回傳 ±Infinity", () => {
    expect(maxOf([])).toBeUndefined();
    expect(minOf([])).toBeUndefined();
    expect(maxOf([Number.NaN])).toBeUndefined();
    expect(minOf([Number.POSITIVE_INFINITY])).toBeUndefined();
  });

  it("maxOfOr／minOfOr 在無有效值時回傳指定回退值", () => {
    expect(maxOfOr([], 7)).toBe(7);
    expect(minOfOr([Number.NaN], -1)).toBe(-1);
    expect(maxOfOr([2, 9], 0)).toBe(9);
  });

  it("超過展開運算子參數上限的長陣列仍可正確聚合", () => {
    const values = new Array<number>(OVER_SPREAD_LIMIT).fill(1);
    values[OVER_SPREAD_LIMIT - 1] = 42;
    // 先確認這個長度確實會讓舊寫法失效，證明本測試不是空轉。
    expect(() => Math.max(...values)).toThrow(RangeError);
    expect(maxOf(values)).toBe(42);
    expect(minOf(values)).toBe(1);
  });
});

describe("超長軌跡的實際呼叫端", () => {
  it("calculateTerrainMetrics 對 20 萬點軌跡仍能取得最高／最低海拔", () => {
    const route = makeRoute(OVER_SPREAD_LIMIT);
    const metrics = calculateTerrainMetrics(route);
    expect(Number.isFinite(metrics.maxElevation ?? Number.NaN)).toBe(true);
    expect(Number.isFinite(metrics.minElevation ?? Number.NaN)).toBe(true);
    expect(metrics.maxElevation).toBe(59);
    expect(metrics.minElevation).toBe(10);
  });

  it("createGpxContent 的 bounds 以單次迴圈取得，長軌跡不再拋 RangeError", () => {
    const route = makeRoute(5_000);
    const gpx = createGpxContent(makeRecord({ route }));
    expect(gpx).not.toBeNull();
    expect(gpx).toContain('<bounds minlat="25.0000000"');
    expect(gpx).toContain('maxlon="121.0499900"');
  });
});

describe("路線排行與個人指標的聚合", () => {
  it("calculateRouteRankings 以單次迴圈取得最佳時間與最後騎乘日期", () => {
    const rides = [
      makeRecord({ id: "a", name: "同一路線", duration: 3_600, date: 1_700_000_000_000 }),
      makeRecord({ id: "b", name: "同一路線", duration: 1_800, date: 1_720_000_000_000 }),
      makeRecord({ id: "c", name: "同一路線", duration: 2_400, date: 1_710_000_000_000 }),
    ];
    const [ranking] = calculateRouteRankings(rides);
    expect(ranking.routeName).toBe("同一路線");
    expect(ranking.rideCount).toBe(3);
    expect(ranking.bestTime).toBe(1_800);
    expect(ranking.lastRideDate).toBe(1_720_000_000_000);
  });

  it("deriveAutoPersonalMetrics 取歷史最大心率而非回退年齡基準", () => {
    const records = [
      makeRecord({ id: "a", maxHeartRate: 168 }),
      makeRecord({ id: "b", maxHeartRate: 181 }),
      makeRecord({ id: "c", maxHeartRate: 175 }),
    ];
    const metrics = deriveAutoPersonalMetrics(records, { ftpW: 200, age: 32 });
    expect(metrics.maxHeartRate).toBe(181);
    expect(metrics.sources.maxHeartRate).toBe("recorded");
  });

  it("recommendFtp 以最近三次有效騎乘的變異數判斷信心度", () => {
    const powerHistory = new Array<number>(60).fill(200);
    const records = [
      makeRecord({ id: "a", movingTime: 1_800, powerHistory }),
      makeRecord({ id: "b", movingTime: 1_800, powerHistory }),
      makeRecord({ id: "c", movingTime: 1_800, powerHistory }),
    ];
    const recommendation = recommendFtp(records, 200, 1_725_000_000_000);
    expect(recommendation).not.toBeNull();
    expect(recommendation?.confidence).toBe("high");
    expect(Number.isFinite(recommendation?.recommendedFtpW ?? Number.NaN)).toBe(true);
  });

  it("calculatePersonalBests 以歷史最佳值作為比較基準", () => {
    const history = [
      makeRecord({ id: "a", distance: 20_000, duration: 3_600, avgSpeed: 20 }),
      makeRecord({ id: "b", distance: 30_000, duration: 5_400, avgSpeed: 22 }),
    ];
    const bests = calculatePersonalBests(
      makeRecord({ id: "c", distance: 40_000, duration: 7_200, avgSpeed: 25 }),
      history,
    );
    const speedBest = bests.find((best) => best.metric === "averageSpeed");
    expect(speedBest?.previousValue).toBe(22);
    expect(speedBest?.value).toBe(25);
  });
});

describe("lib／app／components 內不得殘留展開運算子聚合", () => {
  it("所有產品碼檔案（去除註解後）都沒有 Math.max(...)／Math.min(...)", () => {
    // R124：守衛範圍由「lib 頂層」擴大為「lib／app／components 遞迴全部」——
    // 實測 app/ 與 components/ 各有殘留（RoutePreview 對無上限的 GPX 點陣列
    // 展開聚合，大路線直接拋 RangeError 讓導航頁崩潰）。
    const offenders: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = resolve(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
          continue;
        }
        if (!entry.name.endsWith(".ts") && !entry.name.endsWith(".tsx")) continue;
        if (entry.name.includes(".test.")) continue;
        const source = stripComments(readFileSync(full, "utf8"));
        if (source.includes("Math.max(...") || source.includes("Math.min(...")) {
          offenders.push(relative(process.cwd(), full));
        }
      }
    };
    walk(resolve(process.cwd(), "lib"));
    walk(resolve(process.cwd(), "app"));
    walk(resolve(process.cwd(), "components"));
    expect(offenders).toEqual([]);
  });
});
