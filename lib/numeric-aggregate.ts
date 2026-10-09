/**
 * 數值聚合的單次迴圈實作（R41）。
 *
 * 為什麼不用 `Math.max(...values)`／`Math.min(...values)`：
 * JS 引擎對函式參數個數有上限（V8 約 6.5 萬），而本專案的陣列長度沒有上限——
 * 長騎乘的軌跡海拔、外部匯入的 GPX 座標、功率序列都可能超過。一旦超出就會拋
 * `RangeError: Maximum call stack size exceeded`，讓整筆紀錄正規化、GPX 匯出或
 * 分享卡產生直接失敗（R38 已在 `ride-record-normalizer.ts` 修過一處，本模組把
 * 其餘同類寫法一次收斂）。
 *
 * 語意刻意與 `Math.max`／`Math.min` 對齊但更安全：
 * - 空陣列或全部非有限值時回傳 `undefined`（而不是 `-Infinity`／`Infinity`），
 *   讓呼叫端必須顯式決定回退值，避免 `Infinity` 悄悄流進統計。
 * - `NaN`／`Infinity` 一律略過，不讓單一壞樣本污染整個聚合結果。
 */

/** 最大值；空陣列或全部非有限值時回傳 `undefined`。 */
export function maxOf(values: readonly number[]): number | undefined {
  let result: number | undefined;
  for (const value of values) {
    if (!Number.isFinite(value)) continue;
    if (result === undefined || value > result) result = value;
  }
  return result;
}

/** 最小值；空陣列或全部非有限值時回傳 `undefined`。 */
export function minOf(values: readonly number[]): number | undefined {
  let result: number | undefined;
  for (const value of values) {
    if (!Number.isFinite(value)) continue;
    if (result === undefined || value < result) result = value;
  }
  return result;
}

/** 需要固定回退值時使用；空陣列或全部非有限值時回傳 `fallback`。 */
export function maxOfOr(values: readonly number[], fallback: number): number {
  return maxOf(values) ?? fallback;
}

/** 需要固定回退值時使用；空陣列或全部非有限值時回傳 `fallback`。 */
export function minOfOr(values: readonly number[], fallback: number): number {
  return minOf(values) ?? fallback;
}
