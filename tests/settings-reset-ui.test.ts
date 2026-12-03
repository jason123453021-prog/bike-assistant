import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = process.cwd();
const settingsContextSource = readFileSync(resolve(projectRoot, "lib/settings-context.tsx"), "utf8");
const settingsScreenSource = readFileSync(resolve(projectRoot, "app/(tabs)/settings.tsx"), "utf8").replace(/\r\n/g, "\n");
const powerSavingSource = readFileSync(resolve(projectRoot, "lib/power-saving/smart-power-saving-system.ts"), "utf8");

describe("reset all settings", () => {
  it("overwrites only the dedicated settings key with cloned defaults", () => {
    // R43：`resetAllSettings` 改以 `useCallback` 包裝（穩定身分，避免 Provider value 每次重建）。
    expect(settingsContextSource).toContain(
      "const resetAllSettings = useCallback(async () =>",
    );
    expect(settingsContextSource).toContain("const next = createDefaultSettings()");
    expect(settingsContextSource).toContain("AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next))");
    expect(settingsContextSource).not.toContain("AsyncStorage.clear()");
    expect(settingsContextSource).toContain("騎乘活動、軌跡、相片與活動統計使用其他本機資料");
  });

  it("also restores the separate power-saving preferences without touching activity data", () => {
    expect(powerSavingSource).toContain("async resetSettings(): Promise<PowerSavingSettings>");
    expect(powerSavingSource).toContain("await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next))");
    expect(powerSavingSource).toContain("await this.wakeUp()");
  });

  it("requires an explicit destructive confirmation and tells the rider that activities remain", () => {
    expect(settingsScreenSource).toContain('Alert.alert(\n      t("settingsActions.resetTitle")');
    expect(settingsScreenSource).toContain('t("settingsActions.resetBody")');
    expect(settingsScreenSource).toContain("await resetAllSettings()");
    // R132：電源管理偏好抽離至 hooks/use-power-saving-settings.ts——重設走 hook 的 resetPowerSavingSettings。
    expect(settingsScreenSource).toContain("await resetPowerSavingSettings()");
    expect(settingsScreenSource).toContain('t("settingsActions.resetAllLabel")');
  });
});
