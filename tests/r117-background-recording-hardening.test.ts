import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";


import {
  buildCompactBackupSession,
  RECOVERY_BACKUP_MAX_TRACK_POINTS,
} from "../lib/ride-recovery/ride-session-recovery";
import {
  loadBatteryOptimizationPromptVersion,
  saveBatteryOptimizationPromptVersion,
  shouldPromptBatteryOptimization,
} from "../lib/background-recording-guard";

const projectRoot = resolve(__dirname, "..");

const LOCALES = [
  "ar-SA",
  "de-DE",
  "en-US",
  "es-ES",
  "fr-FR",
  "it-IT",
  "ja-JP",
  "ko-KR",
  "nl-NL",
  "pt-BR",
  "ru-RU",
  "zh-CN",
  "zh-TW",
] as const;

function makeSession(pointCount: number) {
  const trackPoints = Array.from({ length: pointCount }, (_, index) => ({
    timestamp: 1_700_000_000_000 + index * 3_000,
    latitude: 25.03 + index * 0.0001,
    longitude: 121.56 + index * 0.0001,
    altitude: 10 + index,
    speed: 6,
  }));
  return {
    id: "session-1",
    startTime: 1_700_000_000_000,
    lastUpdateTime: 1_700_000_000_000 + pointCount * 3_000,
    isActive: true,
    trackPoints,
    stats: {
      totalDistance: 12_345,
      totalTime: 3_600_000,
      totalElevationGain: 210,
      totalElevationLoss: 200,
      maxAltitude: 220,
      minAltitude: 10,
      caloriesBurned: 800,
      waterLoss: 600,
      averageSpeed: 12.3,
      maxSpeed: 42,
    },
  };
}

describe("R117：AsyncStorage 容量（背景持續記錄的根因）", () => {
  it("gradle.properties 必須把 AsyncStorage 資料庫上限提高到 50MB 以上", () => {
    const gradleProps = readFileSync(
      resolve(projectRoot, "android", "gradle.properties"),
      "utf8",
    );
    const match = gradleProps.match(/AsyncStorage_db_size_in_MB\s*=\s*(\d+)/);
    expect(match, "缺少 AsyncStorage_db_size_in_MB").not.toBeNull();
    expect(Number(match?.[1])).toBeGreaterThanOrEqual(50);
  });
});

describe("R117：恢復快照備份緊湊化", () => {
  it("點數低於上限時原樣回傳（同一參考）", () => {
    const session = makeSession(10);
    expect(buildCompactBackupSession(session)).toBe(session);
  });

  it("點數超過上限時等距抽稀，且保留首點與末點", () => {
    const session = makeSession(6_000);
    const compact = buildCompactBackupSession(session);
    expect(compact.trackPoints.length).toBeLessThanOrEqual(
      RECOVERY_BACKUP_MAX_TRACK_POINTS + 1,
    );
    expect(compact.trackPoints[0]).toBe(session.trackPoints[0]);
    expect(compact.trackPoints[compact.trackPoints.length - 1]).toBe(
      session.trackPoints[session.trackPoints.length - 1],
    );
    // 統計與其他欄位不得改變
    expect(compact.stats).toEqual(session.stats);
    expect(compact.id).toBe(session.id);
  });

  it("非法上限（0／負數／NaN）時原樣回傳，不丟失資料", () => {
    const session = makeSession(50);
    expect(buildCompactBackupSession(session, 0)).toBe(session);
    expect(buildCompactBackupSession(session, -1)).toBe(session);
    expect(buildCompactBackupSession(session, Number.NaN)).toBe(session);
  });

  it("saveRideSessionSnapshot 的備份鍵改用緊湊 session", () => {
    const source = readFileSync(
      resolve(projectRoot, "lib", "ride-recovery", "ride-session-recovery.ts"),
      "utf8",
    );
    expect(source).toContain("session: buildCompactBackupSession(session)");
    expect(source).toContain(
      "export async function clearRideSessionSnapshotKeys",
    );
  });
});

describe("R117：電池最佳化引導純函式", () => {
  it("只有 Android 且版本從未提示過時才提示", () => {
    expect(
      shouldPromptBatteryOptimization({
        platform: "android",
        lastPromptedVersion: null,
        currentVersion: "1.0.195",
      }),
    ).toBe(true);
    expect(
      shouldPromptBatteryOptimization({
        platform: "android",
        lastPromptedVersion: "1.0.194",
        currentVersion: "1.0.195",
      }),
    ).toBe(true);
    expect(
      shouldPromptBatteryOptimization({
        platform: "android",
        lastPromptedVersion: "1.0.195",
        currentVersion: "1.0.195",
      }),
    ).toBe(false);
  });

  it("非 Android、空版本號一律不提示", () => {
    expect(
      shouldPromptBatteryOptimization({
        platform: "ios",
        lastPromptedVersion: null,
        currentVersion: "1.0.195",
      }),
    ).toBe(false);
    expect(
      shouldPromptBatteryOptimization({
        platform: "android",
        lastPromptedVersion: null,
        currentVersion: "",
      }),
    ).toBe(false);
  });

  it("旗標讀寫函式可匯入", () => {
    expect(typeof loadBatteryOptimizationPromptVersion).toBe("function");
    expect(typeof saveBatteryOptimizationPromptVersion).toBe("function");
  });
});

describe("R117：原始碼接線守衛", () => {
  const mapSource = readFileSync(
    resolve(projectRoot, "app", "(tabs)", "map.tsx"),
    "utf8",
  );
  const layoutSource = readFileSync(
    resolve(projectRoot, "app", "_layout.tsx"),
    "utf8",
  );
  const rideContextSource = readFileSync(
    resolve(projectRoot, "lib", "ride-context.tsx"),
    "utf8",
  );

  it("saveRecord 寫入失敗時先釋放恢復快照空間再重試一次", () => {
    expect(rideContextSource).toContain(
      "await clearRideSessionSnapshotKeys();",
    );
    expect(rideContextSource).toContain("儲存騎乘紀錄重試仍失敗");
    // 重試前必須避免重複寫入同一筆紀錄
    expect(rideContextSource).toContain(
      "if (!retryRecords.some((item) => item.id === record.id))",
    );
  });

  it("map.tsx 在開始騎乘時呼叫引導，並以 IntentLauncher 開啟系統設定", () => {
    expect(mapSource).toContain("batteryOptimizationPromptRef.current();");
    expect(mapSource).toContain(
      "batteryOptimizationPromptRef.current = maybePromptBatteryOptimizationForRide;",
    );
    expect(mapSource).toContain(
      "IntentLauncher.ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS",
    );
    expect(mapSource).toContain('t("dashboard.batteryOptTitle")');
    expect(mapSource).toContain('t("dashboard.batteryOptGo")');
  });

  it("外部 GPX receiver 在匯入前先回到根路徑，避免閃 +not-found", () => {
    expect(layoutSource).toContain(
      "router.replace(EXTERNAL_GPX_FALLBACK_PATH);",
    );
    expect(layoutSource).toContain(
      'import { EXTERNAL_GPX_FALLBACK_PATH } from "@/lib/external-gpx-route-redirect";',

    );
  });

  it("13 個語系都有電池引導的四個鍵", () => {
    for (const locale of LOCALES) {
      const raw = readFileSync(
        resolve(
          projectRoot,
          "lib",
          "i18n",
          "locales",
          `core-ui.${locale}.json`,
        ),
        "utf8",
      );
      const data = JSON.parse(raw) as {
        dashboard?: Record<string, unknown>;
      };
      expect(typeof data.dashboard?.batteryOptTitle, locale).toBe("string");
      expect(typeof data.dashboard?.batteryOptBody, locale).toBe("string");
      expect(typeof data.dashboard?.batteryOptGo, locale).toBe("string");
      expect(typeof data.dashboard?.batteryOptLater, locale).toBe("string");
    }
  });
});