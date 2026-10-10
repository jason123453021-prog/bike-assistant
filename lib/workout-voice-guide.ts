/**
 * 課表語音指南（R68）
 *
 * 依 `.clinerules` §4.1「畫面與邏輯分離」：所有判定都是**純函式**，
 * 畫面（`components/workout-progress-panel.tsx`）只負責把事件轉成語音。
 *
 * 語音事件（依時間順序）：
 * 1. `start`：課表開始（一次）
 * 2. `step`：步驟切換（每步驟一次）
 * 3. `countdown`：步驟剩 10 秒（每步驟一次）
 * 4. `cue`：偏離目標持續 20 秒（同方向冷卻 60 秒）
 * 5. `complete`：課表完成（一次）
 */
import type {
  WorkoutPowerCue,
  WorkoutStepKind,
  WorkoutStepProgress,
} from "./workout-builder";

/** 步驟結束前的倒數播報門檻（秒）。 */
export const WORKOUT_COUNTDOWN_SEC = 10;
/** 偏離目標需持續多久才播報（秒）；避免起步瞬間或單一雜訊誤報。 */
export const WORKOUT_CUE_MIN_DURATION_SEC = 20;
/** 同一方向的偏離提示冷卻時間（秒）；避免持續吵雜。 */
export const WORKOUT_CUE_COOLDOWN_SEC = 60;
/** 配速提示的容差（秒/公里）。 */
export const WORKOUT_PACE_CUE_TOLERANCE_SEC_PER_KM = 15;
/** 低於此速度視為靜止，不給配速提示（km/h）。 */
export const WORKOUT_PACE_MIN_SPEED_KMH = 1;

/** 語音指南狀態（純資料，可序列化、可單獨測試）。 */
export interface WorkoutVoiceGuideState {
  /** 是否已播報課表開始。 */
  announcedStart: boolean;
  /** 已播報的步驟索引（-1 = 尚未播報）。 */
  announcedStepIndex: number;
  /** 已播報倒數的步驟索引（-1 = 尚未播報）。 */
  announcedCountdownStepIndex: number;
  /** 目前偏離的方向（null = 在目標內或未知）。 */
  cueDirection: "speed-up" | "slow-down" | null;
  /** 目前偏離狀態的起始 elapsed 秒（null = 無偏離）。 */
  cueSinceSec: number | null;
  /** 上次播報偏離提示的 elapsed 秒（null = 尚未播報）。 */
  lastCueAnnouncedAtSec: number | null;
  /** 是否已播報課表完成。 */
  announcedComplete: boolean;
}

export const INITIAL_WORKOUT_VOICE_GUIDE_STATE: WorkoutVoiceGuideState = {
  announcedStart: false,
  announcedStepIndex: -1,
  announcedCountdownStepIndex: -1,
  cueDirection: null,
  cueSinceSec: null,
  lastCueAnnouncedAtSec: null,
  announcedComplete: false,
};

export type WorkoutVoiceEvent =
  | { type: "start"; stepCount: number }
  | { type: "step"; stepIndex: number; stepKind: WorkoutStepKind }
  | { type: "countdown"; stepIndex: number; secondsLeft: number }
  | { type: "cue"; cue: "speed-up" | "slow-down" }
  | { type: "complete" };

export interface WorkoutVoiceGuideInput {
  state: WorkoutVoiceGuideState;
  /** 目前步驟進度；課表尚未開始或已完成時可為 `null`。 */
  progress: WorkoutStepProgress | null;
  /** 騎乘已進行秒數（`live.elapsed`）。 */
  elapsedSec: number;
  /** 目前目標提示（功率或配速）。 */
  cue: WorkoutPowerCue;
  /** 課表步驟總數。 */
  stepCount: number;
}

export interface WorkoutVoiceGuideResult {
  events: WorkoutVoiceEvent[];
  state: WorkoutVoiceGuideState;
}

/**
 * 依目前狀態與讀數決定要播報哪些事件，並回傳新狀態。
 *
 * **純函式**：不修改傳入的 `state`，也不產生任何副作用。
 */
export function resolveWorkoutVoiceEvents(
  input: WorkoutVoiceGuideInput,
): WorkoutVoiceGuideResult {
  const { progress, elapsedSec, cue, stepCount } = input;
  const state: WorkoutVoiceGuideState = { ...input.state };
  const events: WorkoutVoiceEvent[] = [];

  // 1. 課表開始（一次）。
  if (!state.announcedStart) {
    state.announcedStart = true;
    events.push({ type: "start", stepCount });
  }

  if (!progress) {
    return { events, state };
  }

  // 2. 步驟切換（每步驟一次）。
  if (state.announcedStepIndex !== progress.stepIndex) {
    state.announcedStepIndex = progress.stepIndex;
    events.push({
      type: "step",
      stepIndex: progress.stepIndex,
      stepKind: progress.step.kind,
    });
  }

  // 3. 步驟結束倒數（每步驟一次）。
  if (
    progress.remainingInStepSec > 0 &&
    progress.remainingInStepSec <= WORKOUT_COUNTDOWN_SEC &&
    state.announcedCountdownStepIndex !== progress.stepIndex
  ) {
    state.announcedCountdownStepIndex = progress.stepIndex;
    events.push({
      type: "countdown",
      stepIndex: progress.stepIndex,
      secondsLeft: Math.max(1, Math.round(progress.remainingInStepSec)),
    });
  }

  // 4. 偏離目標提示（需持續 WORKOUT_CUE_MIN_DURATION_SEC，且冷卻 WORKOUT_CUE_COOLDOWN_SEC）。
  if (cue === "speed-up" || cue === "slow-down") {
    if (state.cueDirection !== cue || state.cueSinceSec === null) {
      state.cueDirection = cue;
      state.cueSinceSec = elapsedSec;
    }
    const sustainedSec = elapsedSec - state.cueSinceSec;
    const cooledDown =
      state.lastCueAnnouncedAtSec === null ||
      elapsedSec - state.lastCueAnnouncedAtSec >= WORKOUT_CUE_COOLDOWN_SEC;
    if (sustainedSec >= WORKOUT_CUE_MIN_DURATION_SEC && cooledDown) {
      state.lastCueAnnouncedAtSec = elapsedSec;
      events.push({ type: "cue", cue });
    }
  } else {
    state.cueDirection = null;
    state.cueSinceSec = null;
  }

  // 5. 課表完成（一次）。
  if (progress.isComplete && !state.announcedComplete) {
    state.announcedComplete = true;
    events.push({ type: "complete" });
  }

  return { events, state };
}

/** km/h → 秒/公里；速度過低（< `WORKOUT_PACE_MIN_SPEED_KMH`）回 `null`（視為靜止）。 */
export function speedKmhToPaceSecPerKm(speedKmh: number): number | null {
  if (!Number.isFinite(speedKmh) || speedKmh < WORKOUT_PACE_MIN_SPEED_KMH) {
    return null;
  }
  return 3600 / speedKmh;
}

/**
 * 依目前配速給出提示；非配速目標或目前配速無效時回 `unknown`。
 *
 * 配速數值越大越慢，因此「超過上限 + 容差」＝太慢（請加速）。
 */
export function resolveWorkoutPaceCue(
  currentPaceSecPerKm: number | null,
  targetPaceSecPerKm: { min: number; max: number } | null,
): WorkoutPowerCue {
  if (currentPaceSecPerKm === null || targetPaceSecPerKm === null) {
    return "unknown";
  }
  if (!Number.isFinite(currentPaceSecPerKm) || currentPaceSecPerKm <= 0) {
    return "unknown";
  }
  if (
    currentPaceSecPerKm >
    targetPaceSecPerKm.max + WORKOUT_PACE_CUE_TOLERANCE_SEC_PER_KM
  ) {
    return "speed-up";
  }
  if (
    currentPaceSecPerKm <
    targetPaceSecPerKm.min - WORKOUT_PACE_CUE_TOLERANCE_SEC_PER_KM
  ) {
    return "slow-down";
  }
  return "on-target";
}
