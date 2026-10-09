import type { BackgroundState } from "./background-location";
import type { SupplyNotificationKind } from "./supply-notification-action-model";

export interface SupplyNotificationRefreshPlan {
  /**
   * 門檻制下沒有「未來到期點」可排程，語言切換時只需要重建「已達門檻／待確認」的通知；
   * 其餘提醒會在流失量真的達標時由前景或背景任務即時發出。
   */
  immediate: SupplyNotificationKind[];
}

/**
 * 將持久化的騎乘狀態轉為語言切換後要重建的通知清單；只讀取狀態，絕不重設門檻、累計流失量或確認旗標。
 */
export function buildSupplyNotificationRefreshPlan(
  state: BackgroundState | null,
): SupplyNotificationRefreshPlan {
  if (!state?.isRiding || state.supplyReminderEnabled === false) {
    return { immediate: [] };
  }
  const immediate: SupplyNotificationKind[] = [];
  const energySmart =
    state.supplyCalculationMode === "smart" &&
    state.smartEnergySupplyEnabled === true;
  const waterSmart =
    state.supplyCalculationMode === "smart" &&
    state.smartWaterSupplyEnabled === true;

  if (energySmart && state.calorieReminderSent) immediate.push("calorie");
  if (waterSmart && state.waterReminderSent) immediate.push("water");

  if (state.intervalEnergyTimeReminderSent) immediate.push("interval-energy-time");
  if (state.intervalEnergyDistanceReminderSent) immediate.push("interval-energy-distance");
  if (state.intervalWaterTimeReminderSent) immediate.push("interval-water-time");
  if (state.intervalWaterDistanceReminderSent) immediate.push("interval-water-distance");
  return { immediate };
}
