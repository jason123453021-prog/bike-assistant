import { describe, expect, it } from "vitest";

import {
  ACTIVITY_TYPES,
  activityTypeLabel,
  buildStoredActivityStatistics,
  formatPowerInterval,
  isVideoMedia,
  translatedDetailLabel,
} from "../lib/ride-detail-helpers";
import type { RideRecord } from "../lib/ride-context";

/** 建立最小可用的 RideRecord 測試資料。 */
function makeRecord(overrides: Partial<RideRecord> = {}): RideRecord {
  return {
    id: "r1",
    name: "測試",
    date: "2026-10-10T00:00:00.000Z",
    distance: 10_000,
    duration: 3_600,
    movingTime: 3_000,
    totalPausedSec: 600,
    totalAscent: 120,
    totalDescent: 100,
    minElevation: 10,
    maxElevation: 130,
    maxSpeed: 42,
    avgSpeed: 12,
    avgPower: 180,
    maxPower: 500,
    calories: 600,
    powerSource: "measured",
    caloriesSource: "measured",
    ...overrides,
  } as RideRecord;
}

describe("ride-detail-helpers", () => {
  it("活動類型選項為固定五種", () => {
    expect(ACTIVITY_TYPES).toEqual([
      "road",
      "gravel",
      "mountain",
      "commute",
      "indoor",
    ]);
  });

  it("activityTypeLabel 有值時走對應 key，未設定時回退 other", () => {
    const t = (key: string) => `T:${key}`;
    expect(activityTypeLabel("road", t)).toBe("T:detail.activityTypes.road");
    expect(activityTypeLabel(undefined, t)).toBe("T:detail.activityTypes.other");
  });

  it("isVideoMedia 依副檔名判斷，且支援 query string", () => {
    expect(isVideoMedia("file:///a/b.mp4")).toBe(true);
    expect(isVideoMedia("file:///a/b.MOV")).toBe(true);
    expect(isVideoMedia("https://x/y.webm?token=1")).toBe(true);
    expect(isVideoMedia("file:///a/b.jpg")).toBe(false);
    expect(isVideoMedia("file:///a/b.mp4x")).toBe(false);
  });

  it("formatPowerInterval 產生 s／m／m+s 三種格式", () => {
    expect(formatPowerInterval(45)).toBe("45s");
    expect(formatPowerInterval(180)).toBe("3m");
    expect(formatPowerInterval(200)).toBe("3m20s");
  });

  it("translatedDetailLabel 查得到就翻譯，查不到原樣回傳", () => {
    const t = (key: string) => `T:${key}`;
    expect(translatedDetailLabel(t, "距離")).toBe("T:share.distance");
    expect(translatedDetailLabel(t, "未知標籤")).toBe("未知標籤");
  });

  it("buildStoredActivityStatistics 以移動時間為分母並保留功率證據", () => {
    const stats = buildStoredActivityStatistics(makeRecord());
    expect(stats.movingTimeSec).toBe(3_000);
    expect(stats.pausedTimeSec).toBe(600);
    expect(stats.distanceM).toBe(10_000);
    expect(stats.averagePowerW).toBe(180);
    expect(stats.maxPowerW).toBe(500);
    // 180 W × 3000 s = 540 kJ
    expect(stats.totalWorkKj).toBeCloseTo(540, 5);
  });

  it("buildStoredActivityStatistics 在無功率證據時不假裝有功率", () => {
    const stats = buildStoredActivityStatistics(
      makeRecord({
        powerSource: "unavailable",
        avgPower: 0,
        maxPower: 0,
        powerHistory: [],
      }),
    );
    expect(stats.averagePowerW).toBeUndefined();
    expect(stats.maxPowerW).toBeUndefined();
  });

  it("buildStoredActivityStatistics 缺少 movingTime 時以 duration 扣除暫停時間", () => {
    const stats = buildStoredActivityStatistics(
      makeRecord({ movingTime: undefined, duration: 3_600, totalPausedSec: 600 }),
    );
    expect(stats.movingTimeSec).toBe(3_000);
  });
});
