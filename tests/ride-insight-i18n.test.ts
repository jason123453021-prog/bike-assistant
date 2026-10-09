import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const localeDir = resolve(process.cwd(), "lib/i18n/locales");
const localeFiles = readdirSync(localeDir).filter(
  (name) => name.startsWith("core-ui.") && name.endsWith(".json"),
);

const INSIGHT_KEYS = [
  "staminaLabel",
  "staminaRemaining",
  "powerGuideLabel",
  "powerGuideRange",
  "climbLabel",
  "climbCategory",
  "climbRemaining",
  "climbAheadLabel",
  "climbAhead",
  "routePowerLabel",
  "routePowerAhead",
] as const;

describe("R44 核心騎乘洞察 i18n", () => {
  it("所有語系都提供 insight 區塊與全部字串", () => {
    expect(localeFiles.length).toBe(13);
    for (const file of localeFiles) {
      const parsed = JSON.parse(
        readFileSync(resolve(localeDir, file), "utf8"),
      ) as { insight?: Record<string, string> };
      expect(parsed.insight, `${file} 缺少 insight 區塊`).toBeTruthy();
      for (const key of INSIGHT_KEYS) {
        expect(
          parsed.insight?.[key],
          `${file} 缺少 insight.${key}`,
        ).toBeTruthy();
      }
      // 插值變數必須齊全，否則畫面會顯示原始模板。
      expect(parsed.insight?.staminaRemaining).toContain("{{distance}}");
      expect(parsed.insight?.powerGuideRange).toContain("{{min}}");
      expect(parsed.insight?.powerGuideRange).toContain("{{max}}");
      expect(parsed.insight?.climbCategory).toContain("{{category}}");
      expect(parsed.insight?.climbRemaining).toContain("{{distance}}");
      expect(parsed.insight?.climbRemaining).toContain("{{grade}}");
      expect(parsed.insight?.climbAhead).toContain("{{distance}}");
      expect(parsed.insight?.climbAhead).toContain("{{grade}}");
      expect(parsed.insight?.routePowerAhead).toContain("{{distance}}");
      expect(parsed.insight?.routePowerAhead).toContain("{{grade}}");
    }
  });
});
