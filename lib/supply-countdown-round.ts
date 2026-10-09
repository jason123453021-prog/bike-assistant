/**
 * 補給「本輪」倒數狀態（絕對時間制，R43）
 *
 * 使用者規則（R43）：
 * - 智慧補給／補水改以**倒計時**判定：每一輪開始時，以當下的身體素質（體重／身高／年齡）、
 *   環境（溫／濕度、天氣代碼、日照、逆風、降雨）、騎乘強度（功率／FTP）、坡度、上一輪強度
 *   與暫停補償，科學計算出本輪的倒數長度（見 `lib/smart-supply-plan.ts` 的 `deriveCountdowns`）。
 * - 倒數以**絕對時間**（`Date.now()`）計時：**暫停時不停止**，背景與前台都持續計時，
 *   直到歸零才提醒。
 * - 使用者按下「已補給／已補水」後，才以當下條件重算下一輪倒數。
 *
 * 本模組為純函式、零 I/O、O(1)，可安全在 GPS 取樣回呼、每秒檢查與背景任務中呼叫。
 */

import type { SupplyPlan } from "./smart-supply-plan";

export type SmartSupplyKind = "calorie" | "water";

export interface SupplyCountdownRound {
  /** 本輪能量倒數長度（秒）。 */
  calorieDurationSec: number;
  /** 本輪水分倒數長度（秒）。 */
  waterDurationSec: number;
  /** 本輪能量起算的絕對時間（ms）。 */
  calorieStartedAtMs: number;
  /** 本輪水分起算的絕對時間（ms）。 */
  waterStartedAtMs: number;
  /** 本輪能量到期絕對時間（ms）。 */
  calorieDueAtMs: number;
  /** 本輪水分到期絕對時間（ms）。 */
  waterDueAtMs: number;
  /** 本輪能量起算的碼錶秒數（僅顯示與除錯用）。 */
  calorieStartedElapsedSec: number;
  /** 本輪水分起算的碼錶秒數（僅顯示與除錯用）。 */
  waterStartedElapsedSec: number;
}

/** 倒數長度的安全上下限（秒）；避免壞資料造成 0 秒或超長倒數。 */
export const SUPPLY_COUNTDOWN_MIN_SEC = 5 * 60;
export const SUPPLY_COUNTDOWN_MAX_SEC = 90 * 60;

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function positiveOr(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

/** 由計畫取得某一類別的倒數長度（秒），並夾在安全區間內。 */
export function supplyCountdownDurationFor(
  kind: SmartSupplyKind,
  plan: SupplyPlan,
): number {
  const raw =
    kind === "calorie"
      ? positiveOr(plan.energyCountdownSec, 45 * 60)
      : positiveOr(plan.waterCountdownSec, 20 * 60);
  return Math.round(
    clamp(raw, SUPPLY_COUNTDOWN_MIN_SEC, SUPPLY_COUNTDOWN_MAX_SEC),
  );
}

/**
 * 建立第一輪：倒數長度在騎乘開始前就先以當下天氣與個人檔案（體重／身高／年齡／FTP）算好。
 */
export function createSupplyCountdownRound(
  plan: SupplyPlan,
  elapsedSec: number,
  nowMs = Date.now(),
): SupplyCountdownRound {
  const calorieDurationSec = supplyCountdownDurationFor("calorie", plan);
  const waterDurationSec = supplyCountdownDurationFor("water", plan);
  return {
    calorieDurationSec,
    waterDurationSec,
    calorieStartedAtMs: nowMs,
    waterStartedAtMs: nowMs,
    calorieDueAtMs: nowMs + calorieDurationSec * 1_000,
    waterDueAtMs: nowMs + waterDurationSec * 1_000,
    calorieStartedElapsedSec: elapsedSec,
    waterStartedElapsedSec: elapsedSec,
  };
}

/**
 * 使用者確認或通道開啟後，只重設該類別的倒數（以當下最新天氣與個人檔案重算）；
 * 另一類別的倒數與起算點不得被覆蓋。
 */
export function restartSupplyCountdownRound(
  round: SupplyCountdownRound,
  kind: SmartSupplyKind,
  plan: SupplyPlan,
  elapsedSec: number,
  nowMs = Date.now(),
): SupplyCountdownRound {
  const durationSec = supplyCountdownDurationFor(kind, plan);
  return kind === "calorie"
    ? {
        ...round,
        calorieDurationSec: durationSec,
        calorieStartedAtMs: nowMs,
        calorieDueAtMs: nowMs + durationSec * 1_000,
        calorieStartedElapsedSec: elapsedSec,
      }
    : {
        ...round,
        waterDurationSec: durationSec,
        waterStartedAtMs: nowMs,
        waterDueAtMs: nowMs + durationSec * 1_000,
        waterStartedElapsedSec: elapsedSec,
      };
}

/** 本輪某一類別剩餘秒數；`null` 代表沒有本輪資料。 */
export function supplyCountdownRemainingSec(
  round: SupplyCountdownRound | null | undefined,
  kind: SmartSupplyKind,
  nowMs = Date.now(),
): number | null {
  if (!round) return null;
  const dueAtMs = kind === "calorie" ? round.calorieDueAtMs : round.waterDueAtMs;
  if (!Number.isFinite(dueAtMs)) return null;
  return Math.max(0, Math.ceil((dueAtMs - nowMs) / 1_000));
}

/** 本輪某一類別是否已到期（倒數歸零）。 */
export function isSupplyCountdownDue(
  round: SupplyCountdownRound | null | undefined,
  kind: SmartSupplyKind,
  nowMs = Date.now(),
): boolean {
  const remainingSec = supplyCountdownRemainingSec(round, kind, nowMs);
  return remainingSec !== null && remainingSec <= 0;
}

/** 本輪某一類別的倒數長度（秒）；`null` 代表沒有本輪資料。 */
export function supplyCountdownDurationSec(
  round: SupplyCountdownRound | null | undefined,
  kind: SmartSupplyKind,
): number | null {
  if (!round) return null;
  const duration =
    kind === "calorie" ? round.calorieDurationSec : round.waterDurationSec;
  return Number.isFinite(duration) && duration > 0 ? duration : null;
}

/** 背景保存的本輪資訊（行程被系統回收後還原用）。 */
export interface SupplyCountdownRoundSeedSide {
  /** 背景鎖定的倒數長度（秒）；缺值代表背景沒有本輪可還原。 */
  durationSec?: number | null;
  /** 本輪到期絕對時間（ms）。 */
  dueAtMs?: number | null;
  /** 本輪起算的碼錶秒數。 */
  startedElapsedSec?: number | null;
}

export interface SupplyCountdownRoundSeedInput {
  nowMs: number;
  elapsedSec: number;
  /** 兩側都無法還原時回傳 null，由呼叫端建立新的一輪。 */
  plan: SupplyPlan;
  calorie?: SupplyCountdownRoundSeedSide | null;
  water?: SupplyCountdownRoundSeedSide | null;
}

function seedSide(
  side: SupplyCountdownRoundSeedSide | null | undefined,
  nowMs: number,
  elapsedSec: number,
): { durationSec: number; dueAtMs: number; startedElapsedSec: number } | null {
  const duration = side?.durationSec;
  const dueAtMs = side?.dueAtMs;
  if (
    typeof duration !== "number" ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    typeof dueAtMs !== "number" ||
    !Number.isFinite(dueAtMs)
  ) {
    return null;
  }
  const clampedDuration = Math.round(
    clamp(duration, SUPPLY_COUNTDOWN_MIN_SEC, SUPPLY_COUNTDOWN_MAX_SEC),
  );
  const startedElapsedSec = Number.isFinite(
    side?.startedElapsedSec ?? Number.NaN,
  )
    ? Math.min(side?.startedElapsedSec ?? 0, elapsedSec)
    : elapsedSec;
  return {
    durationSec: clampedDuration,
    // 到期點不得早於現在（避免還原後立刻連彈），也不得晚於「現在 + 倒數長度」。
    dueAtMs: clamp(dueAtMs, nowMs, nowMs + clampedDuration * 1_000),
    startedElapsedSec,
  };
}

/**
 * 還原本輪：倒數長度與到期點優先沿用背景已鎖定的值（同一輪不得因為回到前景而被換掉），
 * 兩側都沒有背景資料時回傳 `null`，由呼叫端以目前計畫建立新的一輪。
 */
export function seedSupplyCountdownRoundFromBackground(
  input: SupplyCountdownRoundSeedInput,
): SupplyCountdownRound | null {
  const fresh = createSupplyCountdownRound(
    input.plan,
    input.elapsedSec,
    input.nowMs,
  );
  const calorie = seedSide(input.calorie, input.nowMs, input.elapsedSec);
  const water = seedSide(input.water, input.nowMs, input.elapsedSec);
  if (!calorie && !water) return null;
  return {
    calorieDurationSec: calorie?.durationSec ?? fresh.calorieDurationSec,
    waterDurationSec: water?.durationSec ?? fresh.waterDurationSec,
    calorieStartedAtMs: input.nowMs,
    waterStartedAtMs: input.nowMs,
    calorieDueAtMs: calorie?.dueAtMs ?? fresh.calorieDueAtMs,
    waterDueAtMs: water?.dueAtMs ?? fresh.waterDueAtMs,
    calorieStartedElapsedSec:
      calorie?.startedElapsedSec ?? fresh.calorieStartedElapsedSec,
    waterStartedElapsedSec:
      water?.startedElapsedSec ?? fresh.waterStartedElapsedSec,
  };
}

