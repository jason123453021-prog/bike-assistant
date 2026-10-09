/**
 * 已儲存路線（R63）
 *
 * 讓使用者在「路線建立」頁命名並儲存規劃好的路線，日後可再次載入使用。
 *
 * 儲存位置：**本機 AsyncStorage**（與 `ride-goals`／`gear-store`／`segments`
 * 等本機資料一致，不上傳任何伺服器）。
 *
 * 依 `.clinerules` §3.1：顯式型別、不使用 `any`。
 * 依 §3.2：I/O 一律 async/await；讀取失敗只回報，不讓呼叫端崩潰。
 * 依 `cline_docs/systemPatterns.md`：`lib/` 內一律用相對路徑 import。
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { reportRecoverableIssue } from "./release-safe-log";
import { normalizeRouteWaypoints, type RouteWaypoint } from "./route-builder";
import type { GpxRoute } from "./gpx-parser";

/** 已儲存路線的儲存鍵。 */
export const SAVED_ROUTES_STORAGE_KEY = "@bike_saved_routes";
/** 最多保留的路線數（避免本機儲存無限成長）。 */
export const SAVED_ROUTE_MAX_COUNT = 30;
/** 路線名稱長度上限（字元）。 */
export const SAVED_ROUTE_NAME_MAX_LENGTH = 60;

export interface SavedRoute {
  id: string;
  name: string;
  createdAtMs: number;
  updatedAtMs: number;
  /** 建立這條路線時使用的途經點（含使用者輸入的地址／地標名稱）。 */
  waypoints: RouteWaypoint[];
  /** 規劃結果的實際距離（m）。 */
  distanceM: number;
  /** 規劃結果的預估時間（秒）。 */
  durationSec: number;
  /** 完整路線幾何；載入後可直接導航，不需重新連線規劃。 */
  gpx: GpxRoute;
}

/** 正規化路線名稱：非字串視為空、去除前後空白、截斷過長內容。 */
export function normalizeSavedRouteName(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, SAVED_ROUTE_NAME_MAX_LENGTH);
}

function isFiniteNonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

/** 判斷 `GpxRoute` 是否具備最小可用結構（至少兩個點）。 */
function isUsableGpxRoute(value: unknown): value is GpxRoute {
  if (!value || typeof value !== "object") return false;
  const raw = value as Record<string, unknown>;
  if (typeof raw.name !== "string") return false;
  if (!Array.isArray(raw.points) || raw.points.length < 2) return false;
  return raw.points.every((point) => {
    if (!point || typeof point !== "object") return false;
    const p = point as Record<string, unknown>;
    return (
      typeof p.lat === "number" &&
      Number.isFinite(p.lat) &&
      typeof p.lon === "number" &&
      Number.isFinite(p.lon)
    );
  });
}

/**
 * 建立一筆已儲存路線；名稱空白或路線不可用時回 `null`。
 */
export function createSavedRoute(input: {
  id: string;
  name: unknown;
  waypoints: unknown;
  distanceM: unknown;
  durationSec: unknown;
  gpx: unknown;
  nowMs?: number;
}): SavedRoute | null {
  if (typeof input.id !== "string" || input.id.length === 0) return null;
  const name = normalizeSavedRouteName(input.name);
  if (!name) return null;
  if (!isUsableGpxRoute(input.gpx)) return null;
  const now = Number.isFinite(input.nowMs) ? (input.nowMs as number) : Date.now();
  return {
    id: input.id,
    name,
    createdAtMs: now,
    updatedAtMs: now,
    waypoints: normalizeRouteWaypoints(input.waypoints),
    distanceM: isFiniteNonNegative(input.distanceM) ? input.distanceM : 0,
    durationSec: isFiniteNonNegative(input.durationSec) ? input.durationSec : 0,
    gpx: input.gpx,
  };
}

/** 把儲存內容收斂為合法路線清單；非陣列、壞資料一律略過。 */
export function normalizeSavedRoutes(value: unknown): SavedRoute[] {
  if (!Array.isArray(value)) return [];
  const routes: SavedRoute[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    const route = createSavedRoute({
      id: typeof raw.id === "string" ? raw.id : "",
      name: raw.name,
      waypoints: raw.waypoints,
      distanceM: raw.distanceM,
      durationSec: raw.durationSec,
      gpx: raw.gpx,
      nowMs: typeof raw.createdAtMs === "number" ? raw.createdAtMs : undefined,
    });
    if (!route) continue;
    if (typeof raw.updatedAtMs === "number" && Number.isFinite(raw.updatedAtMs)) {
      route.updatedAtMs = raw.updatedAtMs;
    }
    routes.push(route);
  }
  return routes.slice(0, SAVED_ROUTE_MAX_COUNT);
}

/** 讀取已儲存路線；資料不存在或損毀時回空陣列（不拋錯）。 */
export async function loadSavedRoutes(): Promise<SavedRoute[]> {
  try {
    const raw = await AsyncStorage.getItem(SAVED_ROUTES_STORAGE_KEY);
    if (!raw) return [];
    return normalizeSavedRoutes(JSON.parse(raw) as unknown);
  } catch (error) {
    reportRecoverableIssue("[SavedRoutes] 讀取已儲存路線失敗", error);
    return [];
  }
}

/** 覆寫整份已儲存路線清單。 */
export async function saveSavedRoutes(routes: SavedRoute[]): Promise<void> {
  try {
    await AsyncStorage.setItem(
      SAVED_ROUTES_STORAGE_KEY,
      JSON.stringify(routes.slice(0, SAVED_ROUTE_MAX_COUNT)),
    );
  } catch (error) {
    reportRecoverableIssue("[SavedRoutes] 儲存路線失敗", error);
  }
}

/**
 * 新增或更新一筆路線（依 `id` 比對）。
 *
 * 更新時保留原 `createdAtMs`，只更新 `updatedAtMs`；清單以最新更新者在前。
 */
export function upsertSavedRoute(
  routes: readonly SavedRoute[],
  route: SavedRoute,
): SavedRoute[] {
  const existing = routes.find((item) => item.id === route.id);
  const merged: SavedRoute = existing
    ? { ...route, createdAtMs: existing.createdAtMs, updatedAtMs: Date.now() }
    : route;
  return [merged, ...routes.filter((item) => item.id !== route.id)].slice(
    0,
    SAVED_ROUTE_MAX_COUNT,
  );
}

/** 刪除指定路線。 */
export function deleteSavedRoute(
  routes: readonly SavedRoute[],
  id: string,
): SavedRoute[] {
  return routes.filter((route) => route.id !== id);
}

/** 依名稱尋找路線（忽略大小寫與前後空白）；找不到回 `null`。 */
export function findSavedRouteByName(
  routes: readonly SavedRoute[],
  name: string,
): SavedRoute | null {
  const target = normalizeSavedRouteName(name).toLocaleLowerCase();
  if (!target) return null;
  return (
    routes.find(
      (route) => route.name.toLocaleLowerCase() === target,
    ) ?? null
  );
}
