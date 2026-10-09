/**
 * 本機裝備追蹤與保養提醒（R49）
 *
 * 純函式、零 I/O 的計算層 ＋ 一組 AsyncStorage 存取函式。
 * 裝備與里程完全保存在裝置本機，**不連網**。
 *
 * 與 `RideRecord.equipment`（自由文字）的關係：
 * 以**名稱正規化後比對**（trim ＋ 轉小寫）把紀錄歸屬到裝備，
 * 因此既有紀錄不需遷移即可直接累計里程。
 *
 * 依 `.clinerules` §3.1：顯式型別、不使用 `any`。
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import type { RideRecord } from "./ride-context";
import { reportRecoverableIssue } from "./release-safe-log";

export const GEAR_ITEMS_STORAGE_KEY = "@bike_gear_items";

/** 裝備類型。 */
export type GearType = "bike" | "shoes" | "other";

export interface GearItem {
  id: string;
  name: string;
  type: GearType;
  addedAtMs: number;
  /** 加入前的既有里程（m）；用於接手舊裝備。 */
  initialDistanceM: number;
  /** 保養間隔（km）；0 = 關閉提醒。 */
  maintenanceIntervalKm: number;
  /** 上次保養時間（ms）；未保養過時為 undefined。 */
  lastMaintenanceAtMs?: number;
  /** 上次保養時的累計里程（m）；未保養過時為 undefined。 */
  lastMaintenanceDistanceM?: number;
}

export interface GearUsage {
  gear: GearItem;
  /** 累計總里程（m）＝ initialDistanceM ＋ 歸屬紀錄距離。 */
  totalDistanceM: number;
  /** 自上次保養後的里程（m）。 */
  distanceSinceMaintenanceM: number;
  /** 是否已達保養門檻。 */
  maintenanceDue: boolean;
  /** 保養進度（0–1，未設定間隔時為 0）。 */
  maintenanceProgress: number;
}

const GEAR_TYPES: GearType[] = ["bike", "shoes", "other"];

/** 保養間隔的合理範圍（km）。 */
export const GEAR_MAINTENANCE_MIN_KM = 100;
export const GEAR_MAINTENANCE_MAX_KM = 20_000;
/** 既有里程的合理上限（km）。 */
export const GEAR_INITIAL_DISTANCE_MAX_KM = 200_000;

export function normalizeGearType(value: unknown): GearType {
  return typeof value === "string" && GEAR_TYPES.includes(value as GearType)
    ? (value as GearType)
    : "bike";
}

/** 裝備名稱正規化：去頭尾空白、壓縮連續空白、長度上限 40。 */
export function normalizeGearName(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ").slice(0, 40);
}

/** 比對用的鍵：名稱轉小寫；空字串代表無裝備。 */
export function gearMatchKey(name: unknown): string {
  return normalizeGearName(name).toLowerCase();
}

/** 保養間隔正規化；0 或非有限值代表關閉提醒。 */
export function normalizeMaintenanceIntervalKm(value: unknown): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Math.min(
    GEAR_MAINTENANCE_MAX_KM,
    Math.max(GEAR_MAINTENANCE_MIN_KM, Math.round(numeric)),
  );
}

/** 既有里程正規化（km → m）。 */
export function normalizeInitialDistanceM(value: unknown): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Math.round(Math.min(GEAR_INITIAL_DISTANCE_MAX_KM, numeric) * 1_000);
}

/** 建立一筆裝備；`id` 由呼叫端提供（避免在純函式內使用隨機來源）。 */
export function createGearItem(input: {
  id: string;
  name: unknown;
  type: GearType;
  addedAtMs: number;
  initialDistanceKm?: unknown;
  maintenanceIntervalKm?: unknown;
}): GearItem {
  return {
    id: input.id,
    name: normalizeGearName(input.name),
    type: normalizeGearType(input.type),
    addedAtMs: Number.isFinite(input.addedAtMs) ? input.addedAtMs : 0,
    initialDistanceM: normalizeInitialDistanceM(input.initialDistanceKm),
    maintenanceIntervalKm: normalizeMaintenanceIntervalKm(input.maintenanceIntervalKm),
  };
}

/** 把儲存內容收斂為合法裝備清單；非陣列、壞資料一律略過。 */
export function normalizeGearItems(value: unknown): GearItem[] {
  if (!Array.isArray(value)) return [];
  const items: GearItem[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    if (typeof raw.id !== "string" || raw.id.length === 0) continue;
    const name = normalizeGearName(raw.name);
    if (!name) continue;
    const item: GearItem = {
      id: raw.id,
      name,
      type: normalizeGearType(raw.type),
      addedAtMs:
        typeof raw.addedAtMs === "number" && Number.isFinite(raw.addedAtMs)
          ? raw.addedAtMs
          : 0,
      initialDistanceM:
        typeof raw.initialDistanceM === "number" && Number.isFinite(raw.initialDistanceM)
          ? Math.max(0, raw.initialDistanceM)
          : 0,
      maintenanceIntervalKm: normalizeMaintenanceIntervalKm(raw.maintenanceIntervalKm),
    };
    if (
      typeof raw.lastMaintenanceAtMs === "number" &&
      Number.isFinite(raw.lastMaintenanceAtMs)
    ) {
      item.lastMaintenanceAtMs = raw.lastMaintenanceAtMs;
    }
    if (
      typeof raw.lastMaintenanceDistanceM === "number" &&
      Number.isFinite(raw.lastMaintenanceDistanceM)
    ) {
      item.lastMaintenanceDistanceM = Math.max(0, raw.lastMaintenanceDistanceM);
    }
    items.push(item);
  }
  return items;
}

/** 計算單一裝備的累計里程與保養狀態。 */
export function calculateGearUsage(
  gear: GearItem,
  records: readonly RideRecord[],
): GearUsage {
  const key = gearMatchKey(gear.name);
  let riddenM = 0;
  if (key) {
    for (const record of records) {
      if (gearMatchKey(record.equipment) !== key) continue;
      if (!Number.isFinite(record.distance)) continue;
      riddenM += Math.max(0, record.distance);
    }
  }
  const totalDistanceM = Math.max(0, gear.initialDistanceM) + riddenM;
  const baselineM =
    typeof gear.lastMaintenanceDistanceM === "number" &&
    Number.isFinite(gear.lastMaintenanceDistanceM)
      ? Math.max(0, gear.lastMaintenanceDistanceM)
      : 0;
  const distanceSinceMaintenanceM = Math.max(0, totalDistanceM - baselineM);
  const intervalM = gear.maintenanceIntervalKm * 1_000;
  const maintenanceProgress =
    intervalM > 0 ? Math.min(1, distanceSinceMaintenanceM / intervalM) : 0;
  return {
    gear,
    totalDistanceM,
    distanceSinceMaintenanceM,
    maintenanceDue: intervalM > 0 && distanceSinceMaintenanceM >= intervalM,
    maintenanceProgress,
  };
}

/** 計算所有裝備的使用狀況；已達保養門檻的排在最前。 */
export function calculateAllGearUsage(
  gears: readonly GearItem[],
  records: readonly RideRecord[],
): GearUsage[] {
  return gears
    .map((gear) => calculateGearUsage(gear, records))
    .sort((a, b) => {
      if (a.maintenanceDue !== b.maintenanceDue) return a.maintenanceDue ? -1 : 1;
      return b.maintenanceProgress - a.maintenanceProgress;
    });
}

/** 篩出已達保養門檻的裝備（供通知使用）。 */
export function resolveGearMaintenanceDue(
  usages: readonly GearUsage[],
): GearUsage[] {
  return usages.filter((usage) => usage.maintenanceDue);
}

/** 標記某裝備已完成保養（回傳新陣列，不改動輸入）。 */
export function markGearMaintained(
  gears: readonly GearItem[],
  gearId: string,
  usages: readonly GearUsage[],
  nowMs: number,
): GearItem[] {
  const usage = usages.find((entry) => entry.gear.id === gearId);
  return gears.map((gear) =>
    gear.id === gearId
      ? {
          ...gear,
          lastMaintenanceAtMs: Number.isFinite(nowMs) ? nowMs : Date.now(),
          lastMaintenanceDistanceM: usage ? usage.totalDistanceM : gear.initialDistanceM,
        }
      : gear,
  );
}

/** 里程顯示：未滿 1 km 以公尺呈現。 */
export function formatGearDistance(distanceM: number): string {
  const meters = Number.isFinite(distanceM) ? Math.max(0, distanceM) : 0;
  if (meters > 0 && meters < 1_000) return `${Math.round(meters)} m`;
  return `${(meters / 1_000).toFixed(1)} km`;
}

/** 讀取本機裝備；解析失敗回空清單並回報。 */
export async function loadGearItems(): Promise<GearItem[]> {
  try {
    const raw = await AsyncStorage.getItem(GEAR_ITEMS_STORAGE_KEY);
    if (!raw) return [];
    return normalizeGearItems(JSON.parse(raw));
  } catch (error) {
    reportRecoverableIssue("[GearStore] 讀取本機裝備失敗", error);
    return [];
  }
}

/** 寫入本機裝備；失敗只回報，不讓呼叫端整體失敗。 */
export async function saveGearItems(items: readonly GearItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(GEAR_ITEMS_STORAGE_KEY, JSON.stringify(items));
  } catch (error) {
    reportRecoverableIssue("[GearStore] 儲存本機裝備失敗", error);
  }
}
