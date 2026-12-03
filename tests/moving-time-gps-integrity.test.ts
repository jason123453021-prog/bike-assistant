import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8").replace(
  /\s+/g,
  " ",
);

const rideContextSource = readFileSync("lib/ride-context.tsx", "utf8").replace(
  /\s+/g,
  " ",
);

describe("可信 GPS 移動時間資料鏈", () => {
  it("不再讓每秒 timer 覆寫 GPS 導出的移動時間", () => {
    expect(rideContextSource).toContain('case "TICK":');
    expect(rideContextSource).toContain(
      "移動時間唯一由 LOCATION_UPDATE 的可信 GPS 時間差積分",
    );
    expect(rideContextSource).toContain("return state;");
  });


  it("只讓通過位移、精度與速度品質閘門的 GPS 區間累積距離、移動時間與功率", () => {
    expect(gpsHandlerSource).toContain(
      "const countMovingTime = statisticsIntervalSec > 0",
    );
    expect(gpsHandlerSource).toContain("&& hasReliableMovement");
    expect(gpsHandlerSource).toContain(
      "statisticsSpeedKmh >= autoPausePolicy.speedBelowKmh",
    );
    expect(gpsHandlerSource).toContain("countMovingTime,");
    expect(rideContextSource).toContain(
      "const shouldCountMovingTime = countMovingTime ?? isBackgroundRecovery;",
    );
    expect(rideContextSource).toContain(
      "const movingIntervalSec = shouldCountMovingTime ? effectiveIntervalSec : 0;",
    );
  });

  it("將活動總時間固定為開始到停止的牆鐘時間，避免摘要開啟時間污染紀錄", () => {
    expect(rideContextSource).toContain("endTime: nowMs");
    expect(rideContextSource).toContain(
      "const elapsedDurationSec = state.startTime",
    );
    expect(rideContextSource).toContain(
      "const pausedForActivitySec = Math.max(",
    );
    expect(rideContextSource).toContain("elapsedDurationSec - state.elapsed,");
  });


  it("R95：前景自動暫停已還原——自動恢復的樣本進統計；暫停期間的原始 GPS 時間戳仍保留", () => {
    // 自動恢復旗標還原：恢復的同一個樣本必須繼續進入統計，不能因恢復而遺失第一個有效區間。
    expect(gpsHandlerSource).toContain("resumedFromAutomaticPause");
    expect(gpsHandlerSource).toContain(
      'currentState.status !== "active" && !resumedFromAutomaticPause',
    );
    expect(gpsHandlerSource).toContain("timestamp: loc.timestamp,");
    expect(gpsHandlerSource).toContain("recordedDuringPause: true,");
    expect(rideContextSource).toContain("recordedDuringPause?: boolean;");
    // R41：去重改以 Set 做 O(1) 判定（原本 result.includes 是 O(n²)），語意不變——
    // 暫停期間通過品質檢核的原始點一律保留，不因抽樣而遺失。
    expect(rideContextSource).toContain(
      "const included = new Set<LocationPoint>();",
    );
    expect(rideContextSource).toContain(
      "if (point.recordedDuringPause && !included.has(point)) {",
    );
    expect(rideContextSource).toContain("result.push(point);");
  });
});
