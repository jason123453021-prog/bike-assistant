/**
 * 自訂課表儲存（R89）
 *
 * 使用者自建課表的 AsyncStorage CRUD；資料層完全重用
 * `lib/workout-builder.ts` 的 `normalizeStructuredWorkouts`（正規化、
 * 步數上限、時長夾制），本模組只負責持久化與清單管理。
 *
 * 依 `.clinerules` §3.2：I/O 一律 async/await；失敗只回報，不讓呼叫端崩潰。
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { reportRecoverableIssue } from "./release-safe-log";
import {
  normalizeStructuredWorkouts,
  type StructuredWorkout,
} from "./workout-builder";

export const CUSTOM_WORKOUTS_STORAGE_KEY = "@bike_custom_workouts";
/** 自訂課表數量上限。 */
export const CUSTOM_WORKOUT_MAX_COUNT = 20;

/** 讀取自訂課表；解析失敗回空清單並回報。 */
export async function loadCustomWorkouts(): Promise<StructuredWorkout[]> {
  try {
    const raw = await AsyncStorage.getItem(CUSTOM_WORKOUTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return normalizeStructuredWorkouts(parsed);
  } catch (error) {
    reportRecoverableIssue("[CustomWorkouts] 讀取自訂課表失敗", error);
    return [];
  }
}

/** 寫入整份清單（內部用）；失敗只回報。 */
async function saveCustomWorkoutsList(
  workouts: readonly StructuredWorkout[],
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      CUSTOM_WORKOUTS_STORAGE_KEY,
      JSON.stringify(workouts.slice(0, CUSTOM_WORKOUT_MAX_COUNT)),
    );
  } catch (error) {
    reportRecoverableIssue("[CustomWorkouts] 儲存自訂課表失敗", error);
  }
}

/**
 * 新增或更新自訂課表（以 `id` 為鍵；同名不覆寫、同 id 視為更新）。
 * 回傳更新後的完整清單。
 */
export async function upsertCustomWorkout(
  workout: StructuredWorkout,
): Promise<StructuredWorkout[]> {
  const list = await loadCustomWorkouts();
  const index = list.findIndex((entry) => entry.id === workout.id);
  const next =
    index >= 0
      ? list.map((entry, entryIndex) => (entryIndex === index ? workout : entry))
      : [workout, ...list].slice(0, CUSTOM_WORKOUT_MAX_COUNT);
  await saveCustomWorkoutsList(next);
  return next;
}

/** 刪除自訂課表；回傳更新後的完整清單。 */
export async function deleteCustomWorkout(
  workoutId: string,
): Promise<StructuredWorkout[]> {
  const list = await loadCustomWorkouts();
  const next = list.filter((entry) => entry.id !== workoutId);
  await saveCustomWorkoutsList(next);
  return next;
}
