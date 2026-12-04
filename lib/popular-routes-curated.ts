/**
 * 熱門路線・全台精選庫（R137）
 *
 * 資料在 `popular-routes-curated-data.ts`（每行一條 JSON 途經點陣列），
 * 本模組負責：逐行解析收斂（壞行丟棄）＋地區/關鍵字比對＋距離解析。
 * 幾何不在資料內：點選後由 `fetchBikeRouteViaWaypoints`（單次 Brouter 多點）產生。
 *
 * 依 `.clinerules` §3.1：顯式型別、未知資料以 `unknown` ＋ Type Guard 收斂。
 */

/** 精選路線地區（兼作 i18n 鍵尾與地區篩選值）。 */
export type CuratedRegion = "north" | "central" | "south" | "east" | "island" | "roundIsland";

/** 精選路線標籤（顯示用分類；不影響比對）。 */
export type CuratedTag = "climb" | "riverbank" | "coast" | "roundIsland" | "touring";

export interface CuratedRouteWaypoint {
  lat: number;
  lon: number;
  name: string;
}

export interface CuratedRoute {
  id: string;
  name: string;
  region: CuratedRegion;
  tag: CuratedTag;
  /** 建置期 Brouter 實測距離（m）；未驗證前為 `null`（顯示時改用座標估算）。 */
  distanceHintM: number | null;
  waypoints: CuratedRouteWaypoint[];
}

/** 地區篩選值（含「全部」）。 */
export type CuratedRegionFilter = "all" | CuratedRegion;

/** 全部地區篩選值（UI chips 順序）。 */
export const CURATED_REGION_FILTERS: readonly CuratedRegionFilter[] = [
  "all",
  "north",
  "central",
  "south",
  "east",
  "island",
  "roundIsland",
];

/** 比對結果上限（全量列出安全：資料為途經點、體積極小）。 */
export const CURATED_MATCH_MAX = 200;

const REGION_VALUES: readonly CuratedRegion[] = [
  "north",
  "central",
  "south",
  "east",
  "island",
  "roundIsland",
];
const TAG_VALUES: readonly CuratedTag[] = ["climb", "riverbank", "coast", "roundIsland", "touring"];

/** 解析單行 JSON 為精選路線；任何欄位不合法回 `null`（整行丟棄）。 */
export function parseCuratedRouteLine(line: unknown): CuratedRoute | null {
  if (typeof line !== "string") return null;
  let raw: unknown;
  // 資料行字面值尾端可能殘留陣列逗號（`…},`）：去除後再解析（R137）
  const candidate = line.trim().replace(/,\s*$/, "");
  try {
    raw = JSON.parse(candidate) as unknown;
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === "string" ? obj.id.trim() : "";
  const name = typeof obj.n === "string" ? obj.n.trim() : "";
  if (!id || !name) return null;
  const region = REGION_VALUES.find((value) => value === obj.r);
  const tag = TAG_VALUES.find((value) => value === obj.t);
  if (!region || !tag) return null;
  if (!Array.isArray(obj.w) || obj.w.length < 2) return null;
  const waypoints: CuratedRouteWaypoint[] = [];
  for (const entry of obj.w) {
    if (!Array.isArray(entry) || entry.length < 3) return null;
    const lat = typeof entry[0] === "number" ? entry[0] : Number.NaN;
    const lon = typeof entry[1] === "number" ? entry[1] : Number.NaN;
    const pointName = typeof entry[2] === "string" ? entry[2].trim() : "";
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !pointName) return null;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    waypoints.push({ lat, lon, name: pointName });
  }
  const distanceHintM =
    typeof obj.d === "number" && Number.isFinite(obj.d) && obj.d > 0 ? obj.d : null;
  return { id, name, region, tag, distanceHintM, waypoints };
}

import { CURATED_ROUTE_LINES } from "./popular-routes-curated-data";

/** 全部精選路線（模組載入時解析；壞行直接丟棄）。 */
export const CURATED_ROUTES: readonly CuratedRoute[] = (() => {
  const routes: CuratedRoute[] = [];
  for (const line of CURATED_ROUTE_LINES) {
    const route = parseCuratedRouteLine(line);
    if (route) routes.push(route);
  }
  return routes;
})();

/** 顯示用距離（m）：優先建置期實測值，否則由途經點 Haversine 估算。 */
export function resolveCuratedRouteDistanceM(entry: CuratedRoute): number {
  if (entry.distanceHintM !== null && entry.distanceHintM > 0) return entry.distanceHintM;
  let total = 0;
  for (let index = 1; index < entry.waypoints.length; index += 1) {
    const previous = entry.waypoints[index - 1];
    const current = entry.waypoints[index];
    const dLat = ((current.lat - previous.lat) * Math.PI) / 180;
    const dLon = ((current.lon - previous.lon) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((previous.lat * Math.PI) / 180) *
        Math.cos((current.lat * Math.PI) / 180) *
        Math.sin(dLon / 2) ** 2;
    total += 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  return total;
}

/**
 * 比對精選路線：名稱含關鍵字（大小寫不敏感）＋地區篩選；
 * 空關鍵字＋「all」回全部（上限 `CURATED_MATCH_MAX`）。
 */
export function matchCuratedRoutes(
  query: unknown,
  region: CuratedRegionFilter = "all",
): CuratedRoute[] {
  const keyword = typeof query === "string" ? query.trim().toLowerCase() : "";
  const results: CuratedRoute[] = [];
  for (const route of CURATED_ROUTES) {
    if (region !== "all" && route.region !== region) continue;
    if (keyword && !route.name.toLowerCase().includes(keyword)) continue;
    results.push(route);
    if (results.length >= CURATED_MATCH_MAX) break;
  }
  return results;
}