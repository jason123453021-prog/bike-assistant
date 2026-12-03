/**
 * 熱門路線（Popular Routes）資料模型與純邏輯
 *
 * 讓使用者在路線頁以「路線名稱」搜尋單車熱門路線與登山熱門路線，
 * 選定後轉成既有 GPX 匯入路徑（`parseGpx` → 路線預覽 → 開始導航）。
 *
 * 資料來源（見 `lib/popular-route-sources.ts`）：
 *  - overpass：OpenStreetMap Overpass 的 route=bicycle／route=hiking relation（免金鑰）
 *  - tdx：交通部 TDX 運輸資料平台的觀光署 CyclingRoute（自行車路線）與 Trail（步道）
 *  - custom：使用者提供的資料網址（涵蓋政府開放資料 data.gov.tw 直連資料集與自有 API）
 *
 * 依 `.clinerules` §3.1：顯式型別、不使用 `any`、未知來源資料以 `unknown` 搭配 Type Guard 收斂。
 * 依 `cline_docs/systemPatterns.md`：`lib/` 內一律用相對路徑 import。
 */

import { haversineDistance } from "./power-calc";

/** 熱門路線的運動類型。 */
export type PopularRouteSport = "cycling" | "hiking";

/** 熱門路線的資料來源。 */
export type PopularRouteSource = "overpass" | "tdx" | "custom";

export interface PopularRoutePoint {
  lat: number;
  lon: number;
  /** 來源提供的海拔（m）；缺值時不寫入（組 GPX 後由 parser 以 0 處理）。 */
  ele?: number;
}

export interface PopularRoute {
  id: string;
  name: string;
  sport: PopularRouteSport;
  source: PopularRouteSource;
  /** 完整路線幾何（抽稀後）；至少兩點才會被保留。 */
  points: PopularRoutePoint[];
  /** 顯示用距離（m）：來源提供時直接採用，否則由座標估算。 */
  distanceM: number;
}

/** 單條熱門路線的點數上限（超過時等距抽稀，避免組出過大的 GPX 字串）。 */
export const POPULAR_ROUTE_MAX_POINTS = 2000;
/** 可用的最小點數（少於此數視為壞資料丟棄）。 */
export const POPULAR_ROUTE_MIN_POINTS = 2;
/** 路線名稱長度上限（字元）。 */
export const POPULAR_ROUTE_MAX_NAME_LENGTH = 120;
/** 每個來源最多回傳的路線數。 */
export const POPULAR_ROUTE_MAX_RESULTS_PER_SOURCE = 10;

/** 正規化路線名稱：壓縮連續空白、去除前後空白、截斷過長內容。 */
export function normalizePopularRouteName(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, POPULAR_ROUTE_MAX_NAME_LENGTH);
}

function asFiniteCoordinate(value: unknown): number | null {
  const numeric = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function asFiniteElevation(value: unknown): number | undefined {
  const numeric = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
}

/** 判斷是否為合法運動類型（未知值回 `null`，讓呼叫端決定預設）。 */
export function normalizePopularRouteSport(value: unknown): PopularRouteSport | null {
  return value === "cycling" || value === "hiking" ? value : null;
}

/**
 * 等距抽稀路線點：超過上限時以固定步距取樣，**永遠保留首尾點**，
 * 確保抽稀後的幾何仍涵蓋整條路線的起訖。
 */
export function decimatePopularRoutePoints(
  points: readonly PopularRoutePoint[],
  maxPoints: number = POPULAR_ROUTE_MAX_POINTS,
): PopularRoutePoint[] {
  if (points.length <= maxPoints) return [...points];
  if (maxPoints < POPULAR_ROUTE_MIN_POINTS) return [];
  const step = (points.length - 1) / (maxPoints - 1);
  const sampled: PopularRoutePoint[] = [];
  for (let index = 0; index < maxPoints - 1; index += 1) {
    sampled.push(points[Math.round(index * step)]);
  }
  sampled.push(points[points.length - 1]);
  return sampled;
}

/** 由座標序列估算總距離（m）；Haversine 逐點累加。 */
export function estimatePopularRouteDistanceM(
  points: readonly PopularRoutePoint[],
): number {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    const distance = haversineDistance(previous.lat, previous.lon, current.lat, current.lon);
    if (Number.isFinite(distance)) total += distance;
  }
  return total;
}

/**
 * 建立一筆熱門路線；名稱空白或幾何不可用（<2 點）時回 `null`。
 * 點數超過上限時自動抽稀；距離未提供時由座標估算。
 */
export function createPopularRoute(input: {
  id: unknown;
  name: unknown;
  sport: unknown;
  source: unknown;
  points: unknown;
  distanceM?: unknown;
}): PopularRoute | null {
  const id = typeof input.id === "string" ? input.id.trim() : "";
  if (!id) return null;
  const name = normalizePopularRouteName(input.name);
  if (!name) return null;
  const sport = normalizePopularRouteSport(input.sport);
  if (!sport) return null;
  if (input.source !== "overpass" && input.source !== "tdx" && input.source !== "custom") {
    return null;
  }
  if (!Array.isArray(input.points)) return null;

  const parsed: PopularRoutePoint[] = [];
  for (const entry of input.points) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    const lat = asFiniteCoordinate(raw.lat);
    const lon = asFiniteCoordinate(raw.lon);
    if (lat === null || lon === null) continue;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    const ele = asFiniteElevation(raw.ele);
    parsed.push(ele === undefined ? { lat, lon } : { lat, lon, ele });
  }
  if (parsed.length < POPULAR_ROUTE_MIN_POINTS) return null;

  const points = decimatePopularRoutePoints(parsed);
  if (points.length < POPULAR_ROUTE_MIN_POINTS) return null;

  const declaredDistance =
    typeof input.distanceM === "number" &&
    Number.isFinite(input.distanceM) &&
    input.distanceM > 0
      ? input.distanceM
      : null;
  return {
    id,
    name,
    sport,
    source: input.source,
    points,
    distanceM: declaredDistance ?? estimatePopularRouteDistanceM(points),
  };
}

/**
 * 把未知結構的來源資料收斂為熱門路線清單；非陣列與壞資料一律略過，
 * 並套用每來源結果數上限。
 */
export function normalizePopularRoutes(
  value: unknown,
  options: { sport: PopularRouteSport; source: PopularRouteSource },
): PopularRoute[] {
  if (!Array.isArray(value)) return [];
  const routes: PopularRoute[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    const route = createPopularRoute({
      id: raw.id,
      name: raw.name,
      sport: raw.sport ?? options.sport,
      source: raw.source ?? options.source,
      points: raw.points,
      distanceM: raw.distanceM,
    });
    if (!route) continue;
    routes.push(route);
    if (routes.length >= POPULAR_ROUTE_MAX_RESULTS_PER_SOURCE) break;
  }
  return routes;
}

/** 依名稱過濾：大小寫不敏感、忽略前後空白；空查詢回複本（不複製）。 */
export function filterPopularRoutesByName<T extends { name: string }>(
  routes: readonly T[],
  query: unknown,
): T[] {
  const keyword = typeof query === "string" ? query.trim().toLowerCase() : "";
  if (!keyword) return [...routes];
  return routes.filter((route) => route.name.toLowerCase().includes(keyword));
}

/** 依 `id` 去重（先出現者保留），維持原本順序。 */
export function dedupePopularRoutes(routes: readonly PopularRoute[]): PopularRoute[] {
  const seen = new Set<string>();
  const result: PopularRoute[] = [];
  for (const route of routes) {
    if (seen.has(route.id)) continue;
    seen.add(route.id);
    result.push(route);
  }
  return result;
}

/** XML 屬性／文字中的保留字元跳脫，避免組出的 GPX 被當成標籤。 */
function escapeGpxText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * 把熱門路線組成 GPX 1.1 `<trk>` 字串。
 *
 * 不寫 `<ele>`／`<time>`：`parseGpxPointElements` 對缺 ele 的點以 0 處理且不丟點；
 * 缺時間戳時 `splitGpxSegmentOnDistanceJumps` 不會誤切段。
 */
export function buildGpxXmlFromPopularRoute(route: PopularRoute): string | null {
  if (route.points.length < POPULAR_ROUTE_MIN_POINTS) return null;
  const name = escapeGpxText(route.name);
  const trkpts = route.points
    .map((point) => {
      const lat = point.lat.toFixed(6);
      const lon = point.lon.toFixed(6);
      if (typeof point.ele === "number" && Number.isFinite(point.ele)) {
        return `      <trkpt lat="${lat}" lon="${lon}"><ele>${point.ele.toFixed(1)}</ele></trkpt>`;
      }
      return `      <trkpt lat="${lat}" lon="${lon}"/>`;
    })
    .join("\n");
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="bike_assistant" xmlns="http://www.topografix.com/GPX/1/1">',
    "  <trk>",
    `    <name>${name}</name>`,
    "    <trkseg>",
    trkpts,
    "    </trkseg>",
    "  </trk>",
    "</gpx>",
    "",
  ].join("\n");
}
