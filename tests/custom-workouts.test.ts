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
  deleteCustomWorkout,
  loadCustomWorkouts,
  upsertCustomWorkout,
  CUSTOM_WORKOUTS_STORAGE_KEY,
} from "../lib/custom-workouts";
// eslint-disable-next-line import/first -- 同上
import { WORKOUT_TEMPLATES } from "../lib/workout-builder";

describe("自訂課表儲存（R89）", () => {
  beforeEach(() => {
    store.clear();
  });

  it("沒有資料時回空清單", async () => {
    expect(await loadCustomWorkouts()).toEqual([]);
  });

  it("upsert 新增後可讀回；同 id 再 upsert 為更新", async () => {
    const first = await upsertCustomWorkout({
      ...WORKOUT_TEMPLATES[0],
      id: "custom-a",
      name: "我的課表",
    });
    expect(first.length).toBe(1);
    const list = await loadCustomWorkouts();
    expect(list[0].name).toBe("我的課表");

    const updated = await upsertCustomWorkout({
      ...WORKOUT_TEMPLATES[0],
      id: "custom-a",
      name: "改名後",
    });
    expect(updated.length).toBe(1);
    expect((await loadCustomWorkouts())[0].name).toBe("改名後");
  });

  it("deleteCustomWorkout 移除指定課表", async () => {
    await upsertCustomWorkout({
      ...WORKOUT_TEMPLATES[0],
      id: "custom-a",
      name: "A",
    });
    await upsertCustomWorkout({
      ...WORKOUT_TEMPLATES[0],
      id: "custom-b",
      name: "B",
    });
    const next = await deleteCustomWorkout("custom-a");
    expect(next.map((entry) => entry.id)).toEqual(["custom-b"]);
    expect((await loadCustomWorkouts()).length).toBe(1);
  });

  it("壞資料（非陣列 JSON）安全回空清單", async () => {
    store.set(CUSTOM_WORKOUTS_STORAGE_KEY, "{\"not\":\"array\"}");
    expect(await loadCustomWorkouts()).toEqual([]);
  });
});
