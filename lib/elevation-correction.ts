/**
 * DEM 海拔修正（R89）
 *
 * 結算時對軌跡取樣點批次查詢 Open-Meteo Elevation API（免費、無金鑰），
 * 以 DEM（數值高程模型）海拔重建爬升／下降／最高／最低海拔，縮小 GPS 海拔
 * 雜訊造成的統計偏差（R85 實測：爬升比 Strava 低約 22%）。
 *
 * 失敗（離線、逾時、API 錯誤、點數不足）一律回 `null`，呼叫端退回 GPS 海拔，
 * 不得讓「儲存騎乘」整體失敗。
 *
 * 依 `.clinerules` §3.1：顯式型別、不使用 `any`；§3.2：I/O 一律 async/await。
 */
import { reportRecoverableIssue } from "./release-safe-log";
import type { LocationPoint } from "./ride-context";

/** Open-Meteo Elevation API 單次請求的座標上限。 */
export const DEM_BATCH_SIZE = 100;
/** 結算時最多送出的取樣點數（超過即均勻抽稀）。 */
export const DEM_SAMPLE_MAX_POINTS = 100;
/** 低於此點數的軌跡不做修正（抽稀後解析度不足，效益有限）。 */
export const DEM_MIN_ROUTE_POINTS = 20;
/** 單批請求逾時（ms）；結算路徑不得被慢速回應卡住太久。 */
export const DEM_FETCH_TIMEOUT_MS = 4_000;

/** 均勻取樣索引（必含首尾）；長度不足或非法時回 null。 */
export function sampleRouteIndices(
  length: number,
  maxPoints: number,
): number[] | null {
  if (!Number.isFinite(length) || length < 2) return null;
  const total = Math.floor(length);
  if (total < 2) return null;
  const cap = Math.max(2, Math.floor(maxPoints));
  if (total <= cap) {
    return Array.from({ length: total }, (_, index) => index);
  }
  const indices: number[] = [];
  for (let index = 0; index < cap; index += 1) {
    // 均勻分布取樣，確保首尾一定納入。
    indices.push(Math.round((index * (total - 1)) / (cap - 1)));
  }
  return indices;
}

/** 把取樣海拔線性內插回整條軌跡長度。 */
export function interpolateElevations(
  sampleIndices: readonly number[],
  sampleElevations: readonly number[],
  length: number,
): number[] | null {
  if (
    sampleIndices.length === 0 ||
    sampleIndices.length !== sampleElevations.length ||
    !Number.isFinite(length) ||
    length < 2
  ) {
    return null;
  }
  const result: number[] = new Array(Math.floor(length));
  let sampleCursor = 0;
  for (let index = 0; index < result.length; index += 1) {
    while (
      sampleCursor < sampleIndices.length - 1 &&
      sampleIndices[sampleCursor + 1] < index
    ) {
      sampleCursor += 1;
    }
    const leftIndex = sampleIndices[sampleCursor];
    const rightIndex = sampleIndices[Math.min(sampleCursor + 1, sampleIndices.length - 1)];
    const leftValue = sampleElevations[sampleCursor];
    const rightValue = sampleElevations[Math.min(sampleCursor + 1, sampleElevations.length - 1)];
    if (rightIndex <= leftIndex) {
      result[index] = leftValue;
      continue;
    }
    const ratio = (index - leftIndex) / (rightIndex - leftIndex);
    result[index] = leftValue + (rightValue - leftValue) * ratio;
  }
  return result;
}

/** 依海拔序列累計爬升／下降（公尺）。 */
export function sumElevationDeltas(
  elevations: readonly number[],
): { ascentM: number; descentM: number } {
  let ascentM = 0;
  let descentM = 0;
  for (let index = 1; index < elevations.length; index += 1) {
    const delta = elevations[index] - elevations[index - 1];
    if (delta > 0) ascentM += delta;
    else descentM -= delta;
  }
  return { ascentM, descentM };
}

export interface DemElevationCorrection {
  totalAscentM: number;
  totalDescentM: number;
  maxElevationM: number;
  minElevationM: number;
}

type DemFetchFn = (url: string, timeoutMs: number) => Promise<number[] | null>;

/** 預設抓取器：批次查詢 Open-Meteo Elevation API。 */
const defaultDemFetch: DemFetchFn = async (url, timeoutMs) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    if (typeof data !== "object" || data === null) return null;
    const elevation = (data as Record<string, unknown>).elevation;
    if (!Array.isArray(elevation)) return null;
    const values = elevation.filter(
      (value): value is number => typeof value === "number" && Number.isFinite(value),
    );
    return values.length === elevation.length ? values : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

/**
 * 對軌跡套用 DEM 海拔修正。
 *
 * 取樣 → 批次查詢 → 內插回全長 → 重算爬升／下降／最高／最低。
 * 任何失敗回 `null`（呼叫端退回 GPS 海拔），不拋錯。
 */
export async function applyDemElevationCorrection(input: {
  route: readonly LocationPoint[];
  fetchFn?: DemFetchFn;
  timeoutMs?: number;
}): Promise<DemElevationCorrection | null> {
  const route = input.route;
  if (route.length < DEM_MIN_ROUTE_POINTS) return null;
  const indices = sampleRouteIndices(route.length, DEM_SAMPLE_MAX_POINTS);
  if (!indices) return null;
  const samples = indices.map((index) => route[index]);
  if (
    samples.some(
      (point) =>
        !Number.isFinite(point.latitude) || !Number.isFinite(point.longitude),
    )
  ) {
    return null;
  }
  const fetchFn = input.fetchFn ?? defaultDemFetch;
  const timeoutMs = input.timeoutMs ?? DEM_FETCH_TIMEOUT_MS;
  const elevations: number[] = [];
  for (let start = 0; start < samples.length; start += DEM_BATCH_SIZE) {
    const batch = samples.slice(start, start + DEM_BATCH_SIZE);
    const latitudes = batch.map((point) => point.latitude.toFixed(5)).join(",");
    const longitudes = batch.map((point) => point.longitude.toFixed(5)).join(",");
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${latitudes}&longitude=${longitudes}`;
    const values = await fetchFn(url, timeoutMs);
    if (!values || values.length !== batch.length) {
      reportRecoverableIssue(
        "[ElevationCorrection] DEM 查詢失敗，退回 GPS 海拔",
        new Error(`batch=${batch.length} values=${values?.length ?? 0}`),
      );
      return null;
    }
    elevations.push(...values);
  }
  const full = interpolateElevations(indices, elevations, route.length);
  if (!full) return null;
  const { ascentM, descentM } = sumElevationDeltas(full);
  let maxElevationM = Number.NEGATIVE_INFINITY;
  let minElevationM = Number.POSITIVE_INFINITY;
  for (const value of full) {
    if (value > maxElevationM) maxElevationM = value;
    if (value < minElevationM) minElevationM = value;
  }
  return {
    totalAscentM: Math.round(ascentM),
    totalDescentM: Math.round(descentM),
    maxElevationM: Math.round(maxElevationM),
    minElevationM: Math.round(minElevationM),
  };
}
