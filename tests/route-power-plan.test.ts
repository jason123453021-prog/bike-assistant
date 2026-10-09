import { describe, expect, it } from "vitest";
import {
  buildRoutePowerPlan,
  estimateTargetSpeedMs,
  ROUTE_POWER_MAX_SEGMENTS,
  ROUTE_POWER_MIN_SPEED_KMH,
  ROUTE_POWER_MAX_SPEED_KMH,
  type RoutePowerPlanInput,
} from "../lib/route-power-plan";
import type { ClimbProfilePoint } from "../lib/climb-pro";

/** 產生「前 1 km 平路 → 之後 2 km 8% 爬坡」的剖面（每 100 m 一點）。 */
function buildProfile(): ClimbProfilePoint[] {
  const points: ClimbProfilePoint[] = [];
  let distance = 0;
  let elevation = 100;
  for (let index = 0; index <= 10; index += 1) {
    points.push({ distanceM: distance, elevationM: elevation });
    distance += 100;
  }
  for (let index = 0; index < 20; index += 1) {
    elevation += 100 * 0.08;
    points.push({ distanceM: distance, elevationM: elevation });
    distance += 100;
  }
  return points;
}

const baseInput: RoutePowerPlanInput = {
  profile: buildProfile(),
  currentDistanceM: 0,
  wBalJ: 20_000,
  cpW: 250,
  ftpW: 250,
  riderWeightKg: 70,
  bikeWeightKg: 9,
  headwindMs: 0,
  airDensityKgM3: 1.225,
};

describe("路線功率指引（R45）", () => {
  it("依坡度估算目標速度並夾在合理範圍", () => {
    expect(estimateTargetSpeedMs(0)).toBeCloseTo(25 / 3.6, 6);
    expect(estimateTargetSpeedMs(10)).toBeLessThan(estimateTargetSpeedMs(0));
    expect(estimateTargetSpeedMs(-10)).toBeGreaterThan(estimateTargetSpeedMs(0));
    expect(estimateTargetSpeedMs(100)).toBeCloseTo(
      ROUTE_POWER_MIN_SPEED_KMH / 3.6,
      6,
    );
    expect(estimateTargetSpeedMs(-100)).toBeCloseTo(
      ROUTE_POWER_MAX_SPEED_KMH / 3.6,
      6,
    );
    expect(estimateTargetSpeedMs(Number.NaN)).toBeCloseTo(25 / 3.6, 6);
  });

  it("建立前瞻分段計畫，且上坡段建議功率高於平路段", () => {
    const plan = buildRoutePowerPlan(baseInput);
    expect(plan.segments.length).toBeGreaterThan(1);
    expect(plan.currentTargetPowerW).toBe(plan.segments[0].targetPowerW);

    const flat = plan.segments[0];
    const climb = plan.segments.find((segment) => segment.gradePct > 5);
    expect(climb).toBeTruthy();
    expect(climb!.targetPowerW).toBeGreaterThan(flat.targetPowerW);
    expect(climb!.minPowerW).toBeLessThan(climb!.targetPowerW);
    expect(climb!.maxPowerW).toBeGreaterThan(climb!.targetPowerW);
  });

  it("分段起點依 segmentM 遞增，且不超過上限", () => {
    const plan = buildRoutePowerPlan({ ...baseInput, segmentM: 200 });
    expect(plan.segments.length).toBeLessThanOrEqual(ROUTE_POWER_MAX_SEGMENTS);
    plan.segments.forEach((segment, index) => {
      expect(segment.startDistanceM).toBe(index * 200);
      expect(segment.lengthM).toBeGreaterThan(0);
    });
  });

  it("剖面在目前位置之後不足時回空計畫", () => {
    expect(
      buildRoutePowerPlan({ ...baseInput, currentDistanceM: 999_999 }),
    ).toEqual({ segments: [], currentTargetPowerW: null });
    expect(
      buildRoutePowerPlan({ ...baseInput, profile: [] }),
    ).toEqual({ segments: [], currentTargetPowerW: null });
  });

  it("體力不足時建議功率被下修", () => {
    const fresh = buildRoutePowerPlan(baseInput);
    const tired = buildRoutePowerPlan({ ...baseInput, wBalJ: 0 });
    const freshClimb = fresh.segments.find((segment) => segment.gradePct > 5);
    const tiredClimb = tired.segments.find((segment) => segment.gradePct > 5);
    expect(tiredClimb!.targetPowerW).toBeLessThanOrEqual(
      freshClimb!.targetPowerW,
    );
  });

  it("逆風會提高建議功率", () => {
    const calm = buildRoutePowerPlan(baseInput);
    const windy = buildRoutePowerPlan({ ...baseInput, headwindMs: 6 });
    expect(windy.segments[0].targetPowerW).toBeGreaterThanOrEqual(
      calm.segments[0].targetPowerW,
    );
  });

  it("非有限值輸入不得產生 NaN", () => {
    const plan = buildRoutePowerPlan({
      ...baseInput,
      currentDistanceM: Number.NaN,
      wBalJ: Number.NaN,
      cpW: Number.NaN,
      ftpW: Number.NaN,
      headwindMs: Number.NaN,
      airDensityKgM3: Number.NaN,
    });
    for (const segment of plan.segments) {
      expect(Number.isFinite(segment.targetPowerW)).toBe(true);
      expect(Number.isFinite(segment.gradePct)).toBe(true);
    }
  });
});
