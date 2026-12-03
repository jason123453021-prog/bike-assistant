import { describe, expect, it } from "vitest";
import {
  buildClimbProfile,
  detectClimbs,
  detectDescents,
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
  it("依分數分級（HC／1／2／3／4；Garmin 尺度＝長度 m × 坡度 %）", () => {
    expect(resolveClimbCategory(70_000)).toBe("HC");
    expect(resolveClimbCategory(50_000)).toBe("1");
    expect(resolveClimbCategory(35_000)).toBe("2");
    expect(resolveClimbCategory(20_000)).toBe("3");
    expect(resolveClimbCategory(9_000)).toBe("4");
    expect(resolveClimbCategory(0)).toBe("4");
    expect(resolveClimbCategory(Number.NaN)).toBe("4");
  });

  it("分數公式對標 Garmin：score = 長度(m) × 平均坡度(%)，500 m×7% 級別的坡會被判定", () => {
    // 每 50 m 一點（即時騎乘剖面為每 20 m，密度足夠讓 100 m 滾動窗運作）：
    // 1 km 平路 → 600 m 的 8% 坡 → 600 m 平路。
    const points: ClimbProfileInputPoint[] = [];
    let distance = 0;
    let elevation = 100;
    const push = () => points.push({ distanceM: distance, elevationM: elevation });
    for (let index = 0; index <= 20; index += 1) {
      push();
      distance += 50;
    }
    for (let index = 0; index < 12; index += 1) {
      elevation += 50 * 0.08;
      push();
      distance += 50;
    }
    for (let index = 0; index < 12; index += 1) {
      push();
      distance += 50;
    }
    const climbs = detectClimbs(buildClimbProfile(points));
    expect(climbs).toHaveLength(1);
    const climb = climbs[0];
    // 公式等價：score 必須等於「長度(m) × 平均坡度(%)」（Garmin 官方公式）。
    expect(climb.score).toBeCloseTo(climb.lengthM * climb.averageGradePct, 6);
    // 600 m × 8% = 4800，超過預設 medium 門檻 3500 → 判定為爬坡且為 Cat 4。
    expect(climb.score).toBeGreaterThanOrEqual(3_500);
    expect(climb.category).toBe("4");
  });

  it("平均坡度低於 3% 的長坡不算爬坡（Garmin 三條件之一）", () => {
    // 1.2 km 長但只有 2% 平均坡度：長度與爬升都夠，仍應被平均坡度條件排除。
    const profile = buildClimbProfile([
      { distanceM: 0, elevationM: 100 },
      { distanceM: 1_200, elevationM: 124 },
      { distanceM: 1_600, elevationM: 124 },
    ]);
    expect(detectClimbs(profile)).toHaveLength(0);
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
    // 3 km × 6% ≈ 18000 → Garmin 尺度屬 Cat 3（16000 以上）。
    expect(climb.category).toBe("3");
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

  it("偵測下坡段：長度、下降量與平均坡度為負值（Garmin 下坡開關對標）", () => {
    // 每 50 m 一點：1 km 平路 → 600 m 的 −8% 下坡 → 600 m 平路。
    const points: ClimbProfileInputPoint[] = [];
    let distance = 0;
    let elevation = 200;
    const push = () => points.push({ distanceM: distance, elevationM: elevation });
    for (let index = 0; index <= 20; index += 1) {
      push();
      distance += 50;
    }
    for (let index = 0; index < 12; index += 1) {
      elevation -= 50 * 0.08;
      push();
      distance += 50;
    }
    for (let index = 0; index < 12; index += 1) {
      push();
      distance += 50;
    }
    const descents = detectDescents(buildClimbProfile(points));
    expect(descents).toHaveLength(1);
    const descent = descents[0];
    expect(descent.descentM).toBeGreaterThan(30);
    // 偵測窗（100 m）與結束保持距離（150 m）讓偵測長度略大於實際 600 m，
    // 平均坡度因此被稀釋（與爬坡測試同一寬鬆度）。
    expect(descent.averageGradePct).toBeLessThan(-4);
    expect(descent.averageGradePct).toBeGreaterThan(-8);
    // 分數 = 長度(m) × 平均坡度絕對值(%)，與爬坡同尺度。
    expect(descent.score).toBeCloseTo(descent.lengthM * Math.abs(descent.averageGradePct), 6);
    expect(descent.score).toBeGreaterThanOrEqual(3_500);
    expect(descent.category).toBe("4");
  });

  it("同一剖面可同時存在爬坡與下坡段，互不干擾", () => {
    const points: ClimbProfileInputPoint[] = [];
    let distance = 0;
    let elevation = 100;
    const push = () => points.push({ distanceM: distance, elevationM: elevation });
    for (let index = 0; index <= 20; index += 1) {
      push();
      distance += 50;
    }
    for (let index = 0; index < 12; index += 1) {
      elevation += 50 * 0.08;
      push();
      distance += 50;
    }
    for (let index = 0; index < 12; index += 1) {
      push();
      distance += 50;
    }
    for (let index = 0; index < 12; index += 1) {
      elevation -= 50 * 0.08;
      push();
      distance += 50;
    }
    for (let index = 0; index < 12; index += 1) {
      push();
      distance += 50;
    }
    const profile = buildClimbProfile(points);
    expect(detectClimbs(profile)).toHaveLength(1);
    expect(detectDescents(profile)).toHaveLength(1);
  });

  it("平均坡度不足 −3% 的長下坡不算下坡段", () => {
    const profile = buildClimbProfile([
      { distanceM: 0, elevationM: 200 },
      { distanceM: 1_200, elevationM: 176 },
      { distanceM: 1_600, elevationM: 176 },
    ]);
    expect(detectDescents(profile)).toHaveLength(0);
  });
});
