/**
 * 本機分段（Segments，R51）
 *
 * 純函式、零 I/O：使用者在本機定義「起點／終點＋半徑」的分段，系統在騎乘結束後
 * 以軌跡比對是否通過，並與本機歷史比較產生 PR。
 *
 * **完全本機**：沒有伺服器、沒有公開排行榜、不與他人比較（Local-First 產品邊界）。
 *
 * 依 `.clinerules` §3.1：顯式型別、不使用 `any`。
 * 依 `cline_docs/systemPatterns.md`：Haversine 中間項必須過 `clampHaversineTerm`。
 */

import type { LocationPoint, RideRecord } from "./ride-context";
import { clampHaversineTerm } from "./geo-distance";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { reportRecoverableIssue } from "./release-safe-log";

export const RIDE_SEGMENTS_STORAGE_KEY = "@bike_ride_segments";

export interface RideSegment {
  id: string;
  name: string;
  startLat: number;
  startLon: number;
  endLat: number;
  endLon: number;
  /** 起終點判定半徑（m）。 */
  radiusM: number;
  createdAtMs: number;
}

export interface SegmentEffort {
  segmentId: string;
  segmentName: string;
  /** 通過時間（秒）。 */
  elapsedSec: number;
  /** 平均速度（km/h）。 */
  avgSpeedKmh: number;
  /** 平均功率（W）；軌跡沒有功率樣本時為 undefined。 */
  avgPowerW?: number;
  /** 是否為本機個人紀錄。 */
  isPR: boolean;
  /** 與既有 PR 的差距（秒，正數代表較慢）；首次通過時為 undefined。 */
  deltaSec?: number;
}

/** 預設判定半徑（m）。 */
export const SEGMENT_DEFAULT_RADIUS_M = 40;
export const SEGMENT_MIN_RADIUS_M = 15;
export const SEGMENT_MAX_RADIUS_M = 200;
/** 分段最短直線距離（m）；太短會被 GPS 誤差主導。 */
export const SEGMENT_MIN_LENGTH_M = 200;
/** 通過時間的合理上限（秒）；超過視為未完成（例如中途停留）。 */
export const SEGMENT_MAX_ELAPSED_SEC = 6 * 60 * 60;

const EARTH_RADIUS_M = 6_371_000;

function isFiniteLatLon(latitude: unknown, longitude: unknown): boolean {
  return (
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    typeof longitude === "number" &&
    Number.isFinite(longitude) &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/** 兩點間的 Haversine 距離（m）。 */
export function segmentPointDistanceM(
  fromLat: number,
  fromLon: number,
  toLat: number,
  toLon: number,
): number {
  const dLat = ((toLat - fromLat) * Math.PI) / 180;
  const dLon = ((toLon - fromLon) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((fromLat * Math.PI) / 180) *
      Math.cos((toLat * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  const term = clampHaversineTerm(a);
  return EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(term), Math.sqrt(1 - term));
}

/** 判定半徑正規化；非有限值回預設，並夾在 15–200 m。 */
export function normalizeSegmentRadiusM(value: unknown): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return SEGMENT_DEFAULT_RADIUS_M;
  return Math.min(SEGMENT_MAX_RADIUS_M, Math.max(SEGMENT_MIN_RADIUS_M, Math.round(numeric)));
}

/** 分段名稱正規化：去頭尾空白、壓縮連續空白、長度上限 40。 */
export function normalizeSegmentName(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ").slice(0, 40);
}

/** 建立一個分段；座標非法、名稱為空或長度不足時回 `null`。 */
export function createRideSegment(input: {
  id: string;
  name: unknown;
  startLat: unknown;
  startLon: unknown;
  endLat: unknown;
  endLon: unknown;
  radiusM?: unknown;
  createdAtMs: number;
}): RideSegment | null {
  if (typeof input.id !== "string" || input.id.length === 0) return null;
  const name = normalizeSegmentName(input.name);
  if (!name) return null;
  if (!isFiniteLatLon(input.startLat, input.startLon)) return null;
  if (!isFiniteLatLon(input.endLat, input.endLon)) return null;

  const segment: RideSegment = {
    id: input.id,
    name,
    startLat: input.startLat as number,
    startLon: input.startLon as number,
    endLat: input.endLat as number,
    endLon: input.endLon as number,
    radiusM: normalizeSegmentRadiusM(input.radiusM),
    createdAtMs: Number.isFinite(input.createdAtMs) ? input.createdAtMs : 0,
  };
  if (segmentLengthM(segment) < SEGMENT_MIN_LENGTH_M) return null;
  return segment;
}

/** 把儲存內容收斂為合法分段清單；非陣列、壞資料一律略過。 */
export function normalizeRideSegments(value: unknown): RideSegment[] {
  if (!Array.isArray(value)) return [];
  const segments: RideSegment[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    const segment = createRideSegment({
      id: typeof raw.id === "string" ? raw.id : "",
      name: raw.name,
      startLat: raw.startLat,
      startLon: raw.startLon,
      endLat: raw.endLat,
      endLon: raw.endLon,
      radiusM: raw.radiusM,
      createdAtMs:
        typeof raw.createdAtMs === "number" && Number.isFinite(raw.createdAtMs)
          ? raw.createdAtMs
          : 0,
    });
    if (segment) segments.push(segment);
  }
  return segments;
}

/** 分段的起終點直線距離（m）。 */
export function segmentLengthM(segment: RideSegment): number {
  return segmentPointDistanceM(
    segment.startLat,
    segment.startLon,
    segment.endLat,
    segment.endLon,
  );
}

/**
 * 在軌跡中偵測是否通過指定分段。
 *
 * 規則：
 * 1. 依時間順序掃描，找到第一個進入起點半徑的點。
 * 2. 從該點之後找到第一個進入終點半徑的點。
 * 3. 兩點時間差即為通過時間；非有限、非遞增或超過 `SEGMENT_MAX_ELAPSED_SEC` 視為未完成。
 *
 * 反向通過（先到終點再到起點）不會被判定為通過。
 */
export function detectSegmentEffort(
  segment: RideSegment,
  route: readonly LocationPoint[],
): SegmentEffort | null {
  if (route.length < 2) return null;

  let startIndex = -1;
  for (let index = 0; index < route.length; index += 1) {
    const point = route[index];
    if (
      segmentPointDistanceM(
        point.latitude,
        point.longitude,
        segment.startLat,
        segment.startLon,
      ) <= segment.radiusM
    ) {
      startIndex = index;
      break;
    }
  }
  if (startIndex < 0) return null;

  let endIndex = -1;
  for (let index = startIndex + 1; index < route.length; index += 1) {
    const point = route[index];
    if (
      segmentPointDistanceM(
        point.latitude,
        point.longitude,
        segment.endLat,
        segment.endLon,
      ) <= segment.radiusM
    ) {
      endIndex = index;
      break;
    }
  }
  if (endIndex < 0) return null;

  const startPoint = route[startIndex];
  const endPoint = route[endIndex];
  const elapsedSec = (endPoint.timestamp - startPoint.timestamp) / 1_000;
  if (!Number.isFinite(elapsedSec) || elapsedSec <= 0) return null;
  if (elapsedSec > SEGMENT_MAX_ELAPSED_SEC) return null;

  // 實際騎乘距離（沿軌跡），比直線距離更貼近真實。
  let travelledM = 0;
  for (let index = startIndex + 1; index <= endIndex; index += 1) {
    travelledM += segmentPointDistanceM(
      route[index - 1].latitude,
      route[index - 1].longitude,
      route[index].latitude,
      route[index].longitude,
    );
  }
  const avgSpeedKmh = travelledM > 0 ? (travelledM / elapsedSec) * 3.6 : 0;

  const powerSamples: number[] = [];
  for (let index = startIndex; index <= endIndex; index += 1) {
    const power = route[index].power;
    if (typeof power === "number" && Number.isFinite(power) && power > 0) {
      powerSamples.push(power);
    }
  }
  const avgPowerW =
    powerSamples.length > 0
      ? Math.round(
          powerSamples.reduce((sum, value) => sum + value, 0) / powerSamples.length,
        )
      : undefined;

  return {
    segmentId: segment.id,
    segmentName: segment.name,
    elapsedSec: Math.round(elapsedSec),
    avgSpeedKmh: Math.round(avgSpeedKmh * 10) / 10,
    avgPowerW,
    isPR: false,
  };
}

/** 對所有分段偵測通過紀錄（依分段定義順序）。 */
export function detectSegmentEfforts(
  segments: readonly RideSegment[],
  route: readonly LocationPoint[],
): SegmentEffort[] {
  const efforts: SegmentEffort[] = [];
  for (const segment of segments) {
    const effort = detectSegmentEffort(segment, route);
    if (effort) efforts.push(effort);
  }
  return efforts;
}

/**
 * 依本機歷史標記 PR。
 *
 * `history` 為「同一分段過去的最佳時間（秒）」對照表；沒有歷史時該次通過即為 PR。
 * 回傳新陣列，不改動輸入。
 */
export function applyPersonalRecords(
  efforts: readonly SegmentEffort[],
  history: Readonly<Record<string, number>>,
): SegmentEffort[] {
  return efforts.map((effort) => {
    const previousBest = history[effort.segmentId];
    const hasPrevious =
      typeof previousBest === "number" &&
      Number.isFinite(previousBest) &&
      previousBest > 0;
    if (!hasPrevious) {
      return { ...effort, isPR: true, deltaSec: undefined };
    }
    const isPR = effort.elapsedSec < previousBest;
    return {
      ...effort,
      isPR,
      deltaSec: Math.round(effort.elapsedSec - previousBest),
    };
  });
}

/** 由本機歷史紀錄建立「分段 → 最佳時間」對照表。 */
export function buildSegmentBestTimes(
  records: readonly RideRecord[],
): Record<string, number> {
  const best: Record<string, number> = {};
  for (const record of records) {
    for (const achievement of record.segmentAchievements ?? []) {
      const seconds = parseSegmentTimeToSec(achievement.time);
      if (seconds === null) continue;
      const current = best[achievement.id];
      if (current === undefined || seconds < current) best[achievement.id] = seconds;
    }
  }
  return best;
}

/** 把 `"10:33"` 或 `"1:02:03"` 解析為秒；無法解析時回 `null`。 */
export function parseSegmentTimeToSec(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const parts = value.split(":").map((part) => Number(part));
  if (parts.length < 2 || parts.length > 3) return null;
  if (parts.some((part) => !Number.isFinite(part) || part < 0)) return null;
  if (parts.length === 2) return Math.round(parts[0] * 60 + parts[1]);
  return Math.round(parts[0] * 3_600 + parts[1] * 60 + parts[2]);
}

/** 秒數 → `"10:33"`／`"1:02:03"`。 */
export function formatSegmentTime(elapsedSec: number): string {
  const safe = Number.isFinite(elapsedSec) ? Math.max(0, Math.round(elapsedSec)) : 0;
  const hours = Math.floor(safe / 3_600);
  const minutes = Math.floor((safe % 3_600) / 60);
  const seconds = safe % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${minutes}:${pad(seconds)}`;
}

/** 把通過紀錄轉成 `RideRecord.segmentAchievements` 的格式。 */
export function toSegmentAchievements(
  efforts: readonly SegmentEffort[],
  segments: readonly RideSegment[],
  rideDateMs: number,
): NonNullable<RideRecord["segmentAchievements"]> {
  const dateLabel = Number.isFinite(rideDateMs)
    ? new Date(rideDateMs).toLocaleDateString()
    : "";
  return efforts.map((effort) => {
    const segment = segments.find((entry) => entry.id === effort.segmentId);
    return {
      id: effort.segmentId,
      segmentName: effort.segmentName,
      distance: segment ? Math.round(segmentLengthM(segment) / 100) / 10 : 0,
      time: formatSegmentTime(effort.elapsedSec),
      avgSpeed: effort.avgSpeedKmh,
      avgPower: effort.avgPowerW ?? 0,
      isPR: effort.isPR,
      date: dateLabel,
    };
  });
}

/** 讀取本機分段；解析失敗回空清單並回報。 */
export async function loadRideSegments(): Promise<RideSegment[]> {
  try {
    const raw = await AsyncStorage.getItem(RIDE_SEGMENTS_STORAGE_KEY);
    if (!raw) return [];
    return normalizeRideSegments(JSON.parse(raw));
  } catch (error) {
    reportRecoverableIssue("[Segments] 讀取本機分段失敗", error);
    return [];
  }
}

/** 寫入本機分段；失敗只回報，不讓呼叫端整體失敗。 */
export async function saveRideSegments(
  segments: readonly RideSegment[],
): Promise<void> {
  try {
    await AsyncStorage.setItem(RIDE_SEGMENTS_STORAGE_KEY, JSON.stringify(segments));
  } catch (error) {
    reportRecoverableIssue("[Segments] 儲存本機分段失敗", error);
  }
}

/**
 * 一次完成「偵測 → 標記 PR → 轉成紀錄欄位」。
 *
 * 供 `lib/ride-context.tsx` 的 `saveRecord` 使用；分段清單為空時回 `undefined`
 * （不寫入欄位，避免舊紀錄多出空陣列）。
 */
export function buildRideSegmentAchievements(input: {
  segments: readonly RideSegment[];
  route: readonly LocationPoint[];
  records: readonly RideRecord[];
  rideDateMs: number;
}): NonNullable<RideRecord["segmentAchievements"]> | undefined {
  if (input.segments.length === 0 || input.route.length < 2) return undefined;
  const efforts = detectSegmentEfforts(input.segments, input.route);
  if (efforts.length === 0) return undefined;
  const withPr = applyPersonalRecords(efforts, buildSegmentBestTimes(input.records));
  return toSegmentAchievements(withPr, input.segments, input.rideDateMs);
}
