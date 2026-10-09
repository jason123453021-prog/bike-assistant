import { describe, expect, it } from "vitest";

import {
  getAbsoluteWindLabel,
  getCompassLabel,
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

  it("將風的來向角度轉為 8 方位，並正規化超出範圍的角度", () => {
    expect(getCompassLabel(0)).toBe("北");
    expect(getCompassLabel(45)).toBe("東北");
    expect(getCompassLabel(78)).toBe("東");
    expect(getCompassLabel(90)).toBe("東");
    expect(getCompassLabel(180)).toBe("南");
    expect(getCompassLabel(270)).toBe("西");
    expect(getCompassLabel(359)).toBe("北");
    expect(getCompassLabel(-90)).toBe("西");
    expect(getCompassLabel(450)).toBe("東");
    expect(getCompassLabel(Number.NaN)).toBe("");
  });

  it("未騎乘時以絕對風向呈現，避免預設北向把側風誤判", () => {
    expect(getAbsoluteWindLabel(78, 20)).toBe("東風 20 km/h");
    expect(getAbsoluteWindLabel(0, 5)).toBe("北風 5 km/h");
    expect(getAbsoluteWindLabel(Number.NaN, 12)).toBe("風 12 km/h");
    expect(getAbsoluteWindLabel(90, Number.NaN)).toBe("東風 0 km/h");
  });

  it("相對風向仍以真實航向計算，且強度與 getWindIntensity 一致", () => {
    const crosswind = getRelativeWindInfo(0, 78, 20);
    expect(crosswind.label).toBe("左側風 20 km/h");
    expect(crosswind.intensity).toBe("中");
    expect(getRelativeWindInfo(0, 0, 30).intensity).toBe("強");
    expect(getRelativeWindInfo(0, 0, 5).intensity).toBe("弱");
  });
});
