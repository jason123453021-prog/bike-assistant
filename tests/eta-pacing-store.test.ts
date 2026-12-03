/**
 * ETA 配速表 store 測試（AsyncStorage mock，本輪新增）
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = vi.hoisted(() => {
  const store = new Map<string, string>();
  return {
    store,
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: async (key: string) => {
      store.delete(key);
    },
  };
});

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: storage.getItem,
    setItem: storage.setItem,
    removeItem: storage.removeItem,
  },
}));

vi.stubGlobal("__DEV__", false);

// eslint-disable-next-line import/first -- vi.mock／vi.stubGlobal 必須先執行（vitest hoist 規則）
import { createEtaPlan } from "../lib/eta-pacing";
// eslint-disable-next-line import/first -- 同上，vi.mock 之後才能載入 store
import {
  createEtaPlanDraft,
  deleteEtaPlan,
  loadActiveEtaPlan,
  loadActiveEtaPlanId,
  loadEtaPlans,
  saveActiveEtaPlanId,
  saveEtaPlans,
  upsertEtaPlan,
  ETA_PLANS_STORAGE_KEY,
} from "../lib/eta-pacing-store";

function makePlan(id: string) {
  return createEtaPlan({ id, name: `計畫 ${id}`, nowMs: 1_000 })!;
}

describe("eta-pacing-store", () => {
  beforeEach(() => {
    storage.store.clear();
  });

  it("空儲存回空陣列與 null", async () => {
    expect(await loadEtaPlans()).toEqual([]);
    expect(await loadActiveEtaPlanId()).toBeNull();
    expect(await loadActiveEtaPlan()).toBeNull();
  });

  it("儲存後可讀回；upsert 保留 createdAtMs", async () => {
    const plan = makePlan("a");
    await saveEtaPlans(upsertEtaPlan([], plan));
    const loaded = await loadEtaPlans();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].createdAtMs).toBe(1_000);

    const updated = { ...plan, name: "改名" };
    const next = upsertEtaPlan(loaded, updated);
    expect(next[0].createdAtMs).toBe(1_000);
    expect(next[0].name).toBe("改名");
  });

  it("作用中計畫 id 可設定與清除", async () => {
    await saveEtaPlans([makePlan("a")]);
    await saveActiveEtaPlanId("a");
    expect(await loadActiveEtaPlanId()).toBe("a");
    const active = await loadActiveEtaPlan();
    expect(active?.id).toBe("a");
    await saveActiveEtaPlanId(null);
    expect(await loadActiveEtaPlanId()).toBeNull();
    expect(await loadActiveEtaPlan()).toBeNull();
  });

  it("作用中 id 指向不存在的計畫時回 null", async () => {
    await saveEtaPlans([makePlan("a")]);
    await saveActiveEtaPlanId("ghost");
    expect(await loadActiveEtaPlan()).toBeNull();
  });

  it("deleteEtaPlan 移除指定計畫", () => {
    const plans = [makePlan("a"), makePlan("b")];
    expect(deleteEtaPlan(plans, "a").map((p) => p.id)).toEqual(["b"]);
  });

  it("createEtaPlanDraft 產生唯一 id", () => {
    const a = createEtaPlanDraft("x", 1_000)!;
    const b = createEtaPlanDraft("x", 1_000)!;
    expect(a.id).not.toBe(b.id);
    expect(a.name).toBe("x");
  });

  it("儲存鍵固定", () => {
    expect(ETA_PLANS_STORAGE_KEY).toBe("@bike_eta_plans");
  });
});
