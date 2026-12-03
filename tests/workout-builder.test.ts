import { describe, expect, it } from "vitest";

import {
  ALL_WORKOUT_TEMPLATES,
  createStructuredWorkout,
  createWorkoutStep,
  DEFAULT_THRESHOLD_PACE_SEC_PER_KM,
  formatPaceSecPerKm,
  formatWorkoutDuration,
  normalizeStructuredWorkouts,
  normalizeThresholdPaceSecPerKm,
  normalizeWorkoutSport,
  normalizeWorkoutStepDurationSec,
  normalizeWorkoutStepKind,
  normalizeWorkoutSteps,
  normalizeWorkoutTargetType,
  normalizeWorkoutTargetValue,
  normalizeWorkoutTolerance,
  resolveWorkoutSportType,
  resolveWorkoutStepProgress,
  resolveWorkoutTargetPaceSecPerKm,
  resolveWorkoutTargetPowerW,
  RUNNING_WORKOUT_TEMPLATES,
  splitPaceSecPerKm,
  THRESHOLD_PACE_MAX_SEC_PER_KM,
  THRESHOLD_PACE_MIN_SEC_PER_KM,
  WORKOUT_MAX_STEPS,
  WORKOUT_MAX_STEP_SEC,
  WORKOUT_MIN_STEP_SEC,
  WORKOUT_PACE_MAX,
  WORKOUT_PACE_MIN,
  WORKOUT_TEMPLATES,
  WORKOUT_TOLERANCE_MAX,
  workoutTotalDurationSec,
  type StructuredWorkout,
} from "../lib/workout-builder";

function makeWorkout(overrides: Partial<StructuredWorkout> = {}): StructuredWorkout {
  return {
    id: "w1",
    name: "測試課表",
    sport: "cycling",
    createdAtMs: 0,
    steps: [
      {
        id: "s1",
        kind: "warmup",
        durationSec: 600,
        targetType: "power",
        targetValue: 0.6,
        targetTolerance: 0.05,
      },
      {
        id: "s2",
        kind: "interval",
        durationSec: 600,
        targetType: "power",
        targetValue: 1,
        targetTolerance: 0.05,
      },
    ],
    ...overrides,
  };
}

describe("結構化課表（workout-builder）", () => {
  it("normalizeWorkoutStepKind／normalizeWorkoutTargetType 收斂非法值", () => {
    expect(normalizeWorkoutStepKind("interval")).toBe("interval");
    expect(normalizeWorkoutStepKind("bogus")).toBe("steady");
    expect(normalizeWorkoutTargetType("rpe")).toBe("rpe");
    expect(normalizeWorkoutTargetType("bogus")).toBe("power");
  });

  it("normalizeWorkoutStepDurationSec 夾在 30 秒–3 小時", () => {
    expect(normalizeWorkoutStepDurationSec(600)).toBe(600);
    expect(normalizeWorkoutStepDurationSec(0)).toBe(WORKOUT_MIN_STEP_SEC);
    expect(normalizeWorkoutStepDurationSec(Number.NaN)).toBe(WORKOUT_MIN_STEP_SEC);
    expect(normalizeWorkoutStepDurationSec(999_999)).toBe(WORKOUT_MAX_STEP_SEC);
  });

  it("normalizeWorkoutTargetValue 依類型夾制", () => {
    expect(normalizeWorkoutTargetValue("power", 0.85)).toBe(0.85);
    expect(normalizeWorkoutTargetValue("power", 5)).toBe(1.5);
    expect(normalizeWorkoutTargetValue("power", 0)).toBe(0.4);
    expect(normalizeWorkoutTargetValue("power", Number.NaN)).toBe(0.7);
    expect(normalizeWorkoutTargetValue("rpe", 7.4)).toBe(7);
    expect(normalizeWorkoutTargetValue("rpe", 99)).toBe(10);
    expect(normalizeWorkoutTargetValue("rpe", Number.NaN)).toBe(5);
  });

  it("normalizeWorkoutTolerance 夾在 0–0.2", () => {
    expect(normalizeWorkoutTolerance(0.05)).toBe(0.05);
    expect(normalizeWorkoutTolerance(-1)).toBe(0.05);
    expect(normalizeWorkoutTolerance(Number.NaN)).toBe(0.05);
    expect(normalizeWorkoutTolerance(9)).toBe(WORKOUT_TOLERANCE_MAX);
  });

  it("createWorkoutStep 建立合法步驟並拒絕空 id", () => {
    expect(
      createWorkoutStep({
        id: "s1",
        kind: "interval",
        durationSec: 300,
        targetType: "power",
        targetValue: 1.1,
      }),
    ).toEqual({
      id: "s1",
      kind: "interval",
      durationSec: 300,
      targetType: "power",
      targetValue: 1.1,
      targetTolerance: 0.05,
    });
    expect(
      createWorkoutStep({
        id: "",
        kind: "interval",
        durationSec: 300,
        targetType: "power",
        targetValue: 1.1,
      }),
    ).toBeNull();
  });

  it("normalizeWorkoutSteps 略過壞資料並套用步數上限", () => {
    expect(normalizeWorkoutSteps(null)).toEqual([]);
    expect(normalizeWorkoutSteps("nope")).toEqual([]);
    expect(
      normalizeWorkoutSteps([
        { id: "a", kind: "interval", durationSec: 300, targetType: "power", targetValue: 1 },
        null,
        { kind: "interval" },
      ]),
    ).toHaveLength(1);

    const many = Array.from({ length: 60 }, (_, index) => ({
      id: `s${index}`,
      kind: "interval",
      durationSec: 300,
      targetType: "power",
      targetValue: 1,
    }));
    expect(normalizeWorkoutSteps(many)).toHaveLength(WORKOUT_MAX_STEPS);
  });

  it("createStructuredWorkout 拒絕空名稱與空步驟", () => {
    expect(
      createStructuredWorkout({
        id: "w1",
        name: "  閾值  ",
        steps: [
          { id: "s1", kind: "interval", durationSec: 300, targetType: "power", targetValue: 1 },
        ],
        createdAtMs: 0,
      })?.name,
    ).toBe("閾值");
    expect(
      createStructuredWorkout({ id: "w1", name: "  ", steps: [], createdAtMs: 0 }),
    ).toBeNull();
    expect(
      createStructuredWorkout({ id: "", name: "課表", steps: [], createdAtMs: 0 }),
    ).toBeNull();
  });

  it("normalizeStructuredWorkouts 略過壞資料", () => {
    expect(normalizeStructuredWorkouts(null)).toEqual([]);
    expect(
      normalizeStructuredWorkouts([
        {
          id: "w1",
          name: "課表",
          steps: [
            { id: "s1", kind: "interval", durationSec: 300, targetType: "power", targetValue: 1 },
          ],
        },
        { id: "w2", name: "空課表", steps: [] },
        null,
      ]),
    ).toHaveLength(1);
  });

  it("workoutTotalDurationSec 加總所有步驟", () => {
    expect(workoutTotalDurationSec(makeWorkout())).toBe(1_200);
    expect(
      workoutTotalDurationSec({ id: "x", name: "x", sport: "cycling", steps: [], createdAtMs: 0 }),
    ).toBe(0);
  });

  it("resolveWorkoutTargetPowerW 依 FTP 換算區間", () => {
    const step = {
      id: "s1",
      kind: "interval" as const,
      durationSec: 600,
      targetType: "power" as const,
      targetValue: 1,
      targetTolerance: 0.05,
    };
    expect(resolveWorkoutTargetPowerW(step, 200)).toEqual({ min: 190, max: 210 });
    expect(resolveWorkoutTargetPowerW(step, 0)).toBeNull();
    expect(resolveWorkoutTargetPowerW(step, Number.NaN)).toBeNull();
    expect(resolveWorkoutTargetPowerW({ ...step, targetType: "rpe" }, 200)).toBeNull();
  });

  it("resolveWorkoutStepProgress 依經過時間推進步驟", () => {
    const workout = makeWorkout();
    const first = resolveWorkoutStepProgress(workout, 0, 200);
    expect(first?.stepIndex).toBe(0);
    expect(first?.elapsedInStepSec).toBe(0);
    expect(first?.remainingInStepSec).toBe(600);
    expect(first?.remainingTotalSec).toBe(1_200);
    expect(first?.isComplete).toBe(false);

    const second = resolveWorkoutStepProgress(workout, 900, 200);
    expect(second?.stepIndex).toBe(1);
    expect(second?.elapsedInStepSec).toBe(300);
    expect(second?.remainingInStepSec).toBe(300);
    expect(second?.targetPowerW).toEqual({ min: 190, max: 210 });
  });

  it("resolveWorkoutStepProgress 超過總時長時標記完成", () => {
    const workout = makeWorkout();
    const done = resolveWorkoutStepProgress(workout, 5_000, 200);
    expect(done?.stepIndex).toBe(1);
    expect(done?.isComplete).toBe(true);
    expect(done?.remainingTotalSec).toBe(0);
  });

  it("resolveWorkoutStepProgress 對空課表與非法時間安全", () => {
    expect(
      resolveWorkoutStepProgress(
        { id: "x", name: "x", sport: "cycling", steps: [], createdAtMs: 0 },
        10,
        200,
      ),
    ).toBeNull();
    const negative = resolveWorkoutStepProgress(makeWorkout(), -100, 200);
    expect(negative?.elapsedTotalSec).toBe(0);
    const nan = resolveWorkoutStepProgress(makeWorkout(), Number.NaN, 200);
    expect(nan?.elapsedTotalSec).toBe(0);
  });

  it("formatWorkoutDuration 產生 mm:ss 與 h:mm:ss", () => {
    expect(formatWorkoutDuration(2_700)).toBe("45:00");
    expect(formatWorkoutDuration(5_400)).toBe("1:30:00");
    expect(formatWorkoutDuration(0)).toBe("00:00");
    expect(formatWorkoutDuration(Number.NaN)).toBe("00:00");
  });

  it("WORKOUT_TEMPLATES 全部合法且涵蓋五種建議類型", () => {
    expect(WORKOUT_TEMPLATES.length).toBeGreaterThanOrEqual(5);
    for (const template of WORKOUT_TEMPLATES) {
      expect(template.steps.length).toBeGreaterThan(0);
      expect(template.steps.length).toBeLessThanOrEqual(WORKOUT_MAX_STEPS);
      expect(workoutTotalDurationSec(template)).toBeGreaterThan(0);
      for (const step of template.steps) {
        expect(step.durationSec).toBeGreaterThanOrEqual(WORKOUT_MIN_STEP_SEC);
        expect(step.targetValue).toBeGreaterThanOrEqual(0.4);
        expect(step.targetValue).toBeLessThanOrEqual(1.5);
      }
    }
    const ids = WORKOUT_TEMPLATES.map((template) => template.id);
    expect(ids).toContain("template-recovery");
    expect(ids).toContain("template-endurance");
    expect(ids).toContain("template-tempo");
    expect(ids).toContain("template-threshold");
    expect(ids).toContain("template-vo2max");
  });

  it("R66／R67：跑步課表以閾值配速倍數為目標且不需 FTP", () => {
    expect(RUNNING_WORKOUT_TEMPLATES.length).toBeGreaterThanOrEqual(5);
    for (const template of RUNNING_WORKOUT_TEMPLATES) {
      expect(template.sport).toBe("running");
      expect(template.steps.length).toBeGreaterThan(0);
      for (const step of template.steps) {
        expect(step.targetType).toBe("pace");
        expect(step.targetValue).toBeGreaterThanOrEqual(WORKOUT_PACE_MIN);
        expect(step.targetValue).toBeLessThanOrEqual(WORKOUT_PACE_MAX);
        // 配速對體感很敏感，容差為 ±3%。
        expect(step.targetTolerance).toBe(0.03);
        // 非功率目標 → 不換算瓦數（畫面改顯示配速）。
        expect(resolveWorkoutTargetPowerW(step, 250)).toBeNull();
      }
    }
    const ids = RUNNING_WORKOUT_TEMPLATES.map((template) => template.id);
    expect(ids).toContain("template-run-easy");
    expect(ids).toContain("template-run-long");
    expect(ids).toContain("template-run-tempo");
    expect(ids).toContain("template-run-intervals");
    expect(ids).toContain("template-run-hills");
  });

  it("R67：resolveWorkoutTargetPaceSecPerKm 依閾值配速換算區間", () => {
    const step = createWorkoutStep({
      id: "s1",
      kind: "interval",
      durationSec: 600,
      targetType: "pace",
      targetValue: 1.0,
      targetTolerance: 0.03,
    });
    expect(step).not.toBeNull();
    // 閾值配速 300 秒（5:00/km）→ 1.0 倍 = 291–309 秒。
    const range = resolveWorkoutTargetPaceSecPerKm(step!, 300);
    expect(range).toEqual({ min: 291, max: 309 });

    // 輕鬆跑 1.25 倍 → 較慢（秒數較大）。
    const easy = createWorkoutStep({
      id: "s2",
      kind: "steady",
      durationSec: 1_800,
      targetType: "pace",
      targetValue: 1.25,
      targetTolerance: 0.03,
    });
    const easyRange = resolveWorkoutTargetPaceSecPerKm(easy!, 300);
    expect(easyRange!.min).toBeGreaterThan(range!.min);
    expect(easyRange!.max).toBeGreaterThan(range!.max);

    // 非配速目標或閾值非法 → null。
    const powerStep = createWorkoutStep({
      id: "s3",
      kind: "steady",
      durationSec: 600,
      targetType: "power",
      targetValue: 0.7,
    });
    expect(resolveWorkoutTargetPaceSecPerKm(powerStep!, 300)).toBeNull();
    expect(resolveWorkoutTargetPaceSecPerKm(step!, 0)).toBeNull();
    expect(resolveWorkoutTargetPaceSecPerKm(step!, Number.NaN)).toBeNull();
  });

  it("R67：formatPaceSecPerKm 格式化與非法值", () => {
    expect(formatPaceSecPerKm(300)).toBe("5:00");
    expect(formatPaceSecPerKm(330)).toBe("5:30");
    expect(formatPaceSecPerKm(65)).toBe("1:05");
    expect(formatPaceSecPerKm(3_600)).toBe("60:00");
    expect(formatPaceSecPerKm(0)).toBe("--:--");
    expect(formatPaceSecPerKm(Number.NaN)).toBe("--:--");
    expect(formatPaceSecPerKm(-10)).toBe("--:--");
  });

  it("R69：splitPaceSecPerKm 拆解為分與秒（供語音使用）", () => {
    expect(splitPaceSecPerKm(300)).toEqual({ minutes: 5, seconds: 0 });
    expect(splitPaceSecPerKm(338)).toEqual({ minutes: 5, seconds: 38 });
    expect(splitPaceSecPerKm(65)).toEqual({ minutes: 1, seconds: 5 });
    expect(splitPaceSecPerKm(3_600)).toEqual({ minutes: 60, seconds: 0 });
    expect(splitPaceSecPerKm(0)).toBeNull();
    expect(splitPaceSecPerKm(-10)).toBeNull();
    expect(splitPaceSecPerKm(Number.NaN)).toBeNull();
  });

  it("R67：normalizeThresholdPaceSecPerKm 夾在 2:30–10:00", () => {
    expect(normalizeThresholdPaceSecPerKm(300)).toBe(300);
    expect(normalizeThresholdPaceSecPerKm(100)).toBe(THRESHOLD_PACE_MIN_SEC_PER_KM);
    expect(normalizeThresholdPaceSecPerKm(9_999)).toBe(THRESHOLD_PACE_MAX_SEC_PER_KM);
    expect(normalizeThresholdPaceSecPerKm(undefined)).toBe(
      DEFAULT_THRESHOLD_PACE_SEC_PER_KM,
    );
    expect(normalizeThresholdPaceSecPerKm(0)).toBe(DEFAULT_THRESHOLD_PACE_SEC_PER_KM);
    expect(normalizeThresholdPaceSecPerKm("abc")).toBe(
      DEFAULT_THRESHOLD_PACE_SEC_PER_KM,
    );
  });

  it("R67：normalizeWorkoutTargetValue 對 pace 夾在 0.85–1.4", () => {
    expect(normalizeWorkoutTargetValue("pace", 1.25)).toBe(1.25);
    expect(normalizeWorkoutTargetValue("pace", 0.5)).toBe(WORKOUT_PACE_MIN);
    expect(normalizeWorkoutTargetValue("pace", 2)).toBe(WORKOUT_PACE_MAX);
    expect(normalizeWorkoutTargetValue("pace", Number.NaN)).toBe(1.2);
  });

  it("R66：自行車課表維持功率目標，ALL 為兩組合併", () => {
    for (const template of WORKOUT_TEMPLATES) {
      expect(template.sport).toBe("cycling");
      for (const step of template.steps) {
        expect(step.targetType).toBe("power");
      }
    }
    expect(ALL_WORKOUT_TEMPLATES).toHaveLength(
      WORKOUT_TEMPLATES.length + RUNNING_WORKOUT_TEMPLATES.length,
    );
  });

  it("R66：normalizeWorkoutSport 對未知值回 cycling（向後相容舊資料）", () => {
    expect(normalizeWorkoutSport("running")).toBe("running");
    expect(normalizeWorkoutSport("cycling")).toBe("cycling");
    expect(normalizeWorkoutSport("swimming")).toBe("cycling");
    expect(normalizeWorkoutSport(undefined)).toBe("cycling");
    expect(normalizeWorkoutSport(null)).toBe("cycling");
    expect(normalizeWorkoutSport(42)).toBe("cycling");
  });

  it("R72：resolveWorkoutSportType 將課表運動類型對應到活動類型", () => {
    expect(resolveWorkoutSportType("cycling")).toBe("cycling");
    expect(resolveWorkoutSportType("running")).toBe("running");
  });

  it("R72：自行車課表一律對應 cycling、跑步課表一律對應 running", () => {
    for (const template of WORKOUT_TEMPLATES) {
      expect(resolveWorkoutSportType(template.sport)).toBe("cycling");
    }
    for (const template of RUNNING_WORKOUT_TEMPLATES) {
      expect(resolveWorkoutSportType(template.sport)).toBe("running");
    }
  });

  it("R66：createStructuredWorkout 保留 sport，舊資料預設 cycling", () => {
    const running = createStructuredWorkout({
      id: "w-run",
      name: "Easy Run",
      sport: "running",
      steps: [{ id: "s1", kind: "steady", durationSec: 1_800, targetType: "rpe", targetValue: 3 }],
      createdAtMs: 0,
    });
    expect(running?.sport).toBe("running");

    const legacy = createStructuredWorkout({
      id: "w-legacy",
      name: "Legacy",
      steps: [{ id: "s1", kind: "steady", durationSec: 1_800, targetType: "power", targetValue: 0.7 }],
      createdAtMs: 0,
    });
    expect(legacy?.sport).toBe("cycling");

    // 儲存內容往返後仍保留 sport。
    const roundTrip = normalizeStructuredWorkouts([running]);
    expect(roundTrip[0]?.sport).toBe("running");
  });
});
