/**
 * 地圖軌跡（Leaflet WebView）增量同步
 *
 * 騎乘中即時軌跡每一秒都會更新一次。舊版每次都把「整段已累積軌跡」重新序列化送到
 * WebView，WebView 端再移除全部圖層、用全部點重建 polyline；成本隨騎乘時間線性成長，
 * 造成騎乘越久越頓。
 *
 * 本模組提供兩種純函式：
 * - `toLeafletSegments`：把 App 端軌跡點轉為 Leaflet 折線座標（沿用既有分段規則）。
 * - `buildTrailUpdate`：比對前後兩次分段結果，只在「單純往後追加」時輸出新增點，
 *   其餘情況（清除、恢復、結構改變）才回報需要整段重建。
 */

export interface TrailSyncPoint {
  latitude: number;
  longitude: number;
  /** 安全軌跡斷點；此點開始新的折線，不與前一點相連。 */
  segmentStart?: boolean;
}

/** Leaflet 折線座標：[經緯度陣列, ...]，外層為多段折線。 */
export type LeafletSegments = number[][][];

export interface TrailAppendAddition {
  /** 要追加到的折線索引。 */
  segmentIndex: number;
  /** 只包含新增的座標點。 */
  coords: number[][];
}

export type TrailSyncUpdate =
  | { mode: "append"; additions: TrailAppendAddition[] }
  | { mode: "replace"; segments: LeafletSegments };

/**
 * 轉為 Leaflet 折線座標；`segmentStart` 為 true 且已有內容時另起一段。
 * 與舊版 `leaflet-map.tsx` 內的行為完全一致。
 */
export function toLeafletSegments(
  points?: TrailSyncPoint[] | null,
): LeafletSegments {
  const segments: LeafletSegments = [];
  let current: number[][] = [];
  for (const point of points ?? []) {
    if (point.segmentStart && current.length > 0) {
      segments.push(current);
      current = [];
    }
    current.push([point.latitude, point.longitude]);
  }
  if (current.length > 0) segments.push(current);
  return segments;
}

function isSegmentPrefix(
  previousSegment: number[][],
  nextSegment: number[][],
): boolean {
  if (previousSegment.length > nextSegment.length) return false;
  for (let index = 0; index < previousSegment.length; index += 1) {
    const previousPoint = previousSegment[index];
    const nextPoint = nextSegment[index];
    if (
      previousPoint[0] !== nextPoint[0] ||
      previousPoint[1] !== nextPoint[1]
    )
      return false;
  }
  return true;
}

/**
 * 比對前後兩次分段結果。
 *
 * 只有「每一段舊資料都是新資料的完整前綴」且段數沒有減少時，才輸出 `append`；
 * 這種情況佔騎乘期間絕大多數更新（每秒新增 1 點，偶爾另起新段），
 * 送到 WebView 的資料量因此與軌跡總長度無關。
 */
export function buildTrailUpdate(
  previous: LeafletSegments | null,
  next: LeafletSegments,
): TrailSyncUpdate {
  if (!previous) return { mode: "replace", segments: next };
  if (next.length === 0)
    return previous.length === 0
      ? { mode: "append", additions: [] }
      : { mode: "replace", segments: next };
  if (next.length < previous.length)
    return { mode: "replace", segments: next };
  for (let index = 0; index < previous.length; index += 1) {
    if (!isSegmentPrefix(previous[index], next[index]))
      return { mode: "replace", segments: next };
  }

  const additions: TrailAppendAddition[] = [];
  for (let index = 0; index < next.length; index += 1) {
    const previousLength = previous[index]?.length ?? 0;
    if (next[index].length <= previousLength) continue;
    additions.push({
      segmentIndex: index,
      coords: next[index].slice(previousLength),
    });
  }
  if (additions.length === 0) return { mode: "append", additions: [] };
  return { mode: "append", additions };
}

/**
 * R23：純追加快路徑（只轉換新增點）。
 *
 * `map.tsx` 的即時軌跡只會「往後追加一點」（`[...prev, point]`，前綴保留物件身分）
 * 或「整段重設」，因此只要用**物件身分**確認最後一個已同步的點沒被換掉，就能 O(1)
 * 判定為純追加，並只轉換新增的尾段。
 *
 * 舊版每個取樣都先 `toLeafletSegments(整段)`（配置 N 個短命座標陣列）再交給
 * `buildTrailUpdate`（對 N 個舊點逐一比對）；騎乘 20 公里後每個取樣要處理數千個
 * 物件，形成持續性的 GC 壓力與卡頓。本函式把成本降為與「新增點數」成正比。
 *
 * @param previousPoints 上次同步時的軌跡點陣列（用於身分比對）
 * @param mirror 上次同步後、代表 WebView 現況的分段鏡像；純追加時就地把新點併入
 * @param nextPoints 本次的軌跡點陣列
 * @returns `null` 表示無法判定為純追加（呼叫端必須整段重建）；
 *          否則回傳要送給 WebView 的增量（空陣列 = 沒有新點）
 */
export function buildTrailAppendUpdate(
  previousPoints: TrailSyncPoint[] | null | undefined,
  mirror: LeafletSegments | null | undefined,
  nextPoints: TrailSyncPoint[] | null | undefined,
): TrailAppendAddition[] | null {
  if (!mirror) return null;
  const previous = previousPoints ?? [];
  const next = nextPoints ?? [];
  // 縮短（重設為空、路線被替換）一律交給整段重建處理。
  if (next.length < previous.length) return null;
  // 長度不變但最後一個已同步的點被換掉 → 前綴已被改寫，不可當成純追加。
  if (
    previous.length > 0 &&
    next[previous.length - 1] !== previous[previous.length - 1]
  ) {
    return null;
  }
  if (next.length === previous.length) return [];

  const additions: TrailAppendAddition[] = [];
  let targetIndex = mirror.length - 1;
  let needsNewSegment = mirror.length === 0;
  let pending: number[][] = [];
  /** 目前的折線是否已有內容（決定 `segmentStart` 是否真的另起一段）。 */
  const hasOpenSegment = (): boolean =>
    pending.length > 0 ||
    (!needsNewSegment && targetIndex >= 0 && mirror[targetIndex].length > 0);
  const commit = (): void => {
    if (pending.length === 0) return;
    if (needsNewSegment) {
      targetIndex = mirror.length;
      mirror.push(pending);
      needsNewSegment = false;
    } else {
      for (const coord of pending) mirror[targetIndex].push(coord);
    }
    additions.push({ segmentIndex: targetIndex, coords: pending });
    pending = [];
  };

  for (let index = previous.length; index < next.length; index += 1) {
    const point = next[index];
    if (point.segmentStart && hasOpenSegment()) {
      commit();
      needsNewSegment = true;
    }
    pending.push([point.latitude, point.longitude]);
  }
  commit();
  return additions;
}

