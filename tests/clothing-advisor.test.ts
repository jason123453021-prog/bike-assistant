import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  CLOTHING_LEVELS,
  CLOTHING_LEVEL_UPPER_BOUNDS,
  clothingAdviceKey,
  clothingLevelLabelKey,
  resolveClothingLevel,
} from "../lib/clothing-advisor";

const projectRoot = resolve(__dirname, "..");
const localeDir = resolve(projectRoot, "lib", "i18n", "locales");
const coreUiFiles = readdirSync(localeDir).filter(
  (name) => name.startsWith("core-ui.") && name.endsWith(".json"),
);
const navigateSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/navigate.tsx"),
  "utf8",
);

describe("R114：體感溫度穿搭建議分級", () => {
  it("七級邊界正確（freezing < 0 ≤ cold < 10 ≤ cool < 16 ≤ mild < 22 ≤ warm < 28 ≤ hot < 33 ≤ extremeHeat）", () => {
    expect(resolveClothingLevel(-0.1)).toBe("freezing");
    expect(resolveClothingLevel(0)).toBe("cold");
    expect(resolveClothingLevel(9.9)).toBe("cold");
    expect(resolveClothingLevel(10)).toBe("cool");
    expect(resolveClothingLevel(15.9)).toBe("cool");
    expect(resolveClothingLevel(16)).toBe("mild");
    expect(resolveClothingLevel(21.9)).toBe("mild");
    expect(resolveClothingLevel(22)).toBe("warm");
    expect(resolveClothingLevel(27.9)).toBe("warm");
    expect(resolveClothingLevel(28)).toBe("hot");
    expect(resolveClothingLevel(32.9)).toBe("hot");
    expect(resolveClothingLevel(33)).toBe("extremeHeat");
    expect(resolveClothingLevel(40)).toBe("extremeHeat");
  });

  it("非有限值（null／undefined／NaN／±Infinity）回 null，由呼叫端決定不顯示", () => {
    expect(resolveClothingLevel(null)).toBeNull();
    expect(resolveClothingLevel(undefined)).toBeNull();
    expect(resolveClothingLevel(Number.NaN)).toBeNull();
    expect(resolveClothingLevel(Number.POSITIVE_INFINITY)).toBeNull();
    expect(resolveClothingLevel(Number.NEGATIVE_INFINITY)).toBeNull();
  });

  it("常數尺度一致：七級齊全且上限遞增", () => {
    expect(CLOTHING_LEVELS).toHaveLength(7);
    const bounds = Object.values(CLOTHING_LEVEL_UPPER_BOUNDS);
    for (let i = 1; i < bounds.length; i += 1) {
      expect(bounds[i]).toBeGreaterThan(bounds[i - 1]);
    }
  });

  it("i18n 鍵輔助函式產出正確鍵名", () => {
    expect(clothingLevelLabelKey("freezing")).toBe("clothing.freezing");
    expect(clothingLevelLabelKey("extremeHeat")).toBe("clothing.extremeHeat");
    expect(clothingAdviceKey("cold")).toBe("clothing.adviceCold");
    expect(clothingAdviceKey("extremeHeat")).toBe("clothing.adviceExtremeHeat");
  });
});

describe("R114：穿搭卡接線與 13 語系守衛", () => {
  it("navigate.tsx 依體感溫度解析等級並渲染穿搭卡", () => {
    expect(navigateSource).toContain("resolveClothingLevel(routeWeather?.apparentTemperature)");
    expect(navigateSource).toContain('t("clothing.title")');
    expect(navigateSource).toContain("clothingLevelLabelKey(clothingLevel)");
    expect(navigateSource).toContain("clothingAdviceKey(clothingLevel)");
    expect(navigateSource).toContain('t("clothing.rainGear")');
  });

  it("13 個語系的 clothing 區塊都有 16 鍵且插值完整", () => {
    expect(coreUiFiles.length).toBe(13);
    const expectedKeys = [
      "title",
      "freezing",
      "cold",
      "cool",
      "mild",
      "warm",
      "hot",
      "extremeHeat",
      "adviceFreezing",
      "adviceCold",
      "adviceCool",
      "adviceMild",
      "adviceWarm",
      "adviceHot",
      "adviceExtremeHeat",
      "rainGear",
    ];
    for (const file of coreUiFiles) {
      const parsed = JSON.parse(
        readFileSync(resolve(localeDir, file), "utf8"),
      ) as {
        clothing?: Record<string, string>;
        dashboard?: Record<string, string>;
      };
      for (const key of expectedKeys) {
        expect(
          parsed.clothing?.[key],
          `${file} 缺少 clothing.${key}`,
        ).toBeTruthy();
      }
      // R84 教訓：插入不得破壞既有鍵。
      expect(parsed.dashboard?.feelsLike, `${file} dashboard.feelsLike 遺失`).toBeTruthy();
    }
  });
});
