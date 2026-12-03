import { describe, expect, it } from "vitest";

import { routeLookaheadHeading } from "../lib/cog-navigation";
import {
  getAbsoluteWindLabel,
  getRelativeWindInfo,
  getWindIntensity,
} from "../lib/weather-service";

describe("風向與風強標籤", () => {
  it("依風速分級為弱／中／強，並對非有限值與負值保守回退", () => {
    expect(getWindIntensity(0)).toBe("弱");
    expect(getWindIntensity(9.9)).toBe("弱");
    expect(getWindIntensity(10)).toBe("中");
    expect(getWindIntensity(24.9)).toBe("中");
    expect(getWindIntensity(25)).toBe("強");
    expect(getWindIntensity(Number.NaN)).toBe("弱");
    expect(getWindIntensity(-5)).toBe("弱");
  });

  it("R93：未騎乘時只顯示風速，不再顯示方位文字", () => {
    expect(getAbsoluteWindLabel(20)).toBe("20 km/h");
    expect(getAbsoluteWindLabel(5)).toBe("5 km/h");
    expect(getAbsoluteWindLabel(Number.NaN)).toBe("0 km/h");
  });

  it("R93：相對風向二分類——headwindKmh >= 0 為逆風、< 0 為順風", () => {
    // 風從正前方來（來向＝行進方向）＝逆風，且 headwindKmh 為正（與 getHeadwindMs 同語意）。
    const headwind = getRelativeWindInfo(0, 0, 30);
    expect(headwind.label).toBe("逆風 30 km/h");
    expect(headwind.icon).toBe("arrow.up");
    expect(headwind.headwindKmh).toBeCloseTo(30, 5);
    expect(headwind.intensity).toBe("強");
    // 風從正後方來（來向＝行進方向反向）＝順風。
    const tailwind = getRelativeWindInfo(0, 180, 5);
    expect(tailwind.label).toBe("順風 5 km/h");
    expect(tailwind.icon).toBe("arrow.down");
    expect(tailwind.headwindKmh).toBeCloseTo(-5, 5);
    expect(tailwind.intensity).toBe("弱");
    // 側風不再細分：前半圓（angleDiff < 90 或 > 270）＝逆風、後半圓＝順風。
    expect(getRelativeWindInfo(0, 45, 20).label).toBe("逆風 20 km/h");
    expect(getRelativeWindInfo(0, 135, 20).label).toBe("順風 20 km/h");
    expect(getRelativeWindInfo(0, 225, 20).label).toBe("順風 20 km/h");
    expect(getRelativeWindInfo(0, 315, 20).label).toBe("逆風 20 km/h");
  });

  it("routeLookaheadHeading 從起點取路線行進方向，點數不足或零距離回 null", () => {
    // 起點向北 1 公里：行進方向約 0°（正北）。
    const northRoute = [
      { lat: 25.0, lon: 121.5 },
      { lat: 25.009, lon: 121.5 },
    ];
    expect(routeLookaheadHeading(northRoute, 0)).toBeCloseTo(0, 0);

    // 起點向東：行進方向約 90°。
    const eastRoute = [
      { lat: 25.0, lon: 121.5 },
      { lat: 25.0, lon: 121.511 },
    ];
    expect(routeLookaheadHeading(eastRoute, 0)).toBeCloseTo(90, 0);

    // 單點或空路線無法判定方向。
    expect(routeLookaheadHeading([{ lat: 25, lon: 121.5 }], 0)).toBeNull();
    expect(routeLookaheadHeading([], 0)).toBeNull();
  });

  it("未騎乘但有導航路線時，以路線行進方向分類順風／逆風", () => {
    // 路線向東（heading ≈ 90°）；風從東方吹來（78°）＝迎面而來＝逆風。
    const eastRoute = [
      { lat: 25.0, lon: 121.5 },
      { lat: 25.0, lon: 121.511 },
    ];
    const heading = routeLookaheadHeading(eastRoute, 0);
    expect(heading).not.toBeNull();
    const info = getRelativeWindInfo(heading ?? 0, 78, 20);
    expect(info.label).toBe("逆風 20 km/h");
    expect(info.icon).toBe("arrow.up");

    // 風從西方吹來（260°）＝從背後推＝順風。
    const tailwind = getRelativeWindInfo(heading ?? 0, 260, 20);
    expect(tailwind.label).toBe("順風 20 km/h");
    expect(tailwind.icon).toBe("arrow.down");
  });
});
