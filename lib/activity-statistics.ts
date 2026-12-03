/**
 * 本機活動統計的單一計算核心。
 *
 * 所有活動欄位都使用明確 SI 單位：距離為公尺、時間為秒、功率為瓦、
 * 機械工作量為焦耳、海拔為公尺、能量為 kcal。UI 僅負責格式化，不再自行推導。
 */

export type ActivityPowerSource = "estimated" | "measured" | "unavailable";
export type ActivityCaloriesSource = "power-estimate" | "met-estimate" | "mixed-estimate" | "unavailable";

export interface ActivityStatisticsInput {
  distanceM: number;
  movingTimeSec: number;
  pausedTimeSec: number;
  totalAscentM: number;
  totalDescentM: number;
  minElevationM?: number;
  maxElevationM?: number;
  maxSpeedKmh: number;
  maxPowerW: number;
  powerWorkJ: number;
  powerSampleDurationSec: number;
  caloriesKcal: number;
  powerSource: ActivityPowerSource;
  caloriesSource: ActivityCaloriesSource;
}

export interface ActivityStatisticsSnapshot {
  distanceM: number;
  movingTimeSec: number;
  pausedTimeSec: number;
  elapsedTimeSec: number;
  averageSpeedKmh: number;
  maxSpeedKmh: number;
  totalAscentM: number;
  totalDescentM: number;
  minElevationM?: number;
  maxElevationM?: number;
  averageGradePct?: number;
  /** 缺乏任何可信功率樣本時不以 0 W 假裝成有效最大功率。 */
  maxPowerW?: number;
  averagePowerW?: number;
  totalWorkKj?: number;
  caloriesKcal: number;
  powerSource: ActivityPowerSource;
  caloriesSource: ActivityCaloriesSource;
}

/**
 * 接受連續、可信 GPS 點之間最多 30 秒的區間。Android 可能合併交付定位，
 * 10 秒上限會把正常騎乘的距離與功率樣本直接丟棄，造成移動時間偏短。
 */
export const MAX_CONTIGUOUS_GPS_STATISTICS_INTERVAL_SEC = 30;

/**
 * R85：單一長區間可計入移動時間的上限（秒）。
 * 防止時鐘異常或極端定位中斷把單一區間無限放大；超過部分不計（保守）。
 */
export const MAX_MOVING_GAP_STATISTICS_INTERVAL_SEC = 1_800;

/** R85：長區間視為移動的最小位移（公尺）；低於此視為靜止漂移，不計時。 */
export const MIN_MOVING_GAP_DISTANCE_M = 25;

/** R85：長區間視為移動的最小平均速度（km/h）；與靜止漂移、牽車逗留切割。 */
export const MIN_MOVING_GAP_SPEED_KMH = 2;

/** R85：長區間可接受的最大平均速度（km/h）；與前景距離閘門的 110 km/h 一致。 */
export const MAX_MOVING_GAP_SPEED_KMH = 110;

function nonNegative(value: number | undefined): number {
  return Number.isFinite(value) ? Math.max(0, Number(value)) : 0;
}

function optionalFinite(value: number | undefined): number | undefined {
  return Number.isFinite(value) ? Number(value) : undefined;
}

/**
 * 將累積的原始資料轉為活動頁、儲存紀錄與匯出可共用的統計快照。
 * 平均速度固定以移動時間計算；平均功率固定以時間加權的有效功率樣本計算，
 * 包含有效移動期間的零功率滑行樣本。
 */
export function buildActivityStatistics(input: ActivityStatisticsInput): ActivityStatisticsSnapshot {
  const distanceM = nonNegative(input.distanceM);
  const movingTimeSec = nonNegative(input.movingTimeSec);
  const pausedTimeSec = nonNegative(input.pausedTimeSec);
  const totalAscentM = nonNegative(input.totalAscentM);
  const totalDescentM = nonNegative(input.totalDescentM);
  const powerSampleDurationSec = nonNegative(input.powerSampleDurationSec);
  const powerWorkJ = nonNegative(input.powerWorkJ);
  const rawMaxPowerW = nonNegative(input.maxPowerW);
  const hasUsablePower = rawMaxPowerW > 0 || powerWorkJ > 0;
  const averagePowerW = hasUsablePower && powerSampleDurationSec > 0 ? powerWorkJ / powerSampleDurationSec : undefined;
  const averageGradePct = distanceM > 0 ? (totalAscentM / distanceM) * 100 : undefined;

  return {
    distanceM,
    movingTimeSec,
    pausedTimeSec,
    elapsedTimeSec: movingTimeSec + pausedTimeSec,
    averageSpeedKmh: movingTimeSec > 0 ? (distanceM / 1000) / (movingTimeSec / 3600) : 0,
    maxSpeedKmh: nonNegative(input.maxSpeedKmh),
    totalAscentM,
    totalDescentM,
    minElevationM: optionalFinite(input.minElevationM),
    maxElevationM: optionalFinite(input.maxElevationM),
    averageGradePct,
    maxPowerW: hasUsablePower ? rawMaxPowerW : undefined,
    averagePowerW,
    totalWorkKj: averagePowerW === undefined ? undefined : powerWorkJ / 1000,
    caloriesKcal: nonNegative(input.caloriesKcal),
    powerSource: hasUsablePower ? input.powerSource : "unavailable",
    caloriesSource: input.caloriesSource,
  };
}

/** 以定位點時間戳估算本次有效樣本的積分秒數，防止背景中斷被錯當成長時間持續輸出。 */
export function resolveStatisticsIntervalSec(previousTimestampMs: number | null, currentTimestampMs: number, maximumSec = MAX_CONTIGUOUS_GPS_STATISTICS_INTERVAL_SEC): number {
  if (!Number.isFinite(previousTimestampMs) || !Number.isFinite(currentTimestampMs)) return 0;
  const seconds = (currentTimestampMs - Number(previousTimestampMs)) / 1000;
  return seconds > 0 && seconds <= maximumSec ? seconds : 0;
}

/**
 * R85：長區間（超過 30 秒連續性上限）的移動時間判定——對標 Strava 的 moving time 語意：
 * 「區間是否計時由位移速度判定，不由取樣間隔長短判定」。
 *
 * 鎖屏期間 Android 會把前景 watchPositionAsync 節流成數分鐘一筆；這些長區間只要
 * 實際位移速度合理（≥2 km/h 且 ≤110 km/h、位移 ≥25 m），就代表使用者確實在移動，
 * 該區間時間應計入移動時間，否則會出現「距離照累積、時間整段丟棄」的帳本脫鉤
 * （移動時間塌縮 → 均速與平均功率暴衝）。靜止漂移（位移小、速度低）與速度暴衝
 * （定位跳點）一律不計，保留原閘門的防護意圖。
 *
 * 僅處理長區間；30 秒內的連續區間由 `resolveStatisticsIntervalSec` 與既有品質閘門負責。
 */
export function resolveMovingGapIntervalSec(input: {
  intervalSec: number;
  distanceM: number;
}): number {
  const intervalSec = Number.isFinite(input.intervalSec) ? input.intervalSec : 0;
  const distanceM = Number.isFinite(input.distanceM)
    ? Math.max(0, input.distanceM)
    : 0;
  if (intervalSec <= MAX_CONTIGUOUS_GPS_STATISTICS_INTERVAL_SEC) return 0;
  if (distanceM < MIN_MOVING_GAP_DISTANCE_M) return 0;
  const averageSpeedKmh = (distanceM / intervalSec) * 3.6;
  if (averageSpeedKmh < MIN_MOVING_GAP_SPEED_KMH) return 0;
  if (averageSpeedKmh > MAX_MOVING_GAP_SPEED_KMH) return 0;
  return Math.min(intervalSec, MAX_MOVING_GAP_STATISTICS_INTERVAL_SEC);
}

/**
 * 統計用速度必須優先由已通過距離品質閘門的 Haversine 距離推導；
 * 只有沒有可用區間時才安全回退到裝置瞬時速度。
 */
export function resolveStatisticsSpeedMs(input: {
  acceptedDistanceM: number;
  intervalSec: number;
  rawSpeedMs?: number | null;
}): number {
  const acceptedDistanceM = nonNegative(input.acceptedDistanceM);
  const intervalSec = nonNegative(input.intervalSec);
  if (acceptedDistanceM > 0 && intervalSec > 0) return acceptedDistanceM / intervalSec;
  return nonNegative(input.rawSpeedMs ?? undefined);
}
