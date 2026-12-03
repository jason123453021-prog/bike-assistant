/**
 * R110：技術債處理測試。
 *
 * 涵蓋：
 * 1. settings-controls.tsx 抽離契約（6 個子元件＋樣式＋無 `colors: any`）。
 * 2. settings.tsx 瘦身契約（改用新元件、子元件定義與專屬樣式已移除）。
 * 3. 死碼盤點契約（`lib/background-auto-pause.ts` 為刻意保留——map.tsx 使用 2 函式、
 *    3 個測試檔作規格對齊；不得誤刪）。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const projectRoot = resolve(__dirname, "..");
const read = (p: string) => readFileSync(resolve(projectRoot, p), "utf8");

describe("R110：settings-controls 抽離契約", () => {
  const controlsSource = read("components/settings-controls.tsx");
  const settingsSource = read("app/(tabs)/settings.tsx");

  it("新檔必須 export 6 個子元件與樣式", () => {
    for (const name of [
      "SectionHeader",
      "SettingsCategory",
      "Divider",
      "NumberRow",
      "TextRow",
      "ToggleRow",
    ]) {
      expect(controlsSource).toContain(`export function ${name}`);
    }
    expect(controlsSource).toContain("export const settingsControlStyles");
  });


  it("不得使用 colors: any（§3.1）——一律 ThemeColorPalette", () => {
    expect(controlsSource).toContain("ThemeColorPalette");
    expect(controlsSource).not.toContain("colors: any");
    expect(settingsSource).not.toContain("colors: any");
  });

  it("settings.tsx 必須改用新元件，且子元件定義與專屬樣式已移除", () => {
    expect(settingsSource).toContain('from "@/components/settings-controls"');
    expect(settingsSource).not.toContain("function ToggleRow");
    expect(settingsSource).not.toContain("function SectionHeader");
    expect(settingsSource).not.toContain("function SettingsCategory");
    // 子元件專屬樣式已移除（主元件仍保留 row／rowCopy／rowLabel／rowHint）。
    expect(settingsSource).not.toContain("  categoryCard: {");
    expect(settingsSource).not.toContain("  sectionHeader: {");
    expect(settingsSource).toContain("  row: {");
    expect(settingsSource).toContain("  rowHint:");
  });

  it("settings.tsx 必須瘦身（主元件 + 樣式 < 3,900 行；R127 熱門路線來源區塊 +30 行）", () => {
    const lines = settingsSource.split(/\r?\n/).length;
    expect(lines).toBeLessThan(3_900);
  });
});


describe("R110：死碼盤點契約", () => {
  it("lib/background-auto-pause.ts 為刻意保留（非死碼）", () => {
    // map.tsx 透過 useGpsHandler 使用 normalizeAutoPauseSpeedKmh／resolveAutoPauseResumeThresholdKmh（R95 前景自動暫停）。
    const hookSource = read("lib/use-gps-handler.ts");
    expect(hookSource).toContain('from "@/lib/background-auto-pause"');
    // 3 個測試檔以 advanceBackgroundAutoPause 做規格對齊（背景任務本身已不呼叫——R92 契約）。
    const backgroundSource = read("lib/background-location.ts");
    expect(backgroundSource).not.toContain("advanceBackgroundAutoPause");
    for (const testFile of [
      "tests/background-auto-pause.test.ts",
      "tests/core-recording-navigation-supply.test.ts",
      "tests/strava-auto-pause-alignment.test.ts",
    ]) {
      expect(read(testFile)).toContain("advanceBackgroundAutoPause");
    }
  });
});
