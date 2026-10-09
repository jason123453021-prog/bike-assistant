import { describe, expect, it, vi } from "vitest";

import type { RideRecord } from "../lib/ride-context";
import {
  calculateAllGearUsage,
  calculateGearUsage,
  createGearItem,
  formatGearDistance,
  gearMatchKey,
  GEAR_ITEMS_STORAGE_KEY,
  GEAR_MAINTENANCE_MAX_KM,
  GEAR_MAINTENANCE_MIN_KM,
  loadGearItems,
  markGearMaintained,
  normalizeGearItems,
  normalizeGearName,
  normalizeGearType,
  normalizeInitialDistanceM,
  normalizeMaintenanceIntervalKm,
  resolveGearMaintenanceDue,
  saveGearItems,
  type GearItem,
} from "../lib/gear-store";

const storage = vi.hoisted(() => {
  const store = new Map<string, string>();
  return {
    store,
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      store.set(key, value);
    },
  };
});

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: storage.getItem, setItem: storage.setItem },
}));

// `lib/release-safe-log.ts` 以 React Native 全域 `__DEV__` 決定是否輸出診斷；
// vitest 的 node 環境沒有這個全域，必須先補上（設為 false 等同 release 行為）。
vi.stubGlobal("__DEV__", false);

function makeRecord(overrides: Partial<RideRecord> = {}): RideRecord {
  return {
    id: "ride-1",
    date: new Date(2026, 7, 10).getTime(),
    name: "河濱路線",
    duration: 3_600,
    distance: 20_000,
    avgSpeed: 20,
    maxSpeed: 42,
    totalAscent: 250,
    calories: 900,
    avgPower: 160,
    maxPower: 430,
    powerZones: [1, 2, 3, 4, 5],
    powerHistory: [],
    route: [],
    totalSweatMl: 700,
    refillCount: 1,
    totalPausedSec: 0,
    ...overrides,
  };
}

function makeGear(overrides: Partial<GearItem> = {}): GearItem {
  return {
    id: "gear-1",
    name: "公路車 A",
    type: "bike",
    addedAtMs: 0,
    initialDistanceM: 0,
    maintenanceIntervalKm: 1_000,
    ...overrides,
  };
}

describe("本機裝備追蹤（gear-store）", () => {
  it("normalizeGearType 收斂非法值", () => {
    expect(normalizeGearType("shoes")).toBe("shoes");
    expect(normalizeGearType("other")).toBe("other");
    expect(normalizeGearType("bogus")).toBe("bike");
    expect(normalizeGearType(undefined)).toBe("bike");
  });

  it("normalizeGearName 去空白、壓縮並截斷", () => {
    expect(normalizeGearName("  公路車   A  ")).toBe("公路車 A");
    expect(normalizeGearName("x".repeat(60))).toHaveLength(40);
    expect(normalizeGearName(undefined)).toBe("");
    expect(normalizeGearName(123)).toBe("");
  });

  it("gearMatchKey 以名稱小寫比對", () => {
    expect(gearMatchKey("  Road Bike  ")).toBe("road bike");
    expect(gearMatchKey("")).toBe("");
    expect(gearMatchKey(undefined)).toBe("");
  });

  it("normalizeMaintenanceIntervalKm 夾在 100–20000，0 代表關閉", () => {
    expect(normalizeMaintenanceIntervalKm(0)).toBe(0);
    expect(normalizeMaintenanceIntervalKm(Number.NaN)).toBe(0);
    expect(normalizeMaintenanceIntervalKm(50)).toBe(GEAR_MAINTENANCE_MIN_KM);
    expect(normalizeMaintenanceIntervalKm(999_999)).toBe(GEAR_MAINTENANCE_MAX_KM);
    expect(normalizeMaintenanceIntervalKm(1_500)).toBe(1_500);
  });

  it("normalizeInitialDistanceM 把 km 轉 m 並夾制", () => {
    expect(normalizeInitialDistanceM(0)).toBe(0);
    expect(normalizeInitialDistanceM(Number.NaN)).toBe(0);
    expect(normalizeInitialDistanceM(12.5)).toBe(12_500);
    expect(normalizeInitialDistanceM(999_999)).toBe(200_000_000);
  });

  it("createGearItem 建立合法裝備", () => {
    const gear = createGearItem({
      id: "g1",
      name: "  Gravel  Bike ",
      type: "bike",
      addedAtMs: 1_700_000_000_000,
      initialDistanceKm: 1_200,
      maintenanceIntervalKm: 500,
    });
    expect(gear).toEqual({
      id: "g1",
      name: "Gravel Bike",
      type: "bike",
      addedAtMs: 1_700_000_000_000,
      initialDistanceM: 1_200_000,
      maintenanceIntervalKm: 500,
    });
  });

  it("normalizeGearItems 略過壞資料並保留保養欄位", () => {
    expect(normalizeGearItems(null)).toEqual([]);
    expect(normalizeGearItems("nope")).toEqual([]);
    const items = normalizeGearItems([
      {
        id: "ok",
        name: "公路車",
        type: "bike",
        addedAtMs: 1,
        initialDistanceM: 5_000,
        maintenanceIntervalKm: 800,
        lastMaintenanceAtMs: 2,
        lastMaintenanceDistanceM: 3_000,
      },
      { id: "no-name", name: "   " },
      { name: "no-id" },
      null,
    ]);
    expect(items).toHaveLength(1);
    expect(items[0].lastMaintenanceAtMs).toBe(2);
    expect(items[0].lastMaintenanceDistanceM).toBe(3_000);
  });

  it("calculateGearUsage 以名稱比對累計里程（不分大小寫與空白）", () => {
    const gear = makeGear({ name: "Road Bike" });
    const usage = calculateGearUsage(gear, [
      makeRecord({ id: "a", equipment: "road bike", distance: 20_000 }),
      makeRecord({ id: "b", equipment: "  ROAD   BIKE ", distance: 30_000 }),
      makeRecord({ id: "c", equipment: "MTB", distance: 99_000 }),
      makeRecord({ id: "d", equipment: undefined, distance: 99_000 }),
    ]);
    expect(usage.totalDistanceM).toBe(50_000);
  });

  it("calculateGearUsage 加上既有里程並計算保養進度", () => {
    const gear = makeGear({ initialDistanceM: 900_000, maintenanceIntervalKm: 1_000 });
    const usage = calculateGearUsage(gear, [
      makeRecord({ equipment: "公路車 A", distance: 150_000 }),
    ]);
    expect(usage.totalDistanceM).toBe(1_050_000);
    expect(usage.distanceSinceMaintenanceM).toBe(1_050_000);
    expect(usage.maintenanceDue).toBe(true);
    expect(usage.maintenanceProgress).toBe(1);
  });

  it("calculateGearUsage 未設定保養間隔時不觸發提醒", () => {
    const gear = makeGear({ maintenanceIntervalKm: 0 });
    const usage = calculateGearUsage(gear, [
      makeRecord({ equipment: "公路車 A", distance: 500_000 }),
    ]);
    expect(usage.maintenanceDue).toBe(false);
    expect(usage.maintenanceProgress).toBe(0);
  });

  it("calculateGearUsage 尊重上次保養基準", () => {
    const gear = makeGear({
      maintenanceIntervalKm: 1_000,
      lastMaintenanceDistanceM: 900_000,
    });
    const usage = calculateGearUsage(gear, [
      makeRecord({ equipment: "公路車 A", distance: 50_000 }),
    ]);
    expect(usage.totalDistanceM).toBe(50_000);
    expect(usage.distanceSinceMaintenanceM).toBe(0);
    expect(usage.maintenanceDue).toBe(false);
  });

  it("calculateGearUsage 對非有限距離安全", () => {
    const gear = makeGear();
    const usage = calculateGearUsage(gear, [
      makeRecord({ equipment: "公路車 A", distance: Number.NaN }),
    ]);
    expect(usage.totalDistanceM).toBe(0);
  });

  it("calculateAllGearUsage 把已達保養門檻的排在最前", () => {
    const usages = calculateAllGearUsage(
      [
        makeGear({ id: "fresh", name: "新車", maintenanceIntervalKm: 1_000 }),
        makeGear({ id: "due", name: "舊車", maintenanceIntervalKm: 100 }),
      ],
      [
        makeRecord({ id: "a", equipment: "舊車", distance: 200_000 }),
        makeRecord({ id: "b", equipment: "新車", distance: 10_000 }),
      ],
    );
    expect(usages.map((entry) => entry.gear.id)).toEqual(["due", "fresh"]);
  });

  it("resolveGearMaintenanceDue 只回已達門檻者", () => {
    const usages = calculateAllGearUsage(
      [
        makeGear({ id: "due", name: "舊車", maintenanceIntervalKm: 100 }),
        makeGear({ id: "fresh", name: "新車", maintenanceIntervalKm: 1_000 }),
      ],
      [makeRecord({ equipment: "舊車", distance: 200_000 })],
    );
    expect(resolveGearMaintenanceDue(usages).map((entry) => entry.gear.id)).toEqual([
      "due",
    ]);
  });

  it("markGearMaintained 回傳新陣列並重設保養基準", () => {
    const gears = [makeGear({ id: "g1", maintenanceIntervalKm: 100 })];
    const usages = calculateAllGearUsage(gears, [
      makeRecord({ equipment: "公路車 A", distance: 200_000 }),
    ]);
    const updated = markGearMaintained(gears, "g1", usages, 1_700_000_000_000);
    expect(updated).not.toBe(gears);
    expect(gears[0].lastMaintenanceAtMs).toBeUndefined();
    expect(updated[0].lastMaintenanceAtMs).toBe(1_700_000_000_000);
    expect(updated[0].lastMaintenanceDistanceM).toBe(200_000);

    const after = calculateGearUsage(updated[0], [
      makeRecord({ equipment: "公路車 A", distance: 200_000 }),
    ]);
    expect(after.distanceSinceMaintenanceM).toBe(0);
    expect(after.maintenanceDue).toBe(false);
  });

  it("markGearMaintained 對未知 id 不變更任何裝備", () => {
    const gears = [makeGear({ id: "g1" })];
    const updated = markGearMaintained(gears, "missing", [], 1);
    expect(updated).toEqual(gears);
  });

  it("formatGearDistance 未滿 1 km 以公尺呈現", () => {
    expect(formatGearDistance(0)).toBe("0.0 km");
    expect(formatGearDistance(500)).toBe("500 m");
    expect(formatGearDistance(1_500)).toBe("1.5 km");
    expect(formatGearDistance(Number.NaN)).toBe("0.0 km");
  });

  it("loadGearItems／saveGearItems 走本機儲存並可往返", async () => {
    storage.store.clear();
    expect(await loadGearItems()).toEqual([]);

    const items = [makeGear({ id: "persisted", name: "通勤車" })];
    await saveGearItems(items);
    expect(storage.store.has(GEAR_ITEMS_STORAGE_KEY)).toBe(true);
    expect(await loadGearItems()).toEqual(items);
  });

  it("loadGearItems 對壞資料回空清單", async () => {
    storage.store.set(GEAR_ITEMS_STORAGE_KEY, "{not json");
    expect(await loadGearItems()).toEqual([]);
    storage.store.set(GEAR_ITEMS_STORAGE_KEY, JSON.stringify([{ id: "x" }]));
    expect(await loadGearItems()).toEqual([]);
  });
});
