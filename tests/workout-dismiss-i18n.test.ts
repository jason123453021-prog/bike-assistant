import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const localeDir = resolve(process.cwd(), "lib/i18n/locales");
const localeFiles = readdirSync(localeDir).filter(
  (name) => name.startsWith("core-ui.") && name.endsWith(".json"),
);

/** R72 新增的 `workouts` 鍵（必須存在於全部語系）。 */
const REQUIRED_KEYS = ["dismissWorkout", "autoSportHint"];

describe("R72 課表關閉與自動運動類型 i18n", () => {
  it("13 個語系檔都存在", () => {
    expect(localeFiles.length).toBe(13);
  });

  it.each(localeFiles)("%s 具備 workouts.dismissWorkout／autoSportHint", (name) => {
    const raw = readFileSync(resolve(localeDir, name), "utf8");
    const parsed = JSON.parse(raw) as { workouts?: Record<string, string> };
    expect(parsed.workouts).toBeDefined();
    for (const key of REQUIRED_KEYS) {
      const value = parsed.workouts?.[key];
      expect(typeof value, `${name} 缺少 workouts.${key}`).toBe("string");
      expect((value ?? "").length, `${name} 的 workouts.${key} 為空`).toBeGreaterThan(0);
    }
  });

  it("zh-TW 的文案符合預期", () => {
    const raw = readFileSync(resolve(localeDir, "core-ui.zh-TW.json"), "utf8");
    const parsed = JSON.parse(raw) as { workouts: Record<string, string> };
    expect(parsed.workouts.dismissWorkout).toBe("關閉課表");
    expect(parsed.workouts.autoSportHint).toContain("自動切換");
  });
});
