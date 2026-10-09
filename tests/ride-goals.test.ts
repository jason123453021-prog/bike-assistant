import { describe, expect, it, vi } from "vitest";

import type { RideRecord } from "../lib/ride-context";
import {
  calculateAllGoalProgress,
  calculateGoalProgress,
  createRideGoal,
  formatGoalValue,
  goalMetricUnit,
  goalProgressPercent,
  GOAL_PRESETS,
  GOAL_TARGET_LIMITS,
  loadRideGoals,
  normalizeGoalMetric,
  normalizeGoalPeriod,
  normalizeGoalTarget,
  normalizeRideGoals,
  resolveGoalMetricValue,
  resolveGoalPeriodRange,
  RIDE_GOALS_STORAGE_KEY,
  saveRideGoals,
  type RideGoal,
} from "../lib/ride-goals";

const storage = vi.hoisted(() => {
  const store = new Map<string, string>();
  return {
    store,
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      store.set(key, value);
    },
  };
});

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: storage.getItem, setItem: storage.setItem },
}));

// `lib/release-safe-log.ts` 以 React Native 全域 `__DEV__` 決定是否輸出診斷；
// vitest 的 node 環境沒有這個全域，必須先補上（設為 false 等同 release 行為）。
vi.stubGlobal("__DEV__", false);

function makeRecord(overrides: Partial<RideRecord> = {}): RideRecord {
  return {
    id: "ride-1",
    date: new Date(2026, 7, 10, 9, 0).getTime(),
    name: "河濱路線",
    duration: 3_600,
    distance: 20_000,
    avgSpeed: 20,
    maxSpeed: 42,
    totalAscent: 250,
    calories: 900,
    avgPower: 160,
    maxPower: 430,
    powerZones: [1, 2, 3, 4, 5],
    powerHistory: [],
    route: [],
    totalSweatMl: 700,
    refillCount: 1,
    totalPausedSec: 0,
    ...overrides,
  };
}

function makeGoal(overrides: Partial<RideGoal> = {}): RideGoal {
  return {
    id: "goal-1",
    metric: "distance",
    period: "month",
    target: 100,
    createdAtMs: 0,
    ...overrides,
  };
}

describe("本機訓練目標（ride-goals）", () => {
  it("normalizeGoalMetric／normalizeGoalPeriod 收斂非法值", () => {
    expect(normalizeGoalMetric("duration")).toBe("duration");
    expect(normalizeGoalMetric("bogus")).toBe("distance");
    expect(normalizeGoalMetric(undefined)).toBe("distance");
    expect(normalizeGoalPeriod("year")).toBe("year");
    expect(normalizeGoalPeriod("bogus")).toBe("month");
  });

  it("normalizeGoalTarget 夾在該指標的安全範圍", () => {
    expect(normalizeGoalTarget("distance", 250)).toBe(250);
    expect(normalizeGoalTarget("distance", 0)).toBe(GOAL_TARGET_LIMITS.distance.min);
    expect(normalizeGoalTarget("distance", Number.NaN)).toBe(
      GOAL_TARGET_LIMITS.distance.min,
    );
    expect(normalizeGoalTarget("distance", 999_999)).toBe(
      GOAL_TARGET_LIMITS.distance.max,
    );
    expect(normalizeGoalTarget("count", 12)).toBe(12);
  });

  it("createRideGoal 建立合法目標並保留運動類型", () => {
    const goal = createRideGoal({
      id: "g1",
      metric: "elevation",
      period: "year",
      target: 10_000,
      sportType: "cycling",
      createdAtMs: 1_700_000_000_000,
    });
    expect(goal).toEqual({
      id: "g1",
      metric: "elevation",
      period: "year",
      target: 10_000,
      sportType: "cycling",
      createdAtMs: 1_700_000_000_000,
    });
  });

  it("normalizeRideGoals 略過壞資料", () => {
    expect(normalizeRideGoals(null)).toEqual([]);
    expect(normalizeRideGoals("nope")).toEqual([]);
    expect(
      normalizeRideGoals([
        { id: "ok", metric: "count", period: "week", target: 3 },
        { metric: "count" },
        null,
        { id: "", metric: "count" },
      ]),
    ).toEqual([
      {
        id: "ok",
        metric: "count",
        period: "week",
        target: 3,
        sportType: undefined,
        createdAtMs: 0,
      },
    ]);
  });

  it("resolveGoalPeriodRange 以本機時區計算週／月／年", () => {
    const now = new Date(2026, 7, 12, 15, 30); // 2026-08-12 週三
    const week = resolveGoalPeriodRange("week", now);
    expect(new Date(week.startMs).getDay()).toBe(1); // 週一
    expect(new Date(week.startMs).getDate()).toBe(10);
    expect(week.endMs - week.startMs).toBe(7 * 24 * 60 * 60 * 1_000);

    const month = resolveGoalPeriodRange("month", now);
    expect(new Date(month.startMs).getMonth()).toBe(7);
    expect(new Date(month.startMs).getDate()).toBe(1);
    expect(new Date(month.endMs).getMonth()).toBe(8);

    const year = resolveGoalPeriodRange("year", now);
    expect(new Date(year.startMs).getFullYear()).toBe(2026);
    expect(new Date(year.startMs).getMonth()).toBe(0);
    expect(new Date(year.endMs).getFullYear()).toBe(2027);
  });

  it("resolveGoalPeriodRange 對非法日期回 NaN", () => {
    const range = resolveGoalPeriodRange("month", Number.NaN);
    expect(range.startMs).toBeNaN();
    expect(range.endMs).toBeNaN();
  });

  it("resolveGoalMetricValue 依指標換算單位", () => {
    const record = makeRecord({ distance: 20_000, movingTime: 5_400, totalAscent: 250 });
    expect(resolveGoalMetricValue("distance", record)).toBe(20);
    expect(resolveGoalMetricValue("duration", record)).toBeCloseTo(1.5, 6);
    expect(resolveGoalMetricValue("elevation", record)).toBe(250);
    expect(resolveGoalMetricValue("count", record)).toBe(1);
  });

  it("calculateGoalProgress 只累計週期內且符合運動類型的紀錄", () => {
    const now = new Date(2026, 7, 12);
    const goal = makeGoal({ metric: "distance", period: "month", target: 100 });
    const progress = calculateGoalProgress(
      goal,
      [
        makeRecord({ id: "in-month", date: new Date(2026, 7, 5).getTime(), distance: 30_000 }),
        makeRecord({ id: "in-month-2", date: new Date(2026, 7, 11).getTime(), distance: 20_000 }),
        makeRecord({ id: "prev-month", date: new Date(2026, 6, 31).getTime(), distance: 90_000 }),
        makeRecord({ id: "next-month", date: new Date(2026, 8, 1).getTime(), distance: 90_000 }),
      ],
      now,
    );
    expect(progress.current).toBe(50);
    expect(progress.remaining).toBe(50);
    expect(progress.isComplete).toBe(false);
    expect(progress.ratio).toBeCloseTo(0.5, 6);
  });

  it("calculateGoalProgress 支援運動類型篩選", () => {
    const now = new Date(2026, 7, 12);
    const goal = makeGoal({ metric: "count", period: "month", target: 5, sportType: "running" });
    const progress = calculateGoalProgress(
      goal,
      [
        makeRecord({ id: "bike", sportType: "cycling" }),
        makeRecord({ id: "run", sportType: "running" }),
        makeRecord({ id: "run2", sportType: "running" }),
      ],
      now,
    );
    expect(progress.current).toBe(2);
  });

  it("calculateGoalProgress 達成時 remaining 為 0 且 isComplete 為 true", () => {
    const now = new Date(2026, 7, 12);
    const goal = makeGoal({ metric: "distance", period: "month", target: 10 });
    const progress = calculateGoalProgress(
      goal,
      [makeRecord({ date: new Date(2026, 7, 5).getTime(), distance: 50_000 })],
      now,
    );
    expect(progress.isComplete).toBe(true);
    expect(progress.remaining).toBe(0);
    expect(progress.ratio).toBeGreaterThan(1);
  });

  it("calculateAllGoalProgress 把已達成的排在最後", () => {
    const now = new Date(2026, 7, 12);
    const records = [
      makeRecord({ date: new Date(2026, 7, 5).getTime(), distance: 50_000 }),
    ];
    const progress = calculateAllGoalProgress(
      [
        makeGoal({ id: "done", target: 10 }),
        makeGoal({ id: "pending", target: 1_000 }),
      ],
      records,
      now,
    );
    expect(progress.map((entry) => entry.goal.id)).toEqual(["pending", "done"]);
  });

  it("goalProgressPercent 夾在 0–100", () => {
    const now = new Date(2026, 7, 12);
    const goal = makeGoal({ target: 100 });
    const half = calculateGoalProgress(
      goal,
      [makeRecord({ date: new Date(2026, 7, 5).getTime(), distance: 50_000 })],
      now,
    );
    expect(goalProgressPercent(half)).toBe(50);
    const over = calculateGoalProgress(
      goal,
      [makeRecord({ date: new Date(2026, 7, 5).getTime(), distance: 500_000 })],
      now,
    );
    expect(goalProgressPercent(over)).toBe(100);
  });

  it("formatGoalValue 與 goalMetricUnit 產生單位文字", () => {
    expect(goalMetricUnit("distance")).toBe("km");
    expect(goalMetricUnit("duration")).toBe("h");
    expect(goalMetricUnit("elevation")).toBe("m");
    expect(goalMetricUnit("count")).toBe("");
    expect(formatGoalValue("distance", 123.4)).toBe("123 km");
    expect(formatGoalValue("duration", 12.34)).toBe("12.3 h");
    expect(formatGoalValue("count", 7.6)).toBe("8");
    expect(formatGoalValue("distance", Number.NaN)).toBe("0 km");
  });

  it("GOAL_PRESETS 全部落在合法範圍內", () => {
    expect(GOAL_PRESETS.length).toBeGreaterThan(0);
    for (const preset of GOAL_PRESETS) {
      const limits = GOAL_TARGET_LIMITS[preset.metric];
      expect(preset.target).toBeGreaterThanOrEqual(limits.min);
      expect(preset.target).toBeLessThanOrEqual(limits.max);
    }
  });

  it("loadRideGoals／saveRideGoals 走本機儲存並可往返", async () => {
    storage.store.clear();
    expect(await loadRideGoals()).toEqual([]);

    const goals = [makeGoal({ id: "persisted", target: 250 })];
    await saveRideGoals(goals);
    expect(storage.store.has(RIDE_GOALS_STORAGE_KEY)).toBe(true);
    expect(await loadRideGoals()).toEqual(goals);
  });

  it("loadRideGoals 對壞資料回空清單", async () => {
    storage.store.set(RIDE_GOALS_STORAGE_KEY, "{not json");
    expect(await loadRideGoals()).toEqual([]);
    storage.store.set(RIDE_GOALS_STORAGE_KEY, JSON.stringify({ nope: true }));
    expect(await loadRideGoals()).toEqual([]);
  });
});
