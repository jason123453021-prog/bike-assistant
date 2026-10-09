/**
 * ClimbPro 爬坡規劃
 *
 * 由「累計距離 ＋ 海拔」剖面自動偵測爬坡段，並在騎乘中顯示剩餘距離、剩餘爬升與坡度。
 * 不需要事先匯入 GPX：同一組函式同時適用於匯入路線與**即時騎乘軌跡**。
 *
 * 演算法（純函式、零 I/O）：
 * 1. 以移動平均平滑海拔（GPS 高度雜訊可達 ±10 m）。
 * 2. 以固定距離窗（`CLIMB_GRADE_WINDOW_M`）計算滾動坡度。
 * 3. 坡度 ≥ `CLIMB_MIN_GRADE_PCT` 時開啟候選爬坡；坡度 < `CLIMB_END_GRADE_PCT`
 *    且持續 `CLIMB_END_HOLD_M` 後結束。
 * 4. 保留長度 ≥ `CLIMB_MIN_LENGTH_M` 且爬升 ≥ `CLIMB_MIN_ASCENT_M` 的段落。
 * 5. 依 `分數 = 長度(km) × 平均坡度(%)` 分級（HC／1／2／3／4）。
 */

/** 爬坡剖面點（累計距離 ＋ 平滑後海拔）。 */
export interface ClimbProfilePoint {
  distanceM: number;
  elevationM: number;
}

/** 爬坡分級。 */
export type ClimbCategory = "HC" | "1" | "2" | "3" | "4";

export interface ClimbSegment {
  /** 起點累計距離（m）。 */
  startDistanceM: number;
  /** 終點累計距離（m）。 */
  endDistanceM: number;
  /** 長度（m）。 */
  lengthM: number;
  /** 爬升（m）。 */
  ascentM: number;
  /** 平均坡度（%）。 */
  averageGradePct: number;
  /** 難度分數（長度 km × 平均坡度 %）。 */
  score: number;
  category: ClimbCategory;
}

/** 輸入點：海拔可為 null（缺值時沿用前一點）。 */
export interface ClimbProfileInputPoint {
  distanceM: number;
  elevationM: number | null;
}

/** 坡度計算窗（m）。 */
export const CLIMB_GRADE_WINDOW_M = 100;
/** 開啟爬坡的坡度門檻（%）。 */
export const CLIMB_MIN_GRADE_PCT = 3;
/** 結束爬坡的坡度門檻（%）。 */
export const CLIMB_END_GRADE_PCT = 1;
/** 坡度低於結束門檻後需持續的距離（m）才真正結束。 */
export const CLIMB_END_HOLD_M = 150;
/** 最短爬坡長度（m）。 */
export const CLIMB_MIN_LENGTH_M = 500;
/** 最少爬升（m）。 */
export const CLIMB_MIN_ASCENT_M = 30;
/** 海拔平滑窗（點數）。 */
export const CLIMB_ELEVATION_SMOOTHING_WINDOW = 5;

/** 分級門檻（分數 = 長度 km × 平均坡度 %）。 */
export const CLIMB_CATEGORY_SCORES: readonly {
  category: ClimbCategory;
  minScore: number;
}[] = [
  { category: "HC", minScore: 80 },
  { category: "1", minScore: 64 },
  { category: "2", minScore: 48 },
  { category: "3", minScore: 32 },
  { category: "4", minScore: 16 },
];

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

/** 依分數取得爬坡分級；未達 Cat 4 門檻時仍回 "4"（呼叫端已先過濾長度／爬升）。 */
export function resolveClimbCategory(score: number): ClimbCategory {
  const value = Number.isFinite(score) ? score : 0;
  for (const entry of CLIMB_CATEGORY_SCORES) {
    if (value >= entry.minScore) return entry.category;
  }
  return "4";
}

/**
 * 建立平滑後的爬坡剖面。
 *
 * 距離必須單調遞增（非有限值或倒退的點會被略過）；海拔缺值沿用前一點。
 */
export function buildClimbProfile(
  points: ClimbProfileInputPoint[],
): ClimbProfilePoint[] {
  const raw: ClimbProfilePoint[] = [];
  let lastElevation: number | null = null;
  let lastDistance = Number.NEGATIVE_INFINITY;
  for (const point of points) {
    const distance = Number.isFinite(point.distanceM) ? point.distanceM : null;
    if (distance === null || distance <= lastDistance) continue;
    const elevation: number | null =
      point.elevationM !== null && Number.isFinite(point.elevationM)
        ? point.elevationM
        : lastElevation;
    if (elevation === null) continue;
    raw.push({ distanceM: distance, elevationM: elevation });
    lastElevation = elevation;
    lastDistance = distance;
  }
  if (raw.length === 0) return [];

  const window = Math.max(1, CLIMB_ELEVATION_SMOOTHING_WINDOW);
  const half = Math.floor(window / 2);
  const smoothed: ClimbProfilePoint[] = [];
  for (let index = 0; index < raw.length; index += 1) {
    const from = Math.max(0, index - half);
    const to = Math.min(raw.length - 1, index + half);
    let sum = 0;
    for (let cursor = from; cursor <= to; cursor += 1) {
      sum += raw[cursor].elevationM;
    }
    smoothed.push({
      distanceM: raw[index].distanceM,
      elevationM: sum / (to - from + 1),
    });
  }
  return smoothed;
}

/** 取得剖面中「距離 >= target」的第一個索引；找不到時回最後一個索引。 */
function indexAtDistance(profile: ClimbProfilePoint[], target: number): number {
  let low = 0;
  let high = profile.length - 1;
  let result = high;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (profile[mid].distanceM >= target) {
      result = mid;
      high = mid - 1;
    } else {
      low = mid + 1;
    }
  }
  return result;
}

/** 兩點之間的坡度（%）；距離過小時回 0。 */
function gradeBetween(
  profile: ClimbProfilePoint[],
  fromIndex: number,
  toIndex: number,
): number {
  const from = profile[fromIndex];
  const to = profile[toIndex];
  const distance = to.distanceM - from.distanceM;
  if (distance <= 1) return 0;
  return ((to.elevationM - from.elevationM) / distance) * 100;
}

function buildSegment(
  profile: ClimbProfilePoint[],
  startIndex: number,
  endIndex: number,
): ClimbSegment | null {
  const start = profile[startIndex];
  const end = profile[endIndex];
  const lengthM = end.distanceM - start.distanceM;
  if (lengthM < CLIMB_MIN_LENGTH_M) return null;
  const ascentM = end.elevationM - start.elevationM;
  if (ascentM < CLIMB_MIN_ASCENT_M) return null;
  const averageGradePct = (ascentM / lengthM) * 100;
  const score = (lengthM / 1_000) * averageGradePct;
  return {
    startDistanceM: start.distanceM,
    endDistanceM: end.distanceM,
    lengthM,
    ascentM,
    averageGradePct,
    score,
    category: resolveClimbCategory(score),
  };
}

/**
 * 由剖面偵測所有爬坡段（依起點距離排序）。
 *
 * 同一段爬坡只會產生一個 `ClimbSegment`；坡度短暫低於結束門檻（未達 `CLIMB_END_HOLD_M`）
 * 不會中斷該段，避免「緩坡平台」被切成多段。
 */
export function detectClimbs(profile: ClimbProfilePoint[]): ClimbSegment[] {
  if (profile.length < 2) return [];
  const climbs: ClimbSegment[] = [];
  let startIndex: number | null = null;
  let belowEndSinceDistanceM: number | null = null;

  for (let index = 1; index < profile.length; index += 1) {
    const windowStartIndex = indexAtDistance(
      profile,
      profile[index].distanceM - CLIMB_GRADE_WINDOW_M,
    );
    const grade = gradeBetween(profile, windowStartIndex, index);

    if (startIndex === null) {
      if (grade >= CLIMB_MIN_GRADE_PCT) {
        startIndex = windowStartIndex;
        belowEndSinceDistanceM = null;
      }
      continue;
    }

    if (grade < CLIMB_END_GRADE_PCT) {
      if (belowEndSinceDistanceM === null) {
        belowEndSinceDistanceM = profile[index].distanceM;
      }
      if (profile[index].distanceM - belowEndSinceDistanceM >= CLIMB_END_HOLD_M) {
        const segment = buildSegment(profile, startIndex, index);
        if (segment) climbs.push(segment);
        startIndex = null;
        belowEndSinceDistanceM = null;
      }
    } else {
      belowEndSinceDistanceM = null;
    }
  }

  if (startIndex !== null) {
    const segment = buildSegment(profile, startIndex, profile.length - 1);
    if (segment) climbs.push(segment);
  }
  return climbs;
}

/** 目前所在爬坡的進度。 */
export interface ActiveClimbProgress {
  segment: ClimbSegment;
  /** 已完成的爬坡距離（m）。 */
  completedM: number;
  /** 剩餘爬坡距離（m）。 */
  remainingM: number;
  /** 剩餘爬升（m）。 */
  remainingAscentM: number;
  /** 剩餘段落的平均坡度（%）。 */
  remainingGradePct: number;
  /** 完成比例 0–1。 */
  progressRatio: number;
}

/**
 * 取得目前距離所在的爬坡進度；不在任何爬坡段內時回 `null`。
 *
 * 傳入 `profile` 時，剩餘坡度以實際剖面計算（更貼近前方路況）；否則以整段平均坡度近似。
 */
export function resolveActiveClimb(
  climbs: ClimbSegment[],
  currentDistanceM: number,
  profile?: ClimbProfilePoint[],
): ActiveClimbProgress | null {
  const distance = Number.isFinite(currentDistanceM) ? currentDistanceM : 0;
  const segment = climbs.find(
    (climb) => distance >= climb.startDistanceM && distance <= climb.endDistanceM,
  );
  if (!segment) return null;

  const completedM = clamp(distance - segment.startDistanceM, 0, segment.lengthM);
  const remainingM = Math.max(0, segment.lengthM - completedM);
  const progressRatio = segment.lengthM > 0 ? completedM / segment.lengthM : 0;
  const remainingAscentM = Math.max(0, segment.ascentM * (1 - progressRatio));

  let remainingGradePct = segment.averageGradePct;
  if (profile && profile.length >= 2) {
    const fromIndex = indexAtDistance(profile, distance);
    const endIndex = indexAtDistance(profile, segment.endDistanceM);
    if (endIndex > fromIndex) {
      remainingGradePct = gradeBetween(profile, fromIndex, endIndex);
    }
  }

  return {
    segment,
    completedM,
    remainingM,
    remainingAscentM,
    remainingGradePct,
    progressRatio,
  };
}

/** 取得下一個尚未開始的爬坡段；沒有時回 `null`。 */
export function resolveNextClimb(
  climbs: ClimbSegment[],
  currentDistanceM: number,
): ClimbSegment | null {
  const distance = Number.isFinite(currentDistanceM) ? currentDistanceM : 0;
  return climbs.find((climb) => climb.startDistanceM > distance) ?? null;
}

/** 前方尚未開始的爬坡資訊（R45：無須匯入路線也能預告前方爬坡）。 */
export interface UpcomingClimbInfo {
  segment: ClimbSegment;
  /** 距離爬坡起點還有多遠（m）。 */
  distanceToStartM: number;
}

/** 取得前方爬坡與距離；沒有時回 `null`。 */
export function resolveUpcomingClimbInfo(
  climbs: ClimbSegment[],
  currentDistanceM: number,
): UpcomingClimbInfo | null {
  const segment = resolveNextClimb(climbs, currentDistanceM);
  if (!segment) return null;
  const distance = Number.isFinite(currentDistanceM) ? currentDistanceM : 0;
  return {
    segment,
    distanceToStartM: Math.max(0, segment.startDistanceM - distance),
  };
}


