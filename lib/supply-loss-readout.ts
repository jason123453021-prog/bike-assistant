/**
 * 流失量儀表模組（水／能量）
 *
 * 設計原則：
 * 1. **顯示的是實際流失量，不是倒數**：能量顯示「本輪已消耗 kcal」、水分顯示「本輪已流失 mL」，
 *    兩者都直接取自騎乘狀態（`calories` / `sweatSinceLastRefill`），因此與實際騎乘負荷一致。
 * 2. **門檻每輪依天氣與個人檔案重算**：門檻值仍由 `createSupplyPlan` 以即時溫／濕度、天氣代碼、
 *    坡度、體重、FTP、強度、環境負荷與單包碳水推導（`calorieTriggerKcal` / `waterTriggerMl`），
 *    並在每一輪開始時鎖定在該輪的倒數物件上，騎乘中途不飄移。
 * 3. **科學依據**：
 *    - 補水量＝汗率 × 小口補充間隔（約 12.5 分鐘）並限制在 100–250 mL／次
 *      （ACSM Position Stand: Exercise and Fluid Replacement, 2007；Moran & Pandolf, 1999 汗率模型）。
 *    - 補能量＝依強度與環境負荷在 160–280 kcal／次（約 30–60 g 碳水／小時，長時間高強度可近 90 g/h；
 *      Burke et al. 2011；Jeukendrup 2014；ISSN Position Stand: Nutrient Timing 2017）。
 * 4. 本模組為純函式、零 I/O、O(1)，可安全在 GPS 取樣回呼（每 3 秒）中呼叫。
 */

import type { SupplyPlan } from "./smart-supply-plan";

/** 單輪流失門檻的科學區間；與 `smart-supply-plan` 的智慧觸發區間保持一致。 */
export const SUPPLY_LOSS_TARGET_RANGE = {
  energyKcal: { min: 160, max: 280 },
  waterMl: { min: 100, max: 250 },
} as const;

export interface SupplyLossThresholds {
  /** 本輪能量門檻（kcal）。 */
  calorieTargetKcal: number;
  /** 本輪水分門檻（mL）。 */
  waterTargetMl: number;
}

/** 本輪開始時鎖定的門檻；缺少時由目前計畫重新推導。 */
export interface SupplyLossLockedTargets {
  calorieTargetKcal?: number | null;
  waterTargetMl?: number | null;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function resolveTarget(
  value: number | null | undefined,
  range: { min: number; max: number },
): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  return Math.round(clamp(value, range.min, range.max));
}

/**
 * 決定本輪要顯示與觸發用的流失門檻。
 *
 * - 有鎖定值（本輪建立／重啟時由當時的天氣＋個人檔案算得）→ 直接沿用，騎乘中不改。
 * - 沒鎖定值（例如行程被系統回收後還原）→ 以目前這份依最新天氣與個人檔案推導的計畫補上。
 */
export function resolveSupplyLossThresholds(
  locked: SupplyLossLockedTargets | null | undefined,
  plan: SupplyPlan,
): SupplyLossThresholds {
  return {
    calorieTargetKcal:
      resolveTarget(locked?.calorieTargetKcal, SUPPLY_LOSS_TARGET_RANGE.energyKcal) ??
      resolveTarget(plan.calorieTriggerKcal, SUPPLY_LOSS_TARGET_RANGE.energyKcal) ??
      SUPPLY_LOSS_TARGET_RANGE.energyKcal.min,
    waterTargetMl:
      resolveTarget(locked?.waterTargetMl, SUPPLY_LOSS_TARGET_RANGE.waterMl) ??
      resolveTarget(plan.waterTriggerMl, SUPPLY_LOSS_TARGET_RANGE.waterMl) ??
      SUPPLY_LOSS_TARGET_RANGE.waterMl.min,
  };
}

/** 0–1 的門檻達成比例；門檻非正值時視為 0，避免除以零。 */
export function supplyLossRatio(lostAmount: number, targetAmount: number): number {
  if (!Number.isFinite(lostAmount) || !Number.isFinite(targetAmount) || targetAmount <= 0) {
    return 0;
  }
  return clamp(lostAmount / targetAmount, 0, 1);
}

/** 距離門檻還差多少（與顯示單位相同）。 */
export function supplyLossRemaining(lostAmount: number, targetAmount: number): number {
  if (!Number.isFinite(lostAmount) || !Number.isFinite(targetAmount)) return 0;
  return Math.max(0, Math.round(targetAmount - lostAmount));
}

/** 是否已達本輪門檻；門檻非正值時不得觸發，避免無資料時亂彈窗。 */
export function isSupplyLossThresholdReached(
  lostAmount: number,
  targetAmount: number | null | undefined,
): boolean {
  if (typeof targetAmount !== "number" || !Number.isFinite(targetAmount) || targetAmount <= 0) {
    return false;
  }
  if (!Number.isFinite(lostAmount)) return false;
  return lostAmount >= targetAmount;
}

/**
 * 依剩餘比例推估距離門檻的秒數（僅用於顯示「距門檻約 …」）。
 *
 * 以本輪鎖定的倒數長度當分母，等於「這個門檻在模型上預期要花多久」；
 * 實際觸發一律以真實流失量為準，因此補得比模型快時會提前提醒。
 */
export function projectSupplyRoundEtaSec(
  lostAmount: number,
  targetAmount: number,
  roundDurationSec: number,
): number | null {
  if (
    !Number.isFinite(targetAmount) ||
    targetAmount <= 0 ||
    !Number.isFinite(roundDurationSec) ||
    roundDurationSec <= 0
  ) {
    return null;
  }
  const remainingRatio = 1 - supplyLossRatio(lostAmount, targetAmount);
  return Math.round(roundDurationSec * remainingRatio);
}
