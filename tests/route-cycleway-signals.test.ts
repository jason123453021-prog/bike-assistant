import { describe, expect, it } from "vitest";

import {
  CYCLEWAY_EXTREME_DETOUR_RATIO,
  CYCLEWAY_MAX_DETOUR_RATIO,
  LOW_TRAFFIC_SIGNAL_DENSITY_PER_KM,
  countTrafficSignals,
  isLowTrafficSignalRoute,
  selectBikeRouteCandidate,
  trafficSignalDensityPerKm,
  type RouteResult,
} from "../lib/route-service";

const route = (overrides: Partial<RouteResult>): RouteResult => ({
  coordinates: [
    { latitude: 25.0, longitude: 121.5 },
    { latitude: 25.01, longitude: 121.51 },
  ],
  distanceM: 1000,
  durationSec: 300,
  steps: [],
  ...overrides,
});

describe("自行車道優先與一般車道紅綠燈判斷", () => {
  it("預設採用自行車道候選", () => {
    const cycleway = route({ distanceM: 1000, durationSec: 300 });
    const road = route({ distanceM: 900, durationSec: 280 });

    expect(selectBikeRouteCandidate(cycleway, road)).toBe(cycleway);
  });

  it("自行車道明顯繞路且一般車道紅綠燈不多時改採一般車道", () => {
    const cycleway = route({ distanceM: 1400, durationSec: 400 });
    const road = route({ distanceM: 1000, durationSec: 300 });

    // 1.4 > 1.3 繞路門檻；每公里 1 個號誌 <= 1.2 屬於「紅綠燈不多」。
    expect(selectBikeRouteCandidate(cycleway, road, 1)).toBe(road);
  });

  it("自行車道明顯繞路但一般車道紅綠燈很多時仍優先自行車道", () => {
    const cycleway = route({ distanceM: 1400, durationSec: 400 });
    const road = route({ distanceM: 1000, durationSec: 300 });

    // 8 個號誌 / 1 km = 8 > 1.2。
    expect(selectBikeRouteCandidate(cycleway, road, 8)).toBe(cycleway);
  });

  it("繞路過於極端時即使一般車道紅綠燈很多仍改走一般車道", () => {
    const cycleway = route({ distanceM: 1700, durationSec: 600 });
    const road = route({ distanceM: 1000, durationSec: 300 });

    expect(selectBikeRouteCandidate(cycleway, road, 8)).toBe(road);
    expect(CYCLEWAY_EXTREME_DETOUR_RATIO).toBe(1.6);
  });

  it("沒有號誌資料時維持原本的保守規則（R87：繞路必須沒有換到更快才改走道路）", () => {
    // 距離比 1.25 且時間比 1.125（沒有變快）→ R87 門檻 1.15 下屬無謂繞路，改走一般車道。
    const cycleway = route({ distanceM: 1250, durationSec: 360 });
    const road = route({ distanceM: 1000, durationSec: 320 });

    expect(selectBikeRouteCandidate(cycleway, road, null)).toBe(road);
    expect(selectBikeRouteCandidate(cycleway, road)).toBe(road);

    const longCycleway = route({ distanceM: 1400, durationSec: 420 });
    expect(selectBikeRouteCandidate(longCycleway, road, null)).toBe(road);

    // 繞路 25% 但明顯更快（時間比 0.8）→ 有時間效益的繞路，維持自行車道。
    const fasterCycleway = route({ distanceM: 1250, durationSec: 256 });
    expect(selectBikeRouteCandidate(fasterCycleway, road, null)).toBe(fasterCycleway);
  });

  it("明顯更遠又更慢時改採一般車道", () => {
    const cycleway = route({ distanceM: 1150, durationSec: 400 });
    const road = route({ distanceM: 1000, durationSec: 300 });

    expect(selectBikeRouteCandidate(cycleway, road)).toBe(road);
  });

  it("單邊缺失時直接採用另一邊", () => {
    const cycleway = route({});
    const road = route({});

    expect(selectBikeRouteCandidate(null, road)).toBe(road);
    expect(selectBikeRouteCandidate(cycleway, null)).toBe(cycleway);
    expect(selectBikeRouteCandidate(null, null)).toBeNull();
  });

  it("號誌密度與低號誌判斷使用每公里門檻", () => {
    expect(trafficSignalDensityPerKm(6, 3000)).toBeCloseTo(2, 5);
    expect(LOW_TRAFFIC_SIGNAL_DENSITY_PER_KM).toBe(1.2);
    expect(CYCLEWAY_MAX_DETOUR_RATIO).toBe(1.15);

    expect(isLowTrafficSignalRoute(route({ distanceM: 5000, trafficSignalCount: 5 }))).toBe(true);
    expect(isLowTrafficSignalRoute(route({ distanceM: 5000, trafficSignalCount: 12 }))).toBe(false);
    expect(isLowTrafficSignalRoute(route({ distanceM: 5000 }))).toBe(false);
    expect(isLowTrafficSignalRoute(route({ distanceM: 5000 }), 3)).toBe(true);
  });

  it("從 Brouter messages 計算號誌化路口數量", () => {
    const messages = [
      ["header", "...", "", "", "", "", "", "", "", "way_tags", "node_tags"],
      ["1", "2", "3", "10", "0", "0", "0", "0", "0", "highway=residential", "crossing=traffic_signals"],
      ["1", "2", "3", "20", "0", "0", "0", "0", "0", "highway=residential", ""],
      ["1", "2", "3", "30", "0", "0", "0", "0", "0", "highway=cycleway", "crossing=traffic_signals;traffic_signals"],
    ];

    expect(countTrafficSignals(messages)).toBe(2);
    expect(countTrafficSignals([])).toBe(0);
    expect(countTrafficSignals(undefined)).toBe(0);
  });
});
