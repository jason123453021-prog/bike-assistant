export type RideLocationTrackingMode = "full" | "idle_monitor";

export interface IdleAutoPauseConfig {
  enabled: boolean;
  idleTimeoutSeconds: number;
}

/**
 * 低功耗監測的取樣間隔。
 *
 * Android 的定位請求同時受「時間」與「位移」兩個條件限制，間隔過長會讓使用者已經重新
 * 騎乘時仍停留在「已暫停」畫面；15 秒可在省電與恢復即時性之間取得平衡，恢復後立即
 * 回到完整紀錄模式。
 */
export const IDLE_MONITOR_SAMPLE_INTERVAL_MS = 15_000;
/** 低功耗監測的位移門檻（公尺）；達標即視為重新移動。 */
export const IDLE_MONITOR_DISTANCE_INTERVAL_M = 18;

/**
 * 按下開始後等待第一筆定位的寬限期。此時完全沒有定位樣本屬正常現象（首次定位、權限
 * 對話框、衛星尚未鎖定），若仍以靜止時間自動暫停，騎乘會一開始就卡在暫停狀態。
 */
export const RIDE_START_GPS_GRACE_SEC = 30;

export interface MissingSampleAutoPauseInput {
  /** 目前騎乘是否為進行中（非暫停、非結束）。 */
  rideActive: boolean;
  /** 該運動類型是否啟用自動暫停。 */
  autoPauseEnabled: boolean;
  autoPauseMode: "automatic" | "suggest";
  nowMs: number;
  /** 最後一次「前景定位回呼」的時間；不論軌跡品質檢核是否通過都應更新。 */
  lastSampleAtMs: number;
  rideStartedAtMs: number;
  /** 本次騎乘是否已收到任何前景定位回呼。 */
  receivedSampleSinceRideStart: boolean;
  stillForSeconds: number;
}

/**
 * 完全沒有定位樣本時的保守自動暫停。
 *
 * 與 {@link shouldEnterIdleMonitor} 不同，這裡處理的是「連一筆定位回呼都沒有」的情況：
 * 只有在開始騎乘後的定位寬限期過後（或已收過樣本卻又中斷）才允許自動暫停，避免首次
 * 定位尚未完成就被判定為靜止。建議模式（登山）永不自動暫停。
 */
export function shouldAutoPauseOnMissingSamples(
  input: MissingSampleAutoPauseInput,
): boolean {
  if (
    !input.rideActive ||
    !input.autoPauseEnabled ||
    input.autoPauseMode !== "automatic"
  ) {
    return false;
  }
  if (
    !input.receivedSampleSinceRideStart &&
    input.nowMs - input.rideStartedAtMs < RIDE_START_GPS_GRACE_SEC * 1_000
  ) {
    return false;
  }
  return (
    input.nowMs - input.lastSampleAtMs >= Math.max(1, input.stillForSeconds) * 1_000
  );
}

/** 靜止已進入暫停狀態且超過門檻時，改為低功耗移動監測。 */
export function shouldEnterIdleMonitor(
  config: IdleAutoPauseConfig,
  isRidePaused: boolean,
  pausedAtMs: number | null,
  nowMs: number,
): boolean {
  return config.enabled
    && isRidePaused
    && pausedAtMs !== null
    && nowMs - pausedAtMs >= config.idleTimeoutSeconds * 1000;
}

/** 低功耗模式以速度或實際位移任一條件確認已重新騎乘。 */
export function shouldResumeFromIdleMonitor(speedKmh: number, movementMeters: number): boolean {
  return speedKmh >= 3 || movementMeters >= 18;
}
