import { beforeEach, describe, expect, it, vi } from "vitest";

const { store } = vi.hoisted(() => ({ store: new Map<string, string>() }));

vi.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: vi.fn(async (key: string) => store.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    removeItem: vi.fn(async (key: string) => {
      store.delete(key);
    }),
  },
}));

vi.stubGlobal("__DEV__", false);

// eslint-disable-next-line import/first -- vi.mock／vi.stubGlobal 必須先執行（vitest hoist 規則）
import {
  adjustActiveWorkoutOffset,
  loadActiveWorkout,
  saveActiveWorkout,
  WORKOUT_EXTEND_STEP_SEC,
  WORKOUT_SESSION_STORAGE_KEY,
} from "../lib/workout-session";
// eslint-disable-next-line import/first -- 同上
import { WORKOUT_TEMPLATES } from "../lib/workout-builder";

describe("課表時間軸位移（R89）", () => {
  beforeEach(() => {
    store.clear();
  });

  it("沒有工作階段時 adjust 回 null", async () => {
    expect(await adjustActiveWorkoutOffset(300)).toBeNull();
  });

  it("跳到下一步：offset 增加剩餘秒數並持久化", async () => {
    await saveActiveWorkout(WORKOUT_TEMPLATES[0]);
    const next = await adjustActiveWorkoutOffset(120);
    expect(next).toBe(120);
    const session = await loadActiveWorkout();
    expect(session?.offsetSec).toBe(120);
  });

  it("延長 5 分鐘：offset 減 WORKOUT_EXTEND_STEP_SEC", async () => {
    await saveActiveWorkout(WORKOUT_TEMPLATES[0], 0);
    const next = await adjustActiveWorkoutOffset(-WORKOUT_EXTEND_STEP_SEC);
    expect(next).toBe(-300);
    expect((await loadActiveWorkout())?.offsetSec).toBe(-300);
  });

  it("位移可累加且下限保護", async () => {
    await saveActiveWorkout(WORKOUT_TEMPLATES[0]);
    await adjustActiveWorkoutOffset(100);
    const next = await adjustActiveWorkoutOffset(50);
    expect(next).toBe(150);
    // 不得低於 −24 小時。
    expect(await adjustActiveWorkoutOffset(-100 * 60 * 60)).toBe(
      -24 * 60 * 60,
    );
  });

  it("舊資料沒有 offsetSec 時視為 0", async () => {
    store.set(
      WORKOUT_SESSION_STORAGE_KEY,
      JSON.stringify({
        workout: WORKOUT_TEMPLATES[0],
        startedAtMs: Date.now(),
      }),
    );
    const session = await loadActiveWorkout();
    expect(session?.offsetSec).toBe(0);
  });
});
