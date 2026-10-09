/**
 * 補給「本輪」狀態（門檻制，無倒數）
 *
 * R25 起，智慧補給**完全不再以時間到期**判定：
 * - 每一輪只保存兩個**流失量門檻**（能量 kcal、水分 mL）與本輪起算資訊。
 * - 是否該提醒，一律以「本輪實際累計流失量 ≥ 本輪門檻」判定（見 `lib/supply-loss-readout.ts`）。
 * - 門檻在每輪開始（騎乘開始、使用者確認、開啟通道）時，以**當下的天氣與個人檔案**重新推導並鎖定。
 * - `calorieExpectedSec`／`waterExpectedSec` 只是「這個門檻在模型上預期要花多久」，**僅供顯示預估**，
 *   沒有任何到期點、沒有排程、不會觸發通知。
 */

import { resolveSupplyLossThresholds } from "./supply-loss-readout";
import type { SupplyPlan } from "./smart-supply-plan";

export type SmartSupplyKind = "calorie" | "water";

export interface SupplyLossRound {
  /** 本輪能量門檻（kcal）。 */
  calorieTargetKcal: number;
  /** 本輪水分門檻（mL）。 */
  waterTargetMl: number;
  /** 本輪能量起算的碼錶秒數（僅顯示與除錯用）。 */
  calorieStartedElapsedSec: number;
  /** 本輪水分起算的碼錶秒數（僅顯示與除錯用）。 */
  waterStartedElapsedSec: number;
  /**
   * 本輪起算的絕對時間（ms）。
   * @internal 目前只寫不讀；保留供未來以絕對時間重算本輪經過時間時使用。
   */
  calorieStartedAtMs: number;
  /** @internal 同上，水分側。 */
  waterStartedAtMs: number;
  /** 模型上抵達能量門檻的期望秒數；只用於「距門檻約 …」顯示。 */
  calorieExpectedSec: number;
  /** 模型上抵達水分門檻的期望秒數；只用於「距門檻約 …」顯示。 */
  waterExpectedSec: number;
}

function positiveOr(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

/**
 * 建立第一輪：門檻在騎乘開始前就先以當下天氣與個人檔案（體重／身高／年齡／FTP）算好。
 */
export function createSupplyLossRound(
  plan: SupplyPlan,
  elapsedSec: number,
  nowMs = Date.now(),
): SupplyLossRound {
  const { calorieTargetKcal, waterTargetMl } = resolveSupplyLossThresholds(null, plan);
  return {
    calorieTargetKcal,
    waterTargetMl,
    calorieStartedElapsedSec: elapsedSec,
    waterStartedElapsedSec: elapsedSec,
    calorieStartedAtMs: nowMs,
    waterStartedAtMs: nowMs,
    calorieExpectedSec: positiveOr(plan.energyCountdownSec, 45 * 60),
    waterExpectedSec: positiveOr(plan.waterCountdownSec, 20 * 60),
  };
}

/**
 * 使用者確認或通道開啟後，只重設該類別的門檻（以當下最新天氣與個人檔案重算）；
 * 另一類別的本輪門檻與起算點不得被覆蓋。
 */
export function restartSupplyLossRound(
  round: SupplyLossRound,
  kind: SmartSupplyKind,
  plan: SupplyPlan,
  elapsedSec: number,
  nowMs = Date.now(),
): SupplyLossRound {
  const { calorieTargetKcal, waterTargetMl } = resolveSupplyLossThresholds(null, plan);
  return kind === "calorie"
    ? {
      ...round,
      calorieTargetKcal,
      calorieStartedElapsedSec: elapsedSec,
      calorieStartedAtMs: nowMs,
      calorieExpectedSec: positiveOr(plan.energyCountdownSec, round.calorieExpectedSec),
    }
    : {
      ...round,
      waterTargetMl,
      waterStartedElapsedSec: elapsedSec,
      waterStartedAtMs: nowMs,
      waterExpectedSec: positiveOr(plan.waterCountdownSec, round.waterExpectedSec),
    };
}

/** 背景保存的本輪資訊（行程被系統回收後還原用）。 */
export interface SupplyLossRoundSeedSide {
  /** 背景鎖定的門檻；缺值代表背景沒有本輪可還原，改用目前計畫重算。 */
  targetAmount?: number | null;
  /** 本輪起算的碼錶秒數。 */
  startedElapsedSec?: number | null;
}

export interface SupplyLossRoundSeedInput {
  nowMs: number;
  elapsedSec: number;
  /** 兩側都無法還原時回傳 null，由呼叫端建立新的一輪。 */
  plan: SupplyPlan;
  calorie?: SupplyLossRoundSeedSide | null;
  water?: SupplyLossRoundSeedSide | null;
}

function seedSideTarget(
  side: SupplyLossRoundSeedSide | null | undefined,
  fallback: number,
): number {
  const target = side?.targetAmount;
  return typeof target === "number" && Number.isFinite(target) && target > 0
    ? target
    : fallback;
}

/**
 * 還原本輪：門檻優先沿用背景已鎖定的值（同一輪不得因為回到前景而被換掉），
 * 兩側都沒有背景門檻時才以目前計畫重算，且**不會**重設已累計的流失量
 * ——流失量本身保存在騎乘狀態／背景狀態，因此「已達門檻」不會因為回到前景而被吞掉。
 */
export function seedSupplyLossRoundFromBackground(
  input: SupplyLossRoundSeedInput,
): SupplyLossRound | null {
  const fresh = createSupplyLossRound(input.plan, input.elapsedSec, input.nowMs);
  const calorieSeeded =
    typeof input.calorie?.targetAmount === "number" && input.calorie.targetAmount > 0;
  const waterSeeded =
    typeof input.water?.targetAmount === "number" && input.water.targetAmount > 0;
  if (!calorieSeeded && !waterSeeded) return null;
  const calorieStartedElapsedSec = Number.isFinite(
    input.calorie?.startedElapsedSec ?? Number.NaN,
  )
    ? Math.min(input.calorie?.startedElapsedSec ?? 0, input.elapsedSec)
    : fresh.calorieStartedElapsedSec;
  const waterStartedElapsedSec = Number.isFinite(
    input.water?.startedElapsedSec ?? Number.NaN,
  )
    ? Math.min(input.water?.startedElapsedSec ?? 0, input.elapsedSec)
    : fresh.waterStartedElapsedSec;
  return {
    calorieTargetKcal: seedSideTarget(
      input.calorie,
      fresh.calorieTargetKcal,
    ),
    waterTargetMl: seedSideTarget(input.water, fresh.waterTargetMl),
    calorieStartedElapsedSec,
    waterStartedElapsedSec,
    calorieStartedAtMs: input.nowMs,
    waterStartedAtMs: input.nowMs,
    calorieExpectedSec: fresh.calorieExpectedSec,
    waterExpectedSec: fresh.waterExpectedSec,
  };
}

/** 本輪某一類別的門檻。 */
export function supplyLossRoundTarget(
  round: SupplyLossRound | null | undefined,
  kind: SmartSupplyKind,
): number | null {
  if (!round) return null;
  const target =
    kind === "calorie" ? round.calorieTargetKcal : round.waterTargetMl;
  return Number.isFinite(target) && target > 0 ? target : null;
}

/** 本輪某一類別在模型上的期望秒數（僅供顯示預估）。 */
export function supplyLossRoundExpectedSec(
  round: SupplyLossRound | null | undefined,
  kind: SmartSupplyKind,
): number | null {
  if (!round) return null;
  const expected =
    kind === "calorie" ? round.calorieExpectedSec : round.waterExpectedSec;
  return Number.isFinite(expected) && expected > 0 ? expected : null;
}
