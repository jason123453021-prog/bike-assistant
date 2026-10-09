/**
 * 騎乘中鏡頭（相機）命令節流（R19）
 *
 * 開始騎乘後，每一次 GPS 取樣都會嘗試移動與旋轉地圖。地圖是 WebView 內的 Leaflet
 * （`components/leaflet-map.tsx` 的 `LEAFLET_HTML`，並啟用 leaflet-rotate），
 * 每次置中或旋轉都會重新配置所有 pane、標記與圖磚，成本遠高於一般 state 更新。
 * 先前的行為是同一次取樣同時啟動「RN 端 animateCamera（0.6 秒）」與
 * 「setCurrentPos 內的 follow setView（0.5 秒）」兩個動畫，彼此互相 cancel，
 * 造成按下開始後畫面明顯抖動、卡頓。
 *
 * 這裡把「是否真的下達鏡頭命令」抽成純函式，讓畫面與測試共用同一套門檻，
 * 也讓「為何不下命令」在單元測試中可被驗證。
 */

/** 兩次置中命令的最小間隔（毫秒）：低於此值只更新標記，不啟動新的鏡頭動畫。 */
export const MAP_CAMERA_MIN_INTERVAL_MS = 1_200;

/** 距上次置中後必須再移動的距離（公尺）：GPS 靜止漂移不得觸發置中。 */
export const MAP_CAMERA_MIN_DISTANCE_M = 10;

/** 兩次地圖旋轉命令的最小間隔（毫秒）。 */
export const MAP_BEARING_MIN_INTERVAL_MS = 1_200;

/** 方位角變動門檻（度）：小幅抖動不值得重繪整張旋轉地圖。 */
export const MAP_BEARING_MIN_DELTA_DEG = 8;

/** 方位角在間隔已到時仍需的最小變化（度）：完全相同角度不重複下命令。 */
export const MAP_BEARING_MIN_IDLE_DELTA_DEG = 1;

export interface CameraMoveDecisionInput {
  /** 目前時間（毫秒）。 */
  nowMs: number;
  /** 上一次實際下達置中命令的時間；從未下達時傳 0。 */
  lastCommandedAtMs: number;
  /** 自上次命令後累積的位移（公尺）；無參考點時可傳 Number.POSITIVE_INFINITY。 */
  distanceSinceLastCommandM: number;
  /** 覆寫最小間隔（測試或特殊模式使用）。 */
  minIntervalMs?: number;
  /** 覆寫最小位移（測試或特殊模式使用）。 */
  minDistanceM?: number;
}

/**
 * 是否應該下達一次鏡頭置中命令。
 *
 * 必須同時滿足「已累積足夠位移」與「距上次命令已達最小間隔」，避免每個 GPS 點
 * 都重新啟動動畫而互相打斷。
 */
export function shouldCommandCameraMove(
  input: CameraMoveDecisionInput,
): boolean {
  const minIntervalMs = input.minIntervalMs ?? MAP_CAMERA_MIN_INTERVAL_MS;
  const minDistanceM = input.minDistanceM ?? MAP_CAMERA_MIN_DISTANCE_M;
  if (!Number.isFinite(input.nowMs)) return false;
  if (!Number.isFinite(input.distanceSinceLastCommandM)) {
    // 沒有參考點＝第一次定位，直接允許置中。
    return true;
  }
  if (input.distanceSinceLastCommandM < minDistanceM) return false;
  const elapsedMs = input.nowMs - input.lastCommandedAtMs;
  if (!Number.isFinite(elapsedMs)) return true;
  return elapsedMs >= minIntervalMs;
}

export interface BearingCommandDecisionInput {
  /** 目前時間（毫秒）。 */
  nowMs: number;
  /** 上一次實際下達旋轉命令的時間；從未下達時傳 0。 */
  lastCommandedAtMs: number;
  /** 上一次實際套用的 bearing（度）；從未套用時傳 null。 */
  lastBearingDeg: number | null;
  /** 本次想要套用的 bearing（度）；航向不可信時傳 null。 */
  nextBearingDeg: number | null;
  /** 覆寫最小間隔（測試或特殊模式使用）。 */
  minIntervalMs?: number;
  /** 覆寫大轉向門檻（測試或特殊模式使用）。 */
  minDeltaDeg?: number;
}

/** 兩個方位角之間的最短角距（0–180 度）；無法比較時回傳 0（視為沒有變化）。 */
export function resolveBearingDeltaDeg(
  previousDeg: number | null,
  nextDeg: number | null,
): number {
  if (previousDeg === null || nextDeg === null) return 0;
  if (!Number.isFinite(previousDeg) || !Number.isFinite(nextDeg)) return 0;
  const diff = (((nextDeg - previousDeg + 540) % 360) + 360) % 360 - 180;
  return Math.abs(diff);
}

/**
 * 是否應該下達一次地圖旋轉命令。
 *
 * - 首次取得可信航向：立即套用。
 * - 明顯轉向（>= `minDeltaDeg`）：立即套用，不受間隔限制，避免大彎看起來卡住。
 * - 其餘情況：需距上次命令已達最小間隔，且角度仍有變化，才更新。
 */
export function shouldCommandBearingChange(
  input: BearingCommandDecisionInput,
): boolean {
  const minIntervalMs = input.minIntervalMs ?? MAP_BEARING_MIN_INTERVAL_MS;
  const minDeltaDeg = input.minDeltaDeg ?? MAP_BEARING_MIN_DELTA_DEG;
  const nextBearingDeg = input.nextBearingDeg;
  if (nextBearingDeg === null || !Number.isFinite(nextBearingDeg)) return false;

  const lastBearingDeg = input.lastBearingDeg;
  if (lastBearingDeg === null || !Number.isFinite(lastBearingDeg)) return true;

  const deltaDeg = resolveBearingDeltaDeg(lastBearingDeg, nextBearingDeg);
  if (deltaDeg >= minDeltaDeg) return true;

  const elapsedMs = input.nowMs - input.lastCommandedAtMs;
  if (!Number.isFinite(elapsedMs)) return true;
  return elapsedMs >= minIntervalMs && deltaDeg >= MAP_BEARING_MIN_IDLE_DELTA_DEG;
}
