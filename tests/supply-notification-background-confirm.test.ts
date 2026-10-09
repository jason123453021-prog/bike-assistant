import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  resolveSupplyNotificationCategory,
  SUPPLY_NOTIFICATION_CATEGORY,
  SUPPLY_WATER_NOTIFICATION_CATEGORY,
} from "../lib/supply-notification-action-model";

const source = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8").replace(/\s+/g, " ");

describe("R39 背景補給／補水通知可直接完成（需求 3）", () => {
  it("補水類提醒使用獨立 category，能量類沿用既有 category", () => {
    expect(resolveSupplyNotificationCategory("water")).toBe(
      SUPPLY_WATER_NOTIFICATION_CATEGORY,
    );
    expect(resolveSupplyNotificationCategory("custom-water")).toBe(
      SUPPLY_WATER_NOTIFICATION_CATEGORY,
    );
    expect(resolveSupplyNotificationCategory("interval-water-time")).toBe(
      SUPPLY_WATER_NOTIFICATION_CATEGORY,
    );
    expect(resolveSupplyNotificationCategory("interval-water-distance")).toBe(
      SUPPLY_WATER_NOTIFICATION_CATEGORY,
    );
    expect(resolveSupplyNotificationCategory("calorie")).toBe(
      SUPPLY_NOTIFICATION_CATEGORY,
    );
    expect(resolveSupplyNotificationCategory("custom-energy")).toBe(
      SUPPLY_NOTIFICATION_CATEGORY,
    );
    expect(resolveSupplyNotificationCategory("interval-energy-time")).toBe(
      SUPPLY_NOTIFICATION_CATEGORY,
    );
    expect(resolveSupplyNotificationCategory("interval-energy-distance")).toBe(
      SUPPLY_NOTIFICATION_CATEGORY,
    );
  });

  it("兩個 category 的按鈕都不會把 App 強制帶到前景", () => {
    const actionsSource = source("lib/supply-notification-actions.ts");
    expect(actionsSource).toContain("SUPPLY_WATER_NOTIFICATION_CATEGORY");
    expect(actionsSource).toContain(
      'exportTranslation("notifications.confirmWater")',
    );
    expect(actionsSource).toContain("opensAppToForeground: false");
    // 能量與補水兩個 category 都必須註冊。
    expect(actionsSource.match(/setNotificationCategoryAsync\(/g)?.length).toBe(2);
  });

  it("前景與背景發出的補給通知都依 kind 選擇 category", () => {
    const feedbackSource = source("lib/feedback-service.ts");
    const actionsSource = source("lib/supply-notification-actions.ts");
    const backgroundSource = source("lib/background-location.ts");
    expect(feedbackSource).toContain(
      "categoryIdentifier: resolveSupplyNotificationCategory(type)",
    );
    // 稍後提醒（snooze）也必須沿用同一組 category 選擇邏輯。
    expect(actionsSource).toContain(
      "categoryIdentifier: resolveSupplyNotificationCategory(kind)",
    );
    expect(backgroundSource).toContain(
      'resolveSupplyNotificationCategory("calorie")',
    );
    expect(backgroundSource).toContain(
      'resolveSupplyNotificationCategory("water")',
    );
    expect(backgroundSource).toContain(
      "resolveSupplyNotificationCategory( `interval-${rule.kind}` as SupplyNotificationKind, )",
    );
  });

  it("背景完成確認後仍會持久化確認結果，只是不強制切換畫面", () => {
    const actionsSource = source("lib/supply-notification-actions.ts");
    expect(actionsSource).toContain(
      'if (active && action.action === "open") options?.onOpen?.();',
    );
    expect(actionsSource).toContain('action.action === "confirm"');
    expect(actionsSource).toContain("onConfirm?.(action)");
  });
});
