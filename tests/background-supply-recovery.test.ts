import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  isSmartSupplyCountdownReached,
  resolveSmartSupplyCountdownRestore,
  shouldRestoreBackgroundSupplyReminder,
} from "../lib/background-supply-recovery";

describe("background supply reminder recovery（倒數制 R43）", () => {
  it("restores a newly persisted background reminder when no foreground modal is pending", () => {
    expect(
      shouldRestoreBackgroundSupplyReminder({
        persistedPending: true,
        countdownDue: false,
        pendingInForeground: false,
      }),
    ).toBe(true);
  });

  it("restores a smart reminder whose countdown expired while the app was in the background", () => {
    expect(
      shouldRestoreBackgroundSupplyReminder({
        persistedPending: false,
        countdownDue: true,
        pendingInForeground: false,
      }),
    ).toBe(true);
  });

  it("does not reopen a reminder already pending or confirmed in the foreground", () => {
    expect(
      shouldRestoreBackgroundSupplyReminder({
        persistedPending: true,
        countdownDue: true,
        pendingInForeground: true,
      }),
    ).toBe(false);
  });

  it("只有到期時間已過才視為到期，缺值或非法值一律未到期", () => {
    expect(
      isSmartSupplyCountdownReached({ dueAtMs: 1_000, nowMs: 999 }),
    ).toBe(false);
    expect(
      isSmartSupplyCountdownReached({ dueAtMs: 1_000, nowMs: 1_000 }),
    ).toBe(true);
    expect(
      isSmartSupplyCountdownReached({ dueAtMs: 1_000, nowMs: 5_000 }),
    ).toBe(true);
    expect(isSmartSupplyCountdownReached({ dueAtMs: null, nowMs: 5_000 })).toBe(
      false,
    );
    expect(
      isSmartSupplyCountdownReached({ dueAtMs: Number.NaN, nowMs: 5_000 }),
    ).toBe(false);
    expect(
      isSmartSupplyCountdownReached({ dueAtMs: 1_000, nowMs: Number.NaN }),
    ).toBe(false);
  });

  it("回到前景時只有到期且前景沒有待確認彈窗才恢復", () => {
    expect(
      resolveSmartSupplyCountdownRestore({
        dueAtMs: 1_000,
        nowMs: 2_000,
        pendingInForeground: false,
      }),
    ).toBe(true);
    expect(
      resolveSmartSupplyCountdownRestore({
        dueAtMs: 3_000,
        nowMs: 2_000,
        pendingInForeground: false,
      }),
    ).toBe(false);
    expect(
      resolveSmartSupplyCountdownRestore({
        dueAtMs: 1_000,
        nowMs: 2_000,
        pendingInForeground: true,
      }),
    ).toBe(false);
  });

  it("routes modal and notification confirmation through bulk supply notification cleanup", () => {
    const mapSource = readFileSync(
      resolve(process.cwd(), "app/(tabs)/map.tsx"),
      "utf8",
    );
    expect(
      mapSource.match(/void clearAllSupplyNotifications\(\);/g)?.length,
    ).toBeGreaterThanOrEqual(2);
  });

  it("將使用者點擊通知導回導航頁，並只恢復待確認彈窗而不把它當成已補給", () => {
    const rootSource = readFileSync(
      resolve(process.cwd(), "app/_layout.tsx"),
      "utf8",
    );
    const mapSource = readFileSync(
      resolve(process.cwd(), "app/(tabs)/map.tsx"),
      "utf8",
    );
    const actionSource = readFileSync(
      resolve(process.cwd(), "lib/supply-notification-actions.ts"),
      "utf8",
    );
    expect(rootSource).toContain('onOpen: () => router.replace("/map")');
    expect(actionSource).toContain('action.action === "open"');
    expect(mapSource).toContain('if (action.action === "open")');
    expect(mapSource).toContain("setCalorieAlert(true);");
    expect(mapSource).toContain("setWaterAlert(true);");
    expect(mapSource).toContain("不得視為已補給");
    expect(mapSource).not.toMatch(
      /action\.kind === "calorie"[\s\S]{0,220}setBackgroundSupplyReminderPending\("calorie", true\)/,
    );
    expect(mapSource).not.toMatch(
      /action\.kind === "water"[\s\S]{0,220}setBackgroundSupplyReminderPending\("water", true\)/,
    );
  });

  it("以前景確認版號保護背景舊快照，避免已補給後再次彈出相同提醒", () => {
    const backgroundSource = readFileSync(
      resolve(process.cwd(), "lib/background-location.ts"),
      "utf8",
    );

    const backgroundStateSource = readFileSync(resolve(process.cwd(), "lib/background-state.ts"), "utf8");
    expect(backgroundStateSource).toContain("mutateBackgroundSupplyState");
    expect(backgroundSource).toContain(
      "persistBackgroundStatePreservingSupplyMutations",
    );
    expect(backgroundStateSource).toContain("supplyReminderMutationVersion");
  });

  it("維持 Android 高優先級補給頻道、通知原生設定與定位前景服務", () => {
    const feedbackSource = readFileSync(
      resolve(process.cwd(), "lib/feedback-service.ts"),
      "utf8",
    );
    const backgroundSource = readFileSync(
      resolve(process.cwd(), "lib/background-location.ts"),
      "utf8",
    );
    const configSource = readFileSync(
      resolve(process.cwd(), "app.config.ts"),
      "utf8",
    );
    expect(feedbackSource).toContain('setNotificationChannelAsync("supply"');
    expect(feedbackSource).toContain(
      "importance: Notifications.AndroidImportance.MAX",
    );
    // 門檻制下不再有「預約未來時間」的智慧補給通知；Android 高優先級「supply」頻道
    // 仍由即時通知使用（前景 showSupplyNotification／背景任務達門檻時發出）。
    expect(feedbackSource).toContain('channelId: "supply"');
    expect(backgroundSource).toContain("foregroundService:");
    expect(backgroundSource).toContain("killServiceOnDestroy: false");
    expect(configSource).toContain('"expo-notifications"');
    expect(configSource).toContain("isAndroidForegroundServiceEnabled: true");
  });
});
