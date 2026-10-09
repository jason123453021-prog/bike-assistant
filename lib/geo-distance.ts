/**
 * 球面距離計算的共用防護（R41）。
 *
 * Haversine 公式最後一步是 `Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))`。
 * 浮點運算下 `a` 可能因捨入而略大於 1（例如對蹠點或極端座標），此時
 * `Math.sqrt(1 - a)` 會得到 `NaN`，整個距離變成 `NaN` 並污染距離、坡度、
 * 功率與分段統計。本模組提供單一夾制函式，讓所有 Haversine 實作共用同一
 * 套邊界處理。
 */

/** 把 Haversine 中間項夾在 [0, 1]，避免浮點誤差造成 `Math.sqrt` 得到 `NaN`。 */
export function clampHaversineTerm(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}
