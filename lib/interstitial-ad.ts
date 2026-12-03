/**
 * 插頁廣告（R106）：只在「騎乘結束、結算視窗關閉後」的自然轉場點顯示
 * （唯一呼叫點＝map.tsx 的 RideSummaryModal onClose，在 dispatch RESET 之後）。
 * 安全與 AdMob 政策閘門：
 * - 僅 free 變體（paid／subscription／web 完全不請求）
 * - 無廣告獎勵期間不顯示
 * - 兩次顯示至少間隔 INTERSTITIAL_COOLDOWN_MS（15 分鐘）
 * - 絕不在騎乘進行中顯示（呼叫點在結算視窗關閉之後）
 */
import * as Application from "expo-application";
import { AdEventType, InterstitialAd } from "react-native-google-mobile-ads";
import {
  ADMOB_INTERSTITIAL_UNIT_ID,
  INTERSTITIAL_COOLDOWN_MS,
  resolveIsFreeVariant,
} from "./app-variant";
import { getCachedAdFreeUntil, isAdFreeActive, loadAdFreeUntil } from "./ad-free-store";
import { reportRecoverableIssue } from "./release-safe-log";

let lastShownAtMs = 0;

export async function maybeShowInterstitialAfterRide(): Promise<void> {
  if (!resolveIsFreeVariant(Application.applicationId)) return;
  const until = getCachedAdFreeUntil() ?? (await loadAdFreeUntil());
  if (isAdFreeActive(until)) return;
  const now = Date.now();
  if (now - lastShownAtMs < INTERSTITIAL_COOLDOWN_MS) return;
  lastShownAtMs = now;

  const interstitial = InterstitialAd.createForAdRequest(ADMOB_INTERSTITIAL_UNIT_ID);
  const unsubscribers: (() => void)[] = [];
  const unsubscribeAll = () => {
    while (unsubscribers.length) unsubscribers.pop?.();
  };
  unsubscribers.push(
    interstitial.addAdEventListener(AdEventType.LOADED, () => {
      void interstitial.show().catch(() => undefined);
    }),
  );
  unsubscribers.push(
    interstitial.addAdEventListener(AdEventType.ERROR, (error) => {
      reportRecoverableIssue("[Ads] 插頁廣告載入失敗", error);
      unsubscribeAll();
    }),
  );
  unsubscribers.push(
    interstitial.addAdEventListener(AdEventType.CLOSED, () => {
      unsubscribeAll();
    }),
  );
  try {
    interstitial.load();
  } catch (error) {
    reportRecoverableIssue("[Ads] 插頁廣告請求失敗", error);
    unsubscribeAll();
  }
}