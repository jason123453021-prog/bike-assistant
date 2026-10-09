import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8").replace(/\s+/g, " ");

const feedbackSource = source("lib/feedback-service.ts");
const mapSource = source("app/(tabs)/map.tsx");

describe("R39 騎乘常駐通知（需求 2）", () => {
  it("以 sticky 通知建立不可被使用者滑掉的常駐通知", () => {
    expect(feedbackSource).toContain(
      "export async function showRidingNotification(): Promise<void>",
    );
    // sticky → Android setOngoing(true)：使用者無法滑掉。
    expect(feedbackSource).toContain("sticky: true");
    // autoDismiss: false → 點擊通知後仍保留，直到結束騎乘才移除。
    expect(feedbackSource).toContain("autoDismiss: false");
    expect(feedbackSource).toContain("identifier: RIDING_NOTIFICATION_ID");
    // Android 的頻道只能由 trigger 指定（content.channelId 不會被原生內容建構器讀取）。
    expect(feedbackSource).toContain('trigger: { channelId: "ride_status" }');
  });

  it("建立 LOW 重要性的 ride_status 頻道（狀態列可見、不發聲）", () => {
    expect(feedbackSource).toContain('setNotificationChannelAsync("ride_status"');
    expect(feedbackSource).toContain(
      "importance: Notifications.AndroidImportance.LOW",
    );
  });

  it("開始騎乘時顯示、結束騎乘時以同一識別碼取消", () => {
    expect(mapSource).toContain("void showRidingNotification();");
    expect(mapSource).toContain("await cancelRidingNotification();");
    expect(feedbackSource).toContain(
      'const RIDING_NOTIFICATION_ID = "bike-assistant-riding-status";',
    );
    expect(feedbackSource).toContain(
      "dismissNotificationAsync(RIDING_NOTIFICATION_ID)",
    );
  });

  it("不再以高頻速度／距離通知干擾騎乘專注", () => {
    expect(mapSource).not.toContain("showRidingNotification(speedKmh");
    expect(feedbackSource).not.toContain("void speed;");
  });
});
