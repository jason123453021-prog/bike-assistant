import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8").replace(/\s+/g, " ");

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
    // 在 use-gps-handler.ts 中：`currentRound ?? createSupplyCountdownRound(supplyPlan, currentState.elapsed)`
    expect(gpsHandlerSource).toContain("currentRound ?? createSupplyCountdownRound(supplyPlan, currentState.elapsed)");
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
    // shouldCommandCameraMove 和 shouldCommandBearingChange 在 use-gps-handler.ts 中
    expect(gpsHandlerSource).toContain("shouldCommandCameraMove({");
    expect(gpsHandlerSource).toContain("shouldCommandBearingChange({");
    // distanceSinceLastCommandM: movementSinceCamera 在 use-gps-handler.ts 中
    expect(gpsHandlerSource).toContain("distanceSinceLastCommandM: movementSinceCamera");
    expect(mapSource).toContain("onMapRotateEnd={handleMapRotateEnd}");
    expect(mapSource).toContain("scheduleAutoRecenter()");
    expect(powerSavingSource).toContain("brightnessSession");
    expect(powerSavingSource).toContain("session !== this.brightnessSession");
  });

  it("R95：前景自動暫停已還原——看門狗與恢復閾值重新接線（僅前台生效）", () => {
    // normalizeAutoPauseSpeedKmh 在 use-gps-handler.ts 中
    expect(gpsHandlerSource).toContain("normalizeAutoPauseSpeedKmh(Number(speed) * 3.6)");
    expect(mapSource).toContain("lastForegroundLocationSampleAtRef");
    // R95：缺樣本看門狗、恢復閾值與自動恢復接線已還原。
    // shouldRunMissingSampleWatchdog 在 map.tsx 中呼叫（定義於 background-trail-continuity.ts）
    expect(mapSource).toContain("shouldRunMissingSampleWatchdog(");
    expect(mapSource).toContain("stillForSeconds: policy.stillForSeconds");
    expect(mapSource).toContain("rideStartedAtMs: rideStartedAtMsRef.current");
    expect(gpsHandlerSource).toContain("resolveAutoPauseResumeThresholdKmh(");
    // hasReliableMovement && speedKmh >= autoPauseResumeThresholdKmh 在 use-gps-handler.ts 中
    expect(gpsHandlerSource).toContain("hasReliableMovement && speedKmh >= autoPauseResumeThresholdKmh");
    // R95 混合契約：暫停與恢復一律以前景閘門——App 在背景時不自動暫停／恢復。
    // 實際代碼在 use-gps-handler.ts 的 GPS 訂閱 effect 開頭以 shouldTrackRideLocation 檢查前景狀態
    expect(gpsHandlerSource).toContain("shouldTrackRideLocation(mapRideActive, isAppForeground)");
    // paused 狀態檢查在 use-gps-handler.ts 中：currentState.status === "paused"
    expect(gpsHandlerSource).toContain('currentState.status === "paused"');
  });
});
