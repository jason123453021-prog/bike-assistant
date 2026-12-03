/**
 * R41 騎乘狀態層守衛（A4／A5／B1／B4／D1／D2／D3）。
 *
 * 以原始碼契約掃描確認：
 * - `decimateRoute` 以 Set 去重（原本 `result.includes()` 是 O(n²)）
 * - `recentRouteForVam` 依賴 `state.route` 本身（原本只依賴長度，RESET 後會取到舊切片）
 * - `RideContext.Provider` 的 value 以 useMemo 穩定（原本行內物件讓所有消費者無條件重繪）
 * - `getRouteStats` 以單次迴圈取代 filter + 3 次 map + 展開運算子
 * - 本機紀錄讀取一律走 `parseStoredRecords`，壞資料不再讓儲存流程失敗
 * - 設定讀取補上 `.catch`，儀表板時間不再顯示 NaN
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { buildSportDashboardMetrics } from "../lib/sport-metrics";
import { calcAirDensity } from "../lib/power-calc";

const rideContextSource = readFileSync(
  resolve(process.cwd(), "lib/ride-context.tsx"),
  "utf8",
).replace(/\r\n/g, "\n");
const settingsContextSource = readFileSync(
  resolve(process.cwd(), "lib/settings-context.tsx"),
  "utf8",
).replace(/\r\n/g, "\n");
const sportMetricsSource = readFileSync(
  resolve(process.cwd(), "lib/sport-metrics.ts"),
  "utf8",
).replace(/\r\n/g, "\n");
const gpxParserSource = readFileSync(
  resolve(process.cwd(), "lib/gpx-parser.ts"),
  "utf8",
).replace(/\r\n/g, "\n");

function sourceMatchCount(source: string, needle: string): number {
  return source.split(needle).length - 1;
}

describe("decimateRoute 與高頻切片", () => {
  it("以 Set 做 O(1) 去重，不再使用 result.includes()", () => {
    expect(rideContextSource).toContain("const included = new Set<LocationPoint>();");
    expect(rideContextSource).toContain("if (point.recordedDuringPause && !included.has(point)) {");
    expect(rideContextSource).not.toContain("!result.includes(point)");
  });

  it("recentRouteForVam 依賴 state.route 本身，避免 RESET 後沿用舊切片", () => {
    expect(rideContextSource).toContain(
      "const recentRouteForVam = useMemo(() => state.route.slice(-30), [state.route]);",
    );
    expect(rideContextSource).not.toContain("[state.route.length]");
  });
});

describe("Provider 身分穩定", () => {
  it("RideContext.Provider 的 value 以 useMemo 穩定", () => {
    expect(rideContextSource).toContain("const rideContextValue = useMemo<RideContextValue>(");
    expect(rideContextSource).toContain("<RideContext.Provider value={rideContextValue}>");
    expect(rideContextSource).not.toContain("<RideContext.Provider\n      value={{");
  });
});

describe("getRouteStats 單次迴圈", () => {
  it("不再使用 filter + map + 展開運算子", () => {
    expect(rideContextSource).toContain("for (const record of state.records) {");
    expect(rideContextSource).toContain("if (record.name !== routeName) continue;");
    expect(rideContextSource).toContain("bestTime: Number.isFinite(bestTime) ? bestTime : 0,");
    expect(rideContextSource).not.toContain("routeRecords.map((r) => r.avgSpeed)");
  });
});

describe("本機儲存防呆", () => {
  it("紀錄讀取一律走 parseStoredRecords，不再直接解析儲存字串", () => {
    expect(rideContextSource).toContain("function parseStoredRecords(raw: string | null): RideRecord[] {");
    expect(rideContextSource).toContain("return Array.isArray(parsed) ? (parsed as RideRecord[]) : [];");
    // 定義 1 處 + 四個呼叫端（saveRecord 含 R117 重試路徑／updateRecordName／updateRideActivity）。
    expect(sourceMatchCount(rideContextSource, "parseStoredRecords(")).toBe(5);
    expect(rideContextSource).not.toContain("JSON.parse(existing)");
    expect(rideContextSource).not.toContain("const records: RideRecord[] = JSON.parse(data);");
  });

  it("儲存騎乘失敗只回報，不讓整筆流程中斷", () => {
    expect(rideContextSource).toContain('reportRecoverableIssue("[RideContext] 儲存騎乘紀錄失敗", error);');
  });

  it("設定讀取補上 catch，未處理 rejection 不再影響啟動", () => {
    expect(settingsContextSource).toContain('reportRecoverableIssue("[Settings] 讀取本機設定失敗", error);');
    expect(settingsContextSource).toContain("AsyncStorage.getItem(SETTINGS_KEY)\n      .then((data) => {");
  });
});

describe("顯示與物理計算的邊界防護", () => {
  it("儀表板時間對 NaN elapsedSec 顯示 00:00 而非 NaN:NaN", () => {
    const metrics = buildSportDashboardMetrics({
      sportType: "cycling",
      speedKmh: 20,
      averageSpeedKmh: 20,
      distanceM: 5_000,
      elapsedSec: Number.NaN,
      altitudeM: 10,
      totalAscentM: 5,
      gradePct: 0,
    });
    const elapsed = metrics.find((metric) => metric.unit === "");
    expect(elapsed?.value).toBe("00:00");
    expect(sportMetricsSource).toContain("const safeElapsedSec = Number.isFinite(params.elapsedSec)");
  });

  it("空氣密度對極端溫度仍回傳有限值", () => {
    for (const temperature of [-273.15, -237.3, 1_000, Number.NaN]) {
      const density = calcAirDensity(temperature);
      expect(Number.isFinite(density)).toBe(true);
      expect(density).toBeGreaterThanOrEqual(0.9);
      expect(density).toBeLessThanOrEqual(1.4);
    }
    expect(gpxParserSource).toContain("const safeTempC = Number.isFinite(tempC) ? Math.min(60, Math.max(-60, tempC)) : 20;");
  });
});
