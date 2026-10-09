import { beforeEach, describe, expect, it, vi } from "vitest";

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

// eslint-disable-next-line import/first -- vi.mock／vi.stubGlobal 必須先執行（vitest hoist 規則）
import {
  createSavedRoute,
  deleteSavedRoute,
  findSavedRouteByName,
  loadSavedRoutes,
  normalizeSavedRouteName,
  normalizeSavedRoutes,
  saveSavedRoutes,
  SAVED_ROUTE_MAX_COUNT,
  SAVED_ROUTE_NAME_MAX_LENGTH,
  SAVED_ROUTES_STORAGE_KEY,
  upsertSavedRoute,
  type SavedRoute,
} from "../lib/saved-routes";
// eslint-disable-next-line import/first -- 同上
import type { GpxRoute } from "../lib/gpx-parser";

function makeGpx(name = "測試路線"): GpxRoute {
  return {
    name,
    points: [
      { lat: 25.0, lon: 121.0, ele: 10 },
      { lat: 25.01, lon: 121.01, ele: 20 },
    ],
    totalDistance: 1_500,
    totalAscent: 10,
    totalDescent: 0,
    estimatedDuration: 300,
    estimatedCalories: 0,
    elevationProfile: [],
    gradientDistribution: {},
    avgGradient: 0,
    maxGradient: 0,
  };
}

function makeRoute(overrides: Partial<SavedRoute> = {}): SavedRoute {
  return {
    id: "r1",
    name: "週末河濱",
    createdAtMs: 1_000,
    updatedAtMs: 1_000,
    waypoints: [
      { id: "w1", latitude: 25.0, longitude: 121.0, label: "起點" },
      { id: "w2", latitude: 25.01, longitude: 121.01, label: "終點" },
    ],
    distanceM: 1_500,
    durationSec: 300,
    gpx: makeGpx(),
    ...overrides,
  };
}

describe("已儲存路線（saved-routes，R63）", () => {
  beforeEach(() => {
    storage.store.clear();
  });

  it("normalizeSavedRouteName 去除空白並截斷過長名稱", () => {
    expect(normalizeSavedRouteName("  河濱  ")).toBe("河濱");
    expect(normalizeSavedRouteName(null)).toBe("");
    expect(normalizeSavedRouteName(42)).toBe("");
    expect(
      normalizeSavedRouteName("字".repeat(SAVED_ROUTE_NAME_MAX_LENGTH + 10)),
    ).toHaveLength(SAVED_ROUTE_NAME_MAX_LENGTH);
  });

  it("createSavedRoute 拒絕空名稱與不可用的路線幾何", () => {
    expect(
      createSavedRoute({
        id: "r1",
        name: "   ",
        waypoints: [],
        distanceM: 0,
        durationSec: 0,
        gpx: makeGpx(),
      }),
    ).toBeNull();
    expect(
      createSavedRoute({
        id: "r1",
        name: "路線",
        waypoints: [],
        distanceM: 0,
        durationSec: 0,
        gpx: { ...makeGpx(), points: [] },
      }),
    ).toBeNull();
    expect(
      createSavedRoute({
        id: "r1",
        name: "路線",
        waypoints: [],
        distanceM: 0,
        durationSec: 0,
        gpx: null,
      }),
    ).toBeNull();
    expect(
      createSavedRoute({
        id: "",
        name: "路線",
        waypoints: [],
        distanceM: 0,
        durationSec: 0,
        gpx: makeGpx(),
      }),
    ).toBeNull();
  });

  it("createSavedRoute 保留途經點名稱並對非法數值回 0", () => {
    const route = createSavedRoute({
      id: "r1",
      name: "  河濱  ",
      waypoints: [
        { id: "w1", latitude: 25, longitude: 121, label: " 內湖 " },
        { id: "w2", latitude: 25.01, longitude: 121.01 },
      ],
      distanceM: Number.NaN,
      durationSec: -5,
      gpx: makeGpx(),
      nowMs: 1_234,
    });
    expect(route).not.toBeNull();
    expect(route?.name).toBe("河濱");
    expect(route?.distanceM).toBe(0);
    expect(route?.durationSec).toBe(0);
    expect(route?.createdAtMs).toBe(1_234);
    expect(route?.waypoints[0].label).toBe("內湖");
    expect(route?.waypoints[1].label).toBe("");
  });

  it("normalizeSavedRoutes 略過壞資料並套用上限", () => {
    expect(normalizeSavedRoutes(null)).toEqual([]);
    expect(normalizeSavedRoutes("nope")).toEqual([]);
    expect(
      normalizeSavedRoutes([
        makeRoute(),
        { id: "bad", name: "壞的", gpx: null },
        null,
        { name: "沒有 id", gpx: makeGpx() },
      ]),
    ).toHaveLength(1);

    const many = Array.from({ length: SAVED_ROUTE_MAX_COUNT + 10 }, (_, index) =>
      makeRoute({ id: `r${index}`, name: `路線 ${index}` }),
    );
    expect(normalizeSavedRoutes(many)).toHaveLength(SAVED_ROUTE_MAX_COUNT);
  });

  it("upsertSavedRoute 新增時置頂、更新時保留 createdAtMs", () => {
    const first = makeRoute({ id: "r1", name: "A" });
    const second = makeRoute({ id: "r2", name: "B" });
    const added = upsertSavedRoute([first], second);
    expect(added.map((r) => r.id)).toEqual(["r2", "r1"]);

    const updated = upsertSavedRoute(added, makeRoute({ id: "r1", name: "A2" }));
    expect(updated.map((r) => r.id)).toEqual(["r1", "r2"]);
    expect(updated[0].name).toBe("A2");
    expect(updated[0].createdAtMs).toBe(first.createdAtMs);
    expect(updated[0].updatedAtMs).toBeGreaterThanOrEqual(first.updatedAtMs);
  });

  it("deleteSavedRoute 移除指定 id", () => {
    const routes = [makeRoute({ id: "r1" }), makeRoute({ id: "r2" })];
    expect(deleteSavedRoute(routes, "r1").map((r) => r.id)).toEqual(["r2"]);
    expect(deleteSavedRoute(routes, "missing")).toHaveLength(2);
  });

  it("findSavedRouteByName 忽略大小寫與前後空白", () => {
    const routes = [makeRoute({ id: "r1", name: "Weekend Loop" })];
    expect(findSavedRouteByName(routes, "  weekend loop ")?.id).toBe("r1");
    expect(findSavedRouteByName(routes, "其他")).toBeNull();
    expect(findSavedRouteByName(routes, "   ")).toBeNull();
  });

  it("儲存後可讀回同一份清單", async () => {
    const routes = [makeRoute({ id: "r1" }), makeRoute({ id: "r2", name: "B" })];
    await saveSavedRoutes(routes);
    const loaded = await loadSavedRoutes();
    expect(loaded.map((r) => r.id)).toEqual(["r1", "r2"]);
    expect(loaded[0].gpx.points).toHaveLength(2);
  });

  it("沒有資料或壞資料時回空陣列且不拋錯", async () => {
    expect(await loadSavedRoutes()).toEqual([]);
    storage.store.set(SAVED_ROUTES_STORAGE_KEY, "{not json");
    expect(await loadSavedRoutes()).toEqual([]);
  });
});
