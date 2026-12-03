import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const localeDir = resolve(process.cwd(), "lib/i18n/locales");
const localeFiles = readdirSync(localeDir).filter(
  (name) => name.startsWith("core-ui.") && name.endsWith(".json"),
);

const INSIGHT_KEYS = [
  "climbLabel",
  "climbCategory",
  "climbRemaining",
  "climbAheadLabel",
  "climbAhead",
  "routePowerLabel",
  "routePowerAhead",
] as const;

describe("R44 核心騎乘洞察 i18n（R83：即時體力已移除；R100：建議功率已移除）", () => {
  it("所有語系都提供 insight 區塊與全部字串，且不得殘留已移除的體力／建議功率鍵", () => {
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
      // R83：即時體力已移除，殘留鍵代表移除不完整。
      expect(parsed.insight?.staminaLabel, `${file} 殘留 staminaLabel`).toBeUndefined();
      expect(parsed.insight?.staminaRemaining, `${file} 殘留 staminaRemaining`).toBeUndefined();
      // R100：建議功率顯示已移除，殘留鍵代表移除不完整。
      expect(parsed.insight?.powerGuideLabel, `${file} 殘留 powerGuideLabel`).toBeUndefined();
      expect(parsed.insight?.powerGuideRange, `${file} 殘留 powerGuideRange`).toBeUndefined();
      // 插值變數必須齊全，否則畫面會顯示原始模板。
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
