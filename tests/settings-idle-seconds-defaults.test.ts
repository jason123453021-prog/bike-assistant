import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  AUTO_RECENTER_SEC_BOUNDS,
  PREVIOUS_DEFAULT_AUTO_RECENTER_SEC,
  PREVIOUS_DEFAULT_TOUCH_GUARD_AUTO_RELOCK_SEC,
  RIDE_IDLE_SECONDS_SCHEMA_VERSION,
  TOUCH_GUARD_AUTO_RELOCK_SEC_BOUNDS,
  migrateAutoRecenterSec,
  migrateIdleSecondsSetting,
  migrateTouchGuardAutoRelockSec,
} from "../lib/settings-context";

const source = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8").replace(/\s+/g, " ");

const settingsContextSource = source("lib/settings-context.tsx");

describe("騎乘閒置秒數預設值改為 10 秒並相容舊資料", () => {
  it("預設值為 10 秒", () => {
    expect(settingsContextSource).toContain("autoRecenterSec: 10");
    expect(settingsContextSource).toContain("touchGuardAutoRelockSec: 10");
    expect(RIDE_IDLE_SECONDS_SCHEMA_VERSION).toBe(1);
  });

  it("停留在舊預設值的資料會升級為 10 秒", () => {
    expect(PREVIOUS_DEFAULT_TOUCH_GUARD_AUTO_RELOCK_SEC).toBe(3);
    expect(PREVIOUS_DEFAULT_AUTO_RECENTER_SEC).toBe(12);

    expect(migrateTouchGuardAutoRelockSec(3, undefined)).toBe(10);
    expect(migrateAutoRecenterSec(12, undefined)).toBe(10);
    expect(migrateTouchGuardAutoRelockSec(3, 0)).toBe(10);
    expect(migrateAutoRecenterSec(12, 0)).toBe(10);
    expect(migrateTouchGuardAutoRelockSec("3")).toBe(10);
    expect(migrateAutoRecenterSec("12")).toBe(10);
  });

  it("使用者手動調整過的數值一律保留", () => {
    expect(migrateTouchGuardAutoRelockSec(20, undefined)).toBe(20);
    expect(migrateAutoRecenterSec(30, undefined)).toBe(30);
    expect(migrateTouchGuardAutoRelockSec(3, RIDE_IDLE_SECONDS_SCHEMA_VERSION)).toBe(3);
    expect(migrateAutoRecenterSec(12, RIDE_IDLE_SECONDS_SCHEMA_VERSION)).toBe(12);
    expect(migrateTouchGuardAutoRelockSec("20", "1")).toBe(20);
  });

  it("缺漏或超界數值安全收斂於既有範圍", () => {
    expect(migrateTouchGuardAutoRelockSec(undefined, undefined)).toBe(10);
    expect(migrateAutoRecenterSec(undefined, undefined)).toBe(10);
    expect(migrateTouchGuardAutoRelockSec("abc", undefined)).toBe(10);
    expect(migrateTouchGuardAutoRelockSec(0, undefined)).toBe(10);
    expect(migrateTouchGuardAutoRelockSec(-5, undefined)).toBe(10);
    expect(migrateTouchGuardAutoRelockSec(999, undefined)).toBe(TOUCH_GUARD_AUTO_RELOCK_SEC_BOUNDS.max);
    expect(migrateAutoRecenterSec(1, undefined)).toBe(AUTO_RECENTER_SEC_BOUNDS.min);
    expect(migrateIdleSecondsSetting(11.6, 3, 10, undefined, AUTO_RECENTER_SEC_BOUNDS)).toBe(12);
  });

  it("設定頁、地圖計時器與遷移版本號使用同一個設定來源", () => {
    const settingsSource = source("app/(tabs)/settings.tsx");
    const mapSource = source("app/(tabs)/map.tsx");

    expect(settingsSource).toContain("updateSettings({ autoRecenterSec");
    expect(mapSource).toContain("settings.autoRecenterSec * 1000");
    expect(mapSource).toContain("settings.touchGuardAutoRelockSec * 1000");
    expect(settingsContextSource).toContain("rideIdleSecondsSchemaVersion: RIDE_IDLE_SECONDS_SCHEMA_VERSION");
    expect(settingsContextSource).toMatch(/migrateTouchGuardAutoRelockSec\(\s*saved\.touchGuardAutoRelockSec/);
    expect(settingsContextSource).toMatch(/migrateAutoRecenterSec\(saved\.autoRecenterSec/);
  });
});
