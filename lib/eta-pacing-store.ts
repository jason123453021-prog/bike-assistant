/**
 * ETA 配速表持久化（本機 AsyncStorage）
 *
 * 與 `saved-routes`／`ride-goals`／`gear-store` 同一慣例：
 * - 儲存鍵固定、清單有上限、壞資料一律略過。
 * - 讀取失敗只回報（`reportRecoverableIssue`），不讓呼叫端崩潰。
 * - 另維護「作用中計畫 id」：騎乘中橫幅只追蹤這一份計畫。
 *
 * 依 `.clinerules` §3.2：I/O 一律 async/await；`lib/` 內用相對路徑 import。
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { reportRecoverableIssue } from "./release-safe-log";
import {
  createEtaPlan,
  normalizeEtaPlans,
  type EtaPlan,
} from "./eta-pacing";

/** 配速計畫清單的儲存鍵。 */
export const ETA_PLANS_STORAGE_KEY = "@bike_eta_plans";
/** 作用中計畫 id 的儲存鍵。 */
export const ETA_ACTIVE_PLAN_KEY = "@bike_eta_active_plan";
/** 最多保留的計畫數。 */
export const ETA_PLAN_MAX_COUNT = 20;

/** 讀取配速計畫清單；資料不存在或損毀時回空陣列（不拋錯）。 */
export async function loadEtaPlans(): Promise<EtaPlan[]> {
  try {
    const raw = await AsyncStorage.getItem(ETA_PLANS_STORAGE_KEY);
    if (!raw) return [];
    return normalizeEtaPlans(JSON.parse(raw) as unknown);
  } catch (error) {
    reportRecoverableIssue("[EtaPacing] 讀取配速計畫失敗", error);
    return [];
  }
}

/** 覆寫整份配速計畫清單。 */
export async function saveEtaPlans(plans: EtaPlan[]): Promise<void> {
  try {
    await AsyncStorage.setItem(
      ETA_PLANS_STORAGE_KEY,
      JSON.stringify(plans.slice(0, ETA_PLAN_MAX_COUNT)),
    );
  } catch (error) {
    reportRecoverableIssue("[EtaPacing] 儲存配速計畫失敗", error);
  }
}

/** 新增或更新一筆計畫（依 id 比對；最新更新者在前）。 */
export function upsertEtaPlan(
  plans: readonly EtaPlan[],
  plan: EtaPlan,
): EtaPlan[] {
  const existing = plans.find((item) => item.id === plan.id);
  const merged: EtaPlan = existing
    ? { ...plan, createdAtMs: existing.createdAtMs, updatedAtMs: Date.now() }
    : plan;
  return [merged, ...plans.filter((item) => item.id !== plan.id)].slice(
    0,
    ETA_PLAN_MAX_COUNT,
  );
}

/** 刪除指定計畫；若刪除的是作用中計畫，一併清除作用中 id。 */
export function deleteEtaPlan(
  plans: readonly EtaPlan[],
  id: string,
): EtaPlan[] {
  return plans.filter((plan) => plan.id !== id);
}

/** 讀取作用中計畫 id；不存在回 null。 */
export async function loadActiveEtaPlanId(): Promise<string | null> {
  try {
    const raw = await AsyncStorage.getItem(ETA_ACTIVE_PLAN_KEY);
    return typeof raw === "string" && raw ? raw : null;
  } catch (error) {
    reportRecoverableIssue("[EtaPacing] 讀取作用中配速計畫失敗", error);
    return null;
  }
}

/** 設定作用中計畫 id；傳 null 清除。 */
export async function saveActiveEtaPlanId(id: string | null): Promise<void> {
  try {
    if (id === null) {
      await AsyncStorage.removeItem(ETA_ACTIVE_PLAN_KEY);
    } else {
      await AsyncStorage.setItem(ETA_ACTIVE_PLAN_KEY, id);
    }
  } catch (error) {
    reportRecoverableIssue("[EtaPacing] 儲存作用中配速計畫失敗", error);
  }
}

/**
 * 讀取「作用中」的配速計畫（id 有效且存在於清單中）；否則回 null。
 */
export async function loadActiveEtaPlan(): Promise<EtaPlan | null> {
  const [plans, activeId] = await Promise.all([
    loadEtaPlans(),
    loadActiveEtaPlanId(),
  ]);
  if (!activeId) return null;
  const found = plans.find((plan) => plan.id === activeId);
  return found ?? null;
}

/** 建立新計畫的工廠（含隨機 id），供 UI 使用。 */
export function createEtaPlanDraft(name: string, nowMs: number = Date.now()): EtaPlan | null {
  const id = `eta-${nowMs.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
  return createEtaPlan({ id, name, nowMs });
}
