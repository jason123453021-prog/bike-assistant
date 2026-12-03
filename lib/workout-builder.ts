/**
 * 結構化課表（Structured Workouts，R51）
 *
 * 純函式、零 I/O：定義「暖身 → 間歇 → 恢復 → 緩和」的步驟序列，並依 FTP
 * 換算每個步驟的目標功率區間；騎乘中依經過時間推進步驟。
 *
 * 與 `lib/training-load.ts` 的關係：`AdaptiveWorkoutType`（rest／recovery／
 * endurance／tempo／threshold／vo2max）是「今天該練什麼」的建議類型，
 * 本模組的 `WORKOUT_TEMPLATES` 提供對應的可執行課表，兩者語意一致。
 *
 * 依 `.clinerules` §3.1：顯式型別、不使用 `any`。
 */

/** 步驟類型。 */
export type WorkoutStepKind = "warmup" | "interval" | "recovery" | "cooldown" | "steady";
/**
 * 目標類型。
 *
 * - `power`：%FTP（0.4–1.5），需使用者 FTP。
 * - `rpe`：主觀強度（1–10），不需任何設定。
 * - `pace`：**閾值配速的倍數**（0.85–1.4），需使用者閾值配速（R67）。
 *   1.0 = 閾值配速；1.25 = 比閾值慢 25%（輕鬆跑）；0.92 = 比閾值快 8%（間歇）。
 */
export type WorkoutTargetType = "power" | "rpe" | "pace";
/**
 * 課表適用的運動類型（R66）。
 *
 * 自行車課表以功率（%FTP）為目標；跑步課表以 RPE 為目標
 * （多數跑者沒有功率計，且跑步功率的普及度仍低）。
 */
export type WorkoutSport = "cycling" | "running";

export interface WorkoutStep {
  id: string;
  kind: WorkoutStepKind;
  /** 持續時間（秒）。 */
  durationSec: number;
  targetType: WorkoutTargetType;
  /**
   * 目標值：
   * - `power` = %FTP（0.4–1.5）
   * - `rpe` = 1–10
   * - `pace` = 閾值配速的倍數（0.85–1.4）
   */
  targetValue: number;
  /** 目標區間寬度（±比例，0–0.2）。 */
  targetTolerance: number;
}

export interface StructuredWorkout {
  id: string;
  name: string;
  /** 適用運動類型；舊資料沒有此欄位時視為 `cycling`。 */
  sport: WorkoutSport;
  steps: WorkoutStep[];
  createdAtMs: number;
}

export interface WorkoutStepProgress {
  step: WorkoutStep;
  stepIndex: number;
  /** 該步驟已過秒數。 */
  elapsedInStepSec: number;
  /** 該步驟剩餘秒數。 */
  remainingInStepSec: number;
  /** 整體已過秒數。 */
  elapsedTotalSec: number;
  /** 整體剩餘秒數。 */
  remainingTotalSec: number;
  /** 目標功率區間（W）；需要 FTP 且目標類型為 power。 */
  targetPowerW: { min: number; max: number } | null;
  /** 課表是否已全部完成。 */
  isComplete: boolean;
}

export const WORKOUT_MAX_STEPS = 40;
export const WORKOUT_MIN_STEP_SEC = 30;
export const WORKOUT_MAX_STEP_SEC = 3 * 60 * 60;
export const WORKOUT_TARGET_MIN = 0.4;
export const WORKOUT_TARGET_MAX = 1.5;
export const WORKOUT_TOLERANCE_MAX = 0.2;
export const WORKOUT_RPE_MIN = 1;
export const WORKOUT_RPE_MAX = 10;
/** 閾值配速倍數範圍（R67）：0.85 = 比閾值快 15%、1.4 = 比閾值慢 40%。 */
export const WORKOUT_PACE_MIN = 0.85;
export const WORKOUT_PACE_MAX = 1.4;
/** 閾值配速（秒/公里）允許範圍：2:30–10:00。 */
export const THRESHOLD_PACE_MIN_SEC_PER_KM = 150;
export const THRESHOLD_PACE_MAX_SEC_PER_KM = 600;
/** 閾值配速預設值（秒/公里）：5:00/km。 */
export const DEFAULT_THRESHOLD_PACE_SEC_PER_KM = 300;

const STEP_KINDS: WorkoutStepKind[] = [
  "warmup",
  "interval",
  "recovery",
  "cooldown",
  "steady",
];
const TARGET_TYPES: WorkoutTargetType[] = ["power", "rpe", "pace"];
const WORKOUT_SPORTS: WorkoutSport[] = ["cycling", "running"];

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

export function normalizeWorkoutStepKind(value: unknown): WorkoutStepKind {
  return typeof value === "string" && STEP_KINDS.includes(value as WorkoutStepKind)
    ? (value as WorkoutStepKind)
    : "steady";
}

export function normalizeWorkoutTargetType(value: unknown): WorkoutTargetType {
  return typeof value === "string" && TARGET_TYPES.includes(value as WorkoutTargetType)
    ? (value as WorkoutTargetType)
    : "power";
}

/** 運動類型正規化；未知值一律視為自行車（向後相容舊資料）。 */
export function normalizeWorkoutSport(value: unknown): WorkoutSport {
  return typeof value === "string" && WORKOUT_SPORTS.includes(value as WorkoutSport)
    ? (value as WorkoutSport)
    : "cycling";
}

/**
 * 課表運動類型 → App 活動類型（`SportType` 的子集）。
 *
 * R72：按下「開始此課表」時自動切換活動類型，
 * 避免使用者選了自行車課表卻以跑步模式記錄（或反之）。
 */
export function resolveWorkoutSportType(
  sport: WorkoutSport,
): "cycling" | "running" {
  return sport === "running" ? "running" : "cycling";
}

/** 步驟時長正規化；非有限值回最小值，並夾在 30 秒–3 小時。 */
export function normalizeWorkoutStepDurationSec(value: unknown): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return WORKOUT_MIN_STEP_SEC;
  return Math.round(clamp(numeric, WORKOUT_MIN_STEP_SEC, WORKOUT_MAX_STEP_SEC));
}

/** 目標值正規化：power 夾在 0.4–1.5、rpe 夾在 1–10、pace 夾在 0.85–1.4。 */
export function normalizeWorkoutTargetValue(
  type: WorkoutTargetType,
  value: unknown,
): number {
  const numeric = Number(value);
  if (type === "rpe") {
    if (!Number.isFinite(numeric)) return 5;
    return Math.round(clamp(numeric, WORKOUT_RPE_MIN, WORKOUT_RPE_MAX));
  }
  if (type === "pace") {
    if (!Number.isFinite(numeric)) return 1.2;
    return Math.round(clamp(numeric, WORKOUT_PACE_MIN, WORKOUT_PACE_MAX) * 100) / 100;
  }
  if (!Number.isFinite(numeric)) return 0.7;
  return Math.round(clamp(numeric, WORKOUT_TARGET_MIN, WORKOUT_TARGET_MAX) * 100) / 100;
}

/** 正規化閾值配速（秒/公里）；非法值回預設 5:00/km。 */
export function normalizeThresholdPaceSecPerKm(value: unknown): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return DEFAULT_THRESHOLD_PACE_SEC_PER_KM;
  }
  return Math.round(
    clamp(numeric, THRESHOLD_PACE_MIN_SEC_PER_KM, THRESHOLD_PACE_MAX_SEC_PER_KM),
  );
}

/** 目標區間寬度正規化（0–0.2）。 */
export function normalizeWorkoutTolerance(value: unknown): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return 0.05;
  return Math.round(clamp(numeric, 0, WORKOUT_TOLERANCE_MAX) * 100) / 100;
}

/** 建立一個步驟；`id` 由呼叫端提供。 */
export function createWorkoutStep(input: {
  id: string;
  kind: WorkoutStepKind;
  durationSec: unknown;
  targetType: WorkoutTargetType;
  targetValue: unknown;
  targetTolerance?: unknown;
}): WorkoutStep | null {
  if (typeof input.id !== "string" || input.id.length === 0) return null;
  const targetType = normalizeWorkoutTargetType(input.targetType);
  return {
    id: input.id,
    kind: normalizeWorkoutStepKind(input.kind),
    durationSec: normalizeWorkoutStepDurationSec(input.durationSec),
    targetType,
    targetValue: normalizeWorkoutTargetValue(targetType, input.targetValue),
    targetTolerance: normalizeWorkoutTolerance(input.targetTolerance),
  };
}

/** 把儲存內容收斂為合法步驟清單；非陣列、壞資料一律略過，並套用步數上限。 */
export function normalizeWorkoutSteps(value: unknown): WorkoutStep[] {
  if (!Array.isArray(value)) return [];
  const steps: WorkoutStep[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    const step = createWorkoutStep({
      id: typeof raw.id === "string" ? raw.id : "",
      kind: normalizeWorkoutStepKind(raw.kind),
      durationSec: raw.durationSec,
      targetType: normalizeWorkoutTargetType(raw.targetType),
      targetValue: raw.targetValue,
      targetTolerance: raw.targetTolerance,
    });
    if (step) steps.push(step);
    if (steps.length >= WORKOUT_MAX_STEPS) break;
  }
  return steps;
}

/** 建立一份課表；名稱為空或沒有步驟時回 `null`。 */
export function createStructuredWorkout(input: {
  id: string;
  name: unknown;
  steps: unknown;
  createdAtMs: number;
  sport?: unknown;
}): StructuredWorkout | null {
  if (typeof input.id !== "string" || input.id.length === 0) return null;
  const name =
    typeof input.name === "string"
      ? input.name.trim().replace(/\s+/g, " ").slice(0, 40)
      : "";
  if (!name) return null;
  const steps = normalizeWorkoutSteps(input.steps);
  if (steps.length === 0) return null;
  return {
    id: input.id,
    name,
    sport: normalizeWorkoutSport(input.sport),
    steps,
    createdAtMs: Number.isFinite(input.createdAtMs) ? input.createdAtMs : 0,
  };
}

/** 把儲存內容收斂為合法課表清單。 */
export function normalizeStructuredWorkouts(value: unknown): StructuredWorkout[] {
  if (!Array.isArray(value)) return [];
  const workouts: StructuredWorkout[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    const workout = createStructuredWorkout({
      id: typeof raw.id === "string" ? raw.id : "",
      name: raw.name,
      steps: raw.steps,
      sport: raw.sport,
      createdAtMs:
        typeof raw.createdAtMs === "number" && Number.isFinite(raw.createdAtMs)
          ? raw.createdAtMs
          : 0,
    });
    if (workout) workouts.push(workout);
  }
  return workouts;
}

/** 課表總時長（秒）。 */
export function workoutTotalDurationSec(workout: StructuredWorkout): number {
  let total = 0;
  for (const step of workout.steps) total += step.durationSec;
  return total;
}

/** 依 FTP 換算步驟的目標功率區間（W）；非功率目標或 FTP 非法時回 `null`。 */
export function resolveWorkoutTargetPowerW(
  step: WorkoutStep,
  ftpW: number,
): { min: number; max: number } | null {
  if (step.targetType !== "power") return null;
  if (!Number.isFinite(ftpW) || ftpW <= 0) return null;
  const center = step.targetValue * ftpW;
  const tolerance = step.targetTolerance;
  return {
    min: Math.max(0, Math.round(center * (1 - tolerance))),
    max: Math.round(center * (1 + tolerance)),
  };
}

/**
 * 依閾值配速換算步驟的目標配速區間（秒/公里）；非配速目標或閾值非法時回 `null`。
 *
 * 配速數值越大越慢，因此 `min` 為較快（較小秒數）、`max` 為較慢（較大秒數）。
 */
export function resolveWorkoutTargetPaceSecPerKm(
  step: WorkoutStep,
  thresholdPaceSecPerKm: number,
): { min: number; max: number } | null {
  if (step.targetType !== "pace") return null;
  if (!Number.isFinite(thresholdPaceSecPerKm) || thresholdPaceSecPerKm <= 0) {
    return null;
  }
  const center = step.targetValue * thresholdPaceSecPerKm;
  const tolerance = step.targetTolerance;
  return {
    min: Math.max(1, Math.round(center * (1 - tolerance))),
    max: Math.round(center * (1 + tolerance)),
  };
}

/** 秒/公里 → `"5:30"`（分:秒）；非法值回 `"--:--"`。 */
export function formatPaceSecPerKm(secPerKm: number): string {
  if (!Number.isFinite(secPerKm) || secPerKm <= 0) return "--:--";
  const total = Math.round(secPerKm);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/**
 * 秒/公里 → `{ minutes, seconds }`（R69）。
 *
 * 供**語音**使用：TTS 對 `"5:38"` 會唸成「五點三八」，
 * 因此語音必須改唸「5 分 38 秒」（由畫面用 i18n 組合）。
 * 非法值回 `null`。
 */
export function splitPaceSecPerKm(
  secPerKm: number,
): { minutes: number; seconds: number } | null {
  if (!Number.isFinite(secPerKm) || secPerKm <= 0) return null;
  const total = Math.round(secPerKm);
  return { minutes: Math.floor(total / 60), seconds: total % 60 };
}

/**
 * 依整體經過秒數解析目前步驟與進度。
 *
 * `elapsedSec` 超過課表總時長時，回傳最後一步且 `isComplete = true`。
 * 課表沒有步驟時回 `null`。
 */
export function resolveWorkoutStepProgress(
  workout: StructuredWorkout,
  elapsedSec: number,
  ftpW: number,
): WorkoutStepProgress | null {
  if (workout.steps.length === 0) return null;
  const totalSec = workoutTotalDurationSec(workout);
  const safeElapsed = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  const clampedElapsed = Math.min(safeElapsed, totalSec);

  let cursor = 0;
  let stepIndex = workout.steps.length - 1;
  for (let index = 0; index < workout.steps.length; index += 1) {
    const step = workout.steps[index];
    if (clampedElapsed < cursor + step.durationSec) {
      stepIndex = index;
      break;
    }
    cursor += step.durationSec;
  }

  const step = workout.steps[stepIndex];
  const elapsedInStepSec = Math.max(0, Math.min(step.durationSec, clampedElapsed - cursor));
  return {
    step,
    stepIndex,
    elapsedInStepSec: Math.round(elapsedInStepSec),
    remainingInStepSec: Math.round(step.durationSec - elapsedInStepSec),
    elapsedTotalSec: Math.round(clampedElapsed),
    remainingTotalSec: Math.round(totalSec - clampedElapsed),
    targetPowerW: resolveWorkoutTargetPowerW(step, ftpW),
    isComplete: safeElapsed >= totalSec,
  };
}

/** 功率偏離目標的判定門檻（W）。 */
export const WORKOUT_POWER_TOLERANCE_W = 10;

/** 課表功率提示狀態（ZWIFT 式）。 */
export type WorkoutPowerCue = "on-target" | "speed-up" | "slow-down" | "unknown";

/**
 * 依目前功率與目標區間決定提示。
 *
 * 低於目標下限 − 容差 → `speed-up`；高於上限 ＋ 容差 → `slow-down`；
 * 區間內 → `on-target`（畫面靜默、不播報）；無目標或功率無效 → `unknown`。
 */
export function resolveWorkoutPowerCue(
  currentPowerW: number,
  targetPowerW: { min: number; max: number } | null,
): WorkoutPowerCue {
  if (!targetPowerW) return "unknown";
  if (!Number.isFinite(currentPowerW)) return "unknown";
  if (currentPowerW < targetPowerW.min - WORKOUT_POWER_TOLERANCE_W) {
    return "speed-up";
  }
  if (currentPowerW > targetPowerW.max + WORKOUT_POWER_TOLERANCE_W) {
    return "slow-down";
  }
  return "on-target";
}

/** 秒數 → `"45:00"`／`"1:30:00"`。 */
export function formatWorkoutDuration(elapsedSec: number): string {
  const safe = Number.isFinite(elapsedSec) ? Math.max(0, Math.round(elapsedSec)) : 0;
  const hours = Math.floor(safe / 3_600);
  const minutes = Math.floor((safe % 3_600) / 60);
  const seconds = safe % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
}

/** 建立內建課表用的步驟（固定 id，方便測試與持久化）。 */
function templateStep(
  id: string,
  kind: WorkoutStepKind,
  durationSec: number,
  targetValue: number,
  targetType: WorkoutTargetType = "power",
): WorkoutStep {
  return {
    id,
    kind,
    durationSec,
    targetType,
    targetValue,
    // RPE 是整數主觀強度，±比例沒有意義，因此容差為 0；
    // 配速對體感很敏感，用較窄的 ±3%；功率用 ±5%。
    targetTolerance:
      targetType === "rpe" ? 0 : targetType === "pace" ? 0.03 : 0.05,
  };
}

/**
 * 內建自行車課表範本（對應 `lib/training-load.ts` 的 `AdaptiveWorkoutType`）。
 *
 * 目標值為 %FTP；實際瓦數由 `resolveWorkoutTargetPowerW` 依使用者 FTP 換算。
 * 這些是**本機範本**，不是任何第三方課表資料庫的複製品。
 */
export const WORKOUT_TEMPLATES: StructuredWorkout[] = [
  {
    id: "template-recovery",
    name: "Recovery",
    sport: "cycling",
    createdAtMs: 0,
    steps: [templateStep("recovery-1", "steady", 45 * 60, 0.55)],
  },
  {
    id: "template-endurance",
    name: "Endurance",
    sport: "cycling",
    createdAtMs: 0,
    steps: [templateStep("endurance-1", "steady", 90 * 60, 0.7)],
  },
  {
    id: "template-tempo",
    name: "Tempo",
    sport: "cycling",
    createdAtMs: 0,
    steps: [
      templateStep("tempo-warmup", "warmup", 10 * 60, 0.6),
      templateStep("tempo-1", "interval", 15 * 60, 0.85),
      templateStep("tempo-r1", "recovery", 5 * 60, 0.6),
      templateStep("tempo-2", "interval", 15 * 60, 0.85),
      templateStep("tempo-r2", "recovery", 5 * 60, 0.6),
      templateStep("tempo-3", "interval", 15 * 60, 0.85),
      templateStep("tempo-cooldown", "cooldown", 10 * 60, 0.55),
    ],
  },
  {
    id: "template-threshold",
    name: "Threshold",
    sport: "cycling",
    createdAtMs: 0,
    steps: [
      templateStep("threshold-warmup", "warmup", 15 * 60, 0.65),
      templateStep("threshold-1", "interval", 10 * 60, 0.98),
      templateStep("threshold-r1", "recovery", 5 * 60, 0.6),
      templateStep("threshold-2", "interval", 10 * 60, 0.98),
      templateStep("threshold-r2", "recovery", 5 * 60, 0.6),
      templateStep("threshold-3", "interval", 10 * 60, 0.98),
      templateStep("threshold-cooldown", "cooldown", 10 * 60, 0.55),
    ],
  },
  {
    id: "template-vo2max",
    name: "VO2max",
    sport: "cycling",
    createdAtMs: 0,
    steps: [
      templateStep("vo2max-warmup", "warmup", 15 * 60, 0.65),
      templateStep("vo2max-1", "interval", 3 * 60, 1.15),
      templateStep("vo2max-r1", "recovery", 3 * 60, 0.55),
      templateStep("vo2max-2", "interval", 3 * 60, 1.15),
      templateStep("vo2max-r2", "recovery", 3 * 60, 0.55),
      templateStep("vo2max-3", "interval", 3 * 60, 1.15),
      templateStep("vo2max-r3", "recovery", 3 * 60, 0.55),
      templateStep("vo2max-4", "interval", 3 * 60, 1.15),
      templateStep("vo2max-r4", "recovery", 3 * 60, 0.55),
      templateStep("vo2max-5", "interval", 3 * 60, 1.15),
      templateStep("vo2max-cooldown", "cooldown", 10 * 60, 0.55),
    ],
  },
];

/**
 * 內建跑步課表範本（R66 建立、R67 改用配速目標）。
 *
 * 目標值為 **閾值配速的倍數**（`targetType: "pace"`）：
 * 1.0 = 閾值配速、1.25 = 比閾值慢 25%（輕鬆跑）、0.92 = 比閾值快 8%（間歇）。
 * 實際配速由 `resolveWorkoutTargetPaceSecPerKm` 依使用者閾值配速換算。
 *
 * 這些是**本機範本**，不是任何第三方課表資料庫的複製品。
 */
export const RUNNING_WORKOUT_TEMPLATES: StructuredWorkout[] = [
  {
    id: "template-run-easy",
    name: "Easy Run",
    sport: "running",
    createdAtMs: 0,
    steps: [templateStep("run-easy-1", "steady", 30 * 60, 1.25, "pace")],
  },
  {
    id: "template-run-long",
    name: "Long Run",
    sport: "running",
    createdAtMs: 0,
    steps: [templateStep("run-long-1", "steady", 90 * 60, 1.2, "pace")],
  },
  {
    id: "template-run-tempo",
    name: "Tempo Run",
    sport: "running",
    createdAtMs: 0,
    steps: [
      templateStep("run-tempo-warmup", "warmup", 10 * 60, 1.25, "pace"),
      templateStep("run-tempo-1", "interval", 20 * 60, 1.02, "pace"),
      templateStep("run-tempo-cooldown", "cooldown", 10 * 60, 1.3, "pace"),
    ],
  },
  {
    id: "template-run-intervals",
    name: "Intervals",
    sport: "running",
    createdAtMs: 0,
    steps: [
      templateStep("run-int-warmup", "warmup", 15 * 60, 1.25, "pace"),
      templateStep("run-int-1", "interval", 3 * 60, 0.92, "pace"),
      templateStep("run-int-r1", "recovery", 2 * 60, 1.35, "pace"),
      templateStep("run-int-2", "interval", 3 * 60, 0.92, "pace"),
      templateStep("run-int-r2", "recovery", 2 * 60, 1.35, "pace"),
      templateStep("run-int-3", "interval", 3 * 60, 0.92, "pace"),
      templateStep("run-int-r3", "recovery", 2 * 60, 1.35, "pace"),
      templateStep("run-int-4", "interval", 3 * 60, 0.92, "pace"),
      templateStep("run-int-r4", "recovery", 2 * 60, 1.35, "pace"),
      templateStep("run-int-5", "interval", 3 * 60, 0.92, "pace"),
      templateStep("run-int-cooldown", "cooldown", 10 * 60, 1.3, "pace"),
    ],
  },
  {
    id: "template-run-hills",
    name: "Hill Repeats",
    sport: "running",
    createdAtMs: 0,
    steps: [
      templateStep("run-hill-warmup", "warmup", 15 * 60, 1.25, "pace"),
      templateStep("run-hill-1", "interval", 2 * 60, 0.95, "pace"),
      templateStep("run-hill-r1", "recovery", 2 * 60, 1.35, "pace"),
      templateStep("run-hill-2", "interval", 2 * 60, 0.95, "pace"),
      templateStep("run-hill-r2", "recovery", 2 * 60, 1.35, "pace"),
      templateStep("run-hill-3", "interval", 2 * 60, 0.95, "pace"),
      templateStep("run-hill-r3", "recovery", 2 * 60, 1.35, "pace"),
      templateStep("run-hill-4", "interval", 2 * 60, 0.95, "pace"),
      templateStep("run-hill-r4", "recovery", 2 * 60, 1.35, "pace"),
      templateStep("run-hill-5", "interval", 2 * 60, 0.95, "pace"),
      templateStep("run-hill-r5", "recovery", 2 * 60, 1.35, "pace"),
      templateStep("run-hill-6", "interval", 2 * 60, 0.95, "pace"),
      templateStep("run-hill-cooldown", "cooldown", 10 * 60, 1.3, "pace"),
    ],
  },
];

/** 全部內建課表（自行車 ＋ 跑步），供課表頁分組顯示。 */
export const ALL_WORKOUT_TEMPLATES: StructuredWorkout[] = [
  ...WORKOUT_TEMPLATES,
  ...RUNNING_WORKOUT_TEMPLATES,
];
