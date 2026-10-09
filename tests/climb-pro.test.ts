import { describe, expect, it } from "vitest";
import {
  buildClimbProfile,
  detectClimbs,
  resolveActiveClimb,
  resolveClimbCategory,
  resolveNextClimb,
  type ClimbProfileInputPoint,
} from "../lib/climb-pro";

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

describe("ClimbPro 爬坡規劃", () => {
  it("依分數分級（HC／1／2／3／4）", () => {
    expect(resolveClimbCategory(100)).toBe("HC");
    expect(resolveClimbCategory(70)).toBe("1");
    expect(resolveClimbCategory(50)).toBe("2");
    expect(resolveClimbCategory(35)).toBe("3");
    expect(resolveClimbCategory(20)).toBe("4");
    expect(resolveClimbCategory(0)).toBe("4");
    expect(resolveClimbCategory(Number.NaN)).toBe("4");
  });

  it("剖面建立時略過距離倒退與非有限值，並沿用缺值海拔", () => {
    const profile = buildClimbProfile([
      { distanceM: 0, elevationM: 100 },
      { distanceM: 50, elevationM: null },
      { distanceM: 40, elevationM: 200 },
      { distanceM: Number.NaN, elevationM: 300 },
      { distanceM: 100, elevationM: 110 },
    ]);
    expect(profile.map((point) => point.distanceM)).toEqual([0, 50, 100]);
    // 平滑後海拔介於原始值之間。
    expect(profile[1].elevationM).toBeGreaterThan(100);
    expect(profile[1].elevationM).toBeLessThan(110);
  });

  it("偵測出單一爬坡段並計算長度、爬升與平均坡度", () => {
    const profile = buildClimbProfile(buildSyntheticProfile());
    const climbs = detectClimbs(profile);
    expect(climbs).toHaveLength(1);
    const climb = climbs[0];
    // 偵測窗（100 m）與結束保持距離（150 m）會讓偵測長度略大於實際 3 km。
    expect(climb.lengthM).toBeGreaterThan(2_800);
    expect(climb.lengthM).toBeLessThan(3_500);
    expect(climb.ascentM).toBeGreaterThan(160);
    expect(climb.ascentM).toBeLessThan(200);
    expect(climb.averageGradePct).toBeGreaterThan(4.5);
    expect(climb.averageGradePct).toBeLessThan(7);
    expect(climb.category).toBe("4");
  });

  it("太短或爬升不足的段落不會被視為爬坡", () => {
    const shortClimb = buildClimbProfile([
      { distanceM: 0, elevationM: 100 },
      { distanceM: 200, elevationM: 110 },
      { distanceM: 400, elevationM: 120 },
      { distanceM: 600, elevationM: 100 },
    ]);
    expect(detectClimbs(shortClimb)).toHaveLength(0);
  });

  it("回報目前爬坡的剩餘距離、剩餘爬升與進度", () => {
    const profile = buildClimbProfile(buildSyntheticProfile());
    const climbs = detectClimbs(profile);
    const climb = climbs[0];

    const mid = resolveActiveClimb(climbs, climb.startDistanceM + climb.lengthM / 2, profile);
    expect(mid).not.toBeNull();
    expect(mid?.remainingM).toBeCloseTo(climb.lengthM / 2, 0);
    expect(mid?.progressRatio).toBeCloseTo(0.5, 1);
    expect(mid?.remainingAscentM).toBeCloseTo(climb.ascentM / 2, 0);
    // 剩餘坡度以實際剖面計算，會因平滑尾段略低於整段平均。
    expect(mid?.remainingGradePct).toBeGreaterThan(4);

    // 不在爬坡段內時回 null。
    expect(resolveActiveClimb(climbs, 100, profile)).toBeNull();
    expect(resolveActiveClimb(climbs, 9_000, profile)).toBeNull();
  });

  it("可取得下一個尚未開始的爬坡", () => {
    const profile = buildClimbProfile(buildSyntheticProfile());
    const climbs = detectClimbs(profile);
    expect(resolveNextClimb(climbs, 0)).not.toBeNull();
    expect(resolveNextClimb(climbs, 9_000)).toBeNull();
  });

  it("空剖面與單點剖面不得拋錯", () => {
    expect(detectClimbs([])).toEqual([]);
    expect(detectClimbs([{ distanceM: 0, elevationM: 100 }])).toEqual([]);
    expect(resolveActiveClimb([], 0)).toBeNull();
  });
});
