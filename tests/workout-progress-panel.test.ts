import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  resolveWorkoutPowerCue,
  WORKOUT_POWER_TOLERANCE_W,
} from "../lib/workout-builder";

const projectRoot = resolve(__dirname, "..");
const panelSource = readFileSync(
  resolve(projectRoot, "components/workout-progress-panel.tsx"),
  "utf8",
);
const mapSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/map.tsx"),
  "utf8",
);
const mapStylesSource = readFileSync(
  resolve(projectRoot, "components/map-styles.ts"),
  "utf8",
);

describe("課表功率提示（ZWIFT 式，R60）", () => {
  const target = { min: 180, max: 200 };

  it("低於下限 − 容差 → speed-up", () => {
    expect(
      resolveWorkoutPowerCue(180 - WORKOUT_POWER_TOLERANCE_W - 1, target),
    ).toBe("speed-up");
  });

  it("高於上限 ＋ 容差 → slow-down", () => {
    expect(
      resolveWorkoutPowerCue(200 + WORKOUT_POWER_TOLERANCE_W + 1, target),
    ).toBe("slow-down");
  });

  it("區間內 → on-target", () => {
    expect(resolveWorkoutPowerCue(190, target)).toBe("on-target");
  });

  it("容差邊界內仍視為達標", () => {
    expect(resolveWorkoutPowerCue(180 - WORKOUT_POWER_TOLERANCE_W, target)).toBe(
      "on-target",
    );
    expect(resolveWorkoutPowerCue(200 + WORKOUT_POWER_TOLERANCE_W, target)).toBe(
      "on-target",
    );
  });

  it("無目標 → unknown", () => {
    expect(resolveWorkoutPowerCue(190, null)).toBe("unknown");
  });

  it("功率無效 → unknown", () => {
    expect(resolveWorkoutPowerCue(Number.NaN, target)).toBe("unknown");
  });
});

describe("WorkoutProgressPanel 葉節點契約（R60）", () => {
  it("必須是 memo 葉節點且不得自帶 setInterval", () => {
    expect(panelSource).toContain("export const WorkoutProgressPanel = memo(");
    expect(panelSource).not.toContain("setInterval(");
  });

  it("自行訂閱高頻讀數（主畫面不需傳 elapsed／power）", () => {
    expect(panelSource).toContain("useRideLiveReadings()");
    expect(panelSource).toContain("live.elapsed");
    expect(panelSource).toContain("live.currentPower");
  });

  it("步驟切換以獨立函式播報（不得使用導航語音）", () => {
    expect(panelSource).toContain("speakWorkoutStep");
    expect(panelSource).not.toContain("speakNavigationGuidance");
  });

  it("MapScreen 以 activeWorkout 條件渲染課表面板並在結束時清除", () => {
    expect(mapSource).toContain("<WorkoutProgressPanel");
    expect(mapSource).toContain("activeWorkout &&");
    expect(mapSource).toContain("loadActiveWorkout()");
    expect(mapSource).toContain("clearActiveWorkout()");
  });

  it("課表進度浮動在地圖上方（R65），不在底部展開面板內", () => {
    // 浮動容器樣式（避開右側工具列，與 pinAddressOverlay 同寬）。
    expect(mapStylesSource).toContain("workoutOverlayWrap");
    expect(mapSource).toContain("styles.workoutOverlayWrap");
    // 釘選模式時讓位，避免與 PinAddressOverlay 重疊。
    expect(mapSource).toContain("activeWorkout && !pinSelectMode");
    // 浮動卡片需要陰影才不會與地圖底圖混淆。
    expect(panelSource).toContain("elevation: 6");
  });
});
