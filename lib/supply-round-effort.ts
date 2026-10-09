/**
 * 本輪騎乘強度樣本（回顧式門檻重算用）
 *
 * 使用者規則（R26）：本輪門檻一旦算完就**不可變動**，只有按下「已補給／已補水」後，
 * 下一輪才重新計算門檻。因此坡度與速度**不能**每秒修改門檻，只能在「輪邊界」被消費。
 *
 * 本模組負責把「剛結束那一輪」的騎乘強度做成**時間加權平均**：
 * - 每個 GPS 樣本只做 O(1) 累加（乘上該樣本代表的移動秒數），零 I/O、無陣列成長。
 * - 樣本不足（預設 180 秒移動時間）時回傳 `null`，門檻退回原本的天氣與個人檔案模型，
 *   避免剛開始騎乘、剛補給完就以兩三個樣本放大或縮小門檻。
 * - 由上輪平均值推得兩個 0–1 負荷（本模組只負責算負荷，方向由呼叫端決定）：
 *   - `effortLoad`：爬坡（坡度）與高速（風阻 ∝ v³）→ 上一輪流失較快。
 *   - `reliefLoad`：下坡滑行（負坡度＋仍有一定速度）→ 上一輪流失較慢。
 *   `lib/smart-supply-plan.ts` 據此修正下一輪門檻：能量門檻隨 `effortLoad` 下修（較快補能量）、
 *   隨 `reliefLoad` 上修；水分單次量則與「汗率 × 小口間隔」的既有科學模型同向（負荷越高、單次量越大）。
 *
 * 設計邊界：
 * - 本模組只描述「上一個視窗」的強度，不保存時間戳、不排程，也不參與每秒判定。
 * - 純函式、零 I/O、O(1)，可安全在 GPS 取樣回呼與背景任務中呼叫。
 */

/** 單一 GPS 樣本對本輪強度的貢獻。 */
export interface RoundEffortSample {
  /** 這個樣本代表的實際移動秒數；0 或負值代表非移動樣本，不列入統計。 */
  movingSec: number;
  /** 已平滑的即時坡度（%）；正為上坡、負為下坡。 */
  gradePct: number;
  /** 統計用移動速度（km/h）。 */
  speedKmh: number;
  /** 功率／FTP 推得的強度係數（0–2）。 */
  intensityFactor: number;
}

/** 本輪累積的強度樣本（可安全持久化為純 JSON）。 */
export interface RoundEffortAccumulator {
  /** 已累計的移動秒數（只含通過移動判定與速度門檻的樣本）。 */
  movingSec: number;
  /** Σ(坡度% × movingSec)。 */
  gradeSecProduct: number;
  /** Σ(速度 km/h × movingSec)。 */
  speedSecProduct: number;
  /** Σ(強度係數 × movingSec)。 */
  intensitySecProduct: number;
  /** 坡度 > 0.5% 的累計秒數。 */
  climbSec: number;
  /** 坡度 < −0.5% 的累計秒數。 */
  descentSec: number;
}

/** 尚未累積任何樣本的本輪強度。 */
export const EMPTY_ROUND_EFFORT: RoundEffortAccumulator = {
  movingSec: 0,
  gradeSecProduct: 0,
  speedSecProduct: 0,
  intensitySecProduct: 0,
  climbSec: 0,
  descentSec: 0,
};

/**
 * 要用「上一輪平均強度」修正門檻所需的最短移動時間。
 * 低於此值視為樣本不足，門檻維持原模型（寧可保守，也不要用兩個樣本決定一輪門檻）。
 */
export const MIN_ROUND_EFFORT_SEC = 180;

/** 本輪強度的時間加權摘要。 */
export interface RoundEffortSummary {
  movingSec: number;
  /** 時間加權平均坡度（%）。 */
  averageGradePct: number;
  /** 時間加權平均速度（km/h）。 */
  averageSpeedKmh: number;
  /** 時間加權平均強度係數。 */
  averageIntensityFactor: number;
  /** 上坡時間佔比（0–1）。 */
  climbRatio: number;
  /** 下坡時間佔比（0–1）。 */
  descentRatio: number;
}

/** 由上一輪強度推得的兩個負荷（皆 0–1）。 */
export interface RoundEffortLoads {
  /** 爬坡與高速風阻造成的額外負荷。 */
  effortLoad: number;
  /** 下坡滑行造成的負荷減免。 */
  reliefLoad: number;
}

/** 平均坡度的滿載刻度：8% 以上視為滿載爬坡。 */
const EFFORT_GRADE_FULL_SCALE_PCT = 8;
/** 平均速度的風阻起算點與滿載刻度：22 km/h 起算、40 km/h 滿載。 */
const EFFORT_SPEED_BASE_KMH = 22;
const EFFORT_SPEED_FULL_SCALE_KMH = 18;
/** 下坡減免的坡度與速度刻度：坡度需達 6%、速度需達 15 km/h 才開始認列滑行。 */
const RELIEF_GRADE_FULL_SCALE_PCT = 6;
const RELIEF_SPEED_BASE_KMH = 15;
const RELIEF_SPEED_FULL_SCALE_KMH = 20;
/** 負荷組成：坡度為主、速度為輔。 */
const EFFORT_GRADE_WEIGHT = 0.62;
const EFFORT_SPEED_WEIGHT = 0.38;
/** 坡度正負判定門檻（%）；避免平路的雜訊被算成爬坡或下坡。 */
const CLIMB_GRADE_THRESHOLD_PCT = 0.5;

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function finiteOr(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/**
 * 累加一個樣本；非移動樣本（`movingSec <= 0`）一律原樣回傳，呼叫端可安全地每個 GPS 點呼叫。
 */
export function accumulateRoundEffort(
  accumulator: RoundEffortAccumulator,
  sample: RoundEffortSample,
): RoundEffortAccumulator {
  const movingSec = finiteOr(sample?.movingSec);
  if (!(movingSec > 0)) return accumulator;
  const base = accumulator ?? EMPTY_ROUND_EFFORT;
  const gradePct = finiteOr(sample?.gradePct);
  const speedKmh = Math.max(0, finiteOr(sample?.speedKmh));
  const intensityFactor = Math.max(0, finiteOr(sample?.intensityFactor));
  return {
    movingSec: base.movingSec + movingSec,
    gradeSecProduct: base.gradeSecProduct + gradePct * movingSec,
    speedSecProduct: base.speedSecProduct + speedKmh * movingSec,
    intensitySecProduct: base.intensitySecProduct + intensityFactor * movingSec,
    climbSec:
      base.climbSec + (gradePct > CLIMB_GRADE_THRESHOLD_PCT ? movingSec : 0),
    descentSec:
      base.descentSec + (gradePct < -CLIMB_GRADE_THRESHOLD_PCT ? movingSec : 0),
  };
}

/**
 * 由持久化資料還原累加器；任何缺漏、`NaN`、負值或舊版格式一律安全退化為空累加器，
 * 不讓壞資料放大或縮小門檻。
 */
export function normalizeRoundEffortAccumulator(
  value: unknown,
): RoundEffortAccumulator {
  if (!value || typeof value !== "object") return EMPTY_ROUND_EFFORT;
  const raw = value as Record<string, unknown>;
  const movingSec = Math.max(0, finiteOr(raw.movingSec));
  if (!(movingSec > 0)) return EMPTY_ROUND_EFFORT;
  return {
    movingSec,
    gradeSecProduct: finiteOr(raw.gradeSecProduct),
    speedSecProduct: Math.max(0, finiteOr(raw.speedSecProduct)),
    intensitySecProduct: Math.max(0, finiteOr(raw.intensitySecProduct)),
    climbSec: clamp(finiteOr(raw.climbSec), 0, movingSec),
    descentSec: clamp(finiteOr(raw.descentSec), 0, movingSec),
  };
}

/**
 * 解析本輪強度摘要；樣本不足（預設 180 秒移動時間）時回傳 `null`，
 * 代表「這一輪的強度不足以作為下一輪門檻的依據」，門檻維持原模型。
 */
export function resolveRoundEffortSummary(
  accumulator: RoundEffortAccumulator | null | undefined,
  minimumMovingSec: number = MIN_ROUND_EFFORT_SEC,
): RoundEffortSummary | null {
  const movingSec = finiteOr(accumulator?.movingSec);
  const minimum = Math.max(0, finiteOr(minimumMovingSec));
  if (!(movingSec > 0) || movingSec < minimum) return null;
  return {
    movingSec: Math.round(movingSec),
    averageGradePct: roundTo(
      finiteOr(accumulator?.gradeSecProduct) / movingSec,
      1,
    ),
    averageSpeedKmh: roundTo(
      finiteOr(accumulator?.speedSecProduct) / movingSec,
      1,
    ),
    averageIntensityFactor: roundTo(
      finiteOr(accumulator?.intensitySecProduct) / movingSec,
      2,
    ),
    climbRatio: roundTo(
      clamp(finiteOr(accumulator?.climbSec) / movingSec, 0, 1),
      3,
    ),
    descentRatio: roundTo(
      clamp(finiteOr(accumulator?.descentSec) / movingSec, 0, 1),
      3,
    ),
  };
}

/**
 * 由上輪摘要推得門檻修正用的負荷；沒有摘要（樣本不足）時兩者皆為 0，
 * 呼叫端的門檻因此與「加入強度修正前」完全相同。
 */
export function resolveRoundEffortLoads(
  summary: RoundEffortSummary | null | undefined,
): RoundEffortLoads {
  if (!summary) return { effortLoad: 0, reliefLoad: 0 };
  const climbLoad = clamp(
    finiteOr(summary.averageGradePct) / EFFORT_GRADE_FULL_SCALE_PCT,
    0,
    1,
  );
  const speedLoad = clamp(
    (finiteOr(summary.averageSpeedKmh) - EFFORT_SPEED_BASE_KMH) /
      EFFORT_SPEED_FULL_SCALE_KMH,
    0,
    1,
  );
  const descentGradeLoad = clamp(
    -finiteOr(summary.averageGradePct) / RELIEF_GRADE_FULL_SCALE_PCT,
    0,
    1,
  );
  const descentSpeedLoad = clamp(
    (finiteOr(summary.averageSpeedKmh) - RELIEF_SPEED_BASE_KMH) /
      RELIEF_SPEED_FULL_SCALE_KMH,
    0,
    1,
  );
  return {
    effortLoad: clamp(
      climbLoad * EFFORT_GRADE_WEIGHT + speedLoad * EFFORT_SPEED_WEIGHT,
      0,
      1,
    ),
    reliefLoad: clamp(descentGradeLoad * descentSpeedLoad, 0, 1),
  };
}
