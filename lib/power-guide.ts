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
import { sustainablePowerForDurationW } from "./stamina-model";

/** 上／下坡判定門檻（%）。 */
export const POWER_GUIDE_CLIMB_GRADE_PCT = 2;
export const POWER_GUIDE_DESCENT_GRADE_PCT = -2;

/** 沒有目標時間時的配速基準（相對 FTP）。 */
export const POWER_GUIDE_ENDURANCE_FTP_RATIO = 0.85;

/** 建議區間寬度（相對建議值）。 */
export const POWER_GUIDE_RANGE_RATIO = 0.08;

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
  const pacingBaseW =
    remainingTargetSec !== null && remainingTargetSec > 0
      ? sustainablePowerForDurationW(wBalJ, cpW, remainingTargetSec)
      : ftpW * POWER_GUIDE_ENDURANCE_FTP_RATIO;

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
  const staminaCapW =
    remainingTargetSec !== null && remainingTargetSec > 0
      ? sustainablePowerForDurationW(wBalJ, cpW, remainingTargetSec)
      : ftpW * 1.05;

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
  };
}
