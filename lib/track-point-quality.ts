import { clampHaversineTerm } from "./geo-distance";

export interface TrackQualityPoint {
  latitude: number;
  longitude: number;
  timestamp: number;
  accuracy?: number | null;
  speed?: number | null;
}

export interface AcceptedTrackPoint extends TrackQualityPoint {
  /** 與前一段定位間隔過長時，不在地圖上以直線連接兩點。 */
  segmentStart?: boolean;
}

export interface TrackPointDecision {
  accepted: boolean;
  segmentStart: boolean;
  reason?: "invalid-coordinate" | "poor-accuracy" | "stale-timestamp" | "duplicate" | "impossible-speed" | "resume-gap" | "start-pending" | "start-jump";
}

/** 與騎乘統計共用的 GPS 精度上限；30 m 內的連續樣本均保留。 */
export const MAX_TRACK_ACCURACY_M = 30;
export const MAX_TRACK_SPEED_KMH = 110;
export const TRACK_RESUME_GAP_MS = 75_000;
export const TRACK_RESUME_BREAK_DISTANCE_M = 80;

/**
 * 等距圓柱（equirectangular）近似在 1 km 內的相對誤差 < 0.1%，且只需 1 次三角函式；
 * 超過此距離才回退精確 Haversine。GPS 逐點檢核（每 3 秒與背景批次）因此省下 3 次三角函式。
 */
const EQUIRECTANGULAR_MAX_DISTANCE_M = 1_000;

export function trackPointDistanceM(a: Pick<TrackQualityPoint, "latitude" | "longitude">, b: Pick<TrackQualityPoint, "latitude" | "longitude">): number {
  const radiusM = 6_371_000;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const meanLatitudeRad = ((a.latitude + b.latitude) / 2) * (Math.PI / 180);
  const x = dLon * Math.cos(meanLatitudeRad);
  const approximateM = radiusM * Math.sqrt(dLat * dLat + x * x);
  if (approximateM <= EQUIRECTANGULAR_MAX_DISTANCE_M) return approximateM;

  const haversine = Math.sin(dLat / 2) ** 2
    + Math.cos((a.latitude * Math.PI) / 180) * Math.cos((b.latitude * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  // R41：夾制中間項，避免浮點誤差讓 Math.sqrt(1 - haversine) 得到 NaN。
  const term = clampHaversineTerm(haversine);
  return radiusM * 2 * Math.atan2(Math.sqrt(term), Math.sqrt(1 - term));
}

export function evaluateTrackPoint(previous: TrackQualityPoint | null, candidate: TrackQualityPoint): TrackPointDecision {
  if (
    !Number.isFinite(candidate.latitude)
    || !Number.isFinite(candidate.longitude)
    || !Number.isFinite(candidate.timestamp)
    || Math.abs(candidate.latitude) > 90
    || Math.abs(candidate.longitude) > 180
  ) {
    return { accepted: false, segmentStart: false, reason: "invalid-coordinate" };
  }

  if (candidate.accuracy !== null && candidate.accuracy !== undefined && candidate.accuracy > MAX_TRACK_ACCURACY_M) {
    return { accepted: false, segmentStart: false, reason: "poor-accuracy" };
  }

  if (!previous) return { accepted: true, segmentStart: false };
  if (candidate.timestamp <= previous.timestamp) {
    return { accepted: false, segmentStart: false, reason: "stale-timestamp" };
  }

  const distanceM = trackPointDistanceM(previous, candidate);
  if (distanceM < 1) return { accepted: false, segmentStart: false, reason: "duplicate" };

  const elapsedMs = candidate.timestamp - previous.timestamp;
  const impliedSpeedKmh = distanceM / (elapsedMs / 1000) * 3.6;
  if (elapsedMs < TRACK_RESUME_GAP_MS && impliedSpeedKmh > MAX_TRACK_SPEED_KMH) {
    return { accepted: false, segmentStart: false, reason: "impossible-speed" };
  }

  const segmentStart = elapsedMs >= TRACK_RESUME_GAP_MS && distanceM >= TRACK_RESUME_BREAK_DISTANCE_M;
  return { accepted: true, segmentStart, reason: segmentStart ? "resume-gap" : undefined };
}

/**
 * 背景任務可能一次交付多筆位置。本函式依時間排序、依序檢核，並以最後接受點作為下一點的判斷基準。
 */
export function filterTrackPointBatch<T extends TrackQualityPoint & { segmentStart?: boolean }>(points: T[], previous: TrackQualityPoint | null): (T & { segmentStart?: boolean })[] {
  const accepted: (T & { segmentStart?: boolean })[] = [];
  let anchor = previous;

  // 背景任務通常已按時間交付；已排序時直接沿用原陣列，省去一次複製與排序。
  const ordered = isChronological(points)
    ? points
    : [...points].sort((a, b) => a.timestamp - b.timestamp);

  for (const point of ordered) {
    const decision = evaluateTrackPoint(anchor, point);
    if (!decision.accepted) continue;
    const nextPoint = decision.segmentStart || point.segmentStart ? { ...point, segmentStart: true } : point;
    accepted.push(nextPoint);
    anchor = nextPoint;
  }

  return accepted;
}

function isChronological(points: TrackQualityPoint[]): boolean {
  for (let index = 1; index < points.length; index += 1) {
    if (points[index].timestamp < points[index - 1].timestamp) return false;
  }
  return true;
}

/**
 * R78：騎乘起點確認半徑（公尺）。
 *
 * 兩個連續可信樣本落在彼此半徑內才確認軌跡起點。一般騎乘 3 秒取樣
 * 的位移約 10–40 m（時速 60 km 下坡衝刺約 50 m），60 m 可涵蓋所有
 * 正常騎乘情境，同時擋下冷啟動 GPS 動輒數百公尺的跳點。
 */
export const TRACK_START_CONFIRM_RADIUS_M = 60;

export interface TrackStartConfirmationInput {
  /**
   * 起點是否已確認（或已有已接受錨點）。已確認時行為與
   * {@link evaluateTrackPoint} 完全一致。
   */
  confirmed: boolean;
  /** 尚未確認時的暫存候選起點；已確認時呼叫端應傳 null。 */
  pending: TrackQualityPoint | null;
  /** 最後一個已接受的軌跡點（作為已確認路徑的判斷基準）。 */
  anchor: TrackQualityPoint | null;
  candidate: TrackQualityPoint;
}

export interface TrackStartConfirmationResult {
  decision: TrackPointDecision;
  /** 決策後是否已確認起點。 */
  confirmed: boolean;
  /** 決策後的暫存候選起點；確認後為 null。 */
  pending: TrackQualityPoint | null;
}

/**
 * R78：騎乘一開始的軌跡起點需要「下一個樣本」確認。
 *
 * 冷啟動 GPS 的第一個定位常見「精度合格（≤ 30 m）但位置錯誤」的跳點
 * （都會區多路徑、基站／Wi-Fi 定位誤差）。若直接採用為軌跡起點，
 * 下一個正確定位會與它以「合理速度」直線連接，在軌跡開頭畫出一條
 * 穿越建物／河川的直線（切西瓜）；既有的 75 秒分段門檻擋不住
 * （跳點與正確定位的間隔通常只有 3–15 秒）。
 *
 * 規則：
 * 1. 第一個通過基本品質檢核（有限值＋精度）的樣本先暫存為候選，不寫入軌跡。
 * 2. 下一個樣本落在候選的確認半徑內 → 確認起點，本樣本以候選為基準
 *    走正常品質檢核後寫入軌跡（候選本身不寫入，軌跡起點＝確認樣本）。
 * 3. 下一個樣本超出半徑 → 視為跳點，以新樣本取代候選（收斂到定位
 *    提供者穩定後的位置）。
 * 4. 兩個樣本位置幾乎一致（< 1 m，duplicate）→ 視為確認，本樣本即為起點。
 * 5. 時間戳回退或瞬移 → 暫不確認，保留候選等下一個樣本。
 */
export function evaluateTrackPointWithStartConfirmation(
  input: TrackStartConfirmationInput,
): TrackStartConfirmationResult {
  if (input.confirmed) {
    return {
      decision: evaluateTrackPoint(input.anchor, input.candidate),
      confirmed: true,
      pending: null,
    };
  }

  // 基本品質檢核（有限值＋精度）；不通過時沿用原拒絕決策，候選不變。
  const basic = evaluateTrackPoint(null, input.candidate);
  if (!basic.accepted) {
    return { decision: basic, confirmed: false, pending: input.pending };
  }

  if (!input.pending) {
    return {
      decision: { accepted: false, segmentStart: false, reason: "start-pending" },
      confirmed: false,
      pending: input.candidate,
    };
  }

  if (trackPointDistanceM(input.pending, input.candidate) > TRACK_START_CONFIRM_RADIUS_M) {
    return {
      decision: { accepted: false, segmentStart: false, reason: "start-jump" },
      confirmed: false,
      pending: input.candidate,
    };
  }

  const decision = evaluateTrackPoint(input.pending, input.candidate);
  if (decision.accepted) {
    return { decision, confirmed: true, pending: null };
  }
  if (decision.reason === "duplicate") {
    // 兩個樣本位置一致（靜止出發）：視為確認，本樣本即為軌跡起點。
    return {
      decision: { accepted: true, segmentStart: false },
      confirmed: true,
      pending: null,
    };
  }
  // 時間戳回退或瞬移：暫不確認，保留候選等下一個樣本。
  return { decision, confirmed: false, pending: input.pending };
}
