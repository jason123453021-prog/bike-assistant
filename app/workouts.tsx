/**
 * 結構化課表頁（R51）
 *
 * 顯示內建課表範本（對應 `lib/training-load.ts` 的 `AdaptiveWorkoutType`），
 * 並依使用者 FTP 換算每個步驟的目標功率區間。
 *
 * 依 `.clinerules` §4.1：計算都在 `lib/workout-builder.ts` 的純函式，本頁只負責呈現。
 * 課表為**本機範本**，不是任何第三方課表資料庫的複製品。
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/use-colors";
import { useLanguage } from "@/lib/i18n/language-provider";
import { useSettings } from "@/lib/settings-context";
import { useRide } from "@/lib/ride-context";
import {
  ALL_WORKOUT_TEMPLATES,
  formatPaceSecPerKm,
  formatWorkoutDuration,
  normalizeStructuredWorkouts,
  resolveWorkoutSportType,
  resolveWorkoutTargetPaceSecPerKm,
  resolveWorkoutTargetPowerW,
  RUNNING_WORKOUT_TEMPLATES,
  WORKOUT_TEMPLATES,
  workoutTotalDurationSec,
  type StructuredWorkout,
  type WorkoutStepKind,
  type WorkoutSport,
  type WorkoutTargetType,
} from "@/lib/workout-builder";
import { saveActiveWorkout } from "@/lib/workout-session";
import {
  deleteCustomWorkout,
  loadCustomWorkouts,
  upsertCustomWorkout,
} from "@/lib/custom-workouts";

const STEP_KIND_I18N_KEY: Record<WorkoutStepKind, string> = {
  warmup: "workouts.stepKindWarmup",
  interval: "workouts.stepKindInterval",
  recovery: "workouts.stepKindRecovery",
  cooldown: "workouts.stepKindCooldown",
  steady: "workouts.stepKindSteady",
};

// ── R89：自訂課表編輯器 ───────────────────────────────────────────────────────

/** 編輯中的步驟草稿；輸入框為字串，儲存時才轉數值並交給正規化夾制。 */
interface DraftWorkoutStep {
  kind: WorkoutStepKind;
  durationMin: string;
  targetType: WorkoutTargetType;
  targetValue: string;
}

const STEP_KINDS: WorkoutStepKind[] = [
  "warmup",
  "interval",
  "recovery",
  "cooldown",
  "steady",
];

const TARGET_TYPE_I18N_KEY: Record<WorkoutTargetType, string> = {
  power: "workouts.targetPowerLabel",
  pace: "workouts.targetPaceLabel",
  rpe: "workouts.targetRpeLabel",
};

/** 依運動類型給新的草稿步驟一組合理預設（自行車＝%FTP、跑步＝配速倍數）。 */
function createDraftStep(sport: WorkoutSport): DraftWorkoutStep {
  return {
    kind: "steady",
    durationMin: "10",
    targetType: sport === "running" ? "pace" : "power",
    targetValue: sport === "running" ? "1.25" : "0.7",
  };
}

/** 依運動類型開放目標類型（跑步不提供 %FTP）。 */
function targetTypesForSport(sport: WorkoutSport): WorkoutTargetType[] {
  return sport === "running" ? ["pace", "rpe"] : ["power", "rpe"];
}

export default function WorkoutsScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const insets = useSafeAreaInsets();
  const { settings, updateSettings } = useSettings();
  const { setSportType } = useRide();

  const [selectedId, setSelectedId] = useState<string>(WORKOUT_TEMPLATES[0]?.id ?? "");
  const ftpW = Math.max(1, settings.ftp || 200);
  // R67：跑步課表的配速目標依閾值配速換算。
  const thresholdPaceSecPerKm = settings.thresholdPaceSecPerKm;

  // ── R89：自訂課表 ──────────────────────────────────────────────────────────
  const [customWorkouts, setCustomWorkouts] = useState<StructuredWorkout[]>([]);
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editorName, setEditorName] = useState("");
  const [editorSport, setEditorSport] = useState<WorkoutSport>("cycling");
  /** 編輯中的步驟草稿（輸入框為字串，儲存時才轉數值並正規化）。 */
  const [editorSteps, setEditorSteps] = useState<DraftWorkoutStep[]>([
    createDraftStep("cycling"),
  ]);

  useEffect(() => {
    let mounted = true;
    void loadCustomWorkouts().then((list) => {
      if (mounted) setCustomWorkouts(list);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const selected = useMemo(
    () =>
      [...ALL_WORKOUT_TEMPLATES, ...customWorkouts].find(
        (template) => template.id === selectedId,
      ) ?? null,
    [selectedId, customWorkouts],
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
  // R72：同時依課表運動類型自動切換活動類型，避免自行車課表跑在跑步模式（或反之）。
  const handleStartWorkout = useCallback(async () => {
    if (!selected) return;
    await saveActiveWorkout(selected);
    const sportType = resolveWorkoutSportType(selected.sport);
    setSportType(sportType);
    // 同步持久化為預設值，避免地圖頁 idle 狀態的預設運動 effect 將選擇覆寫回去。
    void updateSettings({ defaultSportType: sportType });
    router.push("/map");
  }, [selected, setSportType, updateSettings]);

  // ── R89：自訂課表編輯器 handlers ───────────────────────────────────────────
  const openCreateEditor = useCallback(() => {
    setEditingId(null);
    setEditorName("");
    setEditorSport("cycling");
    setEditorSteps([createDraftStep("cycling")]);
    setEditorVisible(true);
  }, []);

  const openEditEditor = useCallback((workout: StructuredWorkout) => {
    setEditingId(workout.id);
    setEditorName(workout.name);
    setEditorSport(workout.sport);
    setEditorSteps(
      workout.steps.map((step) => ({
        kind: step.kind,
        durationMin: String(Math.round(step.durationSec / 60)),
        targetType: step.targetType,
        targetValue: String(step.targetValue),
      })),
    );
    setEditorVisible(true);
  }, []);

  const closeEditor = useCallback(() => setEditorVisible(false), []);

  const handleSaveCustomWorkout = useCallback(async () => {
    const name = editorName.trim();
    if (!name) {
      Alert.alert(t("workouts.customTitle"), t("workouts.invalidWorkout"));
      return;
    }
    const id = editingId ?? `custom-${Date.now()}`;
    const draft: StructuredWorkout = {
      id,
      name,
      sport: editorSport,
      createdAtMs: Date.now(),
      steps: editorSteps.map((step, index) => ({
        id: `${id}-step-${index}`,
        kind: step.kind,
        durationSec: Math.round(Number(step.durationMin) * 60),
        targetType: step.targetType,
        targetValue: Number(step.targetValue),
        // 與內建範本相同的容差慣例（R67）：power ±5%、pace ±3%、RPE 0。
        targetTolerance:
          step.targetType === "power"
            ? 0.05
            : step.targetType === "pace"
              ? 0.03
              : 0,
      })),
    };
    const normalized = normalizeStructuredWorkouts([draft]);
    if (normalized.length === 0 || normalized[0].steps.length === 0) {
      Alert.alert(t("workouts.customTitle"), t("workouts.invalidWorkout"));
      return;
    }
    const next = await upsertCustomWorkout(normalized[0]);
    setCustomWorkouts(next);
    setSelectedId(normalized[0].id);
    setEditorVisible(false);
  }, [editorName, editingId, editorSport, editorSteps, t]);

  const handleDeleteCustomWorkout = useCallback(
    (workoutId: string) => {
      Alert.alert(
        t("workouts.deleteCustom"),
        t("workouts.deleteCustomConfirm"),
        [
          { text: t("audit.cancel"), style: "cancel" },
          {
            text: t("workouts.deleteCustom"),
            style: "destructive",
            onPress: () => {
              void deleteCustomWorkout(workoutId).then((next) => {
                setCustomWorkouts(next);
                if (selectedId === workoutId) {
                  setSelectedId(WORKOUT_TEMPLATES[0]?.id ?? "");
                }
              });
            },
          },
        ],
      );
    },
    [selectedId, t],
  );

  const updateDraftStepAt = useCallback(
    (index: number, patch: Partial<DraftWorkoutStep>) => {
      setEditorSteps((previous) =>
        previous.map((step, stepIndex) =>
          stepIndex === index ? { ...step, ...patch } : step,
        ),
      );
    },
    [],
  );

  const addDraftStep = useCallback(() => {
    setEditorSteps((previous) => [...previous, createDraftStep(editorSport)]);
  }, [editorSport]);

  const removeDraftStepAt = useCallback((index: number) => {
    setEditorSteps((previous) => previous.filter((_, i) => i !== index));
  }, []);

  const moveDraftStepAt = useCallback(
    (index: number, direction: -1 | 1) => {
      setEditorSteps((previous) => {
        const target = index + direction;
        if (target < 0 || target >= previous.length) return previous;
        const next = [...previous];
        const temp = next[index];
        next[index] = next[target];
        next[target] = temp;
        return next;
      });
    },
    [],
  );

  /** 自訂課表卡片：與範本同款呈現，另附編輯／刪除。 */
  const renderCustomCard = useCallback(
    (workout: StructuredWorkout) => {
      const isSelected = workout.id === selectedId;
      return (
        <View
          key={workout.id}
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: isSelected ? colors.primary : colors.border,
            },
          ]}
        >
          <Pressable onPress={() => setSelectedId(workout.id)}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                {workout.name}
              </Text>
              <Text style={[styles.cardMeta, { color: colors.muted }]}>
                {t("workouts.totalDuration", {
                  duration: formatWorkoutDuration(
                    workoutTotalDurationSec(workout),
                  ),
                })}
              </Text>
            </View>
            <Text style={[styles.cardBody, { color: colors.muted }]}>
              {t("workouts.steps", { count: workout.steps.length })}
            </Text>
          </Pressable>
          <View style={styles.customCardActions}>
            <Pressable
              onPress={() => openEditEditor(workout)}
              accessibilityRole="button"
              accessibilityLabel={t("workouts.editCustom")}
              hitSlop={6}
              style={styles.customActionBtn}
            >
              <Text style={[styles.customActionText, { color: colors.primary }]}>
                {t("workouts.editCustom")}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => handleDeleteCustomWorkout(workout.id)}
              accessibilityRole="button"
              accessibilityLabel={t("workouts.deleteCustom")}
              hitSlop={6}
              style={styles.customActionBtn}
            >
              <Text style={[styles.customActionText, { color: colors.warning }]}>
                {t("workouts.deleteCustom")}
              </Text>
            </Pressable>
          </View>
        </View>
      );
    },
    [
      colors.border,
      colors.foreground,
      colors.muted,
      colors.primary,
      colors.surface,
      colors.warning,
      handleDeleteCustomWorkout,
      openEditEditor,
      selectedId,
      t,
    ],
  );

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

        {/* R89：自訂課表 */}
        <Text style={[styles.groupTitle, { color: colors.foreground }]}>
          {t("workouts.customTitle")}
        </Text>
        <Pressable
          onPress={openCreateEditor}
          accessibilityRole="button"
          accessibilityLabel={t("workouts.createCustom")}
          style={({ pressed }) => [
            styles.createCustomBtn,
            {
              borderColor: colors.primary,
              backgroundColor: colors.surface,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <Text style={[styles.createCustomText, { color: colors.primary }]}>
            + {t("workouts.createCustom")}
          </Text>
        </Pressable>
        {customWorkouts.length === 0 ? (
          <Text style={[styles.sectionHint, { color: colors.muted }]}>
            {t("workouts.customEmpty")}
          </Text>
        ) : (
          customWorkouts.map(renderCustomCard)
        )}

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
            {/* R72：說明按下開始後會自動切換活動類型 */}
            <Text style={[styles.startHint, { color: colors.muted }]}>
              {t("workouts.autoSportHint")}
            </Text>
          </>
        )}
      </ScrollView>

      {/* R89：自訂課表編輯器（底部抽屜 Modal）。
          R90：包 KeyboardAvoidingView——Android 15/16 邊緣到邊下 Modal 的 Dialog
          視窗不會因鍵盤自動調整，否則輸入法會蓋住整個編輯器。 */}
      <Modal
        visible={editorVisible}
        animationType="slide"
        transparent
        onRequestClose={closeEditor}
      >
        <KeyboardAvoidingView style={styles.editorKeyboardWrap} behavior="padding">
        <View style={styles.editorOverlay}>
          <View
            style={[
              styles.editorSheet,
              {
                backgroundColor: colors.background,
                paddingBottom: insets.bottom + 16,
              },
            ]}
          >
            <View style={styles.editorHeader}>
              <Text style={[styles.editorTitle, { color: colors.foreground }]}>
                {editingId
                  ? t("workouts.editCustom")
                  : t("workouts.createCustom")}
              </Text>
              <Pressable
                onPress={closeEditor}
                accessibilityRole="button"
                accessibilityLabel={t("audit.cancel")}
                hitSlop={8}
              >
                <Text style={[styles.editorCancel, { color: colors.primary }]}>
                  {t("audit.cancel")}
                </Text>
              </Pressable>
            </View>
            <ScrollView
              style={styles.editorScroll}
              contentContainerStyle={styles.editorContent}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={[styles.editorLabel, { color: colors.muted }]}>
                {t("workouts.customName")}
              </Text>
              <TextInput
                value={editorName}
                onChangeText={setEditorName}
                placeholder={t("workouts.customNamePlaceholder")}
                placeholderTextColor={colors.muted}
                style={[
                  styles.editorInput,
                  {
                    color: colors.foreground,
                    borderColor: colors.border,
                    backgroundColor: colors.surface,
                  },
                ]}
                maxLength={40}
              />
              <Text style={[styles.editorLabel, { color: colors.muted }]}>
                {t("workouts.sportLabel")}
              </Text>
              <View style={styles.editorSportRow}>
                {(["cycling", "running"] as const).map((sport) => (
                  <Pressable
                    key={sport}
                    onPress={() => {
                      setEditorSport(sport);
                      // 切換運動類型時，把不適用的目標類型換成該運動的預設。
                      setEditorSteps((previous) =>
                        previous.map((step) =>
                          targetTypesForSport(sport).includes(step.targetType)
                            ? step
                            : createDraftStep(sport),
                        ),
                      );
                    }}
                    accessibilityRole="button"
                    style={[
                      styles.editorSportBtn,
                      {
                        borderColor:
                          editorSport === sport ? colors.primary : colors.border,
                        backgroundColor: colors.surface,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.editorSportText,
                        {
                          color:
                            editorSport === sport
                              ? colors.primary
                              : colors.muted,
                        },
                      ]}
                    >
                      {t(
                        sport === "cycling"
                          ? "workouts.sportCycling"
                          : "workouts.sportRunning",
                      )}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {/* EDITOR_STEPS_PLACEHOLDER */}
              {editorSteps.map((step, index) => (
                <View
                  key={`draft-${index}`}
                  style={[
                    styles.editorStepCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={styles.editorStepHeader}>
                    <Text style={[styles.editorStepIndex, { color: colors.muted }]}>
                      {t("workouts.stepLabel", { index: index + 1 })}
                    </Text>
                    <View style={styles.editorStepActions}>
                      <Pressable
                        onPress={() => moveDraftStepAt(index, -1)}
                        accessibilityRole="button"
                        accessibilityLabel={t("workouts.moveUp")}
                        hitSlop={6}
                        style={styles.editorMiniBtn}
                      >
                        <Text style={[styles.editorMiniText, { color: colors.primary }]}>
                          {t("workouts.moveUp")}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => moveDraftStepAt(index, 1)}
                        accessibilityRole="button"
                        accessibilityLabel={t("workouts.moveDown")}
                        hitSlop={6}
                        style={styles.editorMiniBtn}
                      >
                        <Text style={[styles.editorMiniText, { color: colors.primary }]}>
                          {t("workouts.moveDown")}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => removeDraftStepAt(index)}
                        accessibilityRole="button"
                        hitSlop={6}
                        style={styles.editorMiniBtn}
                      >
                        <Text style={[styles.editorMiniText, { color: colors.warning }]}>✕</Text>
                      </Pressable>
                    </View>
                  </View>
                  {/* EDITOR_STEP_ROWS_PLACEHOLDER */}
                  <View style={styles.editorStepRow}>
                    {/* 步驟類型：點擊循環切換 */}
                    <Pressable
                      onPress={() => {
                        const nextKind =
                          STEP_KINDS[(STEP_KINDS.indexOf(step.kind) + 1) % STEP_KINDS.length];
                        updateDraftStepAt(index, { kind: nextKind });
                      }}
                      accessibilityRole="button"
                      style={[styles.editorCycleBtn, { borderColor: colors.border }]}
                    >
                      <Text style={[styles.editorCycleText, { color: colors.foreground }]}>
                        {t(STEP_KIND_I18N_KEY[step.kind])}
                      </Text>
                    </Pressable>
                    <TextInput
                      value={step.durationMin}
                      onChangeText={(text) => updateDraftStepAt(index, { durationMin: text })}
                      keyboardType="number-pad"
                      style={[styles.editorNumInput, { color: colors.foreground, borderColor: colors.border }]}
                      accessibilityLabel={t("workouts.durationMin")}
                    />
                    <Text style={[styles.editorUnit, { color: colors.muted }]}>
                      {t("workouts.durationMin")}
                    </Text>
                  </View>
                  <View style={styles.editorStepRow}>
                    {/* 目標類型：點擊循環切換（依運動類型開放） */}
                    <Pressable
                      onPress={() => {
                        const options = targetTypesForSport(editorSport);
                        const nextType =
                          options[(options.indexOf(step.targetType) + 1) % options.length];
                        updateDraftStepAt(index, { targetType: nextType });
                      }}
                      accessibilityRole="button"
                      style={[styles.editorCycleBtn, { borderColor: colors.border }]}
                    >
                      <Text style={[styles.editorCycleText, { color: colors.foreground }]}>
                        {t(TARGET_TYPE_I18N_KEY[step.targetType])}
                      </Text>
                    </Pressable>
                    <TextInput
                      value={step.targetValue}
                      onChangeText={(text) => updateDraftStepAt(index, { targetValue: text })}
                      keyboardType="decimal-pad"
                      style={[styles.editorNumInput, { color: colors.foreground, borderColor: colors.border }]}
                      accessibilityLabel={t("workouts.targetValue")}
                    />
                    <Text style={[styles.editorUnit, { color: colors.muted }]}>
                      {step.targetType === "power"
                        ? "%FTP"
                        : step.targetType === "pace"
                          ? "×"
                          : "RPE"}
                    </Text>
                  </View>
                </View>
              ))}
              {/* EDITOR_STEP_BUTTONS_PLACEHOLDER */}
              <Pressable
                onPress={addDraftStep}
                accessibilityRole="button"
                accessibilityLabel={t("workouts.addStep")}
                style={({ pressed }) => [
                  styles.addStepBtn,
                  { borderColor: colors.primary, opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Text style={[styles.addStepText, { color: colors.primary }]}>
                  + {t("workouts.addStep")}
                </Text>
              </Pressable>
            </ScrollView>
            <Pressable
              onPress={() => void handleSaveCustomWorkout()}
              accessibilityRole="button"
              accessibilityLabel={t("workouts.saveCustom")}
              style={({ pressed }) => [
                styles.saveCustomBtn,
                { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={[styles.saveCustomText, { color: colors.background }]}>
                {t("workouts.saveCustom")}
              </Text>
            </Pressable>
          </View>
        </View>
        </KeyboardAvoidingView>
      </Modal>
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
  // ── R89：自訂課表 ──
  // R90：鍵盤避讓容器——佔滿 Modal，鍵盤彈出時以 padding 把編輯器推到鍵盤上方。
  editorKeyboardWrap: { flex: 1 },
  customCardActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    marginTop: 8,
  },
  customActionBtn: { minHeight: 28, justifyContent: "center" },
  customActionText: { fontSize: 12, fontWeight: "700" },
  createCustomBtn: {
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: "dashed",
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
    minHeight: 44,
  },
  createCustomText: { fontSize: 14, fontWeight: "800" },
  editorOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  editorSheet: {
    maxHeight: "82%",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  editorHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  editorTitle: { fontSize: 17, fontWeight: "800" },
  editorCancel: { fontSize: 14, fontWeight: "700" },
  editorScroll: { flex: 0 },
  editorContent: { paddingBottom: 16, gap: 6 },
  editorLabel: { fontSize: 12, fontWeight: "700", marginTop: 8 },
  editorInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    minHeight: 44,
  },
  editorSportRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  editorSportBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 40,
    justifyContent: "center",
  },
  editorSportText: { fontSize: 13, fontWeight: "800" },
  editorStepCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
    gap: 8,
  },
  editorStepHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  editorStepIndex: { fontSize: 12, fontWeight: "800" },
  editorStepActions: { flexDirection: "row", gap: 10 },
  editorMiniBtn: { minHeight: 24, justifyContent: "center" },
  editorMiniText: { fontSize: 14, fontWeight: "800" },
  editorStepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  editorCycleBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 40,
    justifyContent: "center",
    minWidth: 84,
  },
  editorCycleText: { fontSize: 12, fontWeight: "700", textAlign: "center" },
  editorNumInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    minWidth: 72,
    minHeight: 40,
  },
  editorUnit: { fontSize: 11, fontWeight: "600", flex: 1 },
  addStepBtn: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
    marginTop: 12,
    minHeight: 42,
    justifyContent: "center",
  },
  addStepText: { fontSize: 13, fontWeight: "800" },
  saveCustomBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
    minHeight: 48,
  },
  saveCustomText: { fontSize: 15, fontWeight: "800" },
});
