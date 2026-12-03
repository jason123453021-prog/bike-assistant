/**
 * 目標與挑戰頁（R49）
 *
 * 三個區塊：
 * 1. **年度統計**：本年度的距離／時間／爬升／活動數。
 * 2. **進行中的目標**：逐條顯示進度條、尚差多少、可刪除。
 * 3. **新增目標／挑戰**：自訂（指標＋週期＋目標值）或一鍵加入本機挑戰預設。
 *
 * 依 `.clinerules` §4.1「畫面與邏輯分離」：所有計算都在 `lib/ride-goals.ts`
 * 與 `lib/activity-stats.ts` 的純函式，本頁只負責呈現與呼叫。
 * 目標完全保存在裝置本機，**不連網、不與他人比較**。
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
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
import { useRide } from "@/lib/ride-context";
import { useSettings } from "@/lib/settings-context";
import { calculateYearlyStats, formatStatDistanceKm } from "@/lib/activity-stats";
import { formatDuration } from "@/lib/power-calc";
import { deriveAutoPersonalMetrics } from "@/lib/auto-personal-metrics";
import {
  formatPowerToWeightWkg,
  resolveFtpWkg,
  resolvePowerToWeightLevel,
} from "@/lib/power-to-weight";
import {
  calculateAllGoalProgress,
  createRideGoal,
  formatGoalValue,
  goalMetricUnit,
  goalProgressPercent,
  GOAL_PRESETS,
  loadRideGoals,
  saveRideGoals,
  type GoalMetric,
  type GoalPeriod,
  type RideGoal,
} from "@/lib/ride-goals";

const METRIC_OPTIONS: GoalMetric[] = ["distance", "duration", "elevation", "count"];
const PERIOD_OPTIONS: GoalPeriod[] = ["week", "month", "year"];

const METRIC_I18N_KEY: Record<GoalMetric, string> = {
  distance: "goals.metricDistance",
  duration: "goals.metricDuration",
  elevation: "goals.metricElevation",
  count: "goals.metricCount",
};

const PERIOD_I18N_KEY: Record<GoalPeriod, string> = {
  week: "goals.periodWeek",
  month: "goals.periodMonth",
  year: "goals.periodYear",
};

/** 目標值的顯示單位：km／h／m 為通用符號，次數才需要翻譯。 */
function resolveUnitLabel(
  metric: GoalMetric,
  t: (key: string) => string,
): string {
  const unit = goalMetricUnit(metric);
  return unit || t("goals.unitCount");
}

function createLocalId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function GoalsScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const insets = useSafeAreaInsets();
  const { state, loadRecords } = useRide();

  const [goals, setGoals] = useState<RideGoal[]>([]);
  const [metric, setMetric] = useState<GoalMetric>("distance");
  const [period, setPeriod] = useState<GoalPeriod>("month");
  const [targetInput, setTargetInput] = useState("");

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    let active = true;
    void loadRideGoals().then((loaded) => {
      if (active) setGoals(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback((next: RideGoal[]) => {
    setGoals(next);
    void saveRideGoals(next);
  }, []);

  const yearly = useMemo(
    () => calculateYearlyStats(state.records, new Date().getFullYear()),
    [state.records],
  );
  // R109：FTP 推力比（W/kg）與能力等級——與設定頁同一套推導（自動估算優先）。
  const { settings } = useSettings();
  const autoMetrics = useMemo(
    () =>
      deriveAutoPersonalMetrics(state.records, {
        ftpW: settings.ftp,
        age: settings.age,
        birthday: settings.birthday,
      }),
    [state.records, settings.ftp, settings.age, settings.birthday],
  );
  const effectiveFtpW = settings.autoPersonalMetricsEnabled
    ? autoMetrics.ftpW
    : settings.ftp;
  const ftpWkg = resolveFtpWkg(effectiveFtpW, settings.weight);
  const ftpLevel = resolvePowerToWeightLevel(ftpWkg);
  const progressList = useMemo(
    () => calculateAllGoalProgress(goals, state.records),
    [goals, state.records],
  );

  const handleAddGoal = useCallback(() => {
    const created = createRideGoal({
      id: createLocalId(),
      metric,
      period,
      target: targetInput,
      createdAtMs: Date.now(),
    });
    persist([...goals, created]);
    setTargetInput("");
  }, [goals, metric, period, persist, targetInput]);

  const handleAddPreset = useCallback(
    (presetId: string) => {
      const preset = GOAL_PRESETS.find((entry) => entry.id === presetId);
      if (!preset) return;
      const created = createRideGoal({
        id: createLocalId(),
        metric: preset.metric,
        period: preset.period,
        target: preset.target,
        createdAtMs: Date.now(),
      });
      persist([...goals, created]);
    },
    [goals, persist],
  );

  const handleDelete = useCallback(
    (goalId: string) => {
      Alert.alert(t("goals.deleteConfirmTitle"), t("goals.deleteConfirmMessage"), [
        { text: t("goals.cancel"), style: "cancel" },
        {
          text: t("goals.delete"),
          style: "destructive",
          onPress: () => persist(goals.filter((goal) => goal.id !== goalId)),
        },
      ]);
    },
    [goals, persist, t],
  );

  const presetLabel = (presetMetric: GoalMetric, presetPeriod: GoalPeriod, target: number) =>
    t("goals.presetLabel", {
      period: t(PERIOD_I18N_KEY[presetPeriod]),
      target,
      unit: resolveUnitLabel(presetMetric, t),
    });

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
          {t("goals.title")}
        </Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          {t("goals.yearlyTitle", { year: new Date().getFullYear() })}
        </Text>
        <View style={styles.statRow}>
          <StatCard
            label={t("goals.yearlyDistance")}
            value={formatStatDistanceKm(yearly.totalDistance)}
          />
          <StatCard
            label={t("goals.yearlyDuration")}
            value={formatDuration(yearly.totalTime)}
          />
        </View>
        <View style={styles.statRow}>
          <StatCard
            label={t("goals.yearlyElevation")}
            value={`${Math.round(yearly.totalElevation)} m`}
          />
          <StatCard label={t("goals.yearlyCount")} value={`${yearly.rideCount}`} />
        </View>
        <View style={styles.statRow}>
          <StatCard
            label={t("goals.ftpWkg")}
            value={
              ftpWkg !== null ? `${formatPowerToWeightWkg(ftpWkg)} W/kg` : "--"
            }
          />
          <StatCard
            label={t("goals.ftpLevel")}
            value={ftpLevel ? t(ftpLevel.key) : "--"}
          />
        </View>

        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          {t("goals.activeGoals")}
        </Text>
        {progressList.length === 0 ? (
          <Text style={[styles.empty, { color: colors.muted }]}>
            {t("goals.noGoals")}
          </Text>
        ) : (
          progressList.map((progress) => {
            const percent = goalProgressPercent(progress);
            const barColor = progress.isComplete ? colors.success : colors.primary;
            return (
              <View
                key={progress.goal.id}
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.cardHeader}>
                  <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                    {t("goals.goalTitle", {
                      period: t(PERIOD_I18N_KEY[progress.goal.period]),
                      metric: t(METRIC_I18N_KEY[progress.goal.metric]),
                    })}
                  </Text>
                  <Pressable
                    accessibilityLabel={t("goals.delete")}
                    onPress={() => handleDelete(progress.goal.id)}
                    style={({ pressed }) => [styles.deleteBtn, pressed && { opacity: 0.6 }]}
                  >
                    <Text style={[styles.deleteText, { color: colors.error }]}>
                      {t("goals.delete")}
                    </Text>
                  </Pressable>
                </View>
                <View style={[styles.progressTrack, { backgroundColor: colors.surfaceInset }]}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${percent}%`, backgroundColor: barColor },
                    ]}
                  />
                </View>
                <View style={styles.cardFooter}>
                  <Text style={[styles.cardBody, { color: colors.muted }]}>
                    {t("goals.progress", {
                      current: formatGoalValue(progress.goal.metric, progress.current),
                      target: formatGoalValue(progress.goal.metric, progress.target),
                    })}
                  </Text>
                  <Text
                    style={[
                      styles.cardStatus,
                      { color: progress.isComplete ? colors.success : colors.muted },
                    ]}
                  >
                    {progress.isComplete
                      ? t("goals.completed")
                      : t("goals.remaining", {
                          value: formatGoalValue(
                            progress.goal.metric,
                            progress.remaining,
                          ),
                        })}
                  </Text>
                </View>
              </View>
            );
          })
        )}

        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          {t("goals.addGoal")}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.fieldLabel, { color: colors.muted }]}>
            {t("goals.metric")}
          </Text>
          <View style={styles.chipRow}>
            {METRIC_OPTIONS.map((option) => {
              const selected = metric === option;
              return (
                <Pressable
                  key={option}
                  onPress={() => setMetric(option)}
                  style={[
                    styles.chip,
                    {
                      borderColor: selected ? colors.primary : colors.border,
                      backgroundColor: selected ? `${colors.primary}22` : colors.background,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: selected ? colors.primary : colors.muted },
                    ]}
                  >
                    {t(METRIC_I18N_KEY[option])}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.fieldLabel, { color: colors.muted }]}>
            {t("goals.period")}
          </Text>
          <View style={styles.chipRow}>
            {PERIOD_OPTIONS.map((option) => {
              const selected = period === option;
              return (
                <Pressable
                  key={option}
                  onPress={() => setPeriod(option)}
                  style={[
                    styles.chip,
                    {
                      borderColor: selected ? colors.primary : colors.border,
                      backgroundColor: selected ? `${colors.primary}22` : colors.background,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: selected ? colors.primary : colors.muted },
                    ]}
                  >
                    {t(PERIOD_I18N_KEY[option])}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.fieldLabel, { color: colors.muted }]}>
            {t("goals.target", { unit: goalMetricUnit(metric) })}
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                color: colors.foreground,
                borderColor: colors.border,
                backgroundColor: colors.background,
              },
            ]}
            value={targetInput}
            onChangeText={setTargetInput}
            keyboardType="numeric"
            placeholder={t("goals.targetPlaceholder")}
            placeholderTextColor={colors.muted}
          />
          <Pressable
            onPress={handleAddGoal}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Text style={[styles.primaryBtnText, { color: colors.onAccent }]}>
              {t("goals.create")}
            </Text>
          </Pressable>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          {t("goals.presets")}
        </Text>
        <View style={styles.presetWrap}>
          {GOAL_PRESETS.map((preset) => (
            <Pressable
              key={preset.id}
              onPress={() => handleAddPreset(preset.id)}
              style={({ pressed }) => [
                styles.presetChip,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Text style={[styles.presetText, { color: colors.foreground }]}>
                {presetLabel(preset.metric, preset.period, preset.target)}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.statCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Text style={[styles.statLabel, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.statValue, { color: colors.foreground }]}>{value}</Text>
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
  statRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  statCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: "center",
    gap: 4,
  },
  statLabel: { fontSize: 12, fontWeight: "700", textAlign: "center" },
  statValue: { fontSize: 18, fontWeight: "800" },
  card: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 12 },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  cardTitle: { fontSize: 15, fontWeight: "800", flex: 1 },
  deleteBtn: { paddingHorizontal: 6, paddingVertical: 2 },
  deleteText: { fontSize: 13, fontWeight: "700" },
  progressTrack: { height: 8, borderRadius: 4, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 4 },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    gap: 8,
  },
  cardBody: { fontSize: 13, fontWeight: "700" },
  cardStatus: { fontSize: 13, fontWeight: "800" },
  empty: { fontSize: 14, lineHeight: 20, fontWeight: "500", paddingVertical: 8 },
  fieldLabel: { fontSize: 13, fontWeight: "700", marginTop: 10, marginBottom: 6 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  chipText: { fontSize: 13, fontWeight: "700" },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: "600",
  },
  primaryBtn: {
    marginTop: 14,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  primaryBtnText: { fontSize: 15, fontWeight: "800" },
  presetWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  presetChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  presetText: { fontSize: 13, fontWeight: "700" },
});
