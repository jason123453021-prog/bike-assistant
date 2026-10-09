/**
 * 補給／補水進度條的推送節流（R22）
 *
 * 儀表上的兩條進度條由 `Animated.Value` 驅動（`app/(tabs)/map.tsx` 的
 * `calorieAnim`／`waterAnim`）。先前版本在**每一個 GPS 取樣**（預設 3 秒）都
 * 啟動一次 `Animated.timing(..., { useNativeDriver: false })`：JS thread 必須為
 * 每一條進度條跑滿 500 ms × 60 fps 的插值與 `Animated.View` 重繪，等於每 3 秒
 * 就製造一次主執行緒尖峰（R21 已先改為 `setValue`）。
 *
 * 但 `setValue()` 仍會讓 `Animated.View`（`useNativeDriver: false`）重算樣式並
 * 重繪一次；而 30 分鐘的智慧倒數每秒只前進 0.055%，每個取樣都推送一次純屬浪費。
 * 因此這裡把推送值量化成固定格數：只有跨過一格才真的寫入動畫值。
 *
 * 抽成純函式模組，讓畫面與測試共用同一套格數定義，也讓「為什麼這次不更新」在
 * 單元測試中可被驗證。
 */

/** 進度條推送的量化格數（200 格 ＝ 每格 0.5%）。 */
export const SUPPLY_PROGRESS_STEPS = 200;

/** 把進度值夾在 0～1；非有限數值一律視為 0（尚未取得資料）。 */
export function clampSupplyProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/** 把進度值量化到 {@link SUPPLY_PROGRESS_STEPS} 格（避免浮點尾差，先四捨五入再除）。 */
export function quantizeSupplyProgress(value: number): number {
  return (
    Math.round(clampSupplyProgress(value) * SUPPLY_PROGRESS_STEPS) /
    SUPPLY_PROGRESS_STEPS
  );
}

/**
 * 決定是否要把新的進度推送到進度條。
 *
 * 回傳 `null` 代表「量化後與上次相同」→ 呼叫端**不得**再呼叫 `setValue()`，
 * 否則每次 GPS 取樣都會多做一次無意義的 `Animated.View` 重繪。
 * 回傳數值時，呼叫端必須同時把它寫回 `lastValue` 的 ref，維持守衛與實際值同步
 * （否則進度條會卡在舊值）。
 */
export function resolveSupplyProgressUpdate(
  lastValue: number,
  nextValue: number,
): number | null {
  const quantized = quantizeSupplyProgress(nextValue);
  if (quantized === quantizeSupplyProgress(lastValue)) return null;
  return quantized;
}
