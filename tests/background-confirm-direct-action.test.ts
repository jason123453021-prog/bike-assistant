import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("背景通知直接確認", () => {
  it("在導航頁掛載前先持久化「已補給」，且不強制把 App 帶到前景", () => {
    const actionSource = readFileSync(resolve(process.cwd(), "lib/supply-notification-actions.ts"), "utf8");
    const rootSource = readFileSync(resolve(process.cwd(), "app/_layout.tsx"), "utf8");
    expect(actionSource).toContain("onConfirm?:");
    expect(actionSource).toContain('action.action === "confirm"');
    // R39（需求 3）：只有點擊通知本體才導向騎乘頁；「已補給／已補水」在背景完成確認後
    // 不強制切換畫面（按鈕已設 opensAppToForeground: false）。
    expect(actionSource).toContain('if (active && action.action === "open") options?.onOpen?.();');
    expect(actionSource).toContain("opensAppToForeground: false");
    expect(rootSource).toContain("acknowledgeBackgroundSupplyReminder");
    expect(rootSource).toContain("acknowledgeBackgroundSupplyInterval");
    expect(rootSource).toContain("onConfirm: async (action)");
  });

  it("讓前景確認使用既有或離線安全補給計畫，且短暫阻止舊背景快照重開同一彈窗", () => {
    const mapSource = readFileSync(resolve(process.cwd(), "app/(tabs)/map.tsx"), "utf8");
    expect(mapSource).toContain("resolveConfirmedSupplyPlan");
    expect(mapSource).toContain("backgroundNotificationConfirmationUntilRef");
    expect(mapSource).toContain("shouldSkipWaterReminderRestore");
    expect(mapSource).toContain("restartSupplyCountdownRound");
  });
});
