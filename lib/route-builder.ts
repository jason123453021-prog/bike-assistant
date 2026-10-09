/**
 * 路線建立（多點規劃）純邏輯（R50）
 *
 * 純函式、零 I/O：管理使用者在地圖上點選的途經點，並提供距離估算與排序操作。
 * 實際路由由 `lib/route-service.ts` 的 `fetchBikeRouteViaWaypoints` 負責。
 *
 * 依 `.clinerules` §3.1：顯式型別、不使用 `any`。
 * 依 `cline_docs/systemPatterns.md`：Haversine 中間項必須過 `clampHaversineTerm`。
 */

import type { RouteCoordinate, RouteResult } from "./route-service";
import type { GpxPoint, GpxRoute } from "./gpx-parser";
import { clampHaversineTerm } from "./geo-distance";

export interface RouteWaypoint {
  id: string;
  latitude: number;
  longitude: number;
  /**
   * 使用者輸入的地址或地標名稱（R63）。
   *
   * 空字串代表未命名（例如以「目前位置」加入但未反查地址），
   * UI 會退回顯示「第 N 點」。
   */
  label: string;
}

/** 最多可加入的途經點（含起點與終點）。 */
export const ROUTE_BUILDER_MAX_WAYPOINTS = 10;
/** 建立路線至少需要的點數。 */
export const ROUTE_BUILDER_MIN_WAYPOINTS = 2;
/** 兩點距離小於此值視為重複點（m）。 */
export const ROUTE_BUILDER_MIN_LEG_M = 20;
/** 途經點名稱長度上限（字元）。 */
export const ROUTE_WAYPOINT_LABEL_MAX_LENGTH = 80;

const EARTH_RADIUS_M = 6_371_000;

/** 正規化途經點名稱：非字串視為空、去除前後空白、截斷過長內容。 */
export function normalizeWaypointLabel(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, ROUTE_WAYPOINT_LABEL_MAX_LENGTH);
}

function isFiniteCoordinate(latitude: unknown, longitude: unknown): boolean {
  return (
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    typeof longitude === "number" &&
    Number.isFinite(longitude) &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/** 兩點間的 Haversine 距離（m）。 */
export function waypointLegDistanceM(
  from: RouteCoordinate,
  to: RouteCoordinate,
): number {
  const dLat = ((to.latitude - from.latitude) * Math.PI) / 180;
  const dLon = ((to.longitude - from.longitude) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((from.latitude * Math.PI) / 180) *
      Math.cos((to.latitude * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  const term = clampHaversineTerm(a);
  return EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(term), Math.sqrt(1 - term));
}

/** 建立一個途經點；座標非法時回 `null`。 */
export function createRouteWaypoint(input: {
  id: string;
  latitude: unknown;
  longitude: unknown;
  label?: unknown;
}): RouteWaypoint | null {
  if (typeof input.id !== "string" || input.id.length === 0) return null;
  if (!isFiniteCoordinate(input.latitude, input.longitude)) return null;
  return {
    id: input.id,
    latitude: input.latitude as number,
    longitude: input.longitude as number,
    label: normalizeWaypointLabel(input.label),
  };
}

/** 把儲存內容收斂為合法途經點清單；非陣列、壞資料一律略過。 */
export function normalizeRouteWaypoints(value: unknown): RouteWaypoint[] {
  if (!Array.isArray(value)) return [];
  const waypoints: RouteWaypoint[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    const waypoint = createRouteWaypoint({
      id: typeof raw.id === "string" ? raw.id : "",
      latitude: raw.latitude,
      longitude: raw.longitude,
      label: raw.label,
    });
    if (waypoint) waypoints.push(waypoint);
  }
  return waypoints.slice(0, ROUTE_BUILDER_MAX_WAYPOINTS);
}

/** 是否還能再加入途經點。 */
export function canAddRouteWaypoint(waypoints: readonly RouteWaypoint[]): boolean {
  return waypoints.length < ROUTE_BUILDER_MAX_WAYPOINTS;
}

/** 是否已具備建立路線的條件（至少兩點，且相鄰點不重複）。 */
export function canBuildRoute(waypoints: readonly RouteWaypoint[]): boolean {
  if (waypoints.length < ROUTE_BUILDER_MIN_WAYPOINTS) return false;
  for (let index = 1; index < waypoints.length; index += 1) {
    if (
      waypointLegDistanceM(waypoints[index - 1], waypoints[index]) <
      ROUTE_BUILDER_MIN_LEG_M
    ) {
      return false;
    }
  }
  return true;
}

/**
 * 加入一個途經點。
 * 已達上限、座標非法或與前一點距離過近時，回傳原陣列（不變更）。
 */
export function appendRouteWaypoint(
  waypoints: readonly RouteWaypoint[],
  waypoint: RouteWaypoint | null,
): RouteWaypoint[] {
  if (!waypoint) return [...waypoints];
  if (!canAddRouteWaypoint(waypoints)) return [...waypoints];
  const last = waypoints[waypoints.length - 1];
  if (last && waypointLegDistanceM(last, waypoint) < ROUTE_BUILDER_MIN_LEG_M) {
    return [...waypoints];
  }
  return [...waypoints, waypoint];
}

/** 移除指定途經點；找不到時回傳原陣列內容。 */
export function removeRouteWaypoint(
  waypoints: readonly RouteWaypoint[],
  id: string,
): RouteWaypoint[] {
  return waypoints.filter((waypoint) => waypoint.id !== id);
}

/**
 * 把指定途經點往前（`offset = -1`）或往後（`offset = 1`）移動一格。
 * 超出範圍時回傳原陣列內容。
 */
export function moveRouteWaypoint(
  waypoints: readonly RouteWaypoint[],
  id: string,
  offset: number,
): RouteWaypoint[] {
  const index = waypoints.findIndex((waypoint) => waypoint.id === id);
  if (index < 0) return [...waypoints];
  const target = index + (Number.isFinite(offset) ? Math.trunc(offset) : 0);
  if (target < 0 || target >= waypoints.length) return [...waypoints];
  const next = [...waypoints];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
}

/** 轉成路由服務需要的座標陣列。 */
export function toRouteCoordinates(
  waypoints: readonly RouteWaypoint[],
): RouteCoordinate[] {
  return waypoints.map((waypoint) => ({
    latitude: waypoint.latitude,
    longitude: waypoint.longitude,
  }));
}

/** 各段直線距離（m）；少於兩點時回空陣列。 */
export function waypointLegDistancesM(
  waypoints: readonly RouteWaypoint[],
): number[] {
  const legs: number[] = [];
  for (let index = 1; index < waypoints.length; index += 1) {
    legs.push(waypointLegDistanceM(waypoints[index - 1], waypoints[index]));
  }
  return legs;
}

/** 全部途經點的直線總距離（m）；僅供規劃前的粗略參考，非實際路線長度。 */
export function totalWaypointDistanceM(
  waypoints: readonly RouteWaypoint[],
): number {
  let total = 0;
  for (const leg of waypointLegDistancesM(waypoints)) total += leg;
  return total;
}

/** 途經點的顯示標籤（1 起算）。 */
export function formatWaypointIndex(index: number): string {
  if (!Number.isFinite(index) || index < 0) return "1";
  return `${Math.trunc(index) + 1}`;
}

/**
 * 由路由結果建立 `GpxRoute`，讓建立好的路線可直接在導航頁使用。
 *
 * 海拔只在 Brouter 候選路線提供；缺少時以 0 表示，且**不偽造**爬升統計
 * （`totalAscent`／`totalDescent` 維持 0，`elevationProfile` 為空）。
 */
export function buildGpxRouteFromResult(
  name: string,
  result: RouteResult,
): GpxRoute {
  const elevations = result.elevations;
  const hasElevations =
    Array.isArray(elevations) && elevations.length === result.coordinates.length;

  const points: GpxPoint[] = result.coordinates.map((coordinate, index) => ({
    lat: coordinate.latitude,
    lon: coordinate.longitude,
    ele: hasElevations && Number.isFinite(elevations[index]) ? elevations[index] : 0,
  }));

  let totalAscent = 0;
  let totalDescent = 0;
  const elevationProfile: { distance: number; elevation: number }[] = [];

  if (hasElevations && points.length > 1) {
    let cumulative = 0;
    elevationProfile.push({ distance: 0, elevation: points[0].ele });
    for (let index = 1; index < points.length; index += 1) {
      const delta = points[index].ele - points[index - 1].ele;
      if (delta > 0) totalAscent += delta;
      else totalDescent += -delta;
      cumulative += waypointLegDistanceM(
        result.coordinates[index - 1],
        result.coordinates[index],
      );
      elevationProfile.push({ distance: cumulative, elevation: points[index].ele });
    }
  }

  return {
    name,
    points,
    totalDistance: result.distanceM,
    totalAscent: Math.round(totalAscent),
    totalDescent: Math.round(totalDescent),
    estimatedDuration: result.durationSec,
    estimatedCalories: 0,
    elevationProfile,
    gradientDistribution: {},
    avgGradient: 0,
    maxGradient: 0,
  };
}
