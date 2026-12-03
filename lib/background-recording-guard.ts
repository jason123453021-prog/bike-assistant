/**
 * R117：背景持續記錄的電池最佳化引導（純邏輯，可單獨單元測試）。
 *
 * 背景：使用者要求「像 Strava 一樣永遠可以後台記錄」。Android 的電池最佳化
 * （Doze／App Standby 與各 OEM 的省電策略）會殺掉前景定位服務，是實機上背景
 * 記錄中斷最常見的原因；Strava 等 App 都會在開始記錄前引導使用者把 App 設為
 * 「不受限制」。本模組只負責「該不該提示」的判定與旗標讀寫，實際開啟系統設定
 * 由呼叫端以 expo-intent-launcher 完成。
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

import { reportRecoverableIssue } from "./release-safe-log";

/** 記錄「已提示過電池最佳化設定的 App 版本」；空字串代表從未提示。 */
const BATTERY_OPTIMIZATION_PROMPT_KEY = "@bike_battery_opt_prompt_version";

/**
 * 是否應該提示電池最佳化設定。
 *
 * - 非 Android 一律不提示（iOS 沒有對等的可引導設定）。
 * - 同一個 App 版本只提示一次（避免每次開始騎乘都跳）。
 * - 版本號為空或相同都不提示。
 */
export function shouldPromptBatteryOptimization(input: {
  platform: string;
  lastPromptedVersion: string | null;
  currentVersion: string;
}): boolean {
  if (input.platform !== "android") return false;
  if (!input.currentVersion) return false;
  return input.lastPromptedVersion !== input.currentVersion;
}

/** 讀取已提示過的 App 版本；讀取失敗回 null（＝從未提示）。 */
export async function loadBatteryOptimizationPromptVersion(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(BATTERY_OPTIMIZATION_PROMPT_KEY);
  } catch (error) {
    reportRecoverableIssue(
      "[BackgroundGuard] 讀取電池最佳化提示旗標失敗",
      error,
    );
    return null;
  }
}

/** 記錄已提示過的 App 版本；寫入失敗只回報，不影響騎乘。 */
export async function saveBatteryOptimizationPromptVersion(
  version: string,
): Promise<void> {
  try {
    await AsyncStorage.setItem(BATTERY_OPTIMIZATION_PROMPT_KEY, version);
  } catch (error) {
    reportRecoverableIssue(
      "[BackgroundGuard] 儲存電池最佳化提示旗標失敗",
      error,
    );
  }
}