import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { buildSportDashboardMetrics } from "../lib/sport-metrics";

const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8");

const projectRoot = resolve(__dirname, "..");
const panelSource = readFileSync(
  resolve(projectRoot, "components/ride-dashboard-panel.tsx"),
  "utf8",
);
const sportMetricsSource = readFileSync(
  resolve(projectRoot, "lib/sport-metrics.ts"),
  "utf8",
);
const simplifiedOverlaySource = readFileSync(
  resolve(projectRoot, "components/simplified-nav-overlay.tsx"),
  "utf8",
);

describe("R80：儀表板即時數值精度", () => {
  it("騎乘儀表：速度 2 位小數、距離 3 位小數（1 m 解析度）", () => {
    const metrics = buildSportDashboardMetrics({
      sportType: "cycling",
      speedKmh: 24.537,
      averageSpeedKmh: 21.4,
      distanceM: 12_345.6,
      elapsedSec: 1_800,
      altitudeM: 55,
      totalAscentM: 120,
      gradePct: 3.2,
    });

    const speed = metrics.find((metric) => metric.label === "速度");
    const distance = metrics.find((metric) => metric.label === "距離");
    expect(speed?.value).toBe("24.54");
    expect(distance?.value).toBe("12.346");
  });


  it("登山儀表：坡度 2 位小數、總爬升 1 位小數", () => {
    const metrics = buildSportDashboardMetrics({
      sportType: "hiking",
      speedKmh: 3,
      averageSpeedKmh: 3,
      distanceM: 5_000,
      elapsedSec: 3_600,
      altitudeM: 860,
      totalAscentM: 400.46,
      gradePct: 12.345,
      vamMPerHour: 450,
    });

    const grade = metrics.find((metric) => metric.label === "目前坡度");
    const ascent = metrics.find((metric) => metric.label === "總爬升");
    expect(grade?.value).toBe("12.35");
    expect(ascent?.value).toBe("400.5");
  });


  it("上游不再預先捨入：坡度保留 2 位小數、功率保留 1 位小數", () => {
    // 坡度若在上游捨入到 0.1，顯示 toFixed(2) 只會出現假精度（x.40）。
    // R118：坡度改由 lib/live-grade 的距離窗估計器推導，仍保留 2 位小數。
    expect(gpsHandlerSource).toContain("pushLiveGradeSample(refs.gradeWindowRef.current");
    expect(gpsHandlerSource).toContain(
      "Math.round(gradeReading.gradePct * 100) / 100",
    );
    expect(gpsHandlerSource).not.toContain(
      "Math.round(gradeReading.gradePct * 10) / 10",
    );
    // 功率：功率窗平均先乘 10 再捨入（保留 1 位小數），
    // 不得再出現「直接捨入整數」的舊寫法。
    expect(gpsHandlerSource).toMatch(
      /powerWindowRef\.current\.length\)\)\s*\*\s*10/,
    );
    expect(gpsHandlerSource).not.toMatch(/Math\.round\(\s*\r?\n\s*powerWindowRef/);
  });

  it("儀表板面板五項顯示精度：速度 2 位、距離 3 位、坡度 2 位、功率 1 位、總爬升 1 位", () => {
    expect(panelSource).toContain("s.currentSpeed.toFixed(2)");
    expect(panelSource).toContain("(s.distance / 1000).toFixed(3)");
    expect(panelSource).toContain("currentGrade.toFixed(2)");
    expect(panelSource).toContain("s.currentPower.toFixed(1)");
    expect(panelSource).toContain("s.totalAscent.toFixed(1)");
    // 不得殘留舊精度。
    expect(panelSource).not.toContain("s.currentSpeed.toFixed(1)");
    expect(panelSource).not.toContain("(s.distance / 1000).toFixed(2)");
    expect(panelSource).not.toContain("currentGrade.toFixed(1)");
    expect(panelSource).not.toContain("s.totalAscent.toFixed(0)");
  });


  it("運動儀表與精簡導航覆蓋層同步新精度", () => {
    expect(sportMetricsSource).toContain("params.speedKmh.toFixed(2)");
    expect(sportMetricsSource).toContain("params.gradePct.toFixed(2)");
    expect(sportMetricsSource).toContain("params.totalAscentM).toFixed(1)");
    expect(simplifiedOverlaySource).toContain("distance.toFixed(3)");
    expect(simplifiedOverlaySource).toContain("grade.toFixed(2)");
    expect(simplifiedOverlaySource).toContain("totalAscent.toFixed(1)");
    expect(simplifiedOverlaySource).toContain("power.toFixed(1)");
  });
});
