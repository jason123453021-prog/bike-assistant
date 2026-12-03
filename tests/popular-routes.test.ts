/**
 * 熱門路線測試（R127）
 *
 * 覆蓋：
 *  - `lib/popular-routes.ts` 純函式（normalize／過濾／去重／抽稀／GPX 組字）
 *  - `lib/popular-route-sources.ts` 來源解析純函式（TDX／GeoJSON／GPX／Overpass 查詢）
 *  - 原始碼守衛（settings 欄位、settings.tsx 輸入區塊、navigate.tsx 接線、i18n 13 語系）
 *
 * 測試檔勿使用 inline type import（vitest/acorn 限制，見 .clinerules 附錄 B）。
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import {
  buildGpxXmlFromPopularRoute,
  createPopularRoute,
  decimatePopularRoutePoints,
  dedupePopularRoutes,
  estimatePopularRouteDistanceM,
  filterPopularRoutesByName,
  normalizePopularRoutes,
  POPULAR_ROUTE_MAX_POINTS,
} from "../lib/popular-routes";
import type { PopularRoute } from "../lib/popular-routes";
import {
  buildOverpassPopularRouteQuery,
  buildTdxRoutesUrl,
  escapeOverpassRegex,
  extractGeoJsonGeometryPoints,
  extractTdxGeometryPoints,
  parsePopularCustomPayload,
  readGeoJsonFeatureName,
  readTdxRouteName,
} from "../lib/popular-route-sources";

function source(relPath: string): string {
  return readFileSync(path.join(__dirname, "..", relPath), "utf8");
}

/** `createPopularRoute` 的輸入型別（欄位刻意為 `unknown`，供壞資料路徑測試注入任意值）。 */
type PopularRouteInput = Parameters<typeof createPopularRoute>[0];

function makeRoute(overrides: Partial<PopularRouteInput> = {}): PopularRouteInput {
  return {
    id: "route-1",
    name: "Test Route",
    sport: "cycling",
    source: "overpass",
    points: [
      { lat: 25.03, lon: 121.56 },
      { lat: 25.04, lon: 121.57 },
    ],
    ...overrides,
  };
}

/** 測試資料下 `createPopularRoute` 必成功；回傳收窄後的路線供後續斷言使用。 */
function expectRouteNotNull(route: PopularRoute | null): PopularRoute {
  expect(route).not.toBeNull();
  return route as PopularRoute;
}

describe("熱門路線原始碼守衛", () => {
  it("settings-context：三個熱門路線來源欄位存在且有預設值", () => {
    const contextSource = source("lib/settings-context.tsx");
    expect(contextSource).toContain("tdxClientId: string;");
    expect(contextSource).toContain("tdxClientSecret: string;");
    expect(contextSource).toContain("popularRouteCustomUrl: string;");
    expect(contextSource).toContain('tdxClientId: ""');
    expect(contextSource).toContain('tdxClientSecret: ""');
    expect(contextSource).toContain('popularRouteCustomUrl: ""');
  });

  it("settings.tsx：熱門路線資料來源區塊存在且失焦提交", () => {
    const settingsSource = source("app/(tabs)/settings.tsx");
    expect(settingsSource).toContain('t("settingsDetail.popularRouteSources")');
    expect(settingsSource).toContain('toggleSection("popularRoutes")');
    expect(settingsSource).toContain("renderPopularSourceInput");
    expect(settingsSource).toContain("void updateSettings({ [key]: text })");
  });

  it("navigate.tsx：熱門路線搜尋接線存在（三來源聚合＋GPX 匯入路徑）", () => {
    const navigateSource = source("app/(tabs)/navigate.tsx");
    expect(navigateSource).toContain("searchPopularRoutesAllSources");
    expect(navigateSource).toContain("popularRouteToGpxXml");
    expect(navigateSource).toContain("handleSearchPopularRoutes");
    expect(navigateSource).toContain("handleUsePopularRoute");
    expect(navigateSource).toContain('t("routes.popularTitle")');
  });

  it("i18n：13 語系都有 popular 鍵且既有鍵保留", () => {
    const localesDir = path.join(__dirname, "..", "lib", "i18n", "locales");
    const files = readdirSync(localesDir).filter(
      (f) => f.startsWith("core-ui.") && f.endsWith(".json"),
    );
    expect(files.length).toBeGreaterThanOrEqual(13);
    for (const file of files) {
      const parsed = JSON.parse(readFileSync(path.join(localesDir, file), "utf8"));
      expect(typeof parsed.routes.popularTitle).toBe("string");
      expect(typeof parsed.routes.popularCycling).toBe("string");
      expect(typeof parsed.routes.popularHiking).toBe("string");
      expect(typeof parsed.settingsDetail.popularRouteSources).toBe("string");
      // 既有鍵不可被破壞（core-ui 檔的既有鍵；routes.title／importGpx 在基礎語系檔由 fallback 覆蓋）。
      expect(typeof parsed.routes.airDensity).toBe("string");
      expect(typeof parsed.settingsDetail.personalProfile).toBe("string");
    }
  });
});

describe("熱門路線純函式（popular-routes）", () => {
  it("createPopularRoute：合法輸入建立路線並以座標估算距離", () => {
    const route = createPopularRoute(makeRoute());
    expect(route).not.toBeNull();
    expect(route?.name).toBe("Test Route");
    expect(route?.distanceM).toBeGreaterThan(0);
    expect(route?.points).toHaveLength(2);
  });

  it("createPopularRoute：壞資料一律回 null", () => {
    expect(createPopularRoute(makeRoute({ name: "  " }))).toBeNull();
    expect(createPopularRoute(makeRoute({ points: [{ lat: 25, lon: 121 }] }))).toBeNull();
    expect(createPopularRoute(makeRoute({ source: "unknown" }))).toBeNull();
    expect(createPopularRoute(makeRoute({ sport: "running" }))).toBeNull();
    expect(createPopularRoute(makeRoute({ points: "not-array" }))).toBeNull();
  });

  it("createPopularRoute：座標超出範圍的點被丟棄", () => {
    const route = createPopularRoute(
      makeRoute({
        points: [
          { lat: 999, lon: 121 },
          { lat: 25, lon: 121.5 },
          { lat: 25.01, lon: 121.51 },
        ],
      }),
    );
    expect(route).not.toBeNull();
    expect(route?.points).toHaveLength(2);
  });

  it("decimatePopularRoutePoints：抽稀保留首尾且不超過上限時原樣", () => {
    const points = Array.from({ length: 100 }, (_, index) => ({
      lat: 25 + index * 0.001,
      lon: 121,
    }));
    const sampled = decimatePopularRoutePoints(points, 10);
    expect(sampled).toHaveLength(10);
    expect(sampled[0]).toEqual(points[0]);
    expect(sampled[sampled.length - 1]).toEqual(points[points.length - 1]);
    expect(decimatePopularRoutePoints(points, POPULAR_ROUTE_MAX_POINTS)).toHaveLength(100);
  });

  it("estimatePopularRouteDistanceM：兩點距離合理", () => {
    const distance = estimatePopularRouteDistanceM([
      { lat: 25.03, lon: 121.56 },
      { lat: 25.04, lon: 121.56 },
    ]);
    expect(distance).toBeGreaterThan(1000);
    expect(distance).toBeLessThan(1500);
  });

  it("normalizePopularRoutes：非陣列回空、上限 10 筆生效", () => {
    expect(normalizePopularRoutes(null, { sport: "cycling", source: "overpass" })).toEqual([]);
    const many = Array.from({ length: 15 }, (_, index) => makeRoute({ id: `route-${index}` }));
    expect(normalizePopularRoutes(many, { sport: "cycling", source: "overpass" })).toHaveLength(10);
  });

  it("filterPopularRoutesByName：大小寫不敏感、空查詢回全部", () => {
    const routes = [{ name: "Yangmingshan Loop" }, { name: "淡水河濱自行車道" }];
    expect(filterPopularRoutesByName(routes, "yangming")).toHaveLength(1);
    expect(filterPopularRoutesByName(routes, "淡水")).toHaveLength(1);
    expect(filterPopularRoutesByName(routes, "  ")).toHaveLength(2);
  });

  it("dedupePopularRoutes：依 id 去重且保留順序", () => {
    const first = expectRouteNotNull(createPopularRoute(makeRoute({ id: "a", name: "Route A" })));
    const second = expectRouteNotNull(createPopularRoute(makeRoute({ id: "b", name: "Route B" })));
    const duplicate = expectRouteNotNull(
      createPopularRoute(makeRoute({ id: "a", name: "Route A2" })),
    );
    const merged = dedupePopularRoutes([first, second, duplicate]);
    expect(merged).toHaveLength(2);
    expect(merged[0]?.name).toBe("Route A");
    expect(merged[1]?.name).toBe("Route B");
  });

  it("buildGpxXmlFromPopularRoute：輸出合法 GPX 且座標六位小數、跳脫特殊字元", () => {
    const route = expectRouteNotNull(
      createPopularRoute(
        makeRoute({
          name: "A & B <C> \"D\"",
          points: [{ lat: 25.033333, lon: 121.565555 }, { lat: 25.04, lon: 121.57 }],
        }),
      ),
    );
    const xml = buildGpxXmlFromPopularRoute(route);
    expect(xml).toContain('<gpx version="1.1"');
    expect(xml).toContain("A &amp; B &lt;C&gt; &quot;D&quot;");
    expect(xml).toContain('lat="25.033333" lon="121.565555"');
    expect(buildGpxXmlFromPopularRoute({ ...route, points: [] })).toBeNull();
  });
});

describe("熱門路線來源解析（popular-route-sources）", () => {
  it("escapeOverpassRegex：跳脫 regex 特殊字元", () => {
    expect(escapeOverpassRegex("陽明山 (環形)")).toBe("陽明山 \\(環形\\)");
  });

  it("buildOverpassPopularRouteQuery：單車／登山用正確 route/network 標籤", () => {
    const cycling = buildOverpassPopularRouteQuery("陽明山", "cycling");
    expect(cycling).toContain('rel["route"="bicycle"]');
    expect(cycling).toContain('"network"~"ncn|rcn"');
    expect(cycling).toContain('["name"~"陽明山",i]');
    const hiking = buildOverpassPopularRouteQuery("", "hiking");
    expect(hiking).toContain('rel["route"="hiking"]');
    expect(hiking).toContain('"network"~"nwn|rwn"');
    expect(hiking).toContain('["name"]');
  });

  it("buildTdxRoutesUrl：單車 CyclingRoute、登山 Trail，單引號跳脫", () => {
    expect(buildTdxRoutesUrl("cycling", "淡海")).toContain("/CyclingRoute");
    expect(buildTdxRoutesUrl("cycling", "淡海")).toContain("contains(RouteName/zh_tw,'淡海')");
    expect(buildTdxRoutesUrl("hiking", "合歡")).toContain("/Trail");
    expect(buildTdxRoutesUrl("hiking", "合歡")).toContain("contains(TrailName/zh_tw,'合歡')");
    expect(buildTdxRoutesUrl("cycling", "it's")).toContain("it''s");
  });

  it("readTdxRouteName：字串與 {zh_tw, en} 物件", () => {
    expect(readTdxRouteName("淡海線")).toBe("淡海線");
    expect(readTdxRouteName({ zh_tw: "淡海線", en: "Tamsui" })).toBe("淡海線");
    expect(readTdxRouteName({ en: "Tamsui" })).toBe("Tamsui");
    expect(readTdxRouteName(42)).toBe("");
  });

  it("extractTdxGeometryPoints：MultiLineString 字串與物件、壞資料回空", () => {
    const geo = { type: "MultiLineString", coordinates: [[[121.56, 25.03], [121.57, 25.04]]] };
    expect(extractTdxGeometryPoints(geo)).toHaveLength(2);
    expect(extractTdxGeometryPoints(geo)[0]).toEqual({ lat: 25.03, lon: 121.56 });
    expect(extractTdxGeometryPoints(JSON.stringify(geo))).toHaveLength(2);
    expect(extractTdxGeometryPoints("not json")).toEqual([]);
    expect(extractTdxGeometryPoints(null)).toEqual([]);
  });

  it("readGeoJsonFeatureName／extractGeoJsonGeometryPoints：常見鍵與 LineString", () => {
    expect(readGeoJsonFeatureName({ name: "Sunset Trail" })).toBe("Sunset Trail");
    expect(readGeoJsonFeatureName(undefined)).toBe("");
    const line = { type: "LineString", coordinates: [[121.5, 25.0], [121.6, 25.1]] };
    const points = extractGeoJsonGeometryPoints(line);
    expect(points).toHaveLength(2);
    expect(points[0]).toEqual({ lat: 25, lon: 121.5 });
  });

  it("parsePopularCustomPayload：TDX 式 JSON 陣列", () => {
    const payload = JSON.stringify([
      {
        RouteUID: "C1",
        RouteName: { zh_tw: "淡海-八里線" },
        CyclingLength: 12345,
        Geometry: { type: "MultiLineString", coordinates: [[[121.4, 25.1], [121.5, 25.2]]] },
      },
    ]);
    const routes = parsePopularCustomPayload(payload, "淡海", "cycling");
    expect(routes).toHaveLength(1);
    expect(routes[0].name).toBe("淡海-八里線");
    expect(routes[0].source).toBe("custom");
    expect(routes[0].distanceM).toBe(12345);
  });

  it("parsePopularCustomPayload：GeoJSON FeatureCollection", () => {
    const payload = JSON.stringify({
      type: "FeatureCollection",
      features: [
        {
          properties: { name: "Mountain Trail" },
          geometry: { type: "LineString", coordinates: [[121.5, 25.0], [121.6, 25.1]] },
        },
      ],
    });
    const routes = parsePopularCustomPayload(payload, "", "hiking");
    expect(routes).toHaveLength(1);
    expect(routes[0].name).toBe("Mountain Trail");
    expect(routes[0].sport).toBe("hiking");
  });

  it("parsePopularCustomPayload：GPX XML 與壞 JSON", () => {
    const gpx = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<gpx version="1.1"><trk><name>My Trail</name>',
      '<trkseg><trkpt lat="25.0" lon="121.0"/><trkpt lat="25.01" lon="121.01"/></trkseg>',
      "</trk></gpx>",
    ].join("\n");
    expect(parsePopularCustomPayload(gpx, "my", "hiking")).toHaveLength(1);
    expect(parsePopularCustomPayload(gpx, "no-match", "hiking")).toHaveLength(0);
    expect(parsePopularCustomPayload("{broken", "x", "cycling")).toEqual([]);
    expect(parsePopularCustomPayload("", "x", "cycling")).toEqual([]);
  });
});
