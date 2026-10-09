/**
 * 適應性訓練計畫（Adaptive Training Plan）
 *
 * 以本機騎乘紀錄的 TSS 推導訓練負荷三要素：
 * - **CTL（Fitness，體能）**：42 日指數加權移動平均。
 * - **ATL（Fatigue，疲勞）**：7 日指數加權移動平均。
 * - **TSB（Form，狀態）**：`CTL − ATL`。
 *
 * 再依 TSB 與近 7 日負荷給出「今天該練什麼」的建議（含目標 TSS、強度與時長），
 * 並以每週 TSS 增幅上限（`TRAINING_MAX_WEEKLY_RAMP`）避免過度訓練。
 *
 * 本模組為純函式、零 I/O；輸入為 `{ dayStartMs, tss }` 陣列，可單獨單元測試。
 */

/** CTL 時間常數（日）。 */
export const TRAINING_CTL_DAYS = 42;
/** ATL 時間常數（日）。 */
export const TRAINING_ATL_DAYS = 7;
/** 每週 TSS 建議最大增幅（相對前一週）。 */
export const TRAINING_MAX_WEEKLY_RAMP = 1.08;
/** 單日 TSS 上限（避免建議值不合理）。 */
export const TRAINING_MAX_DAILY_TSS = 300;

/** 訓練狀態。 */
export type TrainingStatus =
  | "detraining"
  | "fresh"
  | "neutral"
  | "fatigued"
  | "overreaching";

/** 建議課表類型。 */
export type AdaptiveWorkoutType =
  | "rest"
  | "recovery"
  | "endurance"
  | "tempo"
  | "threshold"
  | "vo2max";

export interface TrainingLoadInput {
  /** 當日 00:00 的本地時間戳（ms）。 */
  dayStartMs: number;
  /** 當日總 TSS。 */
  tss: number;
}

export interface TrainingLoadPoint {
  dayStartMs: number;
  tss: number;
  ctl: number;
  atl: number;
  tsb: number;
}

export interface TrainingLoadSummary {
  ctl: number;
  atl: number;
  tsb: number;
  /** 最近 7 日總 TSS。 */
  weeklyTss: number;
  /** 前一個 7 日總 TSS（用於判斷增減）。 */
  previousWeeklyTss: number;
  status: TrainingStatus;
  /** 逐日序列（含 CTL／ATL／TSB）。 */
  series: TrainingLoadPoint[];
}

export interface AdaptiveTrainingRecommendation {
  status: TrainingStatus;
  workoutType: AdaptiveWorkoutType;
  /** 建議今日 TSS 目標。 */
  targetTss: number;
  /** 建議強度（相對 FTP）。 */
  targetIntensityFactor: number;
  /** 建議持續時間（秒）。 */
  targetDurationSec: number;
  /** 是否因每週增幅上限而下修。 */
  limitedByRamp: boolean;
}

const MS_PER_DAY = 24 * 60 * 60 * 1_000;

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/** 依 TSB 與近兩週負荷判定訓練狀態。 */
export function resolveTrainingStatus(input: {
  ctl: number;
  atl: number;
  tsb: number;
  weeklyTss: number;
  previousWeeklyTss: number;
}): TrainingStatus {
  const tsb = finiteOr(input.tsb, 0);
  const ctl = Math.max(0, finiteOr(input.ctl, 0));
  const weeklyTss = Math.max(0, finiteOr(input.weeklyTss, 0));
  const previousWeeklyTss = Math.max(0, finiteOr(input.previousWeeklyTss, 0));

  if (tsb < -30) return "overreaching";
  if (tsb < -10) return "fatigued";
  // 體能明顯偏低且近兩週負荷都很低 → 停滯。
  if (ctl < 20 && weeklyTss < 100 && previousWeeklyTss < 100) return "detraining";
  if (tsb > 25) return "fresh";
  return "neutral";
}

/**
 * 由逐日 TSS 計算 CTL／ATL／TSB 序列。
 *
 * 輸入不需排序；同日多筆會先合併。序列會從第一天補到最後一天（缺日以 TSS 0 計），
 * 因此 CTL／ATL 的衰減是連續的。
 */
export function calculateTrainingLoad(
  input: TrainingLoadInput[],
): TrainingLoadSummary {
  const byDay = new Map<number, number>();
  for (const entry of input) {
    const day = Number.isFinite(entry.dayStartMs) ? entry.dayStartMs : null;
    if (day === null) continue;
    const tss = Math.max(0, finiteOr(entry.tss, 0));
    byDay.set(day, (byDay.get(day) ?? 0) + tss);
  }

  const days = [...byDay.keys()].sort((a, b) => a - b);
  if (days.length === 0) {
    return {
      ctl: 0,
      atl: 0,
      tsb: 0,
      weeklyTss: 0,
      previousWeeklyTss: 0,
      status: "detraining",
      series: [],
    };
  }

  const firstDay = days[0];
  const lastDay = days[days.length - 1];
  const series: TrainingLoadPoint[] = [];
  let ctl = 0;
  let atl = 0;

  for (let day = firstDay; day <= lastDay; day += MS_PER_DAY) {
    const tss = byDay.get(day) ?? 0;
    ctl += (tss - ctl) / TRAINING_CTL_DAYS;
    atl += (tss - atl) / TRAINING_ATL_DAYS;
    series.push({ dayStartMs: day, tss, ctl, atl, tsb: ctl - atl });
  }

  const last = series[series.length - 1];
  const weeklyTss = series.slice(-7).reduce((sum, point) => sum + point.tss, 0);
  const previousWeeklyTss = series
    .slice(-14, -7)
    .reduce((sum, point) => sum + point.tss, 0);

  return {
    ctl: last.ctl,
    atl: last.atl,
    tsb: last.tsb,
    weeklyTss,
    previousWeeklyTss,
    status: resolveTrainingStatus({
      ctl: last.ctl,
      atl: last.atl,
      tsb: last.tsb,
      weeklyTss,
      previousWeeklyTss,
    }),
    series,
  };
}

/** 依訓練狀態取得建議課表（未套用每週增幅上限）。 */
function baseRecommendationForStatus(
  status: TrainingStatus,
): Pick<
  AdaptiveTrainingRecommendation,
  "workoutType" | "targetTss" | "targetIntensityFactor" | "targetDurationSec"
> {
  switch (status) {
    case "overreaching":
      return {
        workoutType: "rest",
        targetTss: 0,
        targetIntensityFactor: 0,
        targetDurationSec: 0,
      };
    case "fatigued":
      return {
        workoutType: "recovery",
        targetTss: 30,
        targetIntensityFactor: 0.55,
        targetDurationSec: 45 * 60,
      };
    case "detraining":
      return {
        workoutType: "endurance",
        targetTss: 60,
        targetIntensityFactor: 0.7,
        targetDurationSec: 90 * 60,
      };
    case "fresh":
      return {
        workoutType: "threshold",
        targetTss: 100,
        targetIntensityFactor: 0.95,
        targetDurationSec: 90 * 60,
      };
    case "neutral":
    default:
      return {
        workoutType: "tempo",
        targetTss: 80,
        targetIntensityFactor: 0.85,
        targetDurationSec: 75 * 60,
      };
  }
}

/**
 * 產生今日的適應性訓練建議。
 *
 * 每週 TSS 增幅上限：`目標週 TSS ≤ 前一週 × TRAINING_MAX_WEEKLY_RAMP`；
 * 若建議值會超過上限，則下修並標記 `limitedByRamp`。
 */
export function recommendAdaptiveTraining(
  summary: TrainingLoadSummary,
): AdaptiveTrainingRecommendation {
  const base = baseRecommendationForStatus(summary.status);
  const weeklyTss = Math.max(0, finiteOr(summary.weeklyTss, 0));
  const previousWeeklyTss = Math.max(0, finiteOr(summary.previousWeeklyTss, 0));

  // 前一週沒有資料時不設限（新手第一週）。
  const weeklyCap =
    previousWeeklyTss > 0
      ? previousWeeklyTss * TRAINING_MAX_WEEKLY_RAMP
      : Number.POSITIVE_INFINITY;
  const remainingWeeklyBudget = Math.max(0, weeklyCap - weeklyTss);
  const cappedTss = Math.min(base.targetTss, remainingWeeklyBudget);
  const limitedByRamp = cappedTss < base.targetTss;

  const targetTss = Math.round(clamp(cappedTss, 0, TRAINING_MAX_DAILY_TSS));
  // TSS 下修時同步縮短時長（強度不變），維持課表語意。
  const durationRatio =
    base.targetTss > 0 ? clamp(targetTss / base.targetTss, 0, 1) : 0;
  const targetDurationSec = Math.round(base.targetDurationSec * durationRatio);

  return {
    status: summary.status,
    workoutType: targetTss <= 0 ? "rest" : base.workoutType,
    targetTss,
    targetIntensityFactor: targetTss <= 0 ? 0 : base.targetIntensityFactor,
    targetDurationSec,
    limitedByRamp,
  };
}

/** 由 TSS 與強度反推建議時長（秒）；用於顯示「約 X 分鐘」。 */
export function estimateDurationSecForTss(
  targetTss: number,
  intensityFactor: number,
): number {
  const tss = Math.max(0, finiteOr(targetTss, 0));
  const intensity = Math.max(0.1, finiteOr(intensityFactor, 0.7));
  // TSS = (秒 × NP × IF) / (FTP × 3600) × 100，且 NP = IF × FTP
  // ⇒ 秒 = TSS × 36 / IF²
  return Math.round((tss * 36) / (intensity * intensity));
}
