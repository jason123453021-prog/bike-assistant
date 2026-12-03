/**
 * 功率指導（Power Guide）
 *
 * 依「路線坡度 ＋ 即時體力 ＋ 風速」給出建議目標功率，讓騎士科學管理體力輸出。
 *
 * 決策順序（純函式、可單獨單元測試）：
 * 1. **配速基準**：以剩餘目標時間與剩餘體力反推可持續功率
 *    （`sustainablePowerForDurationW`）；沒有目標時間時退回 FTP × 0.85（Zone 3 節奏）。
 * 2. **坡度需求**：以物理模型（`calculatePower`）算出「維持目前速度」所需功率。
 *    - 上坡（≥ 2%）：建議值不得低於坡度需求（否則會停下來）。
 *    - 下坡（≤ −2%）：建議值可低於坡度需求（滑行即可）。
 *    - 平路：採配速基準。
 * 3. **體力上限**：建議值一律不得超過「剩餘體力可支撐到目標時間」的功率。
 *
 * 本模組為純函式、零 I/O、O(1)。
 */

import { calculatePower } from "./power-calc";

/**
 * R83：自 `lib/stamina-model.ts` 搬入（即時體力功能移除後，功率指導與
 * 路線功率規劃仍需要這兩個數學工具）。
 */

/** W′（無氧工作容量）估算與夾制範圍（J）。 */
export const W_PRIME_MIN_J = 10_000;
export const W_PRIME_MAX_J = 30_000;
/** W′ 未設定時的預設估算倍數（FTP × 100）。 */
const W_PRIME_FTP_MULTIPLIER = 100;

/**
 * 由 FTP 估算 W′（無氧工作容量）：FTP × 100，夾在 10–30 kJ。
 * 非有限值或 0 回傳 20 kJ 預設值。
 */
export function estimateWPrimeJ(ftpW: number): number {
  const ftp = Number.isFinite(ftpW) ? ftpW : 0;
  if (ftp <= 0) return 20_000;
  return Math.round(
    Math.min(W_PRIME_MAX_J, Math.max(W_PRIME_MIN_J, ftp * W_PRIME_FTP_MULTIPLIER)),
  );
}

/**
 * 反推「指定時長內不耗盡 W′」的可持續功率：CP + W′/秒數。
 * 秒數為 0 或非有限值時回傳 CP。
 */
export function sustainablePowerForDurationW(
  wBalJ: number,
  cpW: number,
  durationSec: number,
): number {
  const wBal = Number.isFinite(wBalJ) ? Math.max(0, wBalJ) : 0;
  const cp = Number.isFinite(cpW) ? Math.max(0, cpW) : 0;
  const sec = Number.isFinite(durationSec) ? Math.max(0, durationSec) : 0;
  if (sec <= 0) return cp;
  return cp + wBal / sec;
}

/** 上／下坡判定門檻（%）。 */
export const POWER_GUIDE_CLIMB_GRADE_PCT = 2;
export const POWER_GUIDE_DESCENT_GRADE_PCT = -2;

/** 沒有目標時間時的配速基準（相對 FTP）。 */
export const POWER_GUIDE_ENDURANCE_FTP_RATIO = 0.85;

/** 建議區間寬度（相對建議值）。 */
export const POWER_GUIDE_RANGE_RATIO = 0.08;

/** R94：熱應力開始降低可持續功率的體感溫度（°C）。 */
export const POWER_GUIDE_HEAT_STRESS_ONSET_C = 30;
/** R94：熱應力達到最大衰減的體感溫度（°C）。 */
export const POWER_GUIDE_HEAT_STRESS_FULL_C = 40;
/** R94：熱應力最大衰減（可持續功率乘數下限）。 */
export const POWER_GUIDE_HEAT_STRESS_MIN_FACTOR = 0.9;

/**
 * R94：依體感溫度計算熱應力功率衰減係數。
 *
 * 運動科學上，熱應力（高體感溫度）會降低可持續功率（心率漂移／排汗負荷）。
 * 體感 ≤ 30°C → 1.0；30–40°C 線性衰減到 0.9；≥ 40°C → 0.9。
 * `null`／`undefined`／非有限值 → 1.0（無資料時不調整）。
 */
export function resolveHeatStressPowerFactor(
  apparentTemperatureC: number | null | undefined,
): number {
  if (apparentTemperatureC === null || apparentTemperatureC === undefined) return 1;
  if (!Number.isFinite(apparentTemperatureC)) return 1;
  if (apparentTemperatureC <= POWER_GUIDE_HEAT_STRESS_ONSET_C) return 1;
  if (apparentTemperatureC >= POWER_GUIDE_HEAT_STRESS_FULL_C) {
    return POWER_GUIDE_HEAT_STRESS_MIN_FACTOR;
  }
  const ratio =
    (apparentTemperatureC - POWER_GUIDE_HEAT_STRESS_ONSET_C) /
    (POWER_GUIDE_HEAT_STRESS_FULL_C - POWER_GUIDE_HEAT_STRESS_ONSET_C);
  return 1 - ratio * (1 - POWER_GUIDE_HEAT_STRESS_MIN_FACTOR);
}

/** 功率區間上緣（相對 FTP）：Z1–Z5。 */
export const POWER_GUIDE_ZONE_UPPER_FTP_RATIO = [0.55, 0.75, 0.9, 1.05, 1.2] as const;

export interface PowerGuideInput {
  /** 目前坡度（%）。 */
  gradePct: number;
  /** 目前速度（m/s）。 */
  speedMs: number;
  /** 逆風分量（m/s，逆風為正）。 */
  headwindMs: number;
  riderWeightKg: number;
  bikeWeightKg: number;
  ftpW: number;
  /** 臨界功率（W）；一般以 FTP 近似。 */
  cpW: number;
  /** 剩餘無氧工作容量（J）。 */
  wBalJ: number;
  /** 本次騎乘剩餘目標時間（秒）；`null` 代表未知。 */
  remainingTargetSec: number | null;
  /** 空氣密度（kg/m³）。 */
  airDensityKgM3: number;
  /** R94：體感溫度（°C）；熱應力會下修建議功率（`null`＝無資料不調整）。 */
  apparentTemperatureC?: number | null;
}

export interface PowerGuideResult {
  /** 建議目標功率（W）。 */
  targetPowerW: number;
  /** 建議區間下緣（W）。 */
  minPowerW: number;
  /** 建議區間上緣（W）。 */
  maxPowerW: number;
  /** 目標強度係數（相對 FTP）。 */
  intensityFactor: number;
  /** 功率區間索引 0–4（Z1–Z5）。 */
  zoneIndex: number;
  /** 建議值是否被剩餘體力下修。 */
  limitedByStamina: boolean;
  /** 建議值是否由坡度物理需求主導。 */
  limitedByGrade: boolean;
  /** R94：熱應力係數（1＝無調整；高體感溫度時 < 1）。 */
  heatStressFactor: number;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/** 依強度係數取得功率區間索引 0–4（Z1–Z5）。 */
export function resolvePowerZoneIndex(intensityFactor: number): number {
  const ratio = Math.max(0, finiteOr(intensityFactor, 0));
  for (let index = 0; index < POWER_GUIDE_ZONE_UPPER_FTP_RATIO.length; index += 1) {
    if (ratio <= POWER_GUIDE_ZONE_UPPER_FTP_RATIO[index]) return index;
  }
  return POWER_GUIDE_ZONE_UPPER_FTP_RATIO.length - 1;
}

/**
 * 計算建議目標功率。
 *
 * 所有輸入皆容忍非有限值（視為 0／回退值），確保 GPS 異常時不會產生 NaN 顯示。
 */
export function resolvePowerGuide(input: PowerGuideInput): PowerGuideResult {
  const ftpW = Math.max(0, finiteOr(input.ftpW, 0));
  const cpW = Math.max(0, finiteOr(input.cpW, ftpW));
  const wBalJ = Math.max(0, finiteOr(input.wBalJ, 0));
  const gradePct = finiteOr(input.gradePct, 0);
  const speedMs = Math.max(0, finiteOr(input.speedMs, 0));
  const remainingTargetSec =
    input.remainingTargetSec !== null && Number.isFinite(input.remainingTargetSec)
      ? Math.max(0, input.remainingTargetSec)
      : null;

  // 1. 配速基準：有目標時間時以剩餘體力反推，否則用 FTP 比例。
  // R94：熱應力（高體感溫度）會降低可持續功率——下修配速基準與體力上限；
  // 坡度物理需求（gradeDemandW）不乘——維持速度所需的物理功率不受熱影響。
  const heatStressFactor = resolveHeatStressPowerFactor(input.apparentTemperatureC);
  const pacingBaseW =
    heatStressFactor *
    (remainingTargetSec !== null && remainingTargetSec > 0
      ? sustainablePowerForDurationW(wBalJ, cpW, remainingTargetSec)
      : ftpW * POWER_GUIDE_ENDURANCE_FTP_RATIO);

  // 2. 坡度需求：維持目前速度所需的物理功率。
  const gradeDemandW = calculatePower({
    speedMs,
    gradePct,
    windSpeedMs: finiteOr(input.headwindMs, 0),
    riderMassKg: Math.max(1, finiteOr(input.riderWeightKg, 70)),
    bikeMassKg: Math.max(0, finiteOr(input.bikeWeightKg, 9)),
    airDensityKgM3: Math.max(0.8, finiteOr(input.airDensityKgM3, 1.225)),
  });

  // 3. 體力上限：剩餘體力可支撐到目標時間的功率；沒有目標時間時允許略高於 FTP。
  // R94：熱應力同步下修體力上限。
  const staminaCapW =
    heatStressFactor *
    (remainingTargetSec !== null && remainingTargetSec > 0
      ? sustainablePowerForDurationW(wBalJ, cpW, remainingTargetSec)
      : ftpW * 1.05);

  let desiredW: number;
  let limitedByGrade = false;
  if (gradePct >= POWER_GUIDE_CLIMB_GRADE_PCT) {
    // 上坡：不得低於坡度需求，否則會停下來。
    desiredW = Math.max(pacingBaseW, gradeDemandW);
    limitedByGrade = gradeDemandW > pacingBaseW;
  } else if (gradePct <= POWER_GUIDE_DESCENT_GRADE_PCT) {
    // 下坡：可低於坡度需求（滑行），但不得為負。
    desiredW = Math.min(pacingBaseW, Math.max(0, gradeDemandW));
    limitedByGrade = gradeDemandW < pacingBaseW;
  } else {
    desiredW = pacingBaseW;
  }

  const targetPowerW = Math.round(clamp(desiredW, 0, Math.max(0, staminaCapW)));
  const limitedByStamina = desiredW > staminaCapW;
  const rangeW = Math.max(5, targetPowerW * POWER_GUIDE_RANGE_RATIO);
  const intensityFactor = ftpW > 0 ? targetPowerW / ftpW : 0;

  return {
    targetPowerW,
    minPowerW: Math.max(0, Math.round(targetPowerW - rangeW)),
    maxPowerW: Math.round(targetPowerW + rangeW),
    intensityFactor,
    zoneIndex: resolvePowerZoneIndex(intensityFactor),
    limitedByStamina,
    limitedByGrade,
    heatStressFactor,
  };
}
