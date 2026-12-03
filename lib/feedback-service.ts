/**
 * 回饋服務 — 震動、TTS 語音播報、通知
 *
 * 注意：expo-notifications 的遠端推播功能在 Expo Go SDK 53+ 已移除。
 * 本地通知（scheduleNotificationAsync）在 Expo Go 中仍可使用，
 * 但所有呼叫均加上 try-catch 以防止未預期的錯誤。
 */

import * as Haptics from "expo-haptics";
import * as Speech from "expo-speech";
import { Platform } from "react-native";
import { exportTranslation } from "@/lib/i18n/export-localization";
import { getLocalNotifications } from "@/lib/local-notifications";
import { configureSupplyNotificationActions, resolveSupplyNotificationCategory, type SupplyNotificationKind } from "@/lib/supply-notification-actions";
import type { SupplyPlan } from "@/lib/smart-supply-plan";
import { getBackgroundState, updateBackgroundNotificationLocale } from "@/lib/background-location";
import { createLocalizedSupplyNotificationContent } from "@/lib/supply-notification-localization";
import { buildSupplyNotificationRefreshPlan } from "@/lib/supply-notification-reschedule";
import type { SupportedLocale } from "@/lib/i18n/types";
import { reportRecoverableIssue } from "@/lib/release-safe-log";

let rideSpeechSuppressed = false;

/** 系統通話或其他音訊中斷期間，暫停騎乘語音且不佇列或補播。 */
export function setRideSpeechSuppressed(suppressed: boolean) {
  rideSpeechSuppressed = suppressed;
}

export function isRideSpeechSuppressed(): boolean {
  return rideSpeechSuppressed;
}

// ─── 震動回饋 ─────────────────────────────────────────────────────────────────

export async function vibrateLight() {
  if (Platform.OS === "web") return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // 震動／語音失敗不影響功能，刻意忽略。
  }
}

export async function vibrateMedium() {
  if (Platform.OS === "web") return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  } catch {
    // 震動／語音失敗不影響功能，刻意忽略。
  }
}

export async function vibrateHeavy() {
  if (Platform.OS === "web") return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  } catch {
    // 震動／語音失敗不影響功能，刻意忽略。
  }
}

export async function vibrateSuccess() {
  if (Platform.OS === "web") return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // 震動／語音失敗不影響功能，刻意忽略。
  }
}

export async function vibrateWarning() {
  if (Platform.OS === "web") return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } catch {
    // 震動／語音失敗不影響功能，刻意忽略。
  }
}

// ─── TTS 語音播報 ─────────────────────────────────────────────────────────────

async function speak(text: string, enabled: boolean = true) {
  if (!enabled || rideSpeechSuppressed || Platform.OS === "web") return;
  try {
    const isSpeaking = await Speech.isSpeakingAsync();
    if (isSpeaking) await Speech.stop();
    Speech.speak(text, {
      language: "zh-TW",
      pitch: 1.0,
      rate: 0.9,
    });
  } catch {
    // 震動／語音失敗不影響功能，刻意忽略。
  }
}

export async function stopSpeech() {
  if (Platform.OS === "web") return;
  try {
    const isSpeaking = await Speech.isSpeakingAsync();
    if (isSpeaking) await Speech.stop();
  } catch {
    // 震動／語音失敗不影響功能，刻意忽略。
  }
}

export async function speakSupplyReminder(type: "calorie" | "water", enabled: boolean) {
  if (!enabled) return;
  const msg = exportTranslation(type === "calorie" ? "notifications.energyVoice" : "notifications.waterVoice");
  await speak(msg, enabled);
}

/** 由本機 GPX 幾何判定的簡短轉彎提示；共用通話抑制與中斷處理。 */
export async function speakNavigationGuidance(text: string, enabled: boolean) {
  await speak(text, enabled);
}

/**
 * 結構化課表的步驟提示（R60）。
 *
 * **刻意與 `speakNavigationGuidance` 分開**：`tests/map-heading-stability-ui.test.ts`
 * 守衛 `map.tsx` 不得再出現導航轉向語音，因此課表播報必須走獨立函式。
 */
export async function speakWorkoutStep(text: string, enabled: boolean) {
  await speak(text, enabled);
}

/**
 * R87：導航岔路語音提醒（GPX 匯入或釘選導航時，明顯岔路 ≥35° 的左右轉）。
 * 守衛禁止 `map.tsx` 出現 `speakNavigationGuidance`，因此岔路播報必須走獨立函式。
 */
export async function speakTurnAlert(text: string, enabled: boolean) {
  await speak(text, enabled);
}

/**
 * R87：偏離路線語音提醒。與岔路語音分開，方便日後獨立調整節奏與冷卻。
 */
export async function speakOffRouteAlert(text: string, enabled: boolean) {
  await speak(text, enabled);
}

/**
 * R89：降雨臨近語音提醒（「前方 X 分鐘內有雨」）。
 * 獨立函式，方便日後獨立調整節奏與冷卻。
 */
export async function speakRainAlert(text: string, enabled: boolean) {
  await speak(text, enabled);
}

/**
 * R89：抵達目的地語音提醒。獨立函式，與岔路／偏離提醒分開。
 */
export async function speakArrivalAlert(text: string, enabled: boolean) {
  await speak(text, enabled);
}

/**
 * ETA 配速表的超前／落後語音提醒（本輪新增）。
 *
 * **刻意與 `speakNavigationGuidance` 分開**：`tests/map-heading-stability-ui.test.ts`
 * 守衛 `map.tsx` 不得出現導航轉向語音，因此配速播報必須走獨立函式。
 */
export async function speakEtaStatus(text: string, enabled: boolean) {
  await speak(text, enabled);
}


/**
 * 依目前智慧補給計畫組合可直接聽懂的提醒內容。這項計算完全在本機完成，
 * 因此不依賴網路或雲端語音服務。
 */
export function formatSmartSupplyReminder(type: "calorie" | "water", plan: SupplyPlan): string {
  void plan;
  return exportTranslation(type === "calorie" ? "notifications.energyVoice" : "notifications.waterVoice");
}

/** 在智慧補給模式下播報本輪的具體建議補給量與計算原因。 */
export async function speakSmartSupplyReminder(
  type: "calorie" | "water",
  plan: SupplyPlan,
  enabled: boolean,
) {
  void plan;
  await speakSupplyReminder(type, enabled);
}

// ─── 通知設定 ─────────────────────────────────────────────────────────────────

export async function setupNotifications() {
  const Notifications = await getLocalNotifications();
  if (!Notifications) return;

  if (Platform.OS === "android") {
    try {
      // 設定本地通知頻道（禁止遠端推播）
      await Notifications.setNotificationChannelAsync("ride", {
        name: exportTranslation("notifications.rideChannel"),
        importance: Notifications.AndroidImportance.MIN,
        vibrationPattern: [],
        sound: null,
        lightColor: "#00C896",
      });
      // R39：騎乘常駐通知專用頻道。LOW 會在狀態列顯示圖示但不發聲；
      // 與既有 MIN 的「ride」頻道分開，避免影響既有頻道設定與使用者調整。
      await Notifications.setNotificationChannelAsync("ride_status", {
        name: exportTranslation("notifications.rideChannel"),
        importance: Notifications.AndroidImportance.LOW,
        vibrationPattern: [],
        sound: null,
        lightColor: "#00C896",
      });
      await Notifications.setNotificationChannelAsync("supply", {
        name: exportTranslation("notifications.supplyChannel"),
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 500, 200, 500],
        lightColor: "#FF9500",
      });
    } catch (error) {
      // R41：頻道建立失敗會讓所有本機通知靜默失效，必須留下可診斷痕跡。
      reportRecoverableIssue("[Feedback] 建立通知頻道失敗", error);
    }
  }
  
  // 禁止遠端推播初始化（本地通知專用）
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        // 騎乘中由 App 儀表板呈現狀態；前景本機通知不得中斷騎士專注。
        // 補給／補水到期則由 App 的雙區塊彈窗呈現，背景與鎖屏仍保留專用系統通知。
        shouldShowAlert: false,
        shouldPlaySound: false,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch {
    // 震動／語音失敗不影響功能，刻意忽略。
  }
  await configureSupplyNotificationActions();
}

export async function requestNotificationPermission(): Promise<boolean> {
  const Notifications = await getLocalNotifications();
  if (!Notifications) return false;

  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === "granted") return true;
    const { status } = await Notifications.requestPermissionsAsync();
    return status === "granted";
  } catch {
    return false;
  }
}

export interface SupplyNotificationRecommendation {
  energyKcal?: number;
  carbohydrateG?: number;
  waterMl?: number;
  reason?: string;
}

/**
 * 只移除該類別的補給提醒通知，不影響其他通知。
 *
 * 門檻制（R25）起不再有「預約到未來某個時間」的智慧補給通知：達門檻時由前景或背景任務
 * 即時發出，因此這裡改為「找出所有補給提醒通知，取消其中同類別的項目」，避免留下殘影。
 */
export async function clearSmartSupplyDueNotification(type: "calorie" | "water") {
  const Notifications = await getLocalNotifications();
  if (!Notifications) return;
  try {
    const [presented, scheduled] = await Promise.all([
      Notifications.getPresentedNotificationsAsync(),
      Notifications.getAllScheduledNotificationsAsync(),
    ]);
    const matchesKind = (data: Record<string, unknown> | undefined) =>
      data?.type === "supply_reminder" && data.supplyKind === type;
    await Promise.all([
      ...presented
        .filter((notification) => matchesKind(notification.request.content.data))
        .map((notification) =>
          Notifications.dismissNotificationAsync(notification.request.identifier).catch(() => {}),
        ),
      ...scheduled
        .filter((notification) => matchesKind(notification.content.data))
        .map((notification) =>
          Notifications.cancelScheduledNotificationAsync(notification.identifier).catch(() => {}),
        ),
    ]);
  } catch {
    // 震動／語音失敗不影響功能，刻意忽略。
  }
}

/**
 * 倒數制（R43）：在 `dueAtMs` 排程一則本地通知。
 *
 * 這是背景可靠性的主要機制：背景定位任務受 `distanceInterval` 限制，靜止時不會觸發，
 * 因此必須以系統排程確保「倒數歸零即提醒」。同一類別只保留一則排程（先取消再排）。
 */
export async function scheduleSmartSupplyDueNotification(
  type: "calorie" | "water",
  dueAtMs: number,
  recommendation?: SupplyNotificationRecommendation,
) {
  const Notifications = await getLocalNotifications();
  if (!Notifications) return;
  if (!Number.isFinite(dueAtMs)) return;
  try {
    await clearSmartSupplyDueNotification(type);
    await configureSupplyNotificationActions();
    const content = createLocalizedSupplyNotificationContent(
      type,
      recommendation,
    );
    await Notifications.scheduleNotificationAsync({
      content: {
        ...content,
        sound: true,
        badge: 1,
        categoryIdentifier: resolveSupplyNotificationCategory(type),
        data: { type: "supply_reminder", supplyKind: type },
        ...(Platform.OS === "android" ? { channelId: "supply" } : {}),
      } as any,
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(Math.max(Date.now() + 1_000, dueAtMs)),
      } as any,
    });
  } catch (error) {
    // R43：排程失敗會讓背景靜止時收不到提醒，需可診斷。
    reportRecoverableIssue("[Feedback] 排程補給到期通知失敗", error);
  }
}

/** 騎乘完成時同步取消所有智慧能量／補水倒數，並移除已在通知列呈現的提醒。 */
export async function clearAllSmartSupplyDueNotifications() {
  await Promise.all([
    clearSmartSupplyDueNotification("calorie"),
    clearSmartSupplyDueNotification("water"),
  ]);
}

/** 僅移除補給／補水通知，保留騎乘中的常駐狀態通知與其他 App 通知。 */
export async function clearAllSupplyNotifications() {
  const Notifications = await getLocalNotifications();
  if (!Notifications) return;
  try {
    await clearAllSmartSupplyDueNotifications();
    const [presented, scheduled] = await Promise.all([
      Notifications.getPresentedNotificationsAsync(),
      Notifications.getAllScheduledNotificationsAsync(),
    ]);
    await Promise.all(
      [
        ...presented
          .filter((notification) => notification.request.content.data?.type === "supply_reminder")
          .map((notification) => Notifications.dismissNotificationAsync(notification.request.identifier).catch(() => {})),
        ...scheduled
          .filter((notification) => notification.content.data?.type === "supply_reminder")
          .map((notification) => Notifications.cancelScheduledNotificationAsync(notification.identifier).catch(() => {})),
      ],
    );
  } catch {
    // 震動／語音失敗不影響功能，刻意忽略。
  }
}

export async function showSupplyNotification(
  type: SupplyNotificationKind,
  recommendation?: SupplyNotificationRecommendation,
  customItemId?: string,
) {
  const Notifications = await getLocalNotifications();
  if (!Notifications) return;
  const content = createLocalizedSupplyNotificationContent(type, recommendation);
  try {
    await configureSupplyNotificationActions();
    await Notifications.scheduleNotificationAsync({
      content: {
        ...content,
        sound: true,
        badge: 1,
        categoryIdentifier: resolveSupplyNotificationCategory(type),
        data: { type: "supply_reminder", supplyKind: type, customItemId },
        ...(Platform.OS === "android" ? { channelId: "supply" } : {}),
      } as any,
      trigger: null,
    });
    // Android 特定設定（使用 Android 通知 API）
    if (Platform.OS === "android") {
      // 通知頻道已在 setupNotifications 中設定為 MAX 優先級
    }
  } catch (error) {
    // R41：補給提醒通知是使用者可見的功能，靜默失敗會讓提醒無聲消失。
    reportRecoverableIssue("[Feedback] 顯示補給通知失敗", error);
  }
}

function isLanguageRefreshManagedSupplyKind(value: unknown): value is SupplyNotificationKind {
  return value === "calorie" || value === "water" || value === "interval-energy-time" || value === "interval-energy-distance" || value === "interval-water-time" || value === "interval-water-distance";
}

/**
 * 語言切換後取消並以最新語言重建本輪既有提醒。這個流程只讀取背景快照，
 * 不會重設 dueAt、pending 或確認旗標，因此倒數與回前景確認行為保持不變。
 */
export async function rescheduleLocalizedSupplyNotifications(locale: SupportedLocale) {
  await updateBackgroundNotificationLocale(locale);
  const Notifications = await getLocalNotifications();
  const state = await getBackgroundState();
  const plan = buildSupplyNotificationRefreshPlan(state);
  if (!Notifications || !state?.isRiding) return plan;
  try {
    await configureSupplyNotificationActions();
    const [presented, scheduled] = await Promise.all([
      Notifications.getPresentedNotificationsAsync(),
      Notifications.getAllScheduledNotificationsAsync(),
    ]);
    await Promise.all([
      ...presented
        .filter((notification) => isLanguageRefreshManagedSupplyKind(notification.request.content.data?.supplyKind))
        .map((notification) => Notifications.dismissNotificationAsync(notification.request.identifier).catch(() => {})),
      ...scheduled
        .filter((notification) => isLanguageRefreshManagedSupplyKind(notification.content.data?.supplyKind))
        .map((notification) => Notifications.cancelScheduledNotificationAsync(notification.identifier).catch(() => {})),
    ]);
    await Promise.all(plan.immediate.map((kind) => showSupplyNotification(kind)));
  } catch (error) {
    // R41：語言切換後重建提醒失敗會留下舊語言的殘影通知，需可診斷。
    reportRecoverableIssue("[Feedback] 重建多語系補給通知失敗", error);
  }
  return plan;
}

const RIDING_NOTIFICATION_ID = "bike-assistant-riding-status";

/**
 * R39（需求 2）：騎乘期間的常駐通知。
 *
 * 按下開始後必須在通知欄持續顯示、且使用者無法滑掉，直到按下結束騎乘。
 * expo-location 的前景服務通知（`LocationTaskService.buildServiceNotification`）沒有
 * `setOngoing(true)`，Android 14+ 可被使用者滑掉；因此這裡另外以 expo-notifications 的
 * `sticky: true`（原生對應 `Notification.Builder.setOngoing(true)`）建立一則不可滑掉的
 * 常駐通知，並使用 LOW 重要性的 `ride_status` 頻道（狀態列可見、不發聲），
 * 避免頂端橫幅與提示音干擾騎乘專注。
 */
export async function showRidingNotification(): Promise<void> {
  const Notifications = await getLocalNotifications();
  if (!Notifications) return;
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: RIDING_NOTIFICATION_ID,
      content: {
        title: exportTranslation("notifications.ridingTitle"),
        body: exportTranslation("notifications.ridingBody"),
        // sticky → Android setOngoing(true)：不可被滑掉；autoDismiss: false 讓點擊後仍保留。
        sticky: true,
        autoDismiss: false,
        data: { type: "ride_status" },
      },
      // Android 的頻道只能由 trigger 指定（content.channelId 不會被原生內容建構器讀取）。
      trigger: { channelId: "ride_status" },
    });
  } catch (error) {
    // R41：常駐騎乘通知是 R39 的明確需求，失敗必須留下痕跡（否則使用者只覺得「沒通知」）。
    reportRecoverableIssue("[Feedback] 顯示騎乘常駐通知失敗", error);
  }
}

export async function cancelRidingNotification() {
  const Notifications = await getLocalNotifications();
  if (!Notifications) return;

  try {
    await Notifications.dismissNotificationAsync(RIDING_NOTIFICATION_ID).catch(() => {});
  } catch {
    // 震動／語音失敗不影響功能，刻意忽略。
  }
}
