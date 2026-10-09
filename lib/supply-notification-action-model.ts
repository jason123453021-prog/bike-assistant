export const SUPPLY_NOTIFICATION_CATEGORY = "SUPPLY_REMINDER";
/** R39：補水類提醒的獨立 category，讓通知按鈕顯示「已補水」而非「已補給」。 */
export const SUPPLY_WATER_NOTIFICATION_CATEGORY = "SUPPLY_REMINDER_WATER";
export const SUPPLY_SNOOZE_ACTION = "SUPPLY_SNOOZE";
export const SUPPLY_CONFIRM_ACTION = "SUPPLY_CONFIRM";

export type SupplyNotificationKind =
  | "calorie"
  | "water"
  | "custom-energy"
  | "custom-water"
  | "interval-energy-time"
  | "interval-energy-distance"
  | "interval-water-time"
  | "interval-water-distance";
/**
 * `open` 僅代表使用者點擊系統通知並要求查看提醒；它絕不確認、延後或重設補給倒數。
 */
export type SupplyNotificationActionType = "snooze" | "confirm" | "open";

export interface SupplyNotificationAction {
  action: SupplyNotificationActionType;
  kind: SupplyNotificationKind;
  customItemId?: string;
}

type NotificationResponseLike = {
  actionIdentifier?: string;
  notification?: { request?: { content?: { data?: unknown } } };
};

/**
 * R39（需求 3）：依補給種類選擇通知 category。
 * 補水類（water／custom-water／interval-water-*）使用獨立 category，按鈕顯示「已補水」；
 * 其餘（能量類）沿用既有 category，按鈕顯示「已補給」。純函式，可單獨單元測試。
 */
export function resolveSupplyNotificationCategory(
  kind: SupplyNotificationKind,
): string {
  return kind === "water" ||
    kind === "custom-water" ||
    kind.startsWith("interval-water-")
    ? SUPPLY_WATER_NOTIFICATION_CATEGORY
    : SUPPLY_NOTIFICATION_CATEGORY;
}

function isSupplyKind(value: unknown): value is SupplyNotificationKind {
  return value === "calorie"
    || value === "water"
    || value === "custom-energy"
    || value === "custom-water"
    || value === "interval-energy-time"
    || value === "interval-energy-distance"
    || value === "interval-water-time"
    || value === "interval-water-distance";
}

/** 將原生通知回應安全轉換為本機補給動作，未知資料一律忽略。 */
export function parseSupplyNotificationAction(response: NotificationResponseLike): SupplyNotificationAction | null {
  const data = response.notification?.request?.content?.data;
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  if (record.type !== "supply_reminder" || !isSupplyKind(record.supplyKind)) return null;

  const customItemId = typeof record.customItemId === "string" ? record.customItemId : undefined;
  if (response.actionIdentifier === SUPPLY_CONFIRM_ACTION) return { action: "confirm", kind: record.supplyKind, customItemId };
  if (response.actionIdentifier === SUPPLY_SNOOZE_ACTION) return { action: "snooze", kind: record.supplyKind, customItemId };
  // Expo 將通知本體的預設點擊作為非自訂 action identifier 回傳；安全地轉為「開啟」而非「確認」。
  return { action: "open", kind: record.supplyKind, customItemId };
}
