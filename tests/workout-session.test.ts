import { beforeEach, describe, expect, it, vi } from "vitest";

// `vi.mock` 會被 hoist 到檔案頂部，因此共用狀態必須以 `vi.hoisted` 建立。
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

// `lib/release-safe-log.ts` 以 React Native 全域 `__DEV__` 決定是否輸出診斷；
// vitest 的 node 環境沒有這個全域，必須先補上（設為 false 等同 release 行為）。
vi.stubGlobal("__DEV__", false);

// eslint-disable-next-line import/first -- vi.mock／vi.stubGlobal 必須先執行（vitest hoist 規則）
import {
  clearActiveWorkout,
  loadActiveWorkout,
  saveActiveWorkout,
  WORKOUT_SESSION_STORAGE_KEY,
} from "../lib/workout-session";
// eslint-disable-next-line import/first -- 同上
import { WORKOUT_TEMPLATES } from "../lib/workout-builder";

describe("課表工作階段持久化（R60）", () => {
  beforeEach(() => {
    store.clear();
  });

  it("沒有資料時回 null", async () => {
    expect(await loadActiveWorkout()).toBeNull();
  });

  it("儲存後可讀回同一個課表", async () => {
    const workout = WORKOUT_TEMPLATES[0];
    await saveActiveWorkout(workout);
    const session = await loadActiveWorkout();
    expect(session).not.toBeNull();
    expect(session?.workout.id).toBe(workout.id);
    expect(session?.workout.steps.length).toBe(workout.steps.length);
  });

  it("清除後回 null", async () => {
    await saveActiveWorkout(WORKOUT_TEMPLATES[0]);
    await clearActiveWorkout();
    expect(await loadActiveWorkout()).toBeNull();
  });

  it("壞資料（非 JSON）回 null 且不拋錯", async () => {
    store.set(WORKOUT_SESSION_STORAGE_KEY, "{not json");
    expect(await loadActiveWorkout()).toBeNull();
  });

  it("壞資料（缺 workout）回 null", async () => {
    store.set(WORKOUT_SESSION_STORAGE_KEY, JSON.stringify({ startedAtMs: 1 }));
    expect(await loadActiveWorkout()).toBeNull();
  });

  it("課表無有效步驟時回 null", async () => {
    store.set(
      WORKOUT_SESSION_STORAGE_KEY,
      JSON.stringify({
        workout: { id: "x", name: "x", steps: [] },
        startedAtMs: 1,
      }),
    );
    expect(await loadActiveWorkout()).toBeNull();
  });

  it("startedAtMs 無效時以目前時間補上", async () => {
    const workout = WORKOUT_TEMPLATES[0];
    store.set(
      WORKOUT_SESSION_STORAGE_KEY,
      JSON.stringify({ workout, startedAtMs: "bad" }),
    );
    const session = await loadActiveWorkout();
    expect(session).not.toBeNull();
    expect(Number.isFinite(session?.startedAtMs)).toBe(true);
  });

  it("儲存會覆寫既有值（同一時間只有一個課表）", async () => {
    await saveActiveWorkout(WORKOUT_TEMPLATES[0]);
    await saveActiveWorkout(WORKOUT_TEMPLATES[1]);
    const session = await loadActiveWorkout();
    expect(session?.workout.id).toBe(WORKOUT_TEMPLATES[1].id);
  });
});
