/**
 * route-service.ts
 *
 * 提供自行車路由計算功能，支援兩種路由引擎：
 *
 * 1. Brouter（自行車道優先模式）
 *    - 端點：https://brouter.de/brouter
 *    - Profile：trekking（對 highway=cycleway 有最高路權）
 *    - 回傳格式：GeoJSON FeatureCollection
 *
 * 2. OSM Bike Router（一般道路自行車模式）
 *    - 端點：https://routing.openstreetmap.de/routed-bike
 *    - 使用 OSM 的自行車設定檔，遵守自行車可通行性、單行與轉向限制
 *    - 回傳格式：OSRM JSON + polyline6 幾何
 *
 * 注意：兩個公開端點均有流量限制，僅供開發/示範用途。
 */

import { reportRecoverableIssue } from './release-safe-log';
import { clampHaversineTerm } from "./geo-distance";
import {
  FAMILIARITY_SWITCH_RATIO,
  routeFamiliarityRatio,
} from "./route-familiarity";

export interface RouteCoordinate {
  latitude: number;
  longitude: number;
}

export interface TurnStep {
  /** 轉彎指令（中文） */
  instruction: string;
  /** 距下一個轉彎點的距離（公尺） */
  distanceM: number;
  /** 轉彎點座標 */
  location: RouteCoordinate;
}

export interface RouteResult {
  /** 路徑座標點陣列（沿道路） */
  coordinates: RouteCoordinate[];
  /** 路徑總距離（公尺） */
  distanceM: number;
  /** 預估騎乘時間（秒） */
  durationSec: number;
  /** 轉彎指令陣列 */
  steps: TurnStep[];
  /**
   * 路線上的號誌化路口數量（Brouter 路段標籤 crossing=traffic_signals）。
   * 只有 Brouter 候選路線能提供此資訊；OSRM 候選路線為 undefined。
   */
  trafficSignalCount?: number;
  /**
   * 與 `coordinates` 等長的海拔陣列（公尺）。
   * 只有 Brouter 候選路線能提供此資訊；OSRM 候選路線為 undefined。
   */
  elevations?: number[];
}

// ── Brouter 設定 ──────────────────────────────────────────────
const BROUTER_HOST = "https://brouter.de/brouter";
// trekking profile：對自行車道（highway=cycleway）有最高路權，
// 同時也接受 highway=footway bicycle=yes，適合台灣自行車道環境
const BROUTER_CYCLEWAY_PROFILE = "trekking";
// fastbike profile：偏向一般車道等較直接的路網，用於評估「一般車道紅綠燈多寡」。
const BROUTER_ROAD_PROFILE = "fastbike";

// ── OSM 專用自行車路由設定 ──────────────────────────────────────
// routed-bike 的 URL profile 名稱固定為 driving；伺服器實際載入的是自行車設定檔。
const OSM_BIKE_ROUTE_HOST = "https://routing.openstreetmap.de/routed-bike/route/v1/driving";

// 請求逾時（ms）
const FETCH_TIMEOUT_MS = 10000;
/**
 * Brouter 公開端點在短時間內連續請求時會回 403（限流）或逾時。
 * 這類失敗是暫時性的；退避後重試一次即可恢復「自行車道優先」的路線，
 * 否則會靜默退回一般道路候選（使用者看到的就會是繞路感較重的那條）。
 */
const BROUTER_RETRY_DELAY_MS = 700;
/** Brouter 每個 profile 的嘗試次數（首次 ＋ 1 次重試）。 */
const BROUTER_MAX_ATTEMPTS = 2;
// 端點被吸附到道路時可接受的最遠距離；超出即視為目標落在不可通行區域。
const MAX_ENDPOINT_SNAP_DISTANCE_M = 120;
/**
 * 自行車道路線距離多出此比例以上時，視為不合理繞路。
 * R87：對標 Strava「不無謂繞路」的規劃核心——門檻由 1.3 收緊至 1.15，
 * 讓自行車道偏好只在小幅繞路時採用（Strava 預設路線相當直接）。
 */
export const CYCLEWAY_MAX_DETOUR_RATIO = 1.15;
/** 僅因極小時間差不放棄自行車道；超過此比例才視為明顯較慢。 */
export const CYCLEWAY_MAX_DURATION_RATIO = 1.2;
/**
 * 「一般車道紅綠燈不多」的門檻：每公里號誌化路口數。
 * 自行車道明顯繞路時，只有低於此密度的一般車道才會被納入規劃。
 */
export const LOW_TRAFFIC_SIGNAL_DENSITY_PER_KM = 1.2;
/**
 * 自行車道繞路過於極端時的上限比例。
 * 即使一般車道紅綠燈偏多，超過此比例仍會改走一般車道，避免產生不合常理的導航時間。
 */
export const CYCLEWAY_EXTREME_DETOUR_RATIO = 1.6;

/** 依路線長度換算號誌化路口密度（每公里）。 */
export function trafficSignalDensityPerKm(trafficSignalCount: number, distanceM: number): number {
  const km = Math.max(0.1, distanceM / 1000);
  return trafficSignalCount / km;
}

/**
 * 判斷候選路線是否屬於「紅綠燈不多」的一般車道。
 * 沒有號誌資料時回傳 false，維持原本「不因繞路以外的理由切換車道」的保守行為。
 */
export function isLowTrafficSignalRoute(route: RouteResult, signalCount?: number | null): boolean {
  const count = signalCount ?? route.trafficSignalCount;
  if (count === undefined || count === null || !Number.isFinite(count)) return false;
  return trafficSignalDensityPerKm(count, route.distanceM) <= LOW_TRAFFIC_SIGNAL_DENSITY_PER_KM;
}

// ── OSRM 輔助函數 ─────────────────────────────────────────────

function translateModifier(modifier: string): string {
  const map: Record<string, string> = {
    "left": "左轉",
    "right": "右轉",
    "slight left": "稍向左",
    "slight right": "稍向右",
    "sharp left": "銳角左轉",
    "sharp right": "銳角右轉",
    "straight": "直行",
    "uturn": "迴轉",
    "u-turn": "迴轉",
  };
  return map[modifier?.toLowerCase()] ?? modifier ?? "";
}

function translateType(type: string): string {
  const map: Record<string, string> = {
    "turn": "轉彎",
    "new name": "進入",
    "depart": "出發",
    "arrive": "到達目的地",
    "merge": "匯入",
    "on ramp": "上匝道",
    "off ramp": "下匝道",
    "fork": "分岔",
    "end of road": "路尾",
    "roundabout": "圓環",
    "rotary": "圓環",
    "continue": "繼續前進",
    "use lane": "使用車道",
  };
  return map[type?.toLowerCase()] ?? type ?? "";
}

/** OSRM steps 元素的最小介面（僅取本專案實際使用的欄位）。 */
interface OsrmStep {
  distance?: number;
  maneuver?: {
    type?: string;
    modifier?: string;
    location?: number[];
  };
}

function parseOsrmSteps(steps: OsrmStep[]): TurnStep[] {
  if (!steps || !Array.isArray(steps)) return [];
  return steps
    .filter((s) => s?.maneuver)
    .map((s) => {
      const type = s.maneuver?.type ?? "";
      const modifier = s.maneuver?.modifier ?? "";
      const loc = s.maneuver?.location ?? [0, 0];
      let instruction = "";
      if (type === "depart") {
        instruction = "出發，進入路線";
      } else if (type === "arrive") {
        instruction = "到達目的地";
      } else {
        const typeStr = translateType(type);
        const modStr = translateModifier(modifier);
        instruction = modStr ? `${modStr}${typeStr !== "轉彎" ? "，" + typeStr : ""}` : typeStr;
      }
      return {
        instruction: instruction || "繼續前進",
        distanceM: Math.round(s.distance ?? 0),
        location: { latitude: loc[1], longitude: loc[0] },
      };
    });
}

function decodePolyline6(encoded: string): RouteCoordinate[] {
  const coords: RouteCoordinate[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte: number;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    const deltaLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += deltaLat;

    shift = 0;
    result = 0;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    const deltaLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += deltaLng;

    coords.push({ latitude: lat / 1e6, longitude: lng / 1e6 });
  }

  return coords;
}

// ── Brouter 輔助函數 ──────────────────────────────────────────

/**
 * 解析 Brouter messages 陣列為轉彎指令
 * Brouter messages 格式：[header_row, ...data_rows]
 * 每個 data_row：[Longitude, Latitude, Elevation, Distance, CostPerKm, ElevCost, TurnCost, NodeCost, InitialCost, WayTags, NodeTags, Time, Energy]
 */
function parseBrouterMessages(messages: string[][]): TurnStep[] {
  if (!messages || messages.length < 2) return [];
  const steps: TurnStep[] = [];
  // 跳過第一行（header），從第二行開始
  for (let i = 1; i < messages.length; i++) {
    const row = messages[i];
    if (!row || row.length < 11) continue;
    const lon = parseInt(row[0], 10) / 1e7;
    const lat = parseInt(row[1], 10) / 1e7;
    const distM = parseInt(row[3], 10);
    const turnCost = parseInt(row[6], 10);
    const wayTags = row[9] ?? "";
    const nodeTags = row[10] ?? "";

    // 只在有轉彎成本或有路口標籤時才產生指令
    if (turnCost > 0 || nodeTags.includes("crossing") || nodeTags.includes("junction")) {
      let instruction = "繼續前進";
      if (nodeTags.includes("crossing=traffic_signals")) {
        instruction = "注意號誌路口";
      } else if (nodeTags.includes("crossing")) {
        instruction = "注意路口";
      } else if (wayTags.includes("highway=cycleway")) {
        instruction = "進入自行車道";
      } else if (wayTags.includes("highway=footway")) {
        instruction = "進入人行自行車道";
      }
      steps.push({
        instruction,
        distanceM: distM,
        location: { latitude: lat, longitude: lon },
      });
    }
  }
  return steps;
}

/**
 * 計算 Brouter messages 內的號誌化路口數量（crossing=traffic_signals）。
 * 用於「自行車道繞路時，一般車道紅綠燈是否不多」的判斷。
 */
export function countTrafficSignals(messages: string[][] | undefined | null): number {
  if (!messages || messages.length < 2) return 0;
  let count = 0;
  for (let i = 1; i < messages.length; i++) {
    const nodeTags = messages[i]?.[10] ?? "";
    if (nodeTags.includes("crossing=traffic_signals")) count++;
  }
  return count;
}

/**
 * 計算兩點間的 Haversine 距離（公尺）
 */
function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) ** 2;
  const term = clampHaversineTerm(a);
  return R * 2 * Math.atan2(Math.sqrt(term), Math.sqrt(1 - term));
}

/**
 * 確認路由引擎將起訖點吸附到合理距離內的可通行道路。
 * 避免端點落在河川、封閉區、匝道或無法進出的路段時繪製誤導性的直連線。
 */
export function hasUsableRouteEndpoints(
  coordinates: RouteCoordinate[],
  from: RouteCoordinate,
  to: RouteCoordinate,
  maxSnapDistanceM: number = MAX_ENDPOINT_SNAP_DISTANCE_M,
): boolean {
  if (coordinates.length < 2) return false;
  const first = coordinates[0];
  const last = coordinates[coordinates.length - 1];
  return (
    haversine(from.latitude, from.longitude, first.latitude, first.longitude) <= maxSnapDistanceM &&
    haversine(to.latitude, to.longitude, last.latitude, last.longitude) <= maxSnapDistanceM
  );
}

/**
 * 確認路由引擎將**所有**途經點吸附到合理距離內的可通行道路（R50 多點規劃）。
 * 任一端點吸附過遠即視為不可用，避免繪製誤導性的直連線。
 */
export function hasUsableRouteWaypoints(
  coordinates: RouteCoordinate[],
  waypoints: readonly RouteCoordinate[],
  maxSnapDistanceM: number = MAX_ENDPOINT_SNAP_DISTANCE_M,
): boolean {
  if (coordinates.length < 2 || waypoints.length < 2) return false;
  const first = coordinates[0];
  const last = coordinates[coordinates.length - 1];
  const start = waypoints[0];
  const end = waypoints[waypoints.length - 1];
  return (
    haversine(start.latitude, start.longitude, first.latitude, first.longitude) <=
      maxSnapDistanceM &&
    haversine(end.latitude, end.longitude, last.latitude, last.longitude) <=
      maxSnapDistanceM
  );
}

// ── 主要路由函數 ──────────────────────────────────────────────

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * 單次 Brouter 請求結果。
 * `retryable` 只對「暫時性失敗」（HTTP 錯誤、逾時、網路錯誤）為 true；
 * 「查無路線」與「端點吸附過遠」屬確定性失敗，重試沒有意義。
 */
interface BrouterAttempt {
  route: RouteResult | null;
  retryable: boolean;
}

/**
 * 使用 Brouter trekking profile 計算自行車道優先路由（單次嘗試）
 */
async function fetchBrouterRouteOnce(
  from: RouteCoordinate,
  to: RouteCoordinate,
  profile: string
): Promise<BrouterAttempt> {
  const url =
    `${BROUTER_HOST}?lonlats=${from.longitude},${from.latitude}|${to.longitude},${to.latitude}` +
    `&profile=${profile}&alternativeidx=0&format=geojson`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!response.ok) {
      reportRecoverableIssue("[RouteService] Brouter HTTP error", response.status);
      return { route: null, retryable: true };
    }

    const data = await response.json();

    if (!data.features || data.features.length === 0) {
      reportRecoverableIssue("[RouteService] Brouter no route found");
      return { route: null, retryable: false };
    }

    const feature = data.features[0];
    const props = feature.properties ?? {};
    const geomCoords: number[][] = feature.geometry?.coordinates ?? [];

    // Brouter GeoJSON 座標格式：[lon, lat, ele]
    const coordinates: RouteCoordinate[] = geomCoords.map((c: number[]) => ({
      latitude: c[1],
      longitude: c[0],
    }));
    const elevations = geomCoords.map((c: number[]) =>
      Number.isFinite(c[2]) ? c[2] : 0,
    );

    const distanceM = parseInt(props["track-length"] ?? "0", 10);
    const durationSec = parseInt(props["total-time"] ?? "0", 10);
    const messages: string[][] = props["messages"] ?? [];
    const steps = parseBrouterMessages(messages);
    const trafficSignalCount = countTrafficSignals(messages);

    if (!hasUsableRouteEndpoints(coordinates, from, to)) {
      reportRecoverableIssue("[RouteService] Brouter endpoint snap is too far from a routable road");
      return { route: null, retryable: false };
    }

    return {
      route: { coordinates, distanceM, durationSec, steps, trafficSignalCount, elevations },
      retryable: false,
    };
  } catch (err) {
    clearTimeout(timeoutId);
    if ((err as Error).name === "AbortError") {
      reportRecoverableIssue("[RouteService] Brouter request timed out");
    } else {
      reportRecoverableIssue("[RouteService] Brouter fetch error", err);
    }
    return { route: null, retryable: true };
  }
}

/**
 * 使用 Brouter profile 計算路由；暫時性失敗（限流／逾時）會退避重試一次。
 */
async function fetchBrouterRoute(
  from: RouteCoordinate,
  to: RouteCoordinate,
  profile: string = BROUTER_CYCLEWAY_PROFILE
): Promise<RouteResult | null> {
  for (let attempt = 0; attempt < BROUTER_MAX_ATTEMPTS; attempt += 1) {
    const { route, retryable } = await fetchBrouterRouteOnce(from, to, profile);
    if (route) return route;
    if (!retryable || attempt + 1 >= BROUTER_MAX_ATTEMPTS) return null;
    await delayMs(BROUTER_RETRY_DELAY_MS);
  }
  return null;
}

/**
 * 使用 OSM 專用自行車路由服務計算一般道路路由。
 * 請求禁止使用本機／代理快取，讓新規劃優先採用服務端最新 OSM 道路資料。
 */
async function fetchOsrmRoute(
  from: RouteCoordinate,
  to: RouteCoordinate
): Promise<RouteResult | null> {
  const url =
    `${OSM_BIKE_ROUTE_HOST}/${from.longitude},${from.latitude};${to.longitude},${to.latitude}` +
    `?overview=full&geometries=polyline6&steps=true&alternatives=false&continue_straight=false`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      reportRecoverableIssue("[RouteService] OSRM HTTP error", response.status);
      return null;
    }

    const data = await response.json();

    if (data.code !== "Ok" || !data.routes || data.routes.length === 0) {
      reportRecoverableIssue("[RouteService] OSRM no route found", data.code);
      return null;
    }

    const route = data.routes[0];
    const coordinates = decodePolyline6(route.geometry);
    if (!hasUsableRouteEndpoints(coordinates, from, to)) {
      reportRecoverableIssue("[RouteService] OSM bike endpoint snap is too far from a routable road");
      return null;
    }
    const allSteps: OsrmStep[] = [];
    for (const leg of route.legs ?? []) {
      if (leg.steps) allSteps.push(...leg.steps);
    }
    const steps = parseOsrmSteps(allSteps);

    return {
      coordinates,
      distanceM: Math.round(route.distance),
      durationSec: Math.round(route.duration),
      steps,
    };
  } catch (err) {
    clearTimeout(timeoutId);
    if ((err as Error).name === "AbortError") {
      reportRecoverableIssue("[RouteService] OSRM request timed out");
    } else {
      reportRecoverableIssue("[RouteService] OSRM fetch error", err);
    }
    return null;
  }
}

/**
 * 計算從起點到終點的自行車路由
 *
 * @param from            起點座標（當前位置）
 * @param to              終點座標（最近路線點）
 * @param preferCycleway  true = 使用 Brouter（自行車道優先），false = 使用 OSRM（一般道路）
 * @returns               路由結果，失敗時返回 null
 */
export async function fetchBikeRoute(
  from: RouteCoordinate,
  to: RouteCoordinate,
  preferCycleway: boolean = true,
  familiarCells?: ReadonlySet<string> | null,
): Promise<RouteResult | null> {
  // 兩點距離太近（< 20m）不需要路由
  const directDist = haversine(from.latitude, from.longitude, to.latitude, to.longitude);
  if (directDist < 20) {
    return {
      coordinates: [from, to],
      distanceM: Math.round(directDist),
      durationSec: Math.round(directDist / 4),
      steps: [],
    };
  }

  if (!preferCycleway) return fetchOsrmRoute(from, to);

  // 同時計算兩個主要候選路徑，避免先等待 Brouter 完成後才發現其路線過度繞行。
  // 選中 Brouter 時，之後若下一段自行車道仍有利，重新規劃會自然回到自行車道優先。
  const [cyclewayRoute, roadRoute] = await Promise.all([
    fetchBrouterRoute(from, to),
    fetchOsrmRoute(from, to),
  ]);
  // fastbike 候選僅作為「一般車道紅綠燈多寡」的探針（OSRM 不提供號誌資訊），
  // 且只在自行車道明顯繞路／更慢時才會影響決策；平常少打一次 Brouter，
  // 可降低公開端點 403 限流機率（限流會讓自行車道優先靜默失效）。
  const roadSignalProbe = shouldProbeRoadSignals(cyclewayRoute, roadRoute)
    ? await fetchBrouterRoute(from, to, BROUTER_ROAD_PROFILE)
    : null;
  return selectBikeRouteCandidate(
    cyclewayRoute,
    roadRoute,
    roadSignalProbe?.trafficSignalCount ?? null,
    familiarCells,
  );
}

// ── 多點路線（R50） ────────────────────────────────────────────

/** Brouter 的 `lonlats` 參數：`lon1,lat1|lon2,lat2|…`。 */
function buildBrouterLonLats(coordinates: readonly RouteCoordinate[]): string {
  return coordinates
    .map((coordinate) => `${coordinate.longitude},${coordinate.latitude}`)
    .join("|");
}

/** OSRM 的座標路徑：`lon1,lat1;lon2,lat2;…`。 */
function buildOsrmCoordinates(coordinates: readonly RouteCoordinate[]): string {
  return coordinates
    .map((coordinate) => `${coordinate.longitude},${coordinate.latitude}`)
    .join(";");
}

/**
 * 使用 Brouter 計算**多點**自行車道優先路由（單次嘗試）。
 * Brouter 原生支援 `lonlats` 以 `|` 串接多個途經點，因此只需一次請求。
 */
async function fetchBrouterRouteOnceVia(
  coordinates: readonly RouteCoordinate[],
  profile: string,
): Promise<BrouterAttempt> {
  const url =
    `${BROUTER_HOST}?lonlats=${buildBrouterLonLats(coordinates)}` +
    `&profile=${profile}&alternativeidx=0&format=geojson`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!response.ok) {
      reportRecoverableIssue("[RouteService] Brouter HTTP error", response.status);
      return { route: null, retryable: true };
    }

    const data = await response.json();
    if (!data.features || data.features.length === 0) {
      reportRecoverableIssue("[RouteService] Brouter no route found");
      return { route: null, retryable: false };
    }

    const feature = data.features[0];
    const props = feature.properties ?? {};
    const geomCoords: number[][] = feature.geometry?.coordinates ?? [];
    const routeCoordinates: RouteCoordinate[] = geomCoords.map((c: number[]) => ({
      latitude: c[1],
      longitude: c[0],
    }));
    const routeElevations = geomCoords.map((c: number[]) =>
      Number.isFinite(c[2]) ? c[2] : 0,
    );

    const distanceM = parseInt(props["track-length"] ?? "0", 10);
    const durationSec = parseInt(props["total-time"] ?? "0", 10);
    const messages: string[][] = props["messages"] ?? [];

    if (!hasUsableRouteWaypoints(routeCoordinates, coordinates)) {
      reportRecoverableIssue(
        "[RouteService] Brouter endpoint snap is too far from a routable road",
      );
      return { route: null, retryable: false };
    }

    return {
      route: {
        coordinates: routeCoordinates,
        distanceM,
        durationSec,
        steps: parseBrouterMessages(messages),
        trafficSignalCount: countTrafficSignals(messages),
        elevations: routeElevations,
      },
      retryable: false,
    };
  } catch (err) {
    clearTimeout(timeoutId);
    if ((err as Error).name === "AbortError") {
      reportRecoverableIssue("[RouteService] Brouter request timed out");
    } else {
      reportRecoverableIssue("[RouteService] Brouter fetch error", err);
    }
    return { route: null, retryable: true };
  }
}

/** 多點 Brouter 路由；暫時性失敗（限流／逾時）會退避重試一次。 */
async function fetchBrouterRouteVia(
  coordinates: readonly RouteCoordinate[],
  profile: string = BROUTER_CYCLEWAY_PROFILE,
): Promise<RouteResult | null> {
  for (let attempt = 0; attempt < BROUTER_MAX_ATTEMPTS; attempt += 1) {
    const { route, retryable } = await fetchBrouterRouteOnceVia(coordinates, profile);
    if (route) return route;
    if (!retryable || attempt + 1 >= BROUTER_MAX_ATTEMPTS) return null;
    await delayMs(BROUTER_RETRY_DELAY_MS);
  }
  return null;
}

/** 使用 OSM 專用自行車路由服務計算**多點**一般道路路由。 */
async function fetchOsrmRouteVia(
  coordinates: readonly RouteCoordinate[],
): Promise<RouteResult | null> {
  const url =
    `${OSM_BIKE_ROUTE_HOST}/${buildOsrmCoordinates(coordinates)}` +
    `?overview=full&geometries=polyline6&steps=true&alternatives=false&continue_straight=false`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      reportRecoverableIssue("[RouteService] OSRM HTTP error", response.status);
      return null;
    }

    const data = await response.json();
    if (data.code !== "Ok" || !data.routes || data.routes.length === 0) {
      reportRecoverableIssue("[RouteService] OSRM no route found", data.code);
      return null;
    }

    const route = data.routes[0];
    const routeCoordinates = decodePolyline6(route.geometry);
    if (!hasUsableRouteWaypoints(routeCoordinates, coordinates)) {
      reportRecoverableIssue(
        "[RouteService] OSM bike endpoint snap is too far from a routable road",
      );
      return null;
    }

    const allSteps: OsrmStep[] = [];
    for (const leg of route.legs ?? []) {
      if (leg.steps) allSteps.push(...leg.steps);
    }

    return {
      coordinates: routeCoordinates,
      distanceM: Math.round(route.distance),
      durationSec: Math.round(route.duration),
      steps: parseOsrmSteps(allSteps),
    };
  } catch (err) {
    clearTimeout(timeoutId);
    if ((err as Error).name === "AbortError") {
      reportRecoverableIssue("[RouteService] OSRM request timed out");
    } else {
      reportRecoverableIssue("[RouteService] OSRM fetch error", err);
    }
    return null;
  }
}

/**
 * 計算**多點**自行車路由（路線建立用）。
 *
 * 與 `fetchBikeRoute` 的差異：接受 2–10 個途經點，Brouter 以單次 `lonlats`
 * 請求完成（不逐段串接，避免多次限流），OSRM 以 `;` 串接。
 * 候選選擇規則與兩點版本完全一致（`selectBikeRouteCandidate`）。
 */
export async function fetchBikeRouteViaWaypoints(
  waypoints: readonly RouteCoordinate[],
  preferCycleway: boolean = true,
  familiarCells?: ReadonlySet<string> | null,
): Promise<RouteResult | null> {
  if (waypoints.length < 2) return null;

  if (!preferCycleway) return fetchOsrmRouteVia(waypoints);

  const [cyclewayRoute, roadRoute] = await Promise.all([
    fetchBrouterRouteVia(waypoints),
    fetchOsrmRouteVia(waypoints),
  ]);
  const roadSignalProbe = shouldProbeRoadSignals(cyclewayRoute, roadRoute)
    ? await fetchBrouterRouteVia(waypoints, BROUTER_ROAD_PROFILE)
    : null;
  return selectBikeRouteCandidate(
    cyclewayRoute,
    roadRoute,
    roadSignalProbe?.trafficSignalCount ?? null,
    familiarCells,
  );
}

/**
 * 是否需要「一般車道號誌密度」探針。
 *
 * `selectBikeRouteCandidate` 只在自行車道候選明顯繞路（>30%）或同時更遠且更慢時，
 * 才會參考一般車道的號誌密度；其餘情況探針不影響結果，因此不必多打一次 Brouter
 * （公開端點有限流，少一次請求就少一次 403 造成自行車道優先靜默失效的機會）。
 */
export function shouldProbeRoadSignals(
  cyclewayRoute: RouteResult | null,
  roadRoute: RouteResult | null,
): boolean {
  if (!cyclewayRoute || !roadRoute) return false;
  const distanceRatio =
    cyclewayRoute.distanceM / Math.max(1, roadRoute.distanceM);
  const durationRatio =
    cyclewayRoute.durationSec > 0 && roadRoute.durationSec > 0
      ? cyclewayRoute.durationSec / roadRoute.durationSec
      : 1;
  return (
    (distanceRatio > CYCLEWAY_MAX_DETOUR_RATIO && durationRatio >= 1) ||
    (distanceRatio > 1.1 && durationRatio > CYCLEWAY_MAX_DURATION_RATIO)
  );
}

/**
 * 自行車道優先的候選選擇規則。
 * 1. 預設一律採用自行車道（Brouter trekking）候選。
 * 2. R87 對標 Strava「不無謂繞路」：自行車道繞路超過 15% **且沒有換到更快的時間**，
 *    且一般車道的號誌化路口不多時，改採一般車道——繞路必須有時間效益才合理。
 * 3. 沒有號誌資料時，維持原本的保守規則：只有「繞路且沒變快」，或同時明顯更遠且
 *    時間多出 20% 才改走一般道路。這可維持自行車道偏好，又不會產生不合常理的導航。
 */
export function selectBikeRouteCandidate(
  cyclewayRoute: RouteResult | null,
  roadRoute: RouteResult | null,
  roadSignalCount?: number | null,
  familiarCells?: ReadonlySet<string> | null,
): RouteResult | null {
  if (!cyclewayRoute) return roadRoute;
  if (!roadRoute) return cyclewayRoute;

  const distanceRatio = cyclewayRoute.distanceM / Math.max(1, roadRoute.distanceM);
  const durationRatio = cyclewayRoute.durationSec > 0 && roadRoute.durationSec > 0
    ? cyclewayRoute.durationSec / roadRoute.durationSec
    : 1;
  // R87：繞路必須「沒有換到更快的時間」才算無謂——更快就值得繞。
  const isMaterialDetour =
    distanceRatio > CYCLEWAY_MAX_DETOUR_RATIO && durationRatio >= 1;
  const isSlowerAndLonger = distanceRatio > 1.1 && durationRatio > CYCLEWAY_MAX_DURATION_RATIO;
  const isExtremeDetour = distanceRatio > CYCLEWAY_EXTREME_DETOUR_RATIO;
  const roadSignalCountValue = roadSignalCount ?? roadRoute.trafficSignalCount;
  const hasRoadSignalData =
    roadSignalCountValue !== undefined &&
    roadSignalCountValue !== null &&
    Number.isFinite(roadSignalCountValue);

  // 沒有明顯繞路也沒有明顯更慢時，一律維持自行車道優先；
  // R88 例外：一般道路候選「顯著更貼近使用者常騎的路段」時改走之
  //（需求 13「車友熱門度」的本機等效——Brouter 無法改變路線本身，只能在候選間選擇）。
  // 熟悉度不介入「自行車道有時間效益」的案例（durationRatio < 1＝更快就值得繞，R87 語意）。
  if (!isMaterialDetour && !isSlowerAndLonger) {
    if (familiarCells && familiarCells.size > 0 && durationRatio >= 1) {
      const cyclewayFamiliarity = routeFamiliarityRatio(
        cyclewayRoute.coordinates,
        familiarCells,
      );
      const roadFamiliarity = routeFamiliarityRatio(
        roadRoute.coordinates,
        familiarCells,
      );
      if (roadFamiliarity - cyclewayFamiliarity >= FAMILIARITY_SWITCH_RATIO) {
        return roadRoute;
      }
    }
    return cyclewayRoute;
  }

  // 已知一般車道紅綠燈偏多時，仍優先自行車道；只有繞路過於極端才改走一般車道。
  if (isMaterialDetour && hasRoadSignalData && !isLowTrafficSignalRoute(roadRoute, roadSignalCountValue)) {
    return isExtremeDetour ? roadRoute : cyclewayRoute;
  }
  return roadRoute;
}

/**
 * 格式化路由距離為可讀字串
 */
export function formatRouteDistance(distanceM: number): string {
  if (distanceM < 1000) return `${Math.round(distanceM)} m`;
  return `${(distanceM / 1000).toFixed(1)} km`;
}

/**
 * 格式化路由時間為可讀字串
 */
export function formatRouteDuration(durationSec: number): string {
  const min = Math.ceil(durationSec / 60);
  if (min < 60) return `約 ${min} 分鐘`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m > 0 ? `約 ${h} 小時 ${m} 分鐘` : `約 ${h} 小時`;
}
