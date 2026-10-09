import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8")
    .replace(/\s+/g, " ")
    .replace(/\(\s+/g, "(")
    .replace(/,\s*\)/g, ")");
const mapSource = source("app/(tabs)/map.tsx");
const settingsSource = source("app/(tabs)/settings.tsx");
const settingsContextSource = source("lib/settings-context.tsx");
const feedbackSource = source("lib/feedback-service.ts");
const backgroundSource = source("lib/background-location.ts");
const idleAutoPauseSource = source("lib/idle-auto-pause.ts");
const routeSnapshotSource = source("lib/route-estimate-snapshot.ts");
const powerSavingSource = source(
  "lib/power-saving/smart-power-saving-system.ts",
);
const lossTextSource = source("components/supply-loss-text.tsx");

describe("rider-focus experience guards", () => {
  it("suppresses frequent foreground riding banners and sounds", () => {
    expect(feedbackSource).toContain("shouldShowAlert: false");
    expect(feedbackSource).toContain("shouldPlaySound: false");
    expect(feedbackSource).toContain("避免頂端橫幅與提示音干擾騎乘專注");
    expect(mapSource).not.toContain("showRidingNotification(speedKmh");
  });

  it("uses configurable automatic relock after guard unlock", () => {
    expect(settingsContextSource).toContain("touchGuardAutoRelockSec: number");
    expect(settingsContextSource).toContain("touchGuardAutoRelockSec: 10");
    expect(settingsSource).toContain('t("settingsDetail.autoRelock")');
    expect(mapSource).toContain("settings.touchGuardAutoRelockSec * 1000");
  });

  it("keeps the supply countdown running on absolute time, even while stationary", () => {
    // 倒數制（R43）：倒數以絕對時間計時，暫停不停止；背景以到期時間判定。
    expect(backgroundSource).toContain("smartCalorieCountdownDueAtMs");
    expect(backgroundSource).toContain("smartWaterCountdownDueAtMs");
    expect(backgroundSource).toContain("isSmartSupplyCountdownReached({");
    // 暫停補償緩衝已完全移除：背景不再保存任何「本輪暫停秒數」供下一輪折抵。
    expect(backgroundSource).not.toContain("consumeBackgroundSmartSupplyPauseSec");
    expect(backgroundSource).not.toContain("smartCalorieCountdownPausedTotalMs");
    expect(mapSource).toContain("currentRound ?? createSupplyCountdownRound");
    // 讀值葉節點不再有每秒計時器，地圖頁也不再持有每秒 state。
    expect(lossTextSource).toContain("React.memo(SupplyLossText)");
    expect(lossTextSource).not.toContain("setInterval");
    expect(mapSource).not.toContain("setSmartSupplyCountdownNowMs");
    expect(mapSource).not.toContain("applyPausedRecoveryToNextSupplyPlan");
    expect(mapSource).not.toContain("refreshSmartSupplyCountdown");
  });

  it("uses a shared carbohydrate serving setting for live and route supply plans", () => {
    expect(settingsSource).toContain('t("settingsDetail.servingCarbohydrate")');
    expect(settingsContextSource).toContain(
      "energyServingCarbohydrateG: number",
    );
    expect(mapSource).toContain(
      "energyServingCarbohydrateG: settings.energyServingCarbohydrateG",
    );
    expect(routeSnapshotSource).toContain(
      "energyServingCarbohydrateG: input.energyServingCarbohydrateG",
    );
  });

  it("keeps user-controlled map orientation, delayed recentering, and screen brightness wake-up guarded", () => {
    expect(mapSource).toContain("settings.autoRecenterSec * 1000");
    // R19：跟隨鏡頭改由節流器判斷（距離 + 間隔），不再用固定 8 公尺門檻每次取樣下命令。
    expect(mapSource).toContain("shouldCommandCameraMove({");
    expect(mapSource).toContain("distanceSinceLastCommandM: movementSinceCamera");
    expect(mapSource).toContain("shouldCommandBearingChange({");
    expect(mapSource).toContain("onMapRotateEnd={handleMapRotateEnd}");
    expect(mapSource).toContain("scheduleAutoRecenter()");
    expect(powerSavingSource).toContain("brightnessSession");
    expect(powerSavingSource).toContain("session !== this.brightnessSession");
  });

  it("normalizes missing GPS speed, applies the governed 10-second watchdog, and resumes only with credible movement", () => {
    expect(mapSource).toContain(
      "normalizeAutoPauseSpeedKmh(Number(speed) * 3.6)",
    );
    expect(mapSource).toContain("lastForegroundLocationSampleAtRef");
    // 靜止門檻改由純函式 shouldAutoPauseOnMissingSamples 依 policy.stillForSeconds 判定，
    // 並補上「按下開始後等待第一筆定位」的寬限期，避免一開始就誤判為靜止。
    // R18：看門狗改由 shouldRunMissingSampleWatchdog 包一層「僅前景生效」，
    // 避免 App 在背景（樣本由背景任務提供）時被誤判靜止而暫停。
    expect(mapSource).toContain("shouldRunMissingSampleWatchdog(");
    expect(mapSource).toContain("stillForSeconds: policy.stillForSeconds");
    expect(mapSource).toContain("rideStartedAtMs: rideStartedAtMsRef.current");
    expect(idleAutoPauseSource).toContain(
      "Math.max(1, input.stillForSeconds) * 1_000",
    );
    expect(idleAutoPauseSource).toContain("RIDE_START_GPS_GRACE_SEC");
    expect(mapSource).toContain("resolveAutoPauseResumeThresholdKmh(");
    expect(mapSource).toContain(
      "hasReliableMovement && speedKmh >= autoPauseResumeThresholdKmh",
    );
  });
});
