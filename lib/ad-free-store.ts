/**
 * 無廣告獎勵狀態（R106）：觀看獎勵影片後，免費版享有 AD_FREE_REWARD_MS 的無廣告體驗。
 * 期間橫幅／插頁／原生廣告全部隱藏；到期後自動恢復。
 * 純邏輯（isAdFreeActive／resolveGrantedAdFreeUntil）與持久化（AsyncStorage）分離，前者可單獨單元測試。
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AD_FREE_REWARD_MS } from "./app-variant";

const AD_FREE_UNTIL_KEY = "@bike_assistant_ad_free_until";

type AdFreeListener = (until: number | null) => void;

let cachedUntil: number | null = null;
let loaded = false;
const listeners = new Set<AdFreeListener>();

function notify() {
  for (const listener of listeners) listener(cachedUntil);
}

/** 純函式：無廣告獎勵是否仍生效（until > now；null／NaN／過期一律 false）。 */
export function isAdFreeActive(
  until: number | null | undefined,
  now: number = Date.now(),
): until is number {
  return typeof until === "number" && Number.isFinite(until) && until > now;
}

/** 純函式：計算授予後的到期時間——與現有未過期的獎勵疊加（不浪費已賺取的時間）。 */
export function resolveGrantedAdFreeUntil(
  currentUntil: number | null | undefined,
  now: number,
  durationMs: number,
): number {
  const base = isAdFreeActive(currentUntil, now) ? currentUntil : now;
  return base + durationMs;
}

/** 讀取持久化的無廣告到期時間（含記憶體快取；讀取失敗視為無獎勵）。 */
export async function loadAdFreeUntil(): Promise<number | null> {
  if (loaded) return cachedUntil;
  try {
    const raw = await AsyncStorage.getItem(AD_FREE_UNTIL_KEY);
    const parsed = raw === null ? null : Number(raw);
    cachedUntil =
      typeof parsed === "number" && Number.isFinite(parsed) ? parsed : null;
  } catch {
    cachedUntil = null;
  }
  loaded = true;
  return cachedUntil;
}

/** 同步取得快取值（未載入前為 null——呼叫端應先 await loadAdFreeUntil）。 */
export function getCachedAdFreeUntil(): number | null {
  return cachedUntil;
}

/** 授予無廣告獎勵（預設 1 小時；與現有獎勵疊加）並通知所有訂閱者。 */
export async function grantAdFree(
  now: number = Date.now(),
  durationMs: number = AD_FREE_REWARD_MS,
): Promise<number> {
  const until = resolveGrantedAdFreeUntil(cachedUntil, now, durationMs);
  cachedUntil = until;
  loaded = true;
  try {
    await AsyncStorage.setItem(AD_FREE_UNTIL_KEY, String(until));
  } catch {
    // 持久化失敗不影響本次工作階段的無廣告體驗（記憶體快取已生效）。
  }
  notify();
  return until;
}

/** 訂閱無廣告狀態變更（回傳解除函式）。 */
export function subscribeAdFree(listener: AdFreeListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}