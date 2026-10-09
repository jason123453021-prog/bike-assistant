import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = resolve(__dirname, "..");

describe("彈窗與系統通知同步清理守門", () => {
  it("清除補給通知時，同時處理已呈現及未到期排程的通知", () => {
    const source = readFileSync(
      resolve(projectRoot, "lib/feedback-service.ts"),
      "utf8",
    );
    expect(source).toContain("getPresentedNotificationsAsync()");
    expect(source).toContain("getAllScheduledNotificationsAsync()");
    expect(source).toContain(
      'notification.request.content.data?.type === "supply_reminder"',
    );
    expect(source).toContain(
      'notification.content.data?.type === "supply_reminder"',
    );
    expect(source).not.toContain(
      'notification.request.content.data?.type === "daylight_alert"',
    );
    expect(source).not.toContain(
      'notification.content.data?.type === "daylight_alert"',
    );
  });

  it("補給確認、自訂補給確認與稍後關閉均會清除對應通知", () => {
    const source = readFileSync(
      resolve(projectRoot, "app/(tabs)/map.tsx"),
      "utf8",
    )
      .replace(/\s+/g, " ")
      .replace(/\(\s+/g, "(");
    // R57：補給 Modal 的 props 計算已抽離到 `components/supply-alert-modal.tsx`。
    const alertSource = readFileSync(
      resolve(projectRoot, "components/supply-alert-modal.tsx"),
      "utf8",
    )
      .replace(/\s+/g, " ")
      .replace(/\(\s+/g, "(");
    expect(source).not.toContain("clearAllDaylightAlertNotifications");
    expect(source).toContain("void clearAllSupplyNotifications()");
    expect(alertSource).toContain(
      "void onClearAllSupplyNotifications().finally(() => {",
    );
    expect(alertSource).toContain('onSnoozeSupply("calorie", undefined, true)');
    expect(alertSource).toContain('onSnoozeSupply("water", undefined, true)');
    expect(alertSource).toContain("sortedActiveAlerts.forEach((id) =>");
    expect(alertSource).toContain("Object.entries(intervalSupplyAlerts)");
    expect(alertSource).toContain("SupplyIntervalKind");
    expect(alertSource).toContain("onSnoozeSupply(");
  });
});
