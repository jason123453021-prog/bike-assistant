import { describe, expect, it } from "vitest";
import { resolveWorkoutStepProgress } from "../lib/workout-builder";
import type { StructuredWorkout } from "../lib/workout-builder";
import {
  INITIAL_WORKOUT_VOICE_GUIDE_STATE,
  resolveWorkoutPaceCue,
  resolveWorkoutVoiceEvents,
  speedKmhToPaceSecPerKm,
  WORKOUT_COUNTDOWN_SEC,
  WORKOUT_CUE_COOLDOWN_SEC,
  WORKOUT_CUE_MIN_DURATION_SEC,
  WORKOUT_PACE_CUE_TOLERANCE_SEC_PER_KM,
} from "../lib/workout-voice-guide";
import type { WorkoutVoiceGuideState } from "../lib/workout-voice-guide";

/** 兩個步驟、各 60 秒（總長 120 秒）的測試課表。 */
const WORKOUT: StructuredWorkout = {
  id: "w1",
  name: "Test Workout",
  sport: "cycling",
  createdAtMs: 0,
  steps: [
    {
      id: "s1",
      kind: "warmup",
      durationSec: 60,
      targetType: "power",
      targetValue: 0.6,
      targetTolerance: 0.05,
    },
    {
      id: "s2",
      kind: "interval",
      durationSec: 60,
      targetType: "power",
      targetValue: 1.0,
      targetTolerance: 0.05,
    },
  ],
};

/** 已播報開始與步驟 0 的狀態（方便聚焦測試後續事件）。 */
function stateAfterStep0(): WorkoutVoiceGuideState {
  return {
    ...INITIAL_WORKOUT_VOICE_GUIDE_STATE,
    announcedStart: true,
    announcedStepIndex: 0,
  };
}

describe("resolveWorkoutVoiceEvents（R68 課表語音指南）", () => {
  it("首次呼叫播報課表開始，且只播一次", () => {
    const first = resolveWorkoutVoiceEvents({
      state: INITIAL_WORKOUT_VOICE_GUIDE_STATE,
      progress: null,
      elapsedSec: 0,
      cue: "unknown",
      stepCount: 2,
    });
    expect(first.events).toEqual([{ type: "start", stepCount: 2 }]);
    expect(first.state.announcedStart).toBe(true);

    const second = resolveWorkoutVoiceEvents({
      state: first.state,
      progress: null,
      elapsedSec: 1,
      cue: "unknown",
      stepCount: 2,
    });
    expect(second.events).toEqual([]);
  });

  it("步驟切換播報一次，同一步驟不重複", () => {
    const progress = resolveWorkoutStepProgress(WORKOUT, 10, 200);
    expect(progress).not.toBeNull();

    const first = resolveWorkoutVoiceEvents({
      state: { ...INITIAL_WORKOUT_VOICE_GUIDE_STATE, announcedStart: true },
      progress,
      elapsedSec: 10,
      cue: "on-target",
      stepCount: 2,
    });
    expect(first.events).toEqual([
      { type: "step", stepIndex: 0, stepKind: "warmup" },
    ]);

    const second = resolveWorkoutVoiceEvents({
      state: first.state,
      progress,
      elapsedSec: 11,
      cue: "on-target",
      stepCount: 2,
    });
    expect(second.events).toEqual([]);
  });

  it("步驟剩 10 秒時播報倒數，且每步驟只播一次", () => {
    const progress = resolveWorkoutStepProgress(
      WORKOUT,
      60 - WORKOUT_COUNTDOWN_SEC,
      200,
    );
    expect(progress?.remainingInStepSec).toBe(WORKOUT_COUNTDOWN_SEC);

    const first = resolveWorkoutVoiceEvents({
      state: stateAfterStep0(),
      progress,
      elapsedSec: 50,
      cue: "on-target",
      stepCount: 2,
    });
    expect(first.events).toEqual([
      { type: "countdown", stepIndex: 0, secondsLeft: WORKOUT_COUNTDOWN_SEC },
    ]);

    const second = resolveWorkoutVoiceEvents({
      state: first.state,
      progress,
      elapsedSec: 51,
      cue: "on-target",
      stepCount: 2,
    });
    expect(second.events).toEqual([]);
  });

  it("偏離目標需持續 20 秒才播報", () => {
    const progress = resolveWorkoutStepProgress(WORKOUT, 30, 200);
    let state = stateAfterStep0();

    // 第 1 秒：剛開始偏離，不播報。
    let result = resolveWorkoutVoiceEvents({
      state,
      progress,
      elapsedSec: 30,
      cue: "speed-up",
      stepCount: 2,
    });
    expect(result.events.filter((e) => e.type === "cue")).toEqual([]);
    expect(result.state.cueSinceSec).toBe(30);
    state = result.state;

    // 未達門檻（19 秒）仍不播報。
    result = resolveWorkoutVoiceEvents({
      state,
      progress,
      elapsedSec: 30 + WORKOUT_CUE_MIN_DURATION_SEC - 1,
      cue: "speed-up",
      stepCount: 2,
    });
    expect(result.events.filter((e) => e.type === "cue")).toEqual([]);
    state = result.state;

    // 達到門檻（20 秒）播報。
    result = resolveWorkoutVoiceEvents({
      state,
      progress,
      elapsedSec: 30 + WORKOUT_CUE_MIN_DURATION_SEC,
      cue: "speed-up",
      stepCount: 2,
    });
    expect(result.events.filter((e) => e.type === "cue")).toEqual([
      { type: "cue", cue: "speed-up" },
    ]);
  });

  it("同一方向的偏離提示有 60 秒冷卻", () => {
    const progress = resolveWorkoutStepProgress(WORKOUT, 30, 200);
    let state = stateAfterStep0();

    // 先觸發第一次播報（30 → 50 秒）。
    let result = resolveWorkoutVoiceEvents({
      state,
      progress,
      elapsedSec: 30,
      cue: "speed-up",
      stepCount: 2,
    });
    state = result.state;
    result = resolveWorkoutVoiceEvents({
      state,
      progress,
      elapsedSec: 50,
      cue: "speed-up",
      stepCount: 2,
    });
    expect(result.events.filter((e) => e.type === "cue")).toHaveLength(1);
    state = result.state;

    // 冷卻中（+1 秒）不播報。
    result = resolveWorkoutVoiceEvents({
      state,
      progress,
      elapsedSec: 51,
      cue: "speed-up",
      stepCount: 2,
    });
    expect(result.events.filter((e) => e.type === "cue")).toEqual([]);
    state = result.state;

    // 冷卻結束（+60 秒）再播報。
    result = resolveWorkoutVoiceEvents({
      state,
      progress,
      elapsedSec: 50 + WORKOUT_CUE_COOLDOWN_SEC,
      cue: "speed-up",
      stepCount: 2,
    });
    expect(result.events.filter((e) => e.type === "cue")).toEqual([
      { type: "cue", cue: "speed-up" },
    ]);
  });

  it("回到目標內會重置偏離追蹤", () => {
    const progress = resolveWorkoutStepProgress(WORKOUT, 30, 200);
    const deviating = resolveWorkoutVoiceEvents({
      state: stateAfterStep0(),
      progress,
      elapsedSec: 30,
      cue: "speed-up",
      stepCount: 2,
    });
    expect(deviating.state.cueSinceSec).toBe(30);

    const recovered = resolveWorkoutVoiceEvents({
      state: deviating.state,
      progress,
      elapsedSec: 31,
      cue: "on-target",
      stepCount: 2,
    });
    expect(recovered.state.cueDirection).toBeNull();
    expect(recovered.state.cueSinceSec).toBeNull();
  });

  it("課表完成播報一次", () => {
    const progress = resolveWorkoutStepProgress(WORKOUT, 120, 200);
    expect(progress?.isComplete).toBe(true);

    const first = resolveWorkoutVoiceEvents({
      state: {
        ...INITIAL_WORKOUT_VOICE_GUIDE_STATE,
        announcedStart: true,
        announcedStepIndex: 1,
        announcedCountdownStepIndex: 1,
      },
      progress,
      elapsedSec: 120,
      cue: "unknown",
      stepCount: 2,
    });
    expect(first.events).toEqual([{ type: "complete" }]);

    const second = resolveWorkoutVoiceEvents({
      state: first.state,
      progress,
      elapsedSec: 121,
      cue: "unknown",
      stepCount: 2,
    });
    expect(second.events).toEqual([]);
  });

  it("是純函式：不修改傳入的 state", () => {
    const state = { ...INITIAL_WORKOUT_VOICE_GUIDE_STATE };
    const snapshot = JSON.stringify(state);
    resolveWorkoutVoiceEvents({
      state,
      progress: null,
      elapsedSec: 0,
      cue: "unknown",
      stepCount: 2,
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});

describe("speedKmhToPaceSecPerKm（R68）", () => {
  it("依速度換算秒/公里", () => {
    expect(speedKmhToPaceSecPerKm(12)).toBe(300);
    expect(speedKmhToPaceSecPerKm(10)).toBe(360);
    expect(speedKmhToPaceSecPerKm(15)).toBe(240);
  });

  it("靜止或非法速度回 null", () => {
    expect(speedKmhToPaceSecPerKm(0)).toBeNull();
    expect(speedKmhToPaceSecPerKm(0.5)).toBeNull();
    expect(speedKmhToPaceSecPerKm(-5)).toBeNull();
    expect(speedKmhToPaceSecPerKm(Number.NaN)).toBeNull();
    expect(speedKmhToPaceSecPerKm(Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe("resolveWorkoutPaceCue（R68）", () => {
  const target = { min: 291, max: 309 };

  it("區間內回 on-target", () => {
    expect(resolveWorkoutPaceCue(300, target)).toBe("on-target");
    expect(resolveWorkoutPaceCue(291, target)).toBe("on-target");
    expect(resolveWorkoutPaceCue(309, target)).toBe("on-target");
  });

  it("太慢（秒數過大）回 speed-up", () => {
    expect(
      resolveWorkoutPaceCue(
        target.max + WORKOUT_PACE_CUE_TOLERANCE_SEC_PER_KM + 1,
        target,
      ),
    ).toBe("speed-up");
  });

  it("太快（秒數過小）回 slow-down", () => {
    expect(
      resolveWorkoutPaceCue(
        target.min - WORKOUT_PACE_CUE_TOLERANCE_SEC_PER_KM - 1,
        target,
      ),
    ).toBe("slow-down");
  });

  it("容差邊界內不提示", () => {
    expect(
      resolveWorkoutPaceCue(
        target.max + WORKOUT_PACE_CUE_TOLERANCE_SEC_PER_KM,
        target,
      ),
    ).toBe("on-target");
    expect(
      resolveWorkoutPaceCue(
        target.min - WORKOUT_PACE_CUE_TOLERANCE_SEC_PER_KM,
        target,
      ),
    ).toBe("on-target");
  });

  it("無目前配速或無目標回 unknown", () => {
    expect(resolveWorkoutPaceCue(null, target)).toBe("unknown");
    expect(resolveWorkoutPaceCue(300, null)).toBe("unknown");
    expect(resolveWorkoutPaceCue(0, target)).toBe("unknown");
    expect(resolveWorkoutPaceCue(Number.NaN, target)).toBe("unknown");
  });
});
