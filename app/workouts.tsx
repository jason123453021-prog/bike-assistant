/**
 * 結構化課表頁（R51）
 *
 * 顯示內建課表範本（對應 `lib/training-load.ts` 的 `AdaptiveWorkoutType`），
 * 並依使用者 FTP 換算每個步驟的目標功率區間。
 *
 * 依 `.clinerules` §4.1：計算都在 `lib/workout-builder.ts` 的純函式，本頁只負責呈現。
 * 課表為**本機範本**，不是任何第三方課表資料庫的複製品。
 */
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/use-colors";
import { useLanguage } from "@/lib/i18n/language-provider";
import { useSettings } from "@/lib/settings-context";
import {
  ALL_WORKOUT_TEMPLATES,
  formatPaceSecPerKm,
  formatWorkoutDuration,
  resolveWorkoutTargetPaceSecPerKm,
  resolveWorkoutTargetPowerW,
  RUNNING_WORKOUT_TEMPLATES,
  WORKOUT_TEMPLATES,
  workoutTotalDurationSec,
  type StructuredWorkout,
  type WorkoutStepKind,
} from "@/lib/workout-builder";
import { saveActiveWorkout } from "@/lib/workout-session";

const STEP_KIND_I18N_KEY: Record<WorkoutStepKind, string> = {
  warmup: "workouts.stepKindWarmup",
  interval: "workouts.stepKindInterval",
  recovery: "workouts.stepKindRecovery",
  cooldown: "workouts.stepKindCooldown",
  steady: "workouts.stepKindSteady",
};

export default function WorkoutsScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const insets = useSafeAreaInsets();
  const { settings } = useSettings();

  const [selectedId, setSelectedId] = useState<string>(WORKOUT_TEMPLATES[0]?.id ?? "");
  const ftpW = Math.max(1, settings.ftp || 200);
  // R67：跑步課表的配速目標依閾值配速換算。
  const thresholdPaceSecPerKm = settings.thresholdPaceSecPerKm;

  const selected = useMemo(
    () => ALL_WORKOUT_TEMPLATES.find((template) => template.id === selectedId) ?? null,
    [selectedId],
  );

  /** R66：課表卡片（自行車與跑步共用同一種呈現）。 */
  const renderTemplate = useCallback(
    (template: StructuredWorkout) => {
      const isSelected = template.id === selectedId;
      return (
        <Pressable
          key={template.id}
          onPress={() => setSelectedId(template.id)}
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: isSelected ? colors.primary : colors.border,
            },
          ]}
        >
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>
              {template.name}
            </Text>
            <Text style={[styles.cardMeta, { color: colors.muted }]}>
              {t("workouts.totalDuration", {
                duration: formatWorkoutDuration(workoutTotalDurationSec(template)),
              })}
            </Text>
          </View>
          <Text style={[styles.cardBody, { color: colors.muted }]}>
            {t("workouts.steps", { count: template.steps.length })}
          </Text>
        </Pressable>
      );
    },
    [colors.border, colors.foreground, colors.muted, colors.primary, colors.surface, selectedId, t],
  );

  // R60：選定課表後寫入工作階段，並導向地圖頁開始騎乘。
  const handleStartWorkout = useCallback(async () => {
    if (!selected) return;
    await saveActiveWorkout(selected);
    router.push("/map");
  }, [selected]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 12,
            backgroundColor: colors.background,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.6 }]}
        >
          <Text
            style={[
              styles.backText,
              { color: colors.primary, textAlign: isRTL ? "right" : "left" },
            ]}
          >
            {isRTL ? "→" : "←"} {t("audit.back")}
          </Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>
          {t("workouts.title")}
        </Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          {t("workouts.listTitle")}
        </Text>

        {/* 自行車課表 */}
        <Text style={[styles.groupTitle, { color: colors.foreground }]}>
          {t("workouts.sportCycling")}
        </Text>
        <Text style={[styles.sectionHint, { color: colors.muted }]}>
          {t("workouts.templateNote", { ftp: ftpW })}
        </Text>
        {WORKOUT_TEMPLATES.map(renderTemplate)}

        {/* 跑步課表（R66）：以閾值配速換算（R67） */}
        <Text style={[styles.groupTitle, { color: colors.foreground }]}>
          {t("workouts.sportRunning")}
        </Text>
        <Text style={[styles.sectionHint, { color: colors.muted }]}>
          {t("workouts.runningNote", {
            pace: formatPaceSecPerKm(thresholdPaceSecPerKm),
          })}
        </Text>
        {RUNNING_WORKOUT_TEMPLATES.map(renderTemplate)}

        {selected && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              {t("workouts.detailTitle", { name: selected.name })}
            </Text>
            {selected.steps.map((step, index) => {
              const powerRange = resolveWorkoutTargetPowerW(step, ftpW);
              const paceRange = resolveWorkoutTargetPaceSecPerKm(
                step,
                thresholdPaceSecPerKm,
              );
              return (
                <View
                  key={step.id}
                  style={[
                    styles.stepRow,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.stepIndex, { color: colors.muted }]}>
                    {t("workouts.stepLabel", { index: index + 1 })}
                  </Text>
                  <View style={styles.stepBody}>
                    <Text style={[styles.stepKind, { color: colors.foreground }]}>
                      {t(STEP_KIND_I18N_KEY[step.kind])}
                    </Text>
                    <Text style={[styles.stepMeta, { color: colors.muted }]}>
                      {formatWorkoutDuration(step.durationSec)}
                    </Text>
                  </View>
                  <Text style={[styles.stepTarget, { color: colors.primary }]}>
                    {powerRange
                      ? t("workouts.targetPower", {
                          min: powerRange.min,
                          max: powerRange.max,
                        })
                      : paceRange
                        ? t("workouts.targetPace", {
                            min: formatPaceSecPerKm(paceRange.min),
                            max: formatPaceSecPerKm(paceRange.max),
                          })
                        : t("workouts.targetRpe", { value: step.targetValue })}
                  </Text>
                </View>
              );
            })}

            {/* R60：把選定課表帶進實際騎乘 */}
            <Pressable
              onPress={handleStartWorkout}
              accessibilityRole="button"
              accessibilityLabel={t("workouts.startWorkout")}
              style={({ pressed }) => [
                styles.startButton,
                { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={[styles.startButtonText, { color: colors.background }]}>
                {t("workouts.startWorkout")}
              </Text>
            </Pressable>
            <Text style={[styles.startHint, { color: colors.muted }]}>
              {t("workouts.startWorkoutHint")}
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { minWidth: 64 },
  backText: { fontSize: 15, fontWeight: "700" },
  headerTitle: { fontSize: 17, fontWeight: "800" },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 16 },
  sectionTitle: { fontSize: 20, fontWeight: "800", marginTop: 8, marginBottom: 10 },
  groupTitle: { fontSize: 16, fontWeight: "800", marginTop: 14, marginBottom: 6 },
  sectionHint: { fontSize: 13, lineHeight: 19, fontWeight: "500", marginBottom: 10 },
  card: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 10 },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  cardTitle: { fontSize: 16, fontWeight: "800", flex: 1 },
  cardMeta: { fontSize: 13, fontWeight: "700" },
  cardBody: { fontSize: 13, fontWeight: "600", marginTop: 4 },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  stepIndex: { fontSize: 12, fontWeight: "700", minWidth: 28 },
  stepBody: { flex: 1 },
  stepKind: { fontSize: 14, fontWeight: "800" },
  stepMeta: { fontSize: 12, fontWeight: "600", marginTop: 2 },
  stepTarget: { fontSize: 13, fontWeight: "800" },
  startButton: {
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  startButtonText: { fontSize: 16, fontWeight: "800" },
  startHint: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "500",
    marginTop: 8,
    textAlign: "center",
  },
});
