export function canStartTouchGuardHold(input: {
  isLocked: boolean;
  isRideActive: boolean;
  activeTouchCount: number;
  pointerIdentifier: number | null;
}): boolean {
  return (
    input.isLocked &&
    input.isRideActive &&
    input.activeTouchCount > 0 &&
    Number.isFinite(input.pointerIdentifier)
  );
}

/**
 * React Native 觸控事件中可供解析的觸控點欄位。
 *
 * 舊架構的 `NativeTouchEvent` 同時帶 `touches` 與 `changedTouches`；新架構 Pressable 的
 * `onPressIn` / `onLongPress` 事件在部分平台只帶 `changedTouches`，甚至兩者皆缺。
 */
export interface TouchGuardPressEventLike {
  touches?: readonly unknown[] | null;
  changedTouches?: readonly unknown[] | null;
}

/** 讀取事件實際回報的觸控點數量；事件未提供任何觸控資訊時回傳 `null`。 */
function reportedTouchCount(event: TouchGuardPressEventLike): number | null {
  const touchesCount = Array.isArray(event.touches) ? event.touches.length : null;
  const changedTouchesCount = Array.isArray(event.changedTouches)
    ? event.changedTouches.length
    : null;
  if (touchesCount === null && changedTouchesCount === null) return null;
  return Math.max(touchesCount ?? 0, changedTouchesCount ?? 0);
}

/**
 * 解析 `onPressIn` 事件的同時觸控點數量，作為防誤觸長按的起點判定。
 *
 * `onPressIn` 本身即代表一次真實按下，因此當事件缺少觸控點資訊（或回報 0，例如部分平台
 * 在 grant 事件中給空陣列）時一律以 1 個觸控點計。若直接以 `touches?.length ?? 0` 判定，
 * 長按進度會永遠無法開始，防誤觸鎖將再也解不開；真正的多指誤觸仍會回報大於 1 而被拒絕。
 */
export function resolveTouchGuardTouchCount(
  event: TouchGuardPressEventLike,
): number {
  return Math.max(1, reportedTouchCount(event) ?? 1);
}

/**
 * 原生長按事件是否可視為「單指長按完成」的證據。
 *
 * Pressability 必須等滿 `delayLongPress`（本 App 等於 `settings.touchGuardUnlockHoldMs`）
 * 才會送出 `onLongPress`，因此事件本身足以證明按住時間足夠；只有在事件明確回報多指
 * （≥2 個觸控點）時才拒絕，避免多指誤觸解鎖，同時避免長按解鎖完全失效。
 */
export function isSingleTouchLongPressEvent(
  event: TouchGuardPressEventLike,
): boolean {
  return (reportedTouchCount(event) ?? 1) <= 1;
}

/**
 * 長按完成判定的容許誤差。
 *
 * React Native 的 `onLongPress` 由原生計時器觸發，而按住時間是由 JS 的 `Date.now()`
 * 量測；兩者不同源，長按事件可能比量測到的毫秒數早數十毫秒送達。若要求嚴格大於等於
 * 門檻，長按解鎖會隨機失效（尤其在主執行緒繁忙時），因此保留少量容差。
 */
export const TOUCH_GUARD_HOLD_COMPLETION_TOLERANCE_MS = 120;

/** 只有同一個有效觸控指標持續按住完整時間，才可解除騎乘防誤觸。 */
export function hasCompletedTouchGuardHold(input: {
  pointerActive: boolean;
  pointerIdentifier: number | null;
  startedAtMs: number | null;
  nowMs: number;
  requiredHoldMs: number;
  /** 允許原生長按事件早於量測時間的容差；預設 {@link TOUCH_GUARD_HOLD_COMPLETION_TOLERANCE_MS}。 */
  toleranceMs?: number;
}): boolean {
  const toleranceMs = Math.max(
    0,
    input.toleranceMs ?? TOUCH_GUARD_HOLD_COMPLETION_TOLERANCE_MS,
  );
  return (
    input.pointerActive &&
    Number.isFinite(input.pointerIdentifier) &&
    input.startedAtMs !== null &&
    Number.isFinite(input.nowMs) &&
    input.nowMs - input.startedAtMs >= Math.max(0, input.requiredHoldMs - toleranceMs)
  );
}

/**
 * R114→R117：降雨時是否應自動上鎖防誤觸。
 *
 * 雨水落在螢幕上會產生幽靈觸控（誤觸地圖平移／控制按鈕）；騎乘中偵測到降水就
 * 自動上鎖一次。**不要求使用者已啟用「防誤觸」設定**（R117 修正）：降雨防誤觸是
 * 保護機制而非偏好，先前要求設定開啟使得關閉該設定的使用者在雨中仍然誤觸。
 *
 * 不自動解鎖——解鎖一律由使用者長按完成；雨停後重置由呼叫端管理（同一場雨只鎖
 * 一次，避免使用者解鎖後又被鎖回）。
 */
export function shouldAutoLockTouchGuardForRain(input: {
  isRideActive: boolean;
  currentlyLocked: boolean;
  isRainy: boolean;
}): boolean {
  return input.isRideActive && !input.currentlyLocked && input.isRainy;
}
