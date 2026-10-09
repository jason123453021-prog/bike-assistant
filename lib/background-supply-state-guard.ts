/**
 * 背景 TaskManager 與前景 UI 都會更新同一份 AsyncStorage 騎乘快照。
 * 當使用者已在前景確認補給時，較早開始處理的背景批次不得以舊的
 * `reminderSent: true` 與舊的本輪門檻／累計流失量寫回覆蓋確認結果。
 *
 * 門檻制（R25）：前景確認時會把該類別的本輪累計流失量歸零，並以當時的
 * 天氣與個人檔案重鎖本輪門檻，因此「本輪」欄位一律由最新已持久化的快照勝出，
 * 否則下一輪會沿用舊門檻，甚至一回到前景就立刻判定「已達標」。
 *
 * R26 追加：本輪強度樣本累加器（`smartRoundEffortAccumulator`）同樣屬於「本輪」欄位，
 * 確認補給時會歸零並開始新的取樣視窗，因此也必須由最新快照勝出。
 */
import type { RoundEffortAccumulator } from "@/lib/supply-round-effort";

export interface BackgroundSupplyStateGuard {
  supplyReminderMutationVersion?: number;
  calorieReminderSent: boolean;
  waterReminderSent: boolean;
  /** 本輪能量倒數長度（秒）。 */
  smartCalorieCountdownDurationSec?: number;
  /** 本輪水分倒數長度（秒）。 */
  smartWaterCountdownDurationSec?: number;
  /** 本輪能量到期絕對時間（ms）。 */
  smartCalorieCountdownDueAtMs?: number;
  /** 本輪水分到期絕對時間（ms）。 */
  smartWaterCountdownDueAtMs?: number;
  /** 本輪起算的碼錶秒數；確認後必須與倒數一起保留。 */
  smartCalorieRoundStartedElapsedSec?: number;
  smartWaterRoundStartedElapsedSec?: number;
  /** 本輪累計流失量（kcal／mL）；僅供顯示，確認後歸零，舊批次不得寫回。 */
  smartCalorieLossKcal?: number;
  smartWaterLossMl?: number;
  /** 本輪騎乘強度樣本累加（回顧式門檻重算用）；確認後歸零，舊批次不得寫回。 */
  smartRoundEffortAccumulator?: RoundEffortAccumulator;
  calories: number;
  sweatLossMl: number;
  intervalLastEnergyTimeSec: number;
  intervalLastEnergyDistanceKm: number;
  intervalLastWaterTimeSec: number;
  intervalLastWaterDistanceKm: number;
  intervalEnergyTimeReminderSent: boolean;
  intervalEnergyDistanceReminderSent: boolean;
  intervalWaterTimeReminderSent: boolean;
  intervalWaterDistanceReminderSent: boolean;
}

export function getSupplyReminderMutationVersion(state: Pick<BackgroundSupplyStateGuard, "supplyReminderMutationVersion">): number {
  const value = Number(state.supplyReminderMutationVersion);
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

/**
 * 若背景批次開始後前景已完成補給，將前景最新的補給相關欄位合併回批次快照。
 * 軌跡、距離與其他騎乘統計仍保留背景批次的最新結果。
 */
export function preserveLatestSupplyReminderMutation<T extends BackgroundSupplyStateGuard>(
  backgroundBatchState: T,
  latestPersistedState: T,
  backgroundBatchStartedAtVersion: number,
): T {
  if (getSupplyReminderMutationVersion(latestPersistedState) <= backgroundBatchStartedAtVersion) {
    return backgroundBatchState;
  }

  return {
    ...backgroundBatchState,
    supplyReminderMutationVersion: getSupplyReminderMutationVersion(latestPersistedState),
    calorieReminderSent: latestPersistedState.calorieReminderSent,
    waterReminderSent: latestPersistedState.waterReminderSent,
    smartCalorieCountdownDurationSec:
      latestPersistedState.smartCalorieCountdownDurationSec,
    smartWaterCountdownDurationSec:
      latestPersistedState.smartWaterCountdownDurationSec,
    smartCalorieCountdownDueAtMs:
      latestPersistedState.smartCalorieCountdownDueAtMs,
    smartWaterCountdownDueAtMs:
      latestPersistedState.smartWaterCountdownDueAtMs,
    smartCalorieRoundStartedElapsedSec:
      latestPersistedState.smartCalorieRoundStartedElapsedSec,
    smartWaterRoundStartedElapsedSec:
      latestPersistedState.smartWaterRoundStartedElapsedSec,
    smartCalorieLossKcal: latestPersistedState.smartCalorieLossKcal,
    smartWaterLossMl: latestPersistedState.smartWaterLossMl,
    smartRoundEffortAccumulator:
      latestPersistedState.smartRoundEffortAccumulator,
    calories: latestPersistedState.calories,
    sweatLossMl: latestPersistedState.sweatLossMl,
    intervalLastEnergyTimeSec: latestPersistedState.intervalLastEnergyTimeSec,
    intervalLastEnergyDistanceKm: latestPersistedState.intervalLastEnergyDistanceKm,
    intervalLastWaterTimeSec: latestPersistedState.intervalLastWaterTimeSec,
    intervalLastWaterDistanceKm: latestPersistedState.intervalLastWaterDistanceKm,
    intervalEnergyTimeReminderSent: latestPersistedState.intervalEnergyTimeReminderSent,
    intervalEnergyDistanceReminderSent: latestPersistedState.intervalEnergyDistanceReminderSent,
    intervalWaterTimeReminderSent: latestPersistedState.intervalWaterTimeReminderSent,
    intervalWaterDistanceReminderSent: latestPersistedState.intervalWaterDistanceReminderSent,
  };
}
