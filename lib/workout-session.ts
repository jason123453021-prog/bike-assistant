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
import { reportRecoverableIssue } from "./release-safe-log";
import {
  normalizeStructuredWorkouts,
  type StructuredWorkout,
} from "./workout-builder";

/** 課表工作階段的儲存鍵。 */
export const WORKOUT_SESSION_STORAGE_KEY = "@bike_active_workout";

export interface ActiveWorkoutSession {
  /** 選定的課表。 */
  workout: StructuredWorkout;
  /** 選定時間（ms）。 */
  startedAtMs: number;
  /**
   * R89：課表時間軸位移（秒）。
   * 「跳到下一步」＝ `+remainingInStepSec`；「延長 5 分鐘」＝ `−300`。
   * 進度計算以 `elapsed + offsetSec` 為準；舊資料沒有此欄位時視為 0。
   */
  offsetSec: number;
}

/** R89：「延長目前步驟」的固定秒數。 */
export const WORKOUT_EXTEND_STEP_SEC = 300;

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
    const offsetSec = Number(record.offsetSec);
    return {
      workout: workouts[0],
      startedAtMs: Number.isFinite(startedAtMs) ? startedAtMs : Date.now(),
      offsetSec: Number.isFinite(offsetSec) ? Math.round(offsetSec) : 0,
    };
  } catch (error) {
    reportRecoverableIssue("[WorkoutSession] 讀取課表工作階段失敗", error);
    return null;
  }
}

/** 儲存選定的課表（覆寫既有值）。 */
export async function saveActiveWorkout(
  workout: StructuredWorkout,
  offsetSec: number = 0,
): Promise<void> {
  try {
    const payload: ActiveWorkoutSession = {
      workout,
      startedAtMs: Date.now(),
      offsetSec: Number.isFinite(offsetSec) ? Math.round(offsetSec) : 0,
    };
    await AsyncStorage.setItem(
      WORKOUT_SESSION_STORAGE_KEY,
      JSON.stringify(payload),
    );
  } catch (error) {
    reportRecoverableIssue("[WorkoutSession] 儲存課表工作階段失敗", error);
  }
}

/**
 * R89：調整課表時間軸位移（「跳到下一步」＝正數、「延長」＝負數）。
 *
 * 讀取現有工作階段 → 套用位移 → 寫回；回傳新的 offsetSec。
 * 沒有工作階段或寫入失敗時回 `null`（呼叫端不更新畫面）。
 */
export async function adjustActiveWorkoutOffset(
  deltaSec: number,
): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(WORKOUT_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const record = parsed as Record<string, unknown>;
    const workouts = normalizeStructuredWorkouts([record.workout]);
    if (workouts.length === 0) return null;
    const currentOffset = Number(record.offsetSec);
    const baseOffset = Number.isFinite(currentOffset) ? Math.round(currentOffset) : 0;
    const delta = Number.isFinite(deltaSec) ? Math.round(deltaSec) : 0;
    const nextOffset = Math.max(-24 * 60 * 60, baseOffset + delta);
    const startedAtMs = Number(record.startedAtMs);
    const payload: ActiveWorkoutSession = {
      workout: workouts[0],
      startedAtMs: Number.isFinite(startedAtMs) ? startedAtMs : Date.now(),
      offsetSec: nextOffset,
    };
    await AsyncStorage.setItem(
      WORKOUT_SESSION_STORAGE_KEY,
      JSON.stringify(payload),
    );
    return nextOffset;
  } catch (error) {
    reportRecoverableIssue("[WorkoutSession] 調整課表時間軸失敗", error);
    return null;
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
