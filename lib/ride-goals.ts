/**
 * 本機訓練目標與挑戰（R49）
 *
 * 純函式、零 I/O 的計算層 ＋ 一組 AsyncStorage 存取函式。
 * 目標完全保存在裝置本機，**不連網、不與他人比較**（Local-First 產品邊界）。
 *
 * 依 `.clinerules` §3.1：顯式型別、不使用 `any`。
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import type { RideRecord } from "./ride-context";
import type { SportType } from "./sport-metrics";
import { resolveRecordMovingTimeSec } from "./activity-stats";
import { reportRecoverableIssue } from "./release-safe-log";

export const RIDE_GOALS_STORAGE_KEY = "@bike_ride_goals";

/** 目標指標。 */
export type GoalMetric = "distance" | "duration" | "elevation" | "count";
/** 目標週期。 */
export type GoalPeriod = "week" | "month" | "year";

export interface RideGoal {
  id: string;
  metric: GoalMetric;
  period: GoalPeriod;
  /** 目標值：distance = km、duration = 小時、elevation = m、count = 次。 */
  target: number;
  /** 只統計指定運動類型；未指定時統計全部。 */
  sportType?: SportType;
  createdAtMs: number;
}

export interface GoalProgress {
  goal: RideGoal;
  /** 目前累計值（單位同 `target`）。 */
  current: number;
  target: number;
  /** 完成比例（可大於 1）。 */
  ratio: number;
  /** 尚差多少（已達成時為 0）。 */
  remaining: number;
  periodStartMs: number;
  periodEndMs: number;
  isComplete: boolean;
}

const METRICS: GoalMetric[] = ["distance", "duration", "elevation", "count"];
const PERIODS: GoalPeriod[] = ["week", "month", "year"];
const SPORT_TYPES: SportType[] = ["cycling", "running", "hiking", "trail_running"];

/** 各指標的合理目標上限（避免輸入錯誤造成不合理的進度條）。 */
export const GOAL_TARGET_LIMITS: Record<GoalMetric, { min: number; max: number }> = {
  distance: { min: 1, max: 100_000 },
  duration: { min: 1, max: 5_000 },
  elevation: { min: 10, max: 1_000_000 },
  count: { min: 1, max: 1_000 },
};

export function normalizeGoalMetric(value: unknown): GoalMetric {
  return typeof value === "string" && METRICS.includes(value as GoalMetric)
    ? (value as GoalMetric)
    : "distance";
}

export function normalizeGoalPeriod(value: unknown): GoalPeriod {
  return typeof value === "string" && PERIODS.includes(value as GoalPeriod)
    ? (value as GoalPeriod)
    : "month";
}

export function normalizeGoalSportType(value: unknown): SportType | undefined {
  return typeof value === "string" && SPORT_TYPES.includes(value as SportType)
    ? (value as SportType)
    : undefined;
}

/** 把任意輸入收斂到該指標的安全範圍；非有限值回該指標最小值。 */
export function normalizeGoalTarget(metric: GoalMetric, value: unknown): number {
  const limits = GOAL_TARGET_LIMITS[metric];
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return limits.min;
  return Math.min(limits.max, Math.max(limits.min, Math.round(numeric)));
}

/** 建立一筆目標；`id` 由呼叫端提供（避免在純函式內使用隨機來源）。 */
export function createRideGoal(input: {
  id: string;
  metric: GoalMetric;
  period: GoalPeriod;
  target: unknown;
  sportType?: SportType;
  createdAtMs: number;
}): RideGoal {
  const metric = normalizeGoalMetric(input.metric);
  return {
    id: input.id,
    metric,
    period: normalizeGoalPeriod(input.period),
    target: normalizeGoalTarget(metric, input.target),
    sportType: normalizeGoalSportType(input.sportType),
    createdAtMs: Number.isFinite(input.createdAtMs) ? input.createdAtMs : 0,
  };
}

/** 把儲存內容收斂為合法目標清單；非陣列、壞資料一律略過。 */
export function normalizeRideGoals(value: unknown): RideGoal[] {
  if (!Array.isArray(value)) return [];
  const goals: RideGoal[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    if (typeof raw.id !== "string" || raw.id.length === 0) continue;
    const metric = normalizeGoalMetric(raw.metric);
    goals.push({
      id: raw.id,
      metric,
      period: normalizeGoalPeriod(raw.period),
      target: normalizeGoalTarget(metric, raw.target),
      sportType: normalizeGoalSportType(raw.sportType),
      createdAtMs:
        typeof raw.createdAtMs === "number" && Number.isFinite(raw.createdAtMs)
          ? raw.createdAtMs
          : 0,
    });
  }
  return goals;
}

export interface GoalPeriodRange {
  startMs: number;
  endMs: number;
}

/**
 * 取目標週期的起訖（含頭不含尾），一律以**本機時區**計算。
 * - week：本週一 00:00 → 下週一 00:00
 * - month：本月 1 日 00:00 → 下月 1 日 00:00
 * - year：本年 1 月 1 日 00:00 → 次年 1 月 1 日 00:00
 */
export function resolveGoalPeriodRange(
  period: GoalPeriod,
  now: number | Date = Date.now(),
): GoalPeriodRange {
  const date = new Date(now);
  if (Number.isNaN(date.getTime())) {
    return { startMs: Number.NaN, endMs: Number.NaN };
  }
  const year = date.getFullYear();
  const month = date.getMonth();

  if (period === "week") {
    const weekdayOffset = (date.getDay() + 6) % 7; // 週一 = 0
    const start = new Date(year, month, date.getDate() - weekdayOffset);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return { startMs: start.getTime(), endMs: end.getTime() };
  }

  if (period === "year") {
    return {
      startMs: new Date(year, 0, 1).getTime(),
      endMs: new Date(year + 1, 0, 1).getTime(),
    };
  }

  return {
    startMs: new Date(year, month, 1).getTime(),
    endMs: new Date(year, month + 1, 1).getTime(),
  };
}

/** 依指標取單筆紀錄的貢獻值（單位與 `RideGoal.target` 一致）。 */
export function resolveGoalMetricValue(
  metric: GoalMetric,
  record: RideRecord,
): number {
  switch (metric) {
    case "duration":
      return resolveRecordMovingTimeSec(record) / 3_600;
    case "elevation":
      return Number.isFinite(record.totalAscent) ? Math.max(0, record.totalAscent) : 0;
    case "count":
      return 1;
    case "distance":
    default:
      return Number.isFinite(record.distance) ? Math.max(0, record.distance) / 1_000 : 0;
  }
}

/** 計算單一目標在指定週期內的進度。 */
export function calculateGoalProgress(
  goal: RideGoal,
  records: readonly RideRecord[],
  now: number | Date = Date.now(),
): GoalProgress {
  const { startMs, endMs } = resolveGoalPeriodRange(goal.period, now);
  let current = 0;
  if (Number.isFinite(startMs) && Number.isFinite(endMs)) {
    for (const record of records) {
      if (goal.sportType && (record.sportType ?? "cycling") !== goal.sportType) continue;
      const date = record.date;
      if (!Number.isFinite(date) || date < startMs || date >= endMs) continue;
      current += resolveGoalMetricValue(goal.metric, record);
    }
  }
  const target = goal.target;
  const ratio = target > 0 ? current / target : 0;
  return {
    goal,
    current: Math.round(current * 10) / 10,
    target,
    ratio,
    remaining: Math.max(0, Math.round((target - current) * 10) / 10),
    periodStartMs: startMs,
    periodEndMs: endMs,
    isComplete: current >= target,
  };
}

/** 計算所有目標的進度；已達成的排在最後。 */
export function calculateAllGoalProgress(
  goals: readonly RideGoal[],
  records: readonly RideRecord[],
  now: number | Date = Date.now(),
): GoalProgress[] {
  return goals
    .map((goal) => calculateGoalProgress(goal, records, now))
    .sort((a, b) => {
      if (a.isComplete !== b.isComplete) return a.isComplete ? 1 : -1;
      return b.ratio - a.ratio;
    });
}

export interface GoalPreset {
  id: string;
  metric: GoalMetric;
  period: GoalPeriod;
  target: number;
}

/**
 * 本機挑戰預設（不連網、不與他人比較）。
 * 使用者可一鍵加入，之後仍可自行修改或刪除。
 */
export const GOAL_PRESETS: GoalPreset[] = [
  { id: "year-distance-1000", metric: "distance", period: "year", target: 1_000 },
  { id: "year-distance-3000", metric: "distance", period: "year", target: 3_000 },
  { id: "year-duration-100", metric: "duration", period: "year", target: 100 },
  { id: "year-elevation-10000", metric: "elevation", period: "year", target: 10_000 },
  { id: "year-count-100", metric: "count", period: "year", target: 100 },
  { id: "month-distance-200", metric: "distance", period: "month", target: 200 },
  { id: "month-count-12", metric: "count", period: "month", target: 12 },
  { id: "week-distance-100", metric: "distance", period: "week", target: 100 },
  { id: "week-count-3", metric: "count", period: "week", target: 3 },
];

/** 目標值的顯示單位。 */
export function goalMetricUnit(metric: GoalMetric): string {
  switch (metric) {
    case "duration":
      return "h";
    case "elevation":
      return "m";
    case "count":
      return "";
    case "distance":
    default:
      return "km";
  }
}

/** 目前值的顯示文字（含單位）。 */
export function formatGoalValue(metric: GoalMetric, value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const unit = goalMetricUnit(metric);
  if (metric === "count") return `${Math.round(safe)}`;
  if (metric === "duration") return `${safe.toFixed(1)} ${unit}`;
  return `${Math.round(safe)} ${unit}`;
}

/** 進度百分比（0–100，已達成封頂 100）。 */
export function goalProgressPercent(progress: GoalProgress): number {
  if (!Number.isFinite(progress.ratio)) return 0;
  return Math.min(100, Math.max(0, Math.round(progress.ratio * 100)));
}

/** 讀取本機目標；解析失敗回空清單並回報。 */
export async function loadRideGoals(): Promise<RideGoal[]> {
  try {
    const raw = await AsyncStorage.getItem(RIDE_GOALS_STORAGE_KEY);
    if (!raw) return [];
    return normalizeRideGoals(JSON.parse(raw));
  } catch (error) {
    reportRecoverableIssue("[RideGoals] 讀取本機目標失敗", error);
    return [];
  }
}

/** 寫入本機目標；失敗只回報，不讓呼叫端整體失敗。 */
export async function saveRideGoals(goals: readonly RideGoal[]): Promise<void> {
  try {
    await AsyncStorage.setItem(RIDE_GOALS_STORAGE_KEY, JSON.stringify(goals));
  } catch (error) {
    reportRecoverableIssue("[RideGoals] 儲存本機目標失敗", error);
  }
}
