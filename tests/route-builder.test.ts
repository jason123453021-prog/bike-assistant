import { describe, expect, it } from "vitest";

import {
  appendRouteWaypoint,
  canAddRouteWaypoint,
  canBuildRoute,
  createRouteWaypoint,
  formatWaypointIndex,
  moveRouteWaypoint,
  normalizeRouteWaypoints,
  normalizeWaypointLabel,
  removeRouteWaypoint,
  ROUTE_BUILDER_MAX_WAYPOINTS,
  ROUTE_BUILDER_MIN_LEG_M,
  ROUTE_WAYPOINT_LABEL_MAX_LENGTH,
  toRouteCoordinates,
  totalWaypointDistanceM,
  waypointLegDistanceM,
  waypointLegDistancesM,
  type RouteWaypoint,
} from "../lib/route-builder";

function makeWaypoint(id: string, latitude: number, longitude: number): RouteWaypoint {
  return { id, latitude, longitude, label: "" };
}

describe("路線建立（route-builder）", () => {
  it("createRouteWaypoint 拒絕非法座標與空 id", () => {
    expect(createRouteWaypoint({ id: "a", latitude: 25, longitude: 121 })).toEqual({
      id: "a",
      latitude: 25,
      longitude: 121,
      label: "",
    });
    expect(createRouteWaypoint({ id: "", latitude: 25, longitude: 121 })).toBeNull();
    expect(createRouteWaypoint({ id: "a", latitude: 91, longitude: 121 })).toBeNull();
    expect(createRouteWaypoint({ id: "a", latitude: 25, longitude: 181 })).toBeNull();
    expect(
      createRouteWaypoint({ id: "a", latitude: Number.NaN, longitude: 121 }),
    ).toBeNull();
    expect(createRouteWaypoint({ id: "a", latitude: "25", longitude: 121 })).toBeNull();
  });

  it("createRouteWaypoint 保留使用者輸入的地址／地標名稱（R63）", () => {
    expect(
      createRouteWaypoint({
        id: "a",
        latitude: 25,
        longitude: 121,
        label: "  內湖大全聯  ",
      }),
    ).toEqual({ id: "a", latitude: 25, longitude: 121, label: "內湖大全聯" });
    // 非字串或未提供 → 空字串（UI 會退回「第 N 點」）。
    expect(
      createRouteWaypoint({ id: "a", latitude: 25, longitude: 121, label: 42 }),
    ).toEqual({ id: "a", latitude: 25, longitude: 121, label: "" });
    expect(
      createRouteWaypoint({ id: "a", latitude: 25, longitude: 121, label: "   " }),
    ).toEqual({ id: "a", latitude: 25, longitude: 121, label: "" });
  });

  it("normalizeWaypointLabel 截斷過長名稱", () => {
    const long = "字".repeat(ROUTE_WAYPOINT_LABEL_MAX_LENGTH + 20);
    expect(normalizeWaypointLabel(long)).toHaveLength(
      ROUTE_WAYPOINT_LABEL_MAX_LENGTH,
    );
    expect(normalizeWaypointLabel(null)).toBe("");
    expect(normalizeWaypointLabel(undefined)).toBe("");
  });

  it("normalizeRouteWaypoints 略過壞資料並套用上限", () => {
    expect(normalizeRouteWaypoints(null)).toEqual([]);
    expect(normalizeRouteWaypoints("nope")).toEqual([]);
    expect(
      normalizeRouteWaypoints([
        { id: "a", latitude: 25, longitude: 121, label: "起點" },
        { id: "b", latitude: 999, longitude: 121 },
        null,
        { latitude: 25, longitude: 121 },
      ]),
    ).toEqual([{ id: "a", latitude: 25, longitude: 121, label: "起點" }]);

    const many = Array.from({ length: 20 }, (_, index) => ({
      id: `w${index}`,
      latitude: 25 + index * 0.01,
      longitude: 121,
    }));
    expect(normalizeRouteWaypoints(many)).toHaveLength(ROUTE_BUILDER_MAX_WAYPOINTS);
  });

  it("waypointLegDistanceM 以 Haversine 計算並對同點回 0", () => {
    const a = makeWaypoint("a", 25, 121);
    const b = makeWaypoint("b", 25.01, 121);
    const distance = waypointLegDistanceM(a, b);
    // 0.01 度緯度 ≈ 1112 m。
    expect(distance).toBeGreaterThan(1_000);
    expect(distance).toBeLessThan(1_200);
    expect(waypointLegDistanceM(a, a)).toBe(0);
  });

  it("canAddRouteWaypoint 依上限判斷", () => {
    expect(canAddRouteWaypoint([])).toBe(true);
    const full = Array.from({ length: ROUTE_BUILDER_MAX_WAYPOINTS }, (_, index) =>
      makeWaypoint(`w${index}`, 25 + index * 0.01, 121),
    );
    expect(canAddRouteWaypoint(full)).toBe(false);
  });

  it("canBuildRoute 需要至少兩點且相鄰點不重複", () => {
    expect(canBuildRoute([])).toBe(false);
    expect(canBuildRoute([makeWaypoint("a", 25, 121)])).toBe(false);
    expect(
      canBuildRoute([makeWaypoint("a", 25, 121), makeWaypoint("b", 25.01, 121)]),
    ).toBe(true);
    // 兩點距離 < 20 m 視為重複。
    expect(
      canBuildRoute([makeWaypoint("a", 25, 121), makeWaypoint("b", 25.00001, 121)]),
    ).toBe(false);
  });

  it("appendRouteWaypoint 加入合法點並拒絕過近或超限", () => {
    const start = makeWaypoint("a", 25, 121);
    const appended = appendRouteWaypoint([start], makeWaypoint("b", 25.01, 121));
    expect(appended).toHaveLength(2);

    // 與前一點距離 < 20 m → 不變更。
    const tooClose = appendRouteWaypoint(appended, makeWaypoint("c", 25.01001, 121));
    expect(tooClose).toHaveLength(2);

    // null → 不變更。
    expect(appendRouteWaypoint(appended, null)).toHaveLength(2);

    // 已達上限 → 不變更。
    const full = Array.from({ length: ROUTE_BUILDER_MAX_WAYPOINTS }, (_, index) =>
      makeWaypoint(`w${index}`, 25 + index * 0.01, 121),
    );
    expect(appendRouteWaypoint(full, makeWaypoint("extra", 26, 121))).toHaveLength(
      ROUTE_BUILDER_MAX_WAYPOINTS,
    );
  });

  it("appendRouteWaypoint 不變更輸入陣列", () => {
    const original = [makeWaypoint("a", 25, 121)];
    const appended = appendRouteWaypoint(original, makeWaypoint("b", 25.01, 121));
    expect(original).toHaveLength(1);
    expect(appended).not.toBe(original);
  });

  it("removeRouteWaypoint 移除指定 id", () => {
    const waypoints = [
      makeWaypoint("a", 25, 121),
      makeWaypoint("b", 25.01, 121),
      makeWaypoint("c", 25.02, 121),
    ];
    expect(removeRouteWaypoint(waypoints, "b").map((w) => w.id)).toEqual(["a", "c"]);
    expect(removeRouteWaypoint(waypoints, "missing")).toHaveLength(3);
  });

  it("moveRouteWaypoint 前後移動並在邊界時不變更", () => {
    const waypoints = [
      makeWaypoint("a", 25, 121),
      makeWaypoint("b", 25.01, 121),
      makeWaypoint("c", 25.02, 121),
    ];
    expect(moveRouteWaypoint(waypoints, "c", -1).map((w) => w.id)).toEqual([
      "a",
      "c",
      "b",
    ]);
    expect(moveRouteWaypoint(waypoints, "a", 1).map((w) => w.id)).toEqual([
      "b",
      "a",
      "c",
    ]);
    expect(moveRouteWaypoint(waypoints, "a", -1).map((w) => w.id)).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(moveRouteWaypoint(waypoints, "c", 1).map((w) => w.id)).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(moveRouteWaypoint(waypoints, "missing", 1)).toHaveLength(3);
  });

  it("toRouteCoordinates 只保留經緯度", () => {
    expect(toRouteCoordinates([makeWaypoint("a", 25, 121)])).toEqual([
      { latitude: 25, longitude: 121 },
    ]);
  });

  it("waypointLegDistancesM 與 totalWaypointDistanceM 加總各段", () => {
    const waypoints = [
      makeWaypoint("a", 25, 121),
      makeWaypoint("b", 25.01, 121),
      makeWaypoint("c", 25.02, 121),
    ];
    const legs = waypointLegDistancesM(waypoints);
    expect(legs).toHaveLength(2);
    expect(totalWaypointDistanceM(waypoints)).toBeCloseTo(legs[0] + legs[1], 6);
    expect(waypointLegDistancesM([makeWaypoint("a", 25, 121)])).toEqual([]);
    expect(totalWaypointDistanceM([])).toBe(0);
  });

  it("ROUTE_BUILDER_MIN_LEG_M 為 20 m", () => {
    expect(ROUTE_BUILDER_MIN_LEG_M).toBe(20);
  });

  it("formatWaypointIndex 由 1 起算並對非法值安全", () => {
    expect(formatWaypointIndex(0)).toBe("1");
    expect(formatWaypointIndex(4)).toBe("5");
    expect(formatWaypointIndex(-1)).toBe("1");
    expect(formatWaypointIndex(Number.NaN)).toBe("1");
  });
});
