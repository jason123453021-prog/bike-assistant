/**
 * 熱門路線資料來源（Popular Route Sources）
 *
 * 三個來源的查詢實作＋聚合；全部使用 AbortController 逾時保護，
 * 任何單一來源失敗都**不會**讓其他來源失效（Promise.all 語意＋各自 try/catch）。
 *
 *  - overpass：OpenStreetMap Overpass 的 route=bicycle／route=hiking relation，
 *    以名稱正規化搜尋（免金鑰；限台灣 bbox 減少誤命中與流量）。
 *  - tdx：交通部 TDX 運輸資料平台的觀光署 CyclingRoute（自行車路線）與
 *    Trail（步道）；需要使用者於設定頁填入 ClientId／ClientSecret（免費申請）。
 *  - custom：使用者提供的資料網址（涵蓋政府開放資料 data.gov.tw 直連資料集與
 *    自有 API）；支援 TDX 式 JSON 陣列、GeoJSON FeatureCollection、GPX XML。
 *
 * 依 `.clinerules` §3.1／§3.2：顯式型別、I/O 一律 async/await、可恢復錯誤回報不靜默。
 */

import { reportRecoverableIssue } from "./release-safe-log";
import { POI_OVERPASS_ENDPOINTS } from "./poi-layer";
import { parseGpx } from "./gpx-parser";
import {
  buildGpxXmlFromPopularRoute,
  createPopularRoute,
  dedupePopularRoutes,
  POPULAR_ROUTE_MAX_POINTS,
  POPULAR_ROUTE_MAX_RESULTS_PER_SOURCE,
  type PopularRoute,
  type PopularRoutePoint,
  type PopularRouteSport,
  type PopularRouteSource,
} from "./popular-routes";

/** 每個來源查詢的逾時時間。 */
export const POPULAR_ROUTE_REQUEST_TIMEOUT_MS = 10_000;
/** TDX 存取權杖端點（Keycloak；官方文件慣例）。 */
export const TDX_TOKEN_URL =
  "https://tdx.transportdata.tw/auth/realms/TDXConnect/protocol/openid-connect/token";
/** TDX 觀光 API 基底網址。 */
export const TDX_API_BASE_URL = "https://tdx.transportdata.tw/api/basic/v2/Tourism";
/** 熱門路線查詢限縮的台灣範圍（Overpass bbox：south,west,north,east）。 */
export const POPULAR_ROUTE_TW_BBOX = "21.80,119.90,25.40,122.10";

export interface PopularRouteSourceResult {
  source: PopularRouteSource;
  routes: PopularRoute[];
  /** 來源無法查詢的原因（例如 TDX 未設定金鑰）；供 UI 顯示提示。 */
  skippedReason?: "missing-credentials";
  /** 來源自身的錯誤訊息（逾時／網路／解析）；聚合後供 UI 顯示。 */
  error?: string;
}

async function fetchTextWithTimeout(
  url: string,
  timeoutMs: number,
  init?: RequestInit,
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJsonWithTimeout(
  url: string,
  timeoutMs: number,
  init?: RequestInit,
): Promise<unknown> {
  const text = await fetchTextWithTimeout(url, timeoutMs, init);
  return JSON.parse(text) as unknown;
}

// ─── Overpass 來源 ────────────────────────────────────────────────────────────

type OverpassGeometry = { lat?: unknown; lon?: unknown };

type OverpassMember = {
  type?: unknown;
  ref?: unknown;
  role?: unknown;
  geometry?: unknown;
};

type OverpassElement = {
  type?: unknown;
  id?: unknown;
  tags?: Record<string, string | undefined>;
  members?: unknown;
  geometry?: unknown;
};

/** Overpass 名稱查詢的 regex 跳脫（查詢值會放進 `["name"~"..."]`）。 */
export function escapeOverpassRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** 組 Overpass 查詢：熱門單車／登山網絡 relation，限台灣 bbox。 */
export function buildOverpassPopularRouteQuery(
  query: string,
  sport: PopularRouteSport,
): string {
  const routeTag = sport === "hiking" ? "hiking" : "bicycle";
  const networkTags = sport === "hiking" ? '["network"~"nwn|rwn"]' : '["network"~"ncn|rcn"]';
  const keyword = escapeOverpassRegex(query.trim());
  const nameFilter = keyword ? `["name"~"${keyword}",i]` : '["name"]';
  return `[out:json][timeout:10];
(
  rel["route"="${routeTag}"]${networkTags}${nameFilter}(${POPULAR_ROUTE_TW_BBOX});
);
out tags geometry ${POPULAR_ROUTE_MAX_RESULTS_PER_SOURCE};`;
}

/** 從 Overpass relation 的 members geometry 依序接出座標序列。 */
export function extractOverpassRelationPoints(element: OverpassElement): PopularRoutePoint[] {
  if (!Array.isArray(element.members)) return [];
  const points: PopularRoutePoint[] = [];
  for (const member of element.members) {
    if (!member || typeof member !== "object") continue;
    const raw = member as OverpassMember;
    if (!Array.isArray(raw.geometry)) continue;
    for (const coordinate of raw.geometry) {
      if (!coordinate || typeof coordinate !== "object") continue;
      const value = coordinate as OverpassGeometry;
      const lat = typeof value.lat === "number" ? value.lat : Number.NaN;
      const lon = typeof value.lon === "number" ? value.lon : Number.NaN;
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      points.push({ lat, lon });
    }
  }
  return points;
}

export async function searchOverpassPopularRoutes(
  query: string,
  sport: PopularRouteSport,
): Promise<PopularRouteSourceResult> {
  const body = `data=${encodeURIComponent(buildOverpassPopularRouteQuery(query, sport))}`;
  let lastError: unknown = null;
  for (const endpoint of POI_OVERPASS_ENDPOINTS) {
    try {
      const payload = await fetchJsonWithTimeout(endpoint, POPULAR_ROUTE_REQUEST_TIMEOUT_MS, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      });
      const root = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
      const elements = Array.isArray(root?.elements) ? (root?.elements as unknown[]) : [];
      const routes: PopularRoute[] = [];
      for (const entry of elements) {
        if (!entry || typeof entry !== "object") continue;
        const element = entry as OverpassElement;
        if (element.type !== "relation") continue;
        const tags = element.tags ?? {};
        const name = tags.name ?? tags["name:zh"];
        const routeId =
          typeof element.id === "number" || typeof element.id === "string" ? String(element.id) : "";
        const route = createPopularRoute({
          id: `overpass-${routeId}`,
          name,
          sport,
          source: "overpass",
          points: extractOverpassRelationPoints(element),
        });
        if (!route) continue;
        routes.push(route);
        if (routes.length >= POPULAR_ROUTE_MAX_RESULTS_PER_SOURCE) break;
      }
      return { source: "overpass", routes };
    } catch (error) {
      lastError = error;
    }
  }
  reportRecoverableIssue("[PopularRoutes] Overpass 查詢失敗", lastError);
  return {
    source: "overpass",
    routes: [],
    error: lastError instanceof Error ? lastError.message : "overpass unavailable",
  };
}

// ─── TDX 來源 ─────────────────────────────────────────────────────────────────

/** 向 TDX 換取存取權杖（OAuth2 client_credentials，官方文件慣例）。 */
export async function requestTdxAccessToken(
  clientId: string,
  clientSecret: string,
  timeoutMs: number = POPULAR_ROUTE_REQUEST_TIMEOUT_MS,
): Promise<string | null> {
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: clientId,
    client_secret: clientSecret,
  });
  try {
    const payload = (await fetchJsonWithTimeout(TDX_TOKEN_URL, timeoutMs, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    })) as Record<string, unknown> | null;
    const token = payload && typeof payload.access_token === "string" ? payload.access_token : "";
    return token || null;
  } catch (error) {
    reportRecoverableIssue("[PopularRoutes] TDX 權杖取得失敗", error);
    return null;
  }
}

/** 組 TDX 觀光 API 查詢網址：單車 = CyclingRoute、登山 = Trail。 */
export function buildTdxRoutesUrl(sport: PopularRouteSport, query: string): string {
  const dataset = sport === "hiking" ? "Trail" : "CyclingRoute";
  const keyword = query.trim().replace(/'/g, "''");
  const nameField = sport === "hiking" ? "TrailName/zh_tw" : "RouteName/zh_tw";
  const filter = keyword ? `&$filter=contains(${nameField},'${keyword}')` : "";
  return `${TDX_API_BASE_URL}/${dataset}?$top=${POPULAR_ROUTE_MAX_RESULTS_PER_SOURCE}${filter}&$format=JSON`;
}

type TdxRouteEntry = {
  RouteUID?: unknown;
  TrailUID?: unknown;
  RouteName?: unknown;
  TrailName?: unknown;
  CyclingLength?: unknown;
  TrailLength?: unknown;
  Geometry?: unknown;
};

type LocalizedText = { zh_tw?: unknown; en?: unknown };

/** 讀取 TDX 多語系名稱（物件 {zh_tw, en} 或字串）。 */
export function readTdxRouteName(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const raw = value as LocalizedText;
    if (typeof raw.zh_tw === "string") return raw.zh_tw;
    if (typeof raw.en === "string") return raw.en;
  }
  return "";
}

/** 讀取 TDX Geometry（GeoJSON 字串或物件）的第一條 LineString 座標。 */
export function extractTdxGeometryPoints(value: unknown): PopularRoutePoint[] {
  if (!value) return [];
  let geometry: unknown = value;
  if (typeof value === "string") {
    try {
      geometry = JSON.parse(value) as unknown;
    } catch {
      return [];
    }
  }
  if (!geometry || typeof geometry !== "object") return [];
  const raw = geometry as Record<string, unknown>;
  const coordinates = Array.isArray(raw.coordinates) ? raw.coordinates : null;
  if (!coordinates) return [];
  // MultiLineString：[[[lon,lat],…],…]；LineString：[[lon,lat],…]
  let line: unknown[] | null = null;
  if (Array.isArray(coordinates[0]) && Array.isArray((coordinates[0] as unknown[])[0])) {
    const firstLine = coordinates[0] as unknown[];
    line = Array.isArray(firstLine) ? firstLine : null;
  } else if (Array.isArray(coordinates[0])) {
    line = coordinates as unknown[];
  }
  if (!line) return [];
  const points: PopularRoutePoint[] = [];
  for (const entry of line) {
    if (!Array.isArray(entry) || entry.length < 2) continue;
    const lon = typeof entry[0] === "number" ? entry[0] : Number(entry[0]);
    const lat = typeof entry[1] === "number" ? entry[1] : Number(entry[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    points.push({ lat, lon });
  }
  return points;
}

export async function searchTdxPopularRoutes(
  query: string,
  sport: PopularRouteSport,
  clientId: unknown,
  clientSecret: unknown,
): Promise<PopularRouteSourceResult> {
  const id = typeof clientId === "string" ? clientId.trim() : "";
  const secret = typeof clientSecret === "string" ? clientSecret.trim() : "";
  if (!id || !secret) {
    return { source: "tdx", routes: [], skippedReason: "missing-credentials" };
  }
  try {
    const token = await requestTdxAccessToken(id, secret);
    if (!token) {
      return { source: "tdx", routes: [], error: "tdx token unavailable" };
    }
    const payload = await fetchJsonWithTimeout(
      buildTdxRoutesUrl(sport, query),
      POPULAR_ROUTE_REQUEST_TIMEOUT_MS,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    const entries = Array.isArray(payload) ? payload : [];
    const routes: PopularRoute[] = [];
    for (const entry of entries) {
      if (!entry || typeof entry !== "object") continue;
      const raw = entry as TdxRouteEntry;
      const uid =
        typeof raw.RouteUID === "string"
          ? raw.RouteUID
          : typeof raw.TrailUID === "string"
            ? raw.TrailUID
            : "";
      const name = readTdxRouteName(raw.RouteName ?? raw.TrailName);
      const lengthValue = sport === "hiking" ? raw.TrailLength : raw.CyclingLength;
      const route = createPopularRoute({
        id: `tdx-${uid || name}`,
        name,
        sport,
        source: "tdx",
        points: extractTdxGeometryPoints(raw.Geometry),
        distanceM: typeof lengthValue === "number" ? lengthValue : undefined,
      });
      if (!route) continue;
      routes.push(route);
      if (routes.length >= POPULAR_ROUTE_MAX_RESULTS_PER_SOURCE) break;
    }
    return { source: "tdx", routes };
  } catch (error) {
    reportRecoverableIssue("[PopularRoutes] TDX 查詢失敗", error);
    return {
      source: "tdx",
      routes: [],
      error: error instanceof Error ? error.message : "tdx unavailable",
    };
  }
}

// ─── 自訂 URL 來源（涵蓋 data.gov.tw 資料集與使用者自有 API）─────────────────

type GeoJsonFeature = {
  geometry?: unknown;
  properties?: Record<string, unknown>;
};

/** 從 GeoJSON feature 取名稱（properties 常見名稱鍵依序嘗試）。 */
export function readGeoJsonFeatureName(
  properties: Record<string, unknown> | undefined,
): string {
  if (!properties) return "";
  for (const key of ["name", "title", "Name", "NAME", "TRAILNAME", "ROUTE_NAME"]) {
    const value = properties[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return "";
}

/** 從 GeoJSON geometry（LineString／MultiLineString）取座標序列。 */
export function extractGeoJsonGeometryPoints(geometry: unknown): PopularRoutePoint[] {
  if (!geometry || typeof geometry !== "object") return [];
  const raw = geometry as Record<string, unknown>;
  if (!Array.isArray(raw.coordinates)) return [];
  const flatten = (value: unknown): PopularRoutePoint[] => {
    if (!Array.isArray(value)) return [];
    // LineString：[[lon,lat],…]（元素為數字陣列）
    if (value.length >= 2 && Array.isArray(value[0]) && typeof value[0][0] === "number") {
      const points: PopularRoutePoint[] = [];
      for (const entry of value) {
        if (!Array.isArray(entry) || entry.length < 2) continue;
        const lon = typeof entry[0] === "number" ? entry[0] : Number(entry[0]);
        const lat = typeof entry[1] === "number" ? entry[1] : Number(entry[1]);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
        points.push({ lat, lon });
      }
      return points;
    }
    // MultiLineString：逐一遞迴合併
    const merged: PopularRoutePoint[] = [];
    for (const entry of value) {
      merged.push(...flatten(entry));
      if (merged.length >= POPULAR_ROUTE_MAX_POINTS) break;
    }
    return merged.slice(0, POPULAR_ROUTE_MAX_POINTS);
  };
  return flatten(raw.coordinates);
}

/**
 * 解析自訂來源的回應內容；依內容自動判別三種格式：
 * 1) GPX XML（以 `<` 開頭）
 * 2) GeoJSON FeatureCollection
 * 3) TDX 式 JSON 陣列（RouteName／TrailName＋Geometry），或 `{data|records|features: [...]}` 包裝
 */
export function parsePopularCustomPayload(
  payloadText: string,
  query: string,
  sport: PopularRouteSport,
): PopularRoute[] {
  const trimmed = payloadText.trim();
  if (!trimmed) return [];

  // 1) GPX XML
  if (trimmed.startsWith("<")) {
    const parsed = parseGpx(trimmed);
    if (!parsed) return [];
    const keyword = query.trim().toLowerCase();
    if (keyword && !parsed.name.toLowerCase().includes(keyword)) return [];
    const route = createPopularRoute({
      id: `custom-gpx-${parsed.name}`,
      name: parsed.name,
      sport,
      source: "custom",
      points: parsed.points,
      distanceM: parsed.totalDistance,
    });
    return route ? [route] : [];
  }

  // 2/3) JSON
  let payload: unknown;
  try {
    payload = JSON.parse(trimmed) as unknown;
  } catch {
    return [];
  }

  // 支援 CKAN 式包裝：{data|records|features:…} 或 {result:{records|features|data:…}}
  const unwrapList = (value: unknown): unknown[] | null => {
    if (Array.isArray(value)) return value;
    if (!value || typeof value !== "object") return null;
    const raw = value as Record<string, unknown>;
    for (const key of ["data", "records", "features"]) {
      if (Array.isArray(raw[key])) return raw[key];
    }
    if (raw.result && typeof raw.result === "object") {
      const nested = raw.result as Record<string, unknown>;
      for (const key of ["records", "features", "data"]) {
        if (Array.isArray(nested[key])) return nested[key];
      }
    }
    return null;
  };

  // GeoJSON FeatureCollection
  const isGeoJson =
    payload !== null &&
    typeof payload === "object" &&
    (payload as { type?: unknown }).type === "FeatureCollection";
  if (isGeoJson) {
    const features = unwrapList(payload) ?? [];
    const routes: PopularRoute[] = [];
    for (const feature of features) {
      if (!feature || typeof feature !== "object") continue;
      const raw = feature as GeoJsonFeature;
      const name = readGeoJsonFeatureName(raw.properties);
      const geometry = raw.geometry as Record<string, unknown> | undefined;
      const distanceValue = raw.properties?.distance ?? raw.properties?.length;
      const route = createPopularRoute({
        id: `custom-geojson-${name}`,
        name,
        sport,
        source: "custom",
        points: extractGeoJsonGeometryPoints(geometry),
        distanceM: typeof distanceValue === "number" ? distanceValue : undefined,
      });
      if (!route) continue;
      routes.push(route);
      if (routes.length >= POPULAR_ROUTE_MAX_RESULTS_PER_SOURCE) break;
    }
    return routes;
  }

  // TDX 式 / records 式 JSON 陣列
  const entries = unwrapList(payload);
  if (!entries) return [];
  const routes: PopularRoute[] = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as TdxRouteEntry & Record<string, unknown>;
    const name =
      readTdxRouteName(raw.RouteName) ||
      readTdxRouteName(raw.TrailName) ||
      (typeof raw.name === "string" ? raw.name : "");
    const lengthValue =
      (typeof raw.CyclingLength === "number" ? raw.CyclingLength : undefined) ??
      (typeof raw.TrailLength === "number" ? raw.TrailLength : undefined) ??
      (typeof raw.distance === "number" ? raw.distance : undefined);
    const points =
      extractTdxGeometryPoints(raw.Geometry) || extractGeoJsonGeometryPoints(raw.geometry);
    const route = createPopularRoute({
      id: `custom-${String(raw.RouteUID ?? raw.TrailUID ?? raw.id ?? name)}`,
      name,
      sport,
      source: "custom",
      points,
      distanceM: lengthValue,
    });
    if (!route) continue;
    routes.push(route);
    if (routes.length >= POPULAR_ROUTE_MAX_RESULTS_PER_SOURCE) break;
  }
  return routes;
}

export async function searchCustomPopularRoutes(
  url: unknown,
  query: string,
  sport: PopularRouteSport,
): Promise<PopularRouteSourceResult> {
  const endpoint = typeof url === "string" ? url.trim() : "";
  if (!endpoint) {
    return { source: "custom", routes: [], skippedReason: "missing-credentials" };
  }
  try {
    const payloadText = await fetchTextWithTimeout(endpoint, POPULAR_ROUTE_REQUEST_TIMEOUT_MS, {
      headers: {
        Accept: "application/json, application/gpx+xml, application/xml, text/xml, */*",
      },
    });
    return { source: "custom", routes: parsePopularCustomPayload(payloadText, query, sport) };
  } catch (error) {
    reportRecoverableIssue("[PopularRoutes] 自訂來源查詢失敗", error);
    return {
      source: "custom",
      routes: [],
      error: error instanceof Error ? error.message : "custom source unavailable",
    };
  }
}

// ─── 聚合 ─────────────────────────────────────────────────────────────────────

export interface SearchPopularRoutesInput {
  query: string;
  sport: PopularRouteSport;
  tdxClientId?: unknown;
  tdxClientSecret?: unknown;
  customUrl?: unknown;
}

/**
 * 併行查詢三個來源；單一來源失敗不影響其他來源。
 * 結果依 overpass → tdx → custom 順序合併並依 `id` 去重。
 */
export async function searchPopularRoutesAllSources(
  input: SearchPopularRoutesInput,
): Promise<PopularRouteSourceResult[]> {
  const [overpass, tdx, custom] = await Promise.all([
    searchOverpassPopularRoutes(input.query, input.sport),
    searchTdxPopularRoutes(
      input.query,
      input.sport,
      input.tdxClientId,
      input.tdxClientSecret,
    ),
    searchCustomPopularRoutes(input.customUrl, input.query, input.sport),
  ]);
  const merged = dedupePopularRoutes([
    ...overpass.routes,
    ...tdx.routes,
    ...custom.routes,
  ]);
  // 去重後重分配回各來源結果（保持來源標籤正確）。
  const assign = (source: PopularRouteSourceResult): PopularRouteSourceResult => ({
    ...source,
    routes: merged.filter((route) => route.source === source.source),
  });
  return [assign(overpass), assign(tdx), assign(custom)];
}

/** 把熱門路線轉成 GPX 字串（供畫面走既有 `parseGpx` 匯入路徑）。 */
export function popularRouteToGpxXml(route: PopularRoute): string | null {
  return buildGpxXmlFromPopularRoute(route);
}
