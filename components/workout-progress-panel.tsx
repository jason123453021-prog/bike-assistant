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
import React, { memo, useCallback, useEffect, useRef } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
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
  resolveWorkoutTargetPowerW,
  splitPaceSecPerKm,
  type StructuredWorkout,
  type WorkoutPowerCue,
  type WorkoutStepKind,
} from "@/lib/workout-builder";
import {
  INITIAL_WORKOUT_VOICE_GUIDE_STATE,
  resolveWorkoutPaceCue,
  resolveWorkoutVoiceEvents,
  speedKmhToPaceSecPerKm,
  type WorkoutVoiceGuideState,
} from "@/lib/workout-voice-guide";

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
  /**
   * R72：關閉課表模式（訓練中途不想跟課表時使用）。
   * 由 `MapScreen` 提供，會清除課表工作階段並隱藏本面板。
   */
  onDismiss: () => void;
  /**
   * R89：課表時間軸位移（秒）；「跳到下一步」＝正數、「延長」＝負數。
   * 進度以 `elapsed + offsetSec` 為準。
   */
  offsetSec: number;
  /** R89：跳到下一步（帶入目前步驟剩餘秒數）。 */
  onSkipStep: (remainingInStepSec: number) => void;
  /** R89：延長目前步驟 5 分鐘。 */
  onExtendStep: () => void;
}

function WorkoutProgressPanelInner({
  workout,
  ftpW,
  thresholdPaceSecPerKm,
  ttsEnabled,
  onDismiss,
  offsetSec,
  onSkipStep,
  onExtendStep,
}: WorkoutProgressPanelProps) {
  const colors = useColors();
  const { t } = useTranslation();
  // 自行訂閱高頻讀數（R53 契約）：主畫面不需傳 elapsed／power，也不會每秒重繪。
  const live = useRideLiveReadings();
  // R68：語音指南狀態（純資料，事件由 `lib/workout-voice-guide.ts` 的純函式決定）。
  const voiceStateRef = useRef<WorkoutVoiceGuideState>(
    INITIAL_WORKOUT_VOICE_GUIDE_STATE,
  );

  // R89：課表時間軸位移後的有效秒數。
  const effectiveElapsedSec = Math.max(0, live.elapsed + offsetSec);

  const progress = resolveWorkoutStepProgress(workout, effectiveElapsedSec, ftpW);

  // R67：配速目標（跑步課表）。
  const paceRange = progress
    ? resolveWorkoutTargetPaceSecPerKm(progress.step, thresholdPaceSecPerKm)
    : null;

  // R68：目前提示（功率目標優先，其次配速目標）。
  const cue: WorkoutPowerCue = progress
    ? progress.targetPowerW
      ? resolveWorkoutPowerCue(live.currentPower, progress.targetPowerW)
      : resolveWorkoutPaceCue(
          speedKmhToPaceSecPerKm(live.currentSpeed),
          paceRange,
        )
    : "unknown";

  // R69：配速目標（跑步課表）的語音文字。
  // TTS 對 `"5:38"` 會唸成「五點三八」，因此語音改唸「5 分 38 秒」。
  const describePaceForSpeech = useCallback(
    (range: { min: number; max: number }): string => {
      const min = splitPaceSecPerKm(range.min);
      const max = splitPaceSecPerKm(range.max);
      if (!min || !max) return "";
      return t("workouts.voicePaceTarget", {
        min: t("workouts.voicePaceValue", {
          minutes: min.minutes,
          seconds: min.seconds,
        }),
        max: t("workouts.voicePaceValue", {
          minutes: max.minutes,
          seconds: max.seconds,
        }),
      });
    },
    [t],
  );

  // R68：語音指南。每秒（`live.elapsed` 變化）檢查一次，事件由純函式決定；
  // 事件種類：start／step／countdown／cue／complete。
  useEffect(() => {
    const result = resolveWorkoutVoiceEvents({
      state: voiceStateRef.current,
      progress,
      elapsedSec: effectiveElapsedSec,
      cue,
      stepCount: workout.steps.length,
    });
    voiceStateRef.current = result.state;
    if (!ttsEnabled || result.events.length === 0) return;
    for (const event of result.events) {
      if (event.type === "start") {
        void speakWorkoutStep(
          t("workouts.voiceStart", {
            name: workout.name,
            count: event.stepCount,
          }),
          ttsEnabled,
        );
      } else if (event.type === "step") {
        const step = workout.steps[event.stepIndex];
        const powerRange = step ? resolveWorkoutTargetPowerW(step, ftpW) : null;
        const stepPaceRange = step
          ? resolveWorkoutTargetPaceSecPerKm(step, thresholdPaceSecPerKm)
          : null;
        const target = powerRange
          ? `${powerRange.min}–${powerRange.max} W`
          : stepPaceRange
            ? // R69：語音用「5 分 38 秒」而非「5:38」。
              describePaceForSpeech(stepPaceRange)
            : t("workouts.targetRpe", { value: step?.targetValue ?? 0 });
        void speakWorkoutStep(
          t("workouts.voiceStepChange", {
            kind: t(STEP_KIND_I18N_KEY[event.stepKind]),
            target,
          }),
          ttsEnabled,
        );
      } else if (event.type === "countdown") {
        void speakWorkoutStep(
          t("workouts.voiceCountdown", {
            kind: t(STEP_KIND_I18N_KEY[progress?.step.kind ?? "steady"]),
            seconds: event.secondsLeft,
          }),
          ttsEnabled,
        );
      } else if (event.type === "cue") {
        // R69：配速目標（跑步課表）用配速專屬文字。
        const isPaceTarget = paceRange !== null;
        const cueKey =
          event.cue === "speed-up"
            ? isPaceTarget
              ? "workouts.voicePaceSpeedUp"
              : "workouts.cueSpeedUp"
            : isPaceTarget
              ? "workouts.voicePaceSlowDown"
              : "workouts.cueSlowDown";
        void speakWorkoutStep(t(cueKey), ttsEnabled);
      } else if (event.type === "complete") {
        void speakWorkoutStep(t("workouts.voiceComplete"), ttsEnabled);
      }
    }
  }, [
    effectiveElapsedSec,
    live.currentSpeed,
    live.currentPower,
    cue,
    progress,
    workout,
    ftpW,
    thresholdPaceSecPerKm,
    ttsEnabled,
    t,
    paceRange,
    describePaceForSpeech,
  ]);

  if (!progress) return null;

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
        {/* R72：訓練中途可關閉課表模式，回到自由騎乘。 */}
        <Pressable
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel={t("workouts.dismissWorkout")}
          hitSlop={8}
          style={({ pressed }) => [
            styles.dismissBtn,
            { borderColor: colors.border, opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Text style={[styles.dismissText, { color: colors.muted }]}>
            {t("workouts.dismissWorkout")}
          </Text>
        </Pressable>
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

      {/* R89：課表中途調整——跳到下一步／延長目前步驟 5 分鐘。 */}
      <View style={styles.adjustRow}>
        <Pressable
          onPress={() => onSkipStep(progress.remainingInStepSec)}
          disabled={progress.isComplete}
          accessibilityRole="button"
          accessibilityLabel={t("workouts.skipStep")}
          hitSlop={6}
          style={({ pressed }) => [
            styles.adjustBtn,
            {
              borderColor: colors.border,
              opacity: progress.isComplete || pressed ? 0.5 : 1,
            },
          ]}
        >
          <Text style={[styles.adjustText, { color: colors.muted }]}>
            {t("workouts.skipStep")}
          </Text>
        </Pressable>
        <Pressable
          onPress={onExtendStep}
          disabled={progress.isComplete}
          accessibilityRole="button"
          accessibilityLabel={t("workouts.extendStep")}
          hitSlop={6}
          style={({ pressed }) => [
            styles.adjustBtn,
            {
              borderColor: colors.border,
              opacity: progress.isComplete || pressed ? 0.5 : 1,
            },
          ]}
        >
          <Text style={[styles.adjustText, { color: colors.muted }]}>
            {t("workouts.extendStep")}
          </Text>
        </Pressable>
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
  dismissBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    minHeight: 24,
    justifyContent: "center",
  },
  dismissText: { fontSize: 11, fontWeight: "700" },
  metricRow: { flexDirection: "row", gap: 16 },
  metric: { flex: 1, gap: 2 },
  metricLabel: { fontSize: 11, fontWeight: "600" },
  metricValue: { fontSize: 18, fontWeight: "800" },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
  adjustRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
  },
  adjustBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    minHeight: 24,
    justifyContent: "center",
  },
  adjustText: { fontSize: 11, fontWeight: "700" },
  cue: { fontSize: 13, fontWeight: "800", textAlign: "center" },
});
