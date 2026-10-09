/**
 * 背景 → 前景軌跡接軌（R18）
 *
 * 騎乘中 App 進入背景／鎖屏時，前景 `watchPositionAsync` 可能被系統暫停，真正的紀錄來源是
 * `lib/background-location.ts` 的 TaskManager 任務。任務為了避免每個回呼都重寫整段 JSON，
 * 以 5 秒為單位合併寫入 `@bike_bg_track_points`，因此：
 * - 回到前景的當下讀到的資料**必定落後**一個寫入週期；
 * - 回到前景後任務不再執行（`executionInfo.appState === "active"` 直接 return），
 *   最後一批尚未寫入的點若不再讀取就會永久遺失。
 *
 * 本模組提供兩個純函式責任：
 * 1. `resolveBackgroundTrailMerge`：把背景批次安全地併入前景（時間去重 + 品質檢核 + 分段）。
 * 2. `shouldRunMissingSampleWatchdog`：決定「完全沒有前景定位樣本」的自動暫停看門狗是否生效，
 *    避免 App 在背景（樣本由背景任務提供）時被誤判靜止而暫停，進而讓整段背景移動無法計入。
 */
import {
  shouldAutoPauseOnMissingSamples,
  type MissingSampleAutoPauseInput,
} from "./idle-auto-pause";
import {
  filterTrackPointBatch,
  type TrackQualityPoint,
} from "./track-point-quality";

/** 背景任務寫入 `@bike_bg_track_points` 的點位格式（與 `BackgroundTrackPoint` 相容）。 */
export interface BackgroundTrailPoint {
  lat: number;
  lon: number;
  ts: number;
  accuracy?: number;
  altitude?: number;
  speed?: number;
  segmentStart?: boolean;
  distanceM?: number;
  ascentM?: number;
  descentM?: number;
  acceptedElevationM?: number;
  powerW?: number;
  caloriesKcal?: number;
  /** 背景以可信 GPS 區間累積的移動秒數；0／undefined 代表該點未計入移動統計。 */
  intervalSec?: number;
  autoLapCompleted?: boolean;
}

export interface BackgroundTrailMergePoint extends TrackQualityPoint {
  altitude?: number;
  speed?: number;
  segmentStart?: boolean;
  distanceM?: number;
  ascentM?: number;
  descentM?: number;
  acceptedElevationM?: number;
  powerW?: number;
  caloriesKcal?: number;
  intervalSec?: number;
  autoLapCompleted?: boolean;
}

export interface BackgroundTrailMerge {
  /** 通過品質檢核、應補進即時軌跡與統計的背景點（時間遞增）。 */
  accepted: BackgroundTrailMergePoint[];
  /** 已同步的最大時間戳；被品質檢核排除的點也會推進，避免每次重複處理同一批。 */
  lastSyncedTs: number;
}

/** 背景任務每 5 秒合併寫入一次軌跡，回到前景後需再讀數次才能補上尾端尚未寫入的點。 */
export const BACKGROUND_TRAIL_CATCH_UP_DELAYS_MS = [1_500, 6_000, 12_000] as const;

/** 取出尚未同步的背景點（依時間遞增排序），並轉成前景使用的欄位名稱。 */
export function toBackgroundTrailCandidates(
  points: BackgroundTrailPoint[] | null | undefined,
  lastSyncedTs: number,
): BackgroundTrailMergePoint[] {
  const candidates: BackgroundTrailMergePoint[] = [];
  for (const point of points ?? []) {
    if (!point || !Number.isFinite(point.ts) || point.ts <= lastSyncedTs) continue;
    candidates.push({
      latitude: point.lat,
      longitude: point.lon,
      timestamp: point.ts,
      accuracy: point.accuracy,
      altitude: point.altitude,
      speed: point.speed,
      segmentStart: point.segmentStart,
      distanceM: point.distanceM,
      ascentM: point.ascentM,
      descentM: point.descentM,
      acceptedElevationM: point.acceptedElevationM,
      powerW: point.powerW,
      caloriesKcal: point.caloriesKcal,
      intervalSec: point.intervalSec,
      autoLapCompleted: point.autoLapCompleted,
    });
  }
  return candidates.sort((left, right) => left.timestamp - right.timestamp);
}

/**
 * 計算本次要補進前景軌跡的背景點，並回報新的同步時間戳。
 *
 * 背景任務與前景一樣會經過 `evaluateTrackPoint` 品質閘門；回到前景時仍必須以「目前最後
 * 一筆已接受點」為基準再檢核一次，才不會因為鎖屏期間的延遲批次產生跨區直線。
 */
export function resolveBackgroundTrailMerge(input: {
  points?: BackgroundTrailPoint[] | null;
  lastSyncedTs: number;
  anchor: TrackQualityPoint | null;
}): BackgroundTrailMerge {
  const candidates = toBackgroundTrailCandidates(
    input.points,
    input.lastSyncedTs,
  );
  if (candidates.length === 0)
    return { accepted: [], lastSyncedTs: input.lastSyncedTs };
  const accepted = filterTrackPointBatch(candidates, input.anchor);
  return {
    accepted,
    lastSyncedTs: candidates[candidates.length - 1].timestamp,
  };
}

/**
 * 背景是否確實有移動並累計統計。
 *
 * 靜止樣本會被背景任務以 `!point.isStationary` 濾掉、不會進入批次，因此批次內只要有一筆
 * `intervalSec > 0`，就代表鎖屏期間通過品質閘門且未被自動暫停的移動區間確實存在。
 * 回到前景時據此恢復「進行中」，否則 `LOCATION_UPDATE` 在 `status === "paused"` 下
 * 只會把點寫進軌跡、不會累計距離與移動時間。
 */
export function hasMovingBackgroundActivity(
  points: BackgroundTrailMergePoint[],
): boolean {
  return points.some((point) => (point.intervalSec ?? 0) > 0);
}

/**
 * 「完全沒有前景定位樣本」的自動暫停看門狗是否應生效。
 *
 * 看門狗唯一的輸入是「最後一次前景定位回呼」的時間；App 進入背景後前景回呼可能停止，
 * 但此時紀錄由背景任務負責（並有 `advanceBackgroundAutoPause` 自行判定暫停）。
 * 若背景期間仍以前景樣本判定，會在背景把騎乘誤暫停，使返回前景後合併的移動點
 * 全部無法計入統計，形同「背景紀錄消失」。
 */
export function shouldRunMissingSampleWatchdog(
  input: MissingSampleAutoPauseInput & { isAppForeground: boolean },
): boolean {
  if (!input.isAppForeground) return false;
  return shouldAutoPauseOnMissingSamples(input);
}
