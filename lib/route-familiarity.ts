/**
 * R88：歷史軌跡熟悉度（需求 13「車友熱門度」的本機等效）。
 *
 * Brouter 不支援自訂路段權重（無法像 Strava 用全域 heatmap 改變路線本身），
 * 因此以「使用者騎過的路段」作為熟悉度訊號：把歷史軌跡轉為粗粒度網格集合，
 * 候選路線以「落點比例」計算熟悉度——兩候選都在繞路門檻內時，
 * `route-service.selectBikeRouteCandidate` 偏好使用者常走的路段。
 *
 * 純邏輯、零 I/O，可單獨單元測試。
 */
import type { RideRecord } from "./ride-context";

/** 網格尺度：1/3700 度 ≈ 27 公尺（緯度方向）。 */
export const FAMILIARITY_CELL_SCALE = 3_700;

/** 最多採計的歷史紀錄筆數（`normalizeRideRecords` 已按新→舊排序，直接取前 N 筆）。 */
export const FAMILIARITY_MAX_RECORDS = 20;

/** 每筆軌跡的抽稀間距：GPS 約 3 秒一點，每 4 點取 1 ≈ 12 秒一點（60–100 m 間距）。 */
export const FAMILIARITY_SAMPLE_STRIDE = 4;

/**
 * 切換門檻：一般道路候選的熟悉度必須比自行車道候選高出此比例才改選之。
 * 維持「自行車道優先」的預設行為——只有顯著更熟悉才讓路。
 */
export const FAMILIARITY_SWITCH_RATIO = 0.15;

export interface FamiliarityPoint {
  latitude: number;
  longitude: number;
}

/** 把座標轉為網格 key（~27 m 格）。 */
export function familiarCellKey(latitude: number, longitude: number): string {
  return `${Math.round(latitude * FAMILIARITY_CELL_SCALE)}:${Math.round(longitude * FAMILIARITY_CELL_SCALE)}`;
}

/**
 * 把歷史騎乘紀錄的軌跡轉為熟悉網格集合。
 *
 * 只取最近 `FAMILIARITY_MAX_RECORDS` 筆、每筆每 `FAMILIARITY_SAMPLE_STRIDE` 點取 1，
 * 控制 Set 大小（20 筆 × 數百格 ≈ 數千 keys，記憶體與查詢成本都可忽略）。
 */
export function buildFamiliarCells(
  records: readonly RideRecord[],
  options?: {
    maxRecords?: number;
    sampleStride?: number;
  },
): Set<string> {
  const maxRecords = Math.max(0, options?.maxRecords ?? FAMILIARITY_MAX_RECORDS);
  const sampleStride = Math.max(1, options?.sampleStride ?? FAMILIARITY_SAMPLE_STRIDE);
  const cells = new Set<string>();
  const recent = records.slice(0, maxRecords);
  for (const record of recent) {
    const route = Array.isArray(record.route) ? record.route : [];
    for (let index = 0; index < route.length; index += sampleStride) {
      const point = route[index];
      if (
        !point ||
        !Number.isFinite(point.latitude) ||
        !Number.isFinite(point.longitude)
      ) {
        continue;
      }
      cells.add(familiarCellKey(point.latitude, point.longitude));
    }
  }
  return cells;
}

/**
 * 候選路線的熟悉度：路線座標落在熟悉網格的比例（0–1）。
 * 空路線或空集合回 0（沒有熟悉度訊號時不影響候選選擇）。
 */
export function routeFamiliarityRatio(
  coordinates: readonly FamiliarityPoint[] | null | undefined,
  cells: ReadonlySet<string> | null | undefined,
): number {
  if (!cells || cells.size === 0) return 0;
  if (!coordinates || coordinates.length === 0) return 0;
  let hits = 0;
  let total = 0;
  for (const point of coordinates) {
    if (
      !point ||
      !Number.isFinite(point.latitude) ||
      !Number.isFinite(point.longitude)
    ) {
      continue;
    }
    total += 1;
    if (cells.has(familiarCellKey(point.latitude, point.longitude))) hits += 1;
  }
  return total > 0 ? hits / total : 0;
}
