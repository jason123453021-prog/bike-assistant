import { clampHaversineTerm } from "./geo-distance";

export interface CogPoint {
  lat: number;
  lon: number;
  timestamp: number;
  accuracyM?: number | null;
}

export interface RouteCogPoint {
  lat: number;
  lon: number;
}

export const COG_WINDOW_MS = 3_000;
export const COG_MIN_DISTANCE_M = 5;
export const ON_TRACK_DISTANCE_M = 20;
export const ROUTE_HEADING_LOOKAHEAD_M = 40;
export const TURN_ANGLE_DEG = 35;
export const TURN_WAKE_DISTANCE_M = 100;
export const TURN_SPEAK_DISTANCE_M = 50;

export function distanceMeters(a: RouteCogPoint, b: RouteCogPoint): number {
  const radiusM = 6_371_000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const latA = (a.lat * Math.PI) / 180;
  const latB = (b.lat * Math.PI) / 180;
  const value =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(latA) * Math.cos(latB) * Math.sin(dLon / 2) ** 2;
  // R41：夾制中間項，避免浮點誤差讓 Math.sqrt(1 - value) 得到 NaN。
  const term = clampHaversineTerm(value);
  return radiusM * 2 * Math.atan2(Math.sqrt(term), Math.sqrt(1 - term));
}

export function bearingDegrees(a: RouteCogPoint, b: RouteCogPoint): number {
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const latA = (a.lat * Math.PI) / 180;
  const latB = (b.lat * Math.PI) / 180;
  const y = Math.sin(dLon) * Math.cos(latB);
  const x =
    Math.cos(latA) * Math.sin(latB) -
    Math.sin(latA) * Math.cos(latB) * Math.cos(dLon);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function signedBearingDeltaDeg(from: number, to: number): number {
  return ((to - from + 540) % 360) - 180;
}

/** 最近三秒可信位置的 COG；沒有足夠位移時維持 null，而不回退至硬體羅盤。 */
export function calculateCourseOverGround(
  samples: CogPoint[],
  windowMs = COG_WINDOW_MS,
): number | null {
  if (samples.length < 2) return null;
  const last = samples.at(-1);
  if (!last) return null;
  const minTimestamp = last.timestamp - windowMs;
  const first =
    samples.find((sample) => sample.timestamp >= minTimestamp) ?? samples[0];
  if (
    !Number.isFinite(first.timestamp) ||
    !Number.isFinite(last.timestamp) ||
    last.timestamp <= first.timestamp
  )
    return null;
  if (distanceMeters(first, last) < COG_MIN_DISTANCE_M) return null;
  return bearingDegrees(first, last);
}

export function smoothCogHeading(
  previousHeading: number,
  candidateHeading: number,
  alpha = 0.28,
): number {
  const delta = signedBearingDeltaDeg(previousHeading, candidateHeading);
  return (previousHeading + delta * alpha + 360) % 360;
}

export const COG_JITTER_DEADBAND_DEG = 8;
export const COG_MAX_CANDIDATE_STEP_DEG = 45;

/**
 * 只依據可信 GPS 軌跡做航向濾波。小於死區的跳動會被忽略；較大的候選方向
 * 會先限制單次角度，再以指數平滑接近，避免都市環境 GPS 抖動讓地圖頻繁轉動。
 * 真正的彎道仍會在連續樣本下逐步而平順地完成轉向。
 */
export function stabilizeCogHeading(
  previousHeading: number,
  candidateHeading: number,
  options: {
    alpha?: number;
    deadbandDeg?: number;
    maxCandidateStepDeg?: number;
  } = {},
): number {
  const alpha = options.alpha ?? 0.42;
  const deadbandDeg = options.deadbandDeg ?? COG_JITTER_DEADBAND_DEG;
  const maxCandidateStepDeg =
    options.maxCandidateStepDeg ?? COG_MAX_CANDIDATE_STEP_DEG;
  const delta = signedBearingDeltaDeg(previousHeading, candidateHeading);

  if (Math.abs(delta) <= deadbandDeg) {
    return ((previousHeading % 360) + 360) % 360;
  }

  const boundedDelta =
    Math.sign(delta) * Math.min(Math.abs(delta), maxCandidateStepDeg);
  return (previousHeading + boundedDelta * alpha + 360) % 360;
}

/** 視窗化最近點搜尋的半徑（點）：正常行進時最近點不會一次跳出視窗。 */
export const NEAREST_ROUTE_SEARCH_WINDOW = 40;

/**
 * 視窗內最佳距離超過此值時，視為提示索引已失效（偏離路線、切換路線或
 * 提示來自舊路線），自動退回完整掃描，確保結果與未帶提示時完全相同。
 */
export const NEAREST_ROUTE_FULL_SCAN_DISTANCE_M = 150;

/** 在 `[fromIndex, toIndex]` 之間線性搜尋最近點。 */
function scanNearestRoutePoint(
  position: RouteCogPoint,
  route: RouteCogPoint[],
  fromIndex: number,
  toIndex: number,
): { index: number; distanceM: number } {
  let bestIndex = fromIndex;
  let bestDistanceM = Number.POSITIVE_INFINITY;
  for (let index = fromIndex; index <= toIndex; index += 1) {
    const nextDistanceM = distanceMeters(position, route[index]);
    if (nextDistanceM < bestDistanceM) {
      bestDistanceM = nextDistanceM;
      bestIndex = index;
    }
  }
  return { index: bestIndex, distanceM: bestDistanceM };
}

/**
 * 找出路線上距離 `position` 最近的點。
 *
 * `hintIndex` 為上一次的最近點索引（例如上一筆 GPS 取樣的結果）。帶著提示時
 * 只掃描提示前後 `windowSize` 個點，避免每個取樣都對整條 GPX（常見數千點）
 * 做 haversine 而在騎乘中造成週期性卡頓（R20）。若視窗內最佳點落在視窗邊界
 * 或距離超過 `NEAREST_ROUTE_FULL_SCAN_DISTANCE_M`，代表提示已失效，會自動
 * 退回完整掃描，因此不帶提示與帶提示的結果在正常情況下完全一致。
 */
export function findNearestRoutePoint(
  position: RouteCogPoint,
  route: RouteCogPoint[],
  options: { hintIndex?: number | null; windowSize?: number } = {},
): { index: number; distanceM: number } | null {
  if (route.length === 0) return null;
  const lastIndex = route.length - 1;
  const windowSize = Math.max(
    1,
    Math.floor(options.windowSize ?? NEAREST_ROUTE_SEARCH_WINDOW),
  );
  const hint = options.hintIndex;
  if (
    hint === undefined ||
    hint === null ||
    !Number.isFinite(hint) ||
    route.length <= windowSize * 2 + 1
  ) {
    return scanNearestRoutePoint(position, route, 0, lastIndex);
  }
  const center = Math.min(lastIndex, Math.max(0, Math.round(hint)));
  const fromIndex = Math.max(0, center - windowSize);
  const toIndex = Math.min(lastIndex, center + windowSize);
  const windowed = scanNearestRoutePoint(position, route, fromIndex, toIndex);
  if (
    windowed.index === fromIndex ||
    windowed.index === toIndex ||
    windowed.distanceM > NEAREST_ROUTE_FULL_SCAN_DISTANCE_M
  ) {
    return scanNearestRoutePoint(position, route, 0, lastIndex);
  }
  return windowed;
}

export function routeLookaheadHeading(
  route: RouteCogPoint[],
  nearestIndex: number,
  lookaheadM = ROUTE_HEADING_LOOKAHEAD_M,
): number | null {
  const start = route[nearestIndex];
  if (!start) return null;
  let traveledM = 0;
  for (let index = nearestIndex + 1; index < route.length; index += 1) {
    traveledM += distanceMeters(route[index - 1], route[index]);
    if (traveledM >= lookaheadM) return bearingDegrees(start, route[index]);
  }
  const end = route.at(-1);
  return end && end !== start ? bearingDegrees(start, end) : null;
}

export interface RouteTurn {
  index: number;
  direction: "left" | "right";
  angleDeg: number;
  distanceM: number;
}

/** 以相鄰 GPX 線段的有號方位差判定左右轉；正值代表順時針（右轉）。 */
export function findNextRouteTurn(
  route: RouteCogPoint[],
  nearestIndex: number,
  maximumDistanceM = 250,
): RouteTurn | null {
  let distanceM = 0;
  for (
    let index = Math.max(1, nearestIndex + 1);
    index < route.length - 1;
    index += 1
  ) {
    distanceM += distanceMeters(route[index - 1], route[index]);
    if (distanceM > maximumDistanceM) return null;
    const incoming = bearingDegrees(route[index - 1], route[index]);
    const outgoing = bearingDegrees(route[index], route[index + 1]);
    const angleDeg = signedBearingDeltaDeg(incoming, outgoing);
    if (Math.abs(angleDeg) >= TURN_ANGLE_DEG) {
      return {
        index,
        direction: angleDeg > 0 ? "right" : "left",
        angleDeg,
        distanceM,
      };
    }
  }
  return null;
}

export function resolveNavigationCog(input: {
  position: RouteCogPoint;
  route: RouteCogPoint[];
  fallbackCog: number | null;
  onTrackDistanceM?: number;
  lookaheadM?: number;
  /** 上一次取樣的最近點索引；帶著它可只掃描視窗（R20），失效時自動完整掃描。 */
  hintIndex?: number | null;
}): { heading: number | null; onTrack: boolean; nearestIndex: number | null } {
  const nearest = findNearestRoutePoint(input.position, input.route, {
    hintIndex: input.hintIndex,
  });
  if (!nearest)
    return { heading: input.fallbackCog, onTrack: false, nearestIndex: null };
  const onTrack =
    nearest.distanceM <= (input.onTrackDistanceM ?? ON_TRACK_DISTANCE_M);
  const heading = onTrack
    ? (routeLookaheadHeading(
        input.route,
        nearest.index,
        input.lookaheadM ?? ROUTE_HEADING_LOOKAHEAD_M,
      ) ?? input.fallbackCog)
    : input.fallbackCog;
  return { heading, onTrack, nearestIndex: nearest.index };
}

export function shouldWakeForUpcomingTurn(turn: RouteTurn | null): boolean {
  return turn !== null && turn.distanceM <= TURN_WAKE_DISTANCE_M;
}
