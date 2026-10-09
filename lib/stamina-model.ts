/**
 * 即時體力洞察（Real-Time Stamina）— W′bal 模型
 *
 * 以臨界功率（CP, Critical Power）與無氧工作容量（W′, W-prime）描述「還能全力騎多久」：
 * - 功率高於 CP 時，W′bal 以 `(P − CP)` 的速率下降（消耗無氧儲備）。
 * - 功率低於 CP 時，W′bal 以 Skiba（2012）的指數恢復式回升：
 *   `W′bal = W′ − (W′ − W′bal_prev) × exp(−Δt / τ)`，`τ = 546 × exp(−0.01 × (CP − P)) + 316`。
 *
 * 本模組為純函式、零 I/O、O(1)，可安全在 GPS 取樣回呼與每秒檢查中呼叫。
 *
 * 參考：Skiba et al. (2012) "Modeling the expenditure and reconstitution of work capacity
 * above critical power"；Monod & Scherrer (1965) 的 CP／W′ 雙參數模型。
 */

/** 體力狀態（可序列化；僅保存於裝置端）。 */
export interface StaminaState {
  /** 剩餘無氧工作容量（J）。 */
  wBalJ: number;
  /** 總無氧工作容量（J）。 */
  wPrimeJ: number;
  /** 剩餘比例 0–1。 */
  remainingRatio: number;
  /** 最後一次更新的絕對時間（ms）。 */
  updatedAtMs: number;
}

/** 體力等級；供 UI 選色與文案。 */
export type StaminaLevel = "full" | "good" | "moderate" | "low" | "critical";

/** 單次更新的最大時間差（秒）；避免 App 被系統凍結後一次扣掉整段體力。 */
export const STAMINA_MAX_STEP_SEC = 600;

/** W′ 估算範圍（J）：一般業餘騎士約 10–30 kJ。 */
export const W_PRIME_MIN_J = 10_000;
export const W_PRIME_MAX_J = 30_000;

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/**
 * 由 FTP 估算 W′（J）。
 *
 * 文獻上 W′ 與 CP 大致成正比；本機沒有實驗室資料，因此採保守線性近似
 * `W′ ≈ FTP × 100`（FTP 250 W → 25 kJ），並夾在 10–30 kJ。
 */
export function estimateWPrimeJ(ftpW: number): number {
  const ftp = finiteOr(ftpW, 0);
  if (ftp <= 0) return 20_000;
  return Math.round(clamp(ftp * 100, W_PRIME_MIN_J, W_PRIME_MAX_J));
}

/** 建立初始體力狀態（W′bal 全滿）。 */
export function createStaminaState(wPrimeJ: number, nowMs: number): StaminaState {
  const wPrime = clamp(finiteOr(wPrimeJ, 20_000), W_PRIME_MIN_J, W_PRIME_MAX_J);
  return {
    wBalJ: wPrime,
    wPrimeJ: wPrime,
    remainingRatio: 1,
    updatedAtMs: finiteOr(nowMs, 0),
  };
}

/** Skiba 恢復時間常數 τ（秒）；強度越接近 CP，恢復越慢。 */
export function staminaRecoveryTauSec(powerW: number, cpW: number): number {
  const deficit = Math.max(0, finiteOr(cpW, 0) - finiteOr(powerW, 0));
  return 546 * Math.exp(-0.01 * deficit) + 316;
}

/**
 * 以一個功率樣本推進體力狀態。
 *
 * `deltaSec` 為該樣本覆蓋的秒數；非有限值或負值視為 0，並夾在 `STAMINA_MAX_STEP_SEC`。
 */
export function updateStamina(
  state: StaminaState,
  powerW: number,
  cpW: number,
  deltaSec: number,
  nowMs: number,
): StaminaState {
  const wPrime = clamp(
    finiteOr(state.wPrimeJ, 20_000),
    W_PRIME_MIN_J,
    W_PRIME_MAX_J,
  );
  const previousWBal = clamp(finiteOr(state.wBalJ, wPrime), 0, wPrime);
  const step = clamp(finiteOr(deltaSec, 0), 0, STAMINA_MAX_STEP_SEC);
  const power = Math.max(0, finiteOr(powerW, 0));
  const cp = Math.max(0, finiteOr(cpW, 0));

  let nextWBal: number;
  if (step <= 0) {
    nextWBal = previousWBal;
  } else if (power > cp) {
    // 消耗：以 (P − CP) 的速率扣減，最低為 0。
    nextWBal = Math.max(0, previousWBal - (power - cp) * step);
  } else {
    // 恢復：指數回升，上限為 W′。
    const tau = staminaRecoveryTauSec(power, cp);
    const recovered =
      wPrime - (wPrime - previousWBal) * Math.exp(-step / Math.max(1, tau));
    nextWBal = clamp(recovered, previousWBal, wPrime);
  }

  return {
    wBalJ: nextWBal,
    wPrimeJ: wPrime,
    remainingRatio: wPrime > 0 ? clamp(nextWBal / wPrime, 0, 1) : 0,
    updatedAtMs: finiteOr(nowMs, state.updatedAtMs),
  };
}

/** 體力等級（依剩餘比例）。 */
export function resolveStaminaLevel(remainingRatio: number): StaminaLevel {
  const ratio = clamp(finiteOr(remainingRatio, 0), 0, 1);
  if (ratio >= 0.9) return "full";
  if (ratio >= 0.6) return "good";
  if (ratio >= 0.3) return "moderate";
  if (ratio >= 0.1) return "low";
  return "critical";
}

/**
 * 以指定功率持續輸出時，距離體力歸零還有幾秒。
 *
 * 功率 ≤ CP 時理論上可無限持續 → 回 `null`（代表「不會耗盡」）。
 */
export function staminaTimeToDepletionSec(
  wBalJ: number,
  powerW: number,
  cpW: number,
): number | null {
  const wBal = Math.max(0, finiteOr(wBalJ, 0));
  const power = finiteOr(powerW, 0);
  const cp = finiteOr(cpW, 0);
  if (power <= cp) return null;
  if (wBal <= 0) return 0;
  return wBal / (power - cp);
}

/**
 * 以指定功率與速度持續輸出時，距離體力歸零還有幾公尺。
 *
 * 功率 ≤ CP 或速度 ≤ 0 時回 `null`（無法估算或不會耗盡）。
 */
export function staminaDistanceToDepletionM(
  wBalJ: number,
  powerW: number,
  cpW: number,
  speedMs: number,
): number | null {
  const seconds = staminaTimeToDepletionSec(wBalJ, powerW, cpW);
  const speed = finiteOr(speedMs, 0);
  if (seconds === null || speed <= 0) return null;
  return seconds * speed;
}

/**
 * 以「目前剩餘體力」反推可維持的目標功率（瓦）。
 *
 * 用於功率指導：若希望在 `targetSec` 秒內不耗盡，則可承受的功率為
 * `CP + W′bal / targetSec`。`targetSec` 非正時回 CP。
 */
export function sustainablePowerForDurationW(
  wBalJ: number,
  cpW: number,
  targetSec: number,
): number {
  const cp = Math.max(0, finiteOr(cpW, 0));
  const wBal = Math.max(0, finiteOr(wBalJ, 0));
  const seconds = finiteOr(targetSec, 0);
  if (seconds <= 0) return cp;
  return cp + wBal / seconds;
}
