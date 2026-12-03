import { describe, expect, it, vi } from "vitest";
import {
  applyDemElevationCorrection,
  DEM_MIN_ROUTE_POINTS,
  interpolateElevations,
  sampleRouteIndices,
  sumElevationDeltas,
} from "../lib/elevation-correction";
import type { LocationPoint } from "../lib/ride-context";

// `lib/release-safe-log.ts` 以 React Native 全域 `__DEV__` 決定是否輸出診斷；
// vitest 的 node 環境沒有這個全域，必須先補上（設為 false 等同 release 行為）。
vi.stubGlobal("__DEV__", false);

function makeRoute(count: number, ascentPerPoint = 1): LocationPoint[] {
  return Array.from({ length: count }, (_, index) => ({
    latitude: 25 + index * 0.0001,
    longitude: 121 + index * 0.0001,
    altitude: 100 + index * ascentPerPoint,
    timestamp: index * 1000,
    speed: 5,
    accuracy: 5,
  }));
}

describe("DEM 海拔修正（R89）", () => {
  it("sampleRouteIndices：必含首尾且數量受限", () => {
    const indices = sampleRouteIndices(1000, 100);
    expect(indices).not.toBeNull();
    expect(indices!.length).toBeLessThanOrEqual(100);
    expect(indices![0]).toBe(0);
    expect(indices![indices!.length - 1]).toBe(999);
    expect(sampleRouteIndices(1, 100)).toBeNull();
  });

  it("interpolateElevations：線性內插回全長且端點吻合", () => {
    const full = interpolateElevations([0, 10], [100, 200], 11);
    expect(full).not.toBeNull();
    expect(full![0]).toBeCloseTo(100);
    expect(full![10]).toBeCloseTo(200);
    expect(full![5]).toBeCloseTo(150);
  });

  it("sumElevationDeltas：只累計正負差", () => {
    const result = sumElevationDeltas([100, 150, 120, 180]);
    expect(result.ascentM).toBe(110);
    expect(result.descentM).toBe(30);
  });

  it("applyDemElevationCorrection：成功時以 DEM 重建爬升", async () => {
    const route = makeRoute(50);
    const fetchFn = vi.fn(async () => {
      // 50 點 → 50 個海拔：0→49 公尺的穩定上坡。
      return Array.from({ length: 50 }, (_, index) => 200 + index);
    });
    const result = await applyDemElevationCorrection({ route, fetchFn });
    expect(result).not.toBeNull();
    expect(result!.totalAscentM).toBe(49);
    expect(result!.maxElevationM).toBe(249);
    expect(result!.minElevationM).toBe(200);
  });

  it("applyDemElevationCorrection：API 失敗回 null（退回 GPS 海拔）", async () => {
    const route = makeRoute(50);
    const fetchFn = vi.fn(async () => null);
    expect(await applyDemElevationCorrection({ route, fetchFn })).toBeNull();
  });

  it("applyDemElevationCorrection：點數不足直接回 null", async () => {
    const fetchFn = vi.fn(async () => [1, 2, 3]);
    expect(
      await applyDemElevationCorrection({
        route: makeRoute(DEM_MIN_ROUTE_POINTS - 1),
        fetchFn,
      }),
    ).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("applyDemElevationCorrection：長軌跡先抽稀到上限內再單批請求", async () => {
    const route = makeRoute(250);
    const fetchFn = vi.fn(async (url: string) => {
      // 每批的點數＝緯度逗號數＋1（經度同數量）。
      const commas = url.split(",").length - 1;
      const count = commas / 2 + 1;
      return Array.from({ length: count }, (_, index) => 100 + index);
    });
    const result = await applyDemElevationCorrection({ route, fetchFn });
    expect(result).not.toBeNull();
    // 250 點 → 先抽稀為 100 個取樣點 → 單批請求（不超過 DEM_SAMPLE_MAX_POINTS）。
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});
