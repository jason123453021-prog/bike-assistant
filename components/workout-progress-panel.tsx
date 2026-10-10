/**
 * WorkoutProgressPanel（R60）
 *
 * 結構化課表進度葉節點：顯示**目前步驟**、**剩餘時間**、**目標功率**，
 * 並依目前功率給出 ZWIFT 式提示（請加速／請放慢／維持節奏）。
 *
 * 依 `.clinerules` §4.1「畫面與邏輯分離」：計算都在 `lib/workout-builder.ts` 的純函式。
 * 依 §4.2 葉節點契約：`React.memo`、**不得自帶 `setInterval`**（節拍由父層傳入的
 * `elapsedSec` 驅動，避免與主畫面的計時器重複）。
 */
import React, { memo, useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/use-colors";
import { speakWorkoutStep } from "@/lib/feedback-service";
import { useRideLiveReadings } from "@/lib/ride-context";
import {
  formatPaceSecPerKm,
  formatWorkoutDuration,
  resolveWorkoutPowerCue,
  resolveWorkoutStepProgress,
  resolveWorkoutTargetPaceSecPerKm,
  type StructuredWorkout,
  type WorkoutStepKind,
} from "@/lib/workout-builder";

const STEP_KIND_I18N_KEY: Record<WorkoutStepKind, string> = {
  warmup: "workouts.stepKindWarmup",
  interval: "workouts.stepKindInterval",
  recovery: "workouts.stepKindRecovery",
  cooldown: "workouts.stepKindCooldown",
  steady: "workouts.stepKindSteady",
};

const CUE_I18N_KEY: Record<string, string> = {
  "on-target": "workouts.cueOnTarget",
  "speed-up": "workouts.cueSpeedUp",
  "slow-down": "workouts.cueSlowDown",
  unknown: "workouts.cueUnknown",
};

export interface WorkoutProgressPanelProps {
  /** 目前執行的課表。 */
  workout: StructuredWorkout;
  /** 使用者 FTP（W），用於換算目標功率。 */
  ftpW: number;
  /** 使用者閾值配速（秒/公里，R67），用於換算目標配速。 */
  thresholdPaceSecPerKm: number;
  /** 語音提示開關（`settings.ttsEnabled`）。 */
  ttsEnabled: boolean;
}

function WorkoutProgressPanelInner({
  workout,
  ftpW,
  thresholdPaceSecPerKm,
  ttsEnabled,
}: WorkoutProgressPanelProps) {
  const colors = useColors();
  const { t } = useTranslation();
  // 自行訂閱高頻讀數（R53 契約）：主畫面不需傳 elapsed／power，也不會每秒重繪。
  const live = useRideLiveReadings();
  const lastStepIndexRef = useRef(-1);

  const progress = resolveWorkoutStepProgress(workout, live.elapsed, ftpW);

  // 步驟切換時播報（ZWIFT 式）。deps 只放基本型別，避免每次 render 重跑。
  const stepIndex = progress?.stepIndex ?? -1;
  const stepKind = progress?.step.kind;
  const targetMin = progress?.targetPowerW?.min;
  const targetMax = progress?.targetPowerW?.max;
  const targetValue = progress?.step.targetValue;
  // R67：配速目標（跑步課表）。
  const paceRange = progress
    ? resolveWorkoutTargetPaceSecPerKm(progress.step, thresholdPaceSecPerKm)
    : null;
  const paceMin = paceRange?.min;
  const paceMax = paceRange?.max;

  useEffect(() => {
    if (stepIndex < 0 || !stepKind) return;
    if (lastStepIndexRef.current === stepIndex) return;
    lastStepIndexRef.current = stepIndex;
    const kindLabel = t(STEP_KIND_I18N_KEY[stepKind]);
    const target =
      targetMin !== undefined && targetMax !== undefined
        ? `${targetMin}–${targetMax} W`
        : paceMin !== undefined && paceMax !== undefined
          ? `${formatPaceSecPerKm(paceMin)}–${formatPaceSecPerKm(paceMax)} /km`
          : t("workouts.targetRpe", { value: targetValue ?? 0 });
    void speakWorkoutStep(
      t("workouts.voiceStepChange", { kind: kindLabel, target }),
      ttsEnabled,
    );
  }, [
    stepIndex,
    stepKind,
    targetMin,
    targetMax,
    paceMin,
    paceMax,
    targetValue,
    t,
    ttsEnabled,
  ]);

  if (!progress) return null;

  const cue = resolveWorkoutPowerCue(live.currentPower, progress.targetPowerW);
  const cueColor =
    cue === "on-target"
      ? colors.success
      : cue === "unknown"
        ? colors.muted
        : colors.warning;

  const stepRatio =
    progress.step.durationSec > 0
      ? Math.min(1, progress.elapsedInStepSec / progress.step.durationSec)
      : 0;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.stepLabel, { color: colors.muted }]}>
          {t("workouts.progressStep", {
            index: progress.stepIndex + 1,
            total: workout.steps.length,
          })}
        </Text>
        <Text style={[styles.kindLabel, { color: colors.primary }]}>
          {t(STEP_KIND_I18N_KEY[progress.step.kind])}
        </Text>
      </View>

      <View style={styles.metricRow}>
        <View style={styles.metric}>
          <Text style={[styles.metricLabel, { color: colors.muted }]}>
            {t("workouts.remainingLabel")}
          </Text>
          <Text style={[styles.metricValue, { color: colors.foreground }]}>
            {formatWorkoutDuration(progress.remainingInStepSec)}
          </Text>
        </View>
        <View style={styles.metric}>
          <Text style={[styles.metricLabel, { color: colors.muted }]}>
            {t("workouts.targetLabel")}
          </Text>
          <Text style={[styles.metricValue, { color: colors.primary }]}>
            {progress.targetPowerW
              ? `${progress.targetPowerW.min}–${progress.targetPowerW.max} W`
              : paceRange
                ? `${formatPaceSecPerKm(paceRange.min)}–${formatPaceSecPerKm(paceRange.max)} /km`
                : t("workouts.targetRpe", { value: progress.step.targetValue })}
          </Text>
        </View>
      </View>

      <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
        <View
          style={[
            styles.progressFill,
            {
              backgroundColor: colors.primary,
              width: `${Math.round(stepRatio * 100)}%`,
            },
          ]}
        />
      </View>

      <Text style={[styles.cue, { color: cueColor }]}>
        {progress.isComplete
          ? t("workouts.complete")
          : t(CUE_I18N_KEY[cue] ?? "workouts.cueUnknown")}
      </Text>
    </View>
  );
}

export const WorkoutProgressPanel = memo(WorkoutProgressPanelInner);

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
    // R65：浮動在地圖上方時需要陰影，否則會與地圖底圖混淆。
    elevation: 6,
    shadowColor: "#000",
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepLabel: { fontSize: 12, fontWeight: "700" },
  kindLabel: { fontSize: 13, fontWeight: "800" },
  metricRow: { flexDirection: "row", gap: 16 },
  metric: { flex: 1, gap: 2 },
  metricLabel: { fontSize: 11, fontWeight: "600" },
  metricValue: { fontSize: 18, fontWeight: "800" },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
  cue: { fontSize: 13, fontWeight: "800", textAlign: "center" },
});
