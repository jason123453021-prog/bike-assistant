/**
 * 熱門路線測試（R137）
 *
 * 覆蓋：
 *  - 精選路線資料完整性（~83 條：id 唯一、途經點 ≥2、座標在台灣範圍、名稱非空）
 *  - 比對純函式（關鍵字＋地區篩選＋上限）
 *  - navigate.tsx 接線守衛（curated 區塊＋Brouter 多點＋既有匯入路徑）
 *  - i18n 13 語系（17 個新鍵）
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import {
  CURATED_REGION_FILTERS,
  CURATED_ROUTES,
  matchCuratedRoutes,
  parseCuratedRouteLine,
  resolveCuratedRouteDistanceM,
} from "../lib/popular-routes-curated";

function source(relPath: string): string {
  return readFileSync(path.join(__dirname, "..", relPath), "utf8");
}

describe("精選路線資料完整性", () => {
  it("規模：至少 80 條且 id 唯一", () => {
    expect(CURATED_ROUTES.length).toBeGreaterThanOrEqual(80);
    const ids = new Set(CURATED_ROUTES.map((r) => r.id));
    expect(ids.size).toBe(CURATED_ROUTES.length);
  });

  it("每條：名稱非空、途經點 ≥2、座標在台灣範圍內", () => {
    for (const route of CURATED_ROUTES) {
      expect(route.name.length).toBeGreaterThan(0);
      expect(route.name.length).toBeLessThanOrEqual(120);
      expect(route.waypoints.length).toBeGreaterThanOrEqual(2);
      for (const wp of route.waypoints) {
        expect(wp.name.length).toBeGreaterThan(0);
        expect(wp.lat).toBeGreaterThan(21.5);
        expect(wp.lat).toBeLessThan(25.6);
        expect(wp.lon).toBeGreaterThan(119.4);
        expect(wp.lon).toBeLessThan(122.2);
      }
      expect(route.distanceHintM === null || route.distanceHintM > 0).toBe(true);
    }
  });

  it("六大區域都有路線且環島區域 ≥4 條", () => {
    const byRegion = new Map();
    for (const route of CURATED_ROUTES) {
      byRegion.set(route.region, (byRegion.get(route.region) ?? 0) + 1);
    }
    for (const region of ["north", "central", "south", "east", "island", "roundIsland"]) {
      expect((byRegion.get(region) ?? 0)).toBeGreaterThanOrEqual(region === "island" ? 4 : 5);
    }
  });
});

describe("精選路線比對純函式", () => {
  it("parseCuratedRouteLine：合法行解析、壞行回 null", () => {
    const ok = parseCuratedRouteLine(
      '{ "id": "a", "n": "測試", "r": "north", "t": "climb", "w": [[25.0,121.5,"甲"],[25.1,121.6,"乙"]] }',
    );
    expect(ok).not.toBeNull();
    expect(ok?.waypoints[0]?.name).toBe("甲");
    expect(parseCuratedRouteLine("not json")).toBeNull();
    expect(parseCuratedRouteLine('{ "id": "a", "n": "x", "r": "unknown", "t": "climb", "w": [[25,121,"a"],[25,122,"b"]] }')).toBeNull();
    expect(parseCuratedRouteLine('{ "id": "a", "n": "x", "r": "north", "t": "climb", "w": [[25,121,"a"]] }')).toBeNull();
    expect(parseCuratedRouteLine(null)).toBeNull();
  });

  it("matchCuratedRoutes：空查詢回全部、關鍵字與地區過濾、上限", () => {
    expect(matchCuratedRoutes("", "all").length).toBe(CURATED_ROUTES.length);
    const wuling = matchCuratedRoutes("武嶺", "all");
    expect(wuling.length).toBeGreaterThanOrEqual(2);
    for (const route of wuling) expect(route.name).toContain("武嶺");
    const north = matchCuratedRoutes("", "north");
    expect(north.length).toBeGreaterThan(10);
    for (const route of north) expect(route.region).toBe("north");
    const round = matchCuratedRoutes("", "roundIsland");
    for (const route of round) expect(route.region).toBe("roundIsland");
  });

  it("resolveCuratedRouteDistanceM：有實測值優先、否則估算大於 0", () => {
    const hinted = CURATED_ROUTES.find((r) => r.distanceHintM !== null);
    expect(hinted).toBeDefined();
    if (hinted) expect(resolveCuratedRouteDistanceM(hinted)).toBe(hinted.distanceHintM);
    const entry = parseCuratedRouteLine(
      '{ "id": "b", "n": "估算", "r": "north", "t": "climb", "w": [[25.0,121.5,"甲"],[25.1,121.6,"乙"]] }',
    );
    expect(entry).not.toBeNull();
    expect(resolveCuratedRouteDistanceM(entry)).toBeGreaterThan(8000);
  });

  it("CURATED_REGION_FILTERS：含 all 與六大區域", () => {
    expect(CURATED_REGION_FILTERS).toEqual([
      "all",
      "north",
      "central",
      "south",
      "east",
      "island",
      "roundIsland",
    ]);
  });
});

describe("精選路線原始碼與 i18n 守衛", () => {
  it("navigate.tsx：curated 接線存在（比對＋多點規劃＋既有匯入路徑＋載入指示）", () => {
    const navigateSource = source("app/(tabs)/navigate.tsx");
    expect(navigateSource).toContain("matchCuratedRoutes");
    expect(navigateSource).toContain("handleUseCuratedRoute");
    expect(navigateSource).toContain("fetchBikeRouteViaWaypoints");
    expect(navigateSource).toContain("buildGpxRouteFromResult");
    expect(navigateSource).toContain('t("routes.popularCuratedTitle")');
    expect(navigateSource).toContain('t("routes.popularCuratedFailed")');
    expect(navigateSource).toContain("curatedRouteLoadingId");
  });

  it("i18n：13 語系都有 17 個新鍵且既有鍵保留", () => {
    const localesDir = path.join(__dirname, "..", "lib", "i18n", "locales");
    const files = readdirSync(localesDir).filter(
      (f) => f.startsWith("core-ui.") && f.endsWith(".json"),
    );
    expect(files.length).toBeGreaterThanOrEqual(13);
    const keys = [
      "popularCuratedTitle",
      "popularCuratedHint",
      "popularCuratedLoading",
      "popularCuratedFailed",
      "popularRegionAll",
      "popularRegionNorth",
      "popularRegionCentral",
      "popularRegionSouth",
      "popularRegionEast",
      "popularRegionIsland",
      "popularRegionRound",
      "popularTagClimb",
      "popularTagRiverbank",
      "popularTagCoast",
      "popularTagRound",
      "popularTagTouring",
      "popularSourceCurated",
    ];
    for (const file of files) {
      const parsed = JSON.parse(readFileSync(path.join(localesDir, file), "utf8"));
      for (const key of keys) expect(typeof parsed.routes[key]).toBe("string");
      expect(typeof parsed.routes.popularTitle).toBe("string");
      expect(typeof parsed.routes.airDensity).toBe("string");
    }
  });
});