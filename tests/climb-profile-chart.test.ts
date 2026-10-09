import { describe, expect, it } from "vitest";
import {
  buildClimbProfile,
  detectClimbs,
  resolveUpcomingClimbInfo,
  type ClimbProfileInputPoint,
} from "../lib/climb-pro";
import {
  buildClimbChartData,
  CLIMB_CHART_MAX_POINTS,
} from "../lib/climb-profile-chart";

/** 產生「2 km 平路 → 3 km 6% 爬坡 → 1 km 平路」的剖面（每 50 m 一點）。 */
function buildSyntheticProfile(): ClimbProfileInputPoint[] {
  const points: ClimbProfileInputPoint[] = [];
  let distance = 0;
  let elevation = 100;
  const push = () => points.push({ distanceM: distance, elevationM: elevation });

  for (let index = 0; index <= 40; index += 1) {
    push();
    distance += 50;
  }
  for (let index = 0; index < 60; index += 1) {
    elevation += 50 * 0.06;
    push();
    distance += 50;
  }
  for (let index = 0; index < 20; index += 1) {
    push();
    distance += 50;
  }
  return points;
}

const profile = buildClimbProfile(buildSyntheticProfile());
const climbs = detectClimbs(profile);
const climb = climbs[0];

describe("ClimbPro 坡度剖面圖資料（R45）", () => {
  it("建立正規化圖表資料，x／y 皆落在 0–1", () => {
    const chart = buildClimbChartData({
      profile,
      segment: climb,
      currentDistanceM: climb.startDistanceM + climb.lengthM / 2,
    });
    expect(chart).not.toBeNull();
    expect(chart?.points.length).toBeGreaterThan(2);
    for (const point of chart!.points) {
      expect(point.x).toBeGreaterThanOrEqual(0);
      expect(point.x).toBeLessThanOrEqual(1);
      expect(point.y).toBeGreaterThanOrEqual(0);
      expect(point.y).toBeLessThanOrEqual(1);
      expect(point.distanceM).toBeGreaterThanOrEqual(0);
      expect(point.distanceM).toBeLessThanOrEqual(climb.lengthM + 1);
    }
    expect(chart?.lengthM).toBe(climb.lengthM);
    expect(chart?.ascentM).toBe(climb.ascentM);
    expect(chart?.maxElevationM).toBeGreaterThan(chart!.minElevationM);
  });

  it("目前位置會換算成正規化 X", () => {
    const mid = buildClimbChartData({
      profile,
      segment: climb,
      currentDistanceM: climb.startDistanceM + climb.lengthM / 2,
    });
    expect(mid?.currentX).toBeCloseTo(0.5, 1);

    const before = buildClimbChartData({
      profile,
      segment: climb,
      currentDistanceM: climb.startDistanceM - 5_000,
    });
    expect(before?.currentX).toBe(0);

    const after = buildClimbChartData({
      profile,
      segment: climb,
      currentDistanceM: climb.endDistanceM + 5_000,
    });
    expect(after?.currentX).toBe(1);
  });

  it("降採樣不超過 maxPoints，且一定包含終點", () => {
    const chart = buildClimbChartData({
      profile,
      segment: climb,
      currentDistanceM: climb.startDistanceM,
      maxPoints: 10,
    });
    expect(chart?.points.length).toBeLessThanOrEqual(11);
    expect(chart?.points[chart.points.length - 1].distanceM).toBeCloseTo(
      climb.lengthM,
      0,
    );
  });

  it("預設取樣點數不超過 CLIMB_CHART_MAX_POINTS", () => {
    const chart = buildClimbChartData({
      profile,
      segment: climb,
      currentDistanceM: climb.startDistanceM,
    });
    expect(chart?.points.length).toBeLessThanOrEqual(CLIMB_CHART_MAX_POINTS + 1);
  });

  it("剖面不足或長度為 0 時回 null", () => {
    expect(
      buildClimbChartData({
        profile: [],
        segment: climb,
        currentDistanceM: 0,
      }),
    ).toBeNull();
    expect(
      buildClimbChartData({
        profile,
        segment: { ...climb, lengthM: 0 },
        currentDistanceM: 0,
      }),
    ).toBeNull();
  });

  it("非有限的目前距離不會產生 NaN 的 currentX", () => {
    const chart = buildClimbChartData({
      profile,
      segment: climb,
      currentDistanceM: Number.NaN,
    });
    expect(chart?.currentX).toBeNull();
  });

  it("可取得前方爬坡與距離（無須匯入路線）", () => {
    const upcoming = resolveUpcomingClimbInfo(climbs, 0);
    expect(upcoming).not.toBeNull();
    expect(upcoming?.distanceToStartM).toBeGreaterThan(0);
    expect(upcoming?.segment.category).toBe(climb.category);

    // 已在爬坡中時，下一個爬坡不存在。
    expect(
      resolveUpcomingClimbInfo(climbs, climb.startDistanceM + 100),
    ).toBeNull();
    expect(resolveUpcomingClimbInfo([], 0)).toBeNull();
  });
});
