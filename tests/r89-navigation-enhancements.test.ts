import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8");

const mapSource = readFileSync(
  resolve(process.cwd(), "app/(tabs)/map.tsx"),
  "utf8",
);
const bannerSource = readFileSync(
  resolve(process.cwd(), "components/live-segment-banner.tsx"),
  "utf8",
);
const panelSource = readFileSync(
  resolve(process.cwd(), "components/workout-progress-panel.tsx"),
  "utf8",
);
const workoutsSource = readFileSync(
  resolve(process.cwd(), "app/workouts.tsx"),
  "utf8",
);
const rideContextSource = readFileSync(
  resolve(process.cwd(), "lib/ride-context.tsx"),
  "utf8",
);

describe("R89 導航與功能強化（原始碼守衛）", () => {
  it("偏離重新規劃：≥30s＋>80m 才詢問，且以 ref 鏡像呼叫最新 handler", () => {
    expect(gpsHandlerSource).toContain("OFF_ROUTE_REROUTE_TRIGGER_MS = 30_000");
    expect(gpsHandlerSource).toContain("OFF_ROUTE_REROUTE_DISPLACEMENT_M = 80");
    expect(gpsHandlerSource).toContain("refs.reroutePromptShownRef");
    expect(mapSource).toContain("handleRerouteFromOffRouteRef.current");
    expect(gpsHandlerSource).toContain('t("nav.rerouteConfirm")');
    expect(mapSource).toContain("replaceExisting: true");
  });

  it("重新規劃直接替換導航圖層（不經「清除先前導航路徑？」確認）", () => {
    expect(mapSource).toContain("options?.replaceExisting");
    expect(mapSource).toContain("commitRoute(true);");
  });


  it("回到路線上會重置偏離狀態；新騎乘／新路線也重置", () => {
    // 重置寫在畫面層（map.tsx）：新路線生效／新騎乘／結束騎乘三處。
    expect(mapSource).toContain("offRouteSinceMsRef.current = null;");
    expect(mapSource).toContain("arrivalConfirmCountRef.current = 0;");
  });


  it("抵達目的地：連續 3 筆定位在 30m 內 → 語音＋詢問結束騎乘", () => {
    expect(gpsHandlerSource).toContain("ARRIVAL_RADIUS_M = 30");
    expect(gpsHandlerSource).toContain("ARRIVAL_CONFIRM_SAMPLES = 3");
    expect(gpsHandlerSource).toContain("speakArrivalAlert");
    expect(gpsHandlerSource).toContain('t("nav.arrivedEndRide")');
    expect(gpsHandlerSource).toContain("refs.finalizeStopRideRef.current?.()");
  });


  it("即時分段橫幅：memo 葉節點、自行訂閱高頻讀數、不得 setInterval", () => {
    expect(bannerSource).toContain("export const LiveSegmentBanner = memo(");
    expect(bannerSource).toContain("useRideLiveReadings()");
    expect(bannerSource).not.toContain("setInterval(");
    expect(bannerSource).toContain("findLiveSegmentStart");
    expect(bannerSource).toContain("isLiveSegmentEndReached");
  });


  it("map.tsx 渲染即時分段橫幅並傳入 PR 表", () => {
    expect(mapSource).toContain("<LiveSegmentBanner");
    expect(mapSource).toContain("prTimes={segmentPrTimes}");
    expect(mapSource).toContain("buildSegmentBestTimes(state.records)");
  });

  it("課表中途調整：面板有跳過／延長按鈕，進度以 offsetSec 修正", () => {
    expect(panelSource).toContain("offsetSec: number;");
    expect(panelSource).toContain("onSkipStep: (remainingInStepSec: number) => void;");
    expect(panelSource).toContain("onExtendStep: () => void;");
    expect(panelSource).toContain("live.elapsed + offsetSec");
    expect(panelSource).toContain('t("workouts.skipStep")');
    expect(panelSource).toContain('t("workouts.extendStep")');
  });

  it("map.tsx 提供 handleSkipWorkoutStep／handleExtendWorkoutStep 並接線面板", () => {
    expect(mapSource).toContain("const handleSkipWorkoutStep = useCallback");
    expect(mapSource).toContain("const handleExtendWorkoutStep = useCallback");
    expect(mapSource).toContain("adjustActiveWorkoutOffset");
    expect(mapSource).toContain("onSkipStep={handleSkipWorkoutStep}");
    expect(mapSource).toContain("onExtendStep={handleExtendWorkoutStep}");
    expect(mapSource).toContain("offsetSec={activeWorkout.offsetSec}");
  });

  it("自訂課表：workouts.tsx 有編輯器與 CRUD 接線", () => {
    expect(workoutsSource).toContain("upsertCustomWorkout");
    expect(workoutsSource).toContain("deleteCustomWorkout");
    expect(workoutsSource).toContain("normalizeStructuredWorkouts([draft])");
    expect(workoutsSource).toContain('t("workouts.saveCustom")');
  });

  it("DEM 海拔修正接線：saveRecord 內套用且失敗只回報", () => {
    expect(rideContextSource).toContain("applyDemElevationCorrection");
    expect(rideContextSource).toContain('record.elevationSource = "dem"');
    expect(rideContextSource).toContain("DEM 海拔修正失敗");
  });
});
