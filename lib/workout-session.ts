/**
 * 課表執行工作階段（Workout Session，R60）
 *
 * 純邏輯 ＋ AsyncStorage 持久化：記錄「本次騎乘要執行哪個課表」。
 * `app/workouts.tsx` 選定後寫入，`app/(tabs)/map.tsx` 騎乘中讀取並顯示進度。
 *
 * 依 `.clinerules` §3.1：顯式型別、不使用 `any`。
 * 依 §3.2：I/O 一律 async/await；讀取失敗只回報，不讓呼叫端崩潰。
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { reportRecoverableIssue } from "@/lib/release-safe-log";
import {
  normalizeStructuredWorkouts,
  type StructuredWorkout,
} from "@/lib/workout-builder";

/** 課表工作階段的儲存鍵。 */
export const WORKOUT_SESSION_STORAGE_KEY = "@bike_active_workout";

export interface ActiveWorkoutSession {
  /** 選定的課表。 */
  workout: StructuredWorkout;
  /** 選定時間（ms）。 */
  startedAtMs: number;
}

/**
 * 讀取目前選定的課表。
 *
 * 資料不存在、格式錯誤或課表無有效步驟時一律回 `null`（不拋錯），
 * 讓呼叫端可安全地「沒有課表就照常自由騎乘」。
 */
export async function loadActiveWorkout(): Promise<ActiveWorkoutSession | null> {
  try {
    const raw = await AsyncStorage.getItem(WORKOUT_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const record = parsed as Record<string, unknown>;
    const workouts = normalizeStructuredWorkouts([record.workout]);
    if (workouts.length === 0) return null;
    const startedAtMs = Number(record.startedAtMs);
    return {
      workout: workouts[0],
      startedAtMs: Number.isFinite(startedAtMs) ? startedAtMs : Date.now(),
    };
  } catch (error) {
    reportRecoverableIssue("[WorkoutSession] 讀取課表工作階段失敗", error);
    return null;
  }
}

/** 儲存選定的課表（覆寫既有值）。 */
export async function saveActiveWorkout(
  workout: StructuredWorkout,
): Promise<void> {
  try {
    const payload: ActiveWorkoutSession = {
      workout,
      startedAtMs: Date.now(),
    };
    await AsyncStorage.setItem(
      WORKOUT_SESSION_STORAGE_KEY,
      JSON.stringify(payload),
    );
  } catch (error) {
    reportRecoverableIssue("[WorkoutSession] 儲存課表工作階段失敗", error);
  }
}

/** 清除選定的課表（騎乘結束或使用者取消時）。 */
export async function clearActiveWorkout(): Promise<void> {
  try {
    await AsyncStorage.removeItem(WORKOUT_SESSION_STORAGE_KEY);
  } catch (error) {
    reportRecoverableIssue("[WorkoutSession] 清除課表工作階段失敗", error);
  }
}
