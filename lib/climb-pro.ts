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
 * 5. 保留長度 ≥ `CLIMB_MIN_LENGTH_M`、爬升 ≥ `CLIMB_MIN_ASCENT_M` 且
 *    平均坡度 ≥ `CLIMB_MIN_AVERAGE_GRADE_PCT` 的段落（對標 Garmin ClimbPro）。
 * 6. 依 `分數 = 長度(m) × 平均坡度(%)` 分級（HC／1／2／3／4），門檻與
 *    `CLIMB_SENSITIVITY_THRESHOLDS` 同尺度（Garmin 官方公式）。
 */

import { clampHaversineTerm } from "./geo-distance";

/** 爬坡剖面點（累計距離 ＋ 平滑後海拔）。 */
export interface ClimbProfilePoint {
  distanceM: number;
  elevationM: number;
}

/** 爬坡分級。 */
export type ClimbCategory = "HC" | "1" | "2" | "3" | "4";

/** 下坡段（R120：Garmin ClimbPro「下坡開關」對標）。 */
export interface DescentSegment {
  /** 起點累計距離（m）。 */
  startDistanceM: number;
  /** 終點累計距離（m）。 */
  endDistanceM: number;
  /** 長度（m）。 */
  lengthM: number;
  /** 下降量（m，正數）。 */
  descentM: number;
  /** 平均坡度（%，負值）。 */
  averageGradePct: number;
  /** 難度分數（長度 m × 平均坡度絕對值 %）。 */
  score: number;
  category: ClimbCategory;
}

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
  /** 難度分數（長度 m × 平均坡度 %）。 */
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
/** 開啟下坡段的坡度門檻（%）——Garmin ClimbPro 下坡開關對標，取爬坡門檻的對稱值。 */
export const CLIMB_DESCENT_MIN_GRADE_PCT = -3;
/** 結束下坡段的坡度門檻（%）。 */
export const CLIMB_DESCENT_END_GRADE_PCT = -1;
/** 坡度低於結束門檻後需持續的距離（m）才真正結束。 */
export const CLIMB_END_HOLD_M = 150;
/** 最短爬坡長度（m）——對標 Garmin ClimbPro 的 500 m 下限。 */
export const CLIMB_MIN_LENGTH_M = 500;
/** 最少爬升（m）——Garmin 僅以分數過濾，本專案另設此防護以避免長而平的段落。 */
export const CLIMB_MIN_ASCENT_M = 30;
/** 整段平均坡度下限（%）——對標 Garmin ClimbPro 三條件之一的「平均坡度 3% 以上」。 */
export const CLIMB_MIN_AVERAGE_GRADE_PCT = 3;
/** 海拔平滑窗（點數）。 */
export const CLIMB_ELEVATION_SMOOTHING_WINDOW = 5;

/** ClimbPro 偵測靈敏度門檻（分數 = 長度 m × 平均坡度 %；與 CLIMB_CATEGORY_SCORES
 *  同尺度，並直接對標 Garmin ClimbPro：all=1500／medium=3500（預設）／high=8000）。
 *  ⚠️ R108 教訓：此門檻必須與分數尺度一致——曾因 1500/3500/8000 搭配 km×% 尺度
 *  （差 100 倍）使爬坡偵測全線失效。 */
export const CLIMB_SENSITIVITY_THRESHOLDS: Record<"all" | "medium" | "high", number> = {
  all: 1_500,
  medium: 3_500,
  high: 8_000,
};

/** 分級門檻（分數 = 長度 m × 平均坡度 %；對標 Garmin：Cat4>8000 … HC>64000）。 */
export const CLIMB_CATEGORY_SCORES: readonly {
  category: ClimbCategory;
  minScore: number;
}[] = [
  { category: "HC", minScore: 64_000 },
  { category: "1", minScore: 48_000 },
  { category: "2", minScore: 32_000 },
  { category: "3", minScore: 16_000 },
  { category: "4", minScore: 8_000 },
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

/** 坡度區段方向：上坡（爬坡）或下坡。 */
type SegmentDirection = "ascent" | "descent";

/** 依方向取得開啟／結束門檻（%）。 */
function gradeThresholds(direction: SegmentDirection): {
  openGrade: number;
  endGrade: number;
} {
  return direction === "ascent"
    ? { openGrade: CLIMB_MIN_GRADE_PCT, endGrade: CLIMB_END_GRADE_PCT }
    : { openGrade: CLIMB_DESCENT_MIN_GRADE_PCT, endGrade: CLIMB_DESCENT_END_GRADE_PCT };
}

/** 由起終索引建立區段；不符合長度／爬升（或下降）／平均坡度條件時回 `null`。 */
function buildDirectionalSegment(
  profile: ClimbProfilePoint[],
  startIndex: number,
  endIndex: number,
  direction: SegmentDirection,
): ClimbSegment | DescentSegment | null {
  const start = profile[startIndex];
  const end = profile[endIndex];
  const lengthM = end.distanceM - start.distanceM;
  if (lengthM < CLIMB_MIN_LENGTH_M) return null;
  const rawDeltaM = end.elevationM - start.elevationM;
  const magnitudeM = direction === "ascent" ? rawDeltaM : -rawDeltaM;
  if (magnitudeM < CLIMB_MIN_ASCENT_M) return null;
  const averageGradePct = (rawDeltaM / lengthM) * 100;
  // Garmin ClimbPro 三條件：長度 ≥500 m、平均坡度 ≥3%（下坡為 ≤−3%）、分數超過門檻。
  if (
    direction === "ascent"
      ? averageGradePct < CLIMB_MIN_AVERAGE_GRADE_PCT
      : averageGradePct > -CLIMB_MIN_AVERAGE_GRADE_PCT
  ) {
    return null;
  }
  const score = lengthM * Math.abs(averageGradePct);
  const category = resolveClimbCategory(score);
  if (direction === "ascent") {
    return {
      startDistanceM: start.distanceM,
      endDistanceM: end.distanceM,
      lengthM,
      ascentM: magnitudeM,
      averageGradePct,
      score,
      category,
    };
  }
  return {
    startDistanceM: start.distanceM,
    endDistanceM: end.distanceM,
    lengthM,
    descentM: magnitudeM,
    averageGradePct,
    score,
    category,
  };
}

/**
 * 由剖面偵測所有上坡或下坡段（依起點距離排序）。
 *
 * 上坡與下坡共用同一套狀態機（開啟門檻 → 結束門檻需持續 `CLIMB_END_HOLD_M`），
 * 只有門檻符號相反；同一段只會產生一個區段，坡度短暫回到中間值（未達保持距離）
 * 不會中斷該段，避免「緩坡平台」被切成多段。
 */
function detectDirectionalSegments<T extends ClimbSegment | DescentSegment>(
  profile: ClimbProfilePoint[],
  minScore: number,
  direction: SegmentDirection,
): T[] {
  if (profile.length < 2) return [];
  const { openGrade, endGrade } = gradeThresholds(direction);
  const segments: T[] = [];
  let startIndex: number | null = null;
  let belowEndSinceDistanceM: number | null = null;

  for (let index = 1; index < profile.length; index += 1) {
    const windowStartIndex = indexAtDistance(
      profile,
      profile[index].distanceM - CLIMB_GRADE_WINDOW_M,
    );
    const grade = gradeBetween(profile, windowStartIndex, index);

    if (startIndex === null) {
      const opens = direction === "ascent" ? grade >= openGrade : grade <= openGrade;
      if (opens) {
        startIndex = windowStartIndex;
        belowEndSinceDistanceM = null;
      }
      continue;
    }

    const ended = direction === "ascent" ? grade < endGrade : grade > endGrade;
    if (ended) {
      if (belowEndSinceDistanceM === null) {
        belowEndSinceDistanceM = profile[index].distanceM;
      }
      if (profile[index].distanceM - belowEndSinceDistanceM >= CLIMB_END_HOLD_M) {
        const segment = buildDirectionalSegment(profile, startIndex, index, direction);
        if (segment && segment.score >= minScore) segments.push(segment as T);
        startIndex = null;
        belowEndSinceDistanceM = null;
      }
    } else {
      belowEndSinceDistanceM = null;
    }
  }

  if (startIndex !== null) {
    const segment = buildDirectionalSegment(profile, startIndex, profile.length - 1, direction);
    if (segment && segment.score >= minScore) segments.push(segment as T);
  }
  return segments;
}

/**
 * 由剖面偵測所有爬坡段（依起點距離排序）。
 *
 * 同一段爬坡只會產生一個 `ClimbSegment`；坡度短暫低於結束門檻（未達 `CLIMB_END_HOLD_M`）
 * 不會中斷該段，避免「緩坡平台」被切成多段。
 *
 * @param minScore 最小分數門檻（長度 m × 平均坡度 %）；預設使用 medium (3500)。
 *                 可用 `CLIMB_SENSITIVITY_THRESHOLDS` 取得預設值。
 */
export function detectClimbs(
  profile: ClimbProfilePoint[],
  minScore: number = CLIMB_SENSITIVITY_THRESHOLDS.medium,
): ClimbSegment[] {
  return detectDirectionalSegments<ClimbSegment>(profile, minScore, "ascent");
}

/**
 * R120：由剖面偵測所有下坡段（Garmin ClimbPro「下坡開關」對標）。
 *
 * 與 `detectClimbs` 完全對稱：開啟門檻 −3%、結束門檻 −1%、持續 150 m，
 * 並同樣要求長度 ≥500 m、下降 ≥30 m、平均坡度 ≤−3%。
 */
export function detectDescents(
  profile: ClimbProfilePoint[],
  minScore: number = CLIMB_SENSITIVITY_THRESHOLDS.medium,
): DescentSegment[] {
  return detectDirectionalSegments<DescentSegment>(profile, minScore, "descent");
}

/** 路線點（經緯度＋海拔）——結算時由騎乘軌跡建立爬坡剖面。 */
export interface ClimbRoutePoint {
  latitude: number;
  longitude: number;
  altitude: number | null;
}

/** 地球半徑（m，WGS84 平均半徑）。 */
const EARTH_RADIUS_M = 6_371_008.8;

/** 兩座標間的球面距離（m）；非有限座標回 0（夾制避免浮點 NaN）。 */
function routePointDistanceM(
  from: ClimbRoutePoint,
  to: ClimbRoutePoint,
): number {
  if (
    !Number.isFinite(from.latitude) ||
    !Number.isFinite(from.longitude) ||
    !Number.isFinite(to.latitude) ||
    !Number.isFinite(to.longitude)
  ) {
    return 0;
  }
  const lat1 = (from.latitude * Math.PI) / 180;
  const lat2 = (to.latitude * Math.PI) / 180;
  const deltaLat = lat2 - lat1;
  const deltaLon = ((to.longitude - from.longitude) * Math.PI) / 180;
  const sinLat = Math.sin(deltaLat / 2);
  const sinLon = Math.sin(deltaLon / 2);
  const a = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(clampHaversineTerm(a)));
}

/**
 * R120：由騎乘軌跡建立爬坡剖面（累計距離 ＋ 海拔）。
 *
 * 距離以 Haversine 逐點累加（與騎乘距離同一資料來源）；海拔缺值的點沿用前一點
 * （`buildClimbProfile` 的既有行為）。`segmentStart` 的點不中斷累計——結算複盤
 * 看的是整趟的海拔輪廓，背景中斷的縫隙由 `CLIMB_GRADE_WINDOW_M` 平滑吸收。
 */
export function buildClimbProfileFromRoute(
  route: readonly ClimbRoutePoint[],
): ClimbProfilePoint[] {
  const points: ClimbProfileInputPoint[] = [];
  let cumulativeM = 0;
  let previous: ClimbRoutePoint | null = null;
  for (const point of route) {
    if (previous) cumulativeM += routePointDistanceM(previous, point);
    previous = point;
    points.push({ distanceM: cumulativeM, elevationM: point.altitude });
  }
  return buildClimbProfile(points);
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

/** R109：ClimbPro 自動彈出的觸發距離（距爬坡起點前 400 m）。 */
export const CLIMB_MODAL_TRIGGER_M = 400;

/**
 * R109：ClimbPro 自動彈出 Modal 的觸發判定（純函式）。
 *
 * 條件：①前方爬坡存在且距起點 ≤ `CLIMB_MODAL_TRIGGER_M`
 * ②該爬坡（以起點距離識別）本次騎乘尚未彈出過——同一座山只提醒一次，
 * 使用者關閉後不再對同一爬坡重複打擾。
 */
export function shouldAutoShowClimbModal(input: {
  /** 距前方爬坡起點的距離（m）；無前方爬坡時為 `null`。 */
  distanceToStartM: number | null;
  /** 前方爬坡的起點距離（m）；無前方爬坡時為 `null`。 */
  climbStartDistanceM: number | null;
  /** 上一次已彈出（或被關閉）的爬坡起點距離（m）；尚未彈出過時為 `null`。 */
  lastShownClimbStartDistanceM: number | null;
}): boolean {
  const { distanceToStartM, climbStartDistanceM, lastShownClimbStartDistanceM } =
    input;
  if (distanceToStartM === null || !Number.isFinite(distanceToStartM)) {
    return false;
  }
  if (distanceToStartM > CLIMB_MODAL_TRIGGER_M) return false;
  if (climbStartDistanceM === null || !Number.isFinite(climbStartDistanceM)) {
    return false;
  }
  if (
    lastShownClimbStartDistanceM !== null &&
    climbStartDistanceM === lastShownClimbStartDistanceM
  ) {
    return false;
  }
  return true;
}


