/**
 * 訓練分析頁（R48）
 *
 * 兩大區塊：
 * 1. **訓練負荷**：CTL（體能）／ATL（疲勞）／TSB（狀態）折線圖 ＋ 今日適應性建議。
 * 2. **功率曲線**：跨活動 mean-maximal power curve（各時距最佳平均功率）。
 *
 * 依 `.clinerules` §4.1「畫面與邏輯分離」：所有計算都在 `lib/` 的純函式模組
 * （`lib/ride-history-index.ts`、`lib/training-load.ts`、`lib/power-curve.ts`），
 * 本頁只負責呈現與呼叫。
 */
import React, { useEffect, useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/use-colors";
import { useLanguage } from "@/lib/i18n/language-provider";
import { useRide } from "@/lib/ride-context";
import { useSettings } from "@/lib/settings-context";
import { formatDuration } from "@/lib/power-calc";
import {
  calculatePowerToWeightWkg,
  formatPowerToWeightWkg,
} from "@/lib/power-to-weight";
import {
  buildDailyRideAggregates,
  hasTrainingLoadData,
  toTrainingLoadInput,
} from "@/lib/ride-history-index";
import {
  calculateTrainingLoad,
  recommendAdaptiveTraining,
  type AdaptiveWorkoutType,
  type TrainingStatus,
} from "@/lib/training-load";
import {
  buildPowerCurve,
  formatPowerCurveDuration,
  hasPowerCurveData,
} from "@/lib/power-curve";
import { TrainingLoadChart } from "@/components/training-load-chart";
import { PowerCurveChart } from "@/components/power-curve-chart";

const STATUS_I18N_KEY: Record<TrainingStatus, string> = {
  detraining: "training.statusDetraining",
  fresh: "training.statusFresh",
  neutral: "training.statusNeutral",
  fatigued: "training.statusFatigued",
  overreaching: "training.statusOverreaching",
};

const WORKOUT_I18N_KEY: Record<AdaptiveWorkoutType, string> = {
  rest: "training.workoutRest",
  recovery: "training.workoutRecovery",
  endurance: "training.workoutEndurance",
  tempo: "training.workoutTempo",
  threshold: "training.workoutThreshold",
  vo2max: "training.workoutVo2max",
};

export default function TrainingAnalysisScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const insets = useSafeAreaInsets();
  const { state, loadRecords } = useRide();
  const { settings } = useSettings();

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const dailyAggregates = useMemo(
    () => buildDailyRideAggregates(state.records),
    [state.records],
  );
  const hasLoad = useMemo(
    () => hasTrainingLoadData(dailyAggregates),
    [dailyAggregates],
  );
  const loadSummary = useMemo(
    () => calculateTrainingLoad(toTrainingLoadInput(dailyAggregates)),
    [dailyAggregates],
  );
  const recommendation = useMemo(
    () => recommendAdaptiveTraining(loadSummary),
    [loadSummary],
  );
  const powerCurve = useMemo(
    () => buildPowerCurve(state.records),
    [state.records],
  );
  const hasCurve = useMemo(() => hasPowerCurveData(powerCurve), [powerCurve]);

  const statusColor =
    loadSummary.status === "overreaching" || loadSummary.status === "fatigued"
      ? colors.error
      : loadSummary.status === "fresh"
        ? colors.success
        : colors.muted;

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
          {t("training.title")}
        </Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          {t("training.loadTitle")}
        </Text>

        {hasLoad ? (
          <>
            <View style={styles.statRow}>
              <StatCard
                label={t("training.ctl")}
                value={Math.round(loadSummary.ctl)}
                color={colors.foreground}
              />
              <StatCard
                label={t("training.atl")}
                value={Math.round(loadSummary.atl)}
                color={colors.foreground}
              />
              <StatCard
                label={t("training.tsb")}
                value={Math.round(loadSummary.tsb)}
                color={statusColor}
              />
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.cardHeader}>
                <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                  {t("training.statusLabel")}
                </Text>
                <Text style={[styles.statusBadge, { color: statusColor }]}>
                  {t(STATUS_I18N_KEY[loadSummary.status])}
                </Text>
              </View>
              <Text style={[styles.cardBody, { color: colors.muted }]}>
                {t("training.weeklyTss", { tss: Math.round(loadSummary.weeklyTss) })}
              </Text>
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                {t("training.recommendationTitle")}
              </Text>
              <Text style={[styles.recommendationType, { color: colors.primary }]}>
                {t(WORKOUT_I18N_KEY[recommendation.workoutType])}
              </Text>
              <Text style={[styles.cardBody, { color: colors.muted }]}>
                {t("training.recommendationDetail", {
                  tss: recommendation.targetTss,
                  intensity: recommendation.targetIntensityFactor.toFixed(2),
                  duration: formatDuration(recommendation.targetDurationSec),
                })}
              </Text>
              {recommendation.limitedByRamp && (
                <Text style={[styles.cardNote, { color: colors.warning }]}>
                  {t("training.limitedByRamp")}
                </Text>
              )}
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <TrainingLoadChart series={loadSummary.series} />
            </View>
          </>
        ) : (
          <Text style={[styles.empty, { color: colors.muted }]}>
            {t("training.loadEmpty")}
          </Text>
        )}

        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          {t("training.powerCurveTitle")}
        </Text>
        <Text style={[styles.sectionHint, { color: colors.muted }]}>
          {t("training.powerCurveHint")}
        </Text>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {hasCurve ? (
            <>
              <PowerCurveChart points={powerCurve} />
              <View style={[styles.tableDivider, { backgroundColor: colors.border }]} />
              {powerCurve.map((point) => (
                <View key={`row-${point.seconds}`} style={styles.tableRow}>
                  <Text style={[styles.tableCell, { color: colors.muted }]}>
                    {formatPowerCurveDuration(point.seconds)}
                  </Text>
                  <Text style={[styles.tableValue, { color: colors.foreground }]}>
                    {t("training.powerCurveWatts", { watts: point.watts })}
                  </Text>
                  <Text style={[styles.tableWkg, { color: colors.muted }]}>
                    {formatPowerToWeightWkg(
                      calculatePowerToWeightWkg(point.watts, settings.weight),
                    )}
                  </Text>
                  <Text style={[styles.tableSource, { color: colors.muted }]}>
                    {point.rideDateMs
                      ? new Date(point.rideDateMs).toLocaleDateString()
                      : ""}
                  </Text>
                </View>
              ))}
            </>
          ) : (
            <Text style={[styles.empty, { color: colors.muted }]}>
              {t("training.powerCurveEmpty")}
            </Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.statCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Text style={[styles.statLabel, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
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
  sectionHint: { fontSize: 13, lineHeight: 19, fontWeight: "500", marginBottom: 10 },
  statRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  statCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: "center",
    gap: 4,
  },
  statLabel: { fontSize: 12, fontWeight: "700" },
  statValue: { fontSize: 22, fontWeight: "800" },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  cardTitle: { fontSize: 15, fontWeight: "800" },
  statusBadge: { fontSize: 15, fontWeight: "800" },
  cardBody: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
  cardNote: { fontSize: 13, lineHeight: 19, fontWeight: "700", marginTop: 6 },
  recommendationType: { fontSize: 18, fontWeight: "800", marginBottom: 4 },
  empty: { fontSize: 14, lineHeight: 20, fontWeight: "500", paddingVertical: 8 },
  tableDivider: { height: StyleSheet.hairlineWidth, marginVertical: 12 },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 5,
  },
  tableCell: { fontSize: 13, fontWeight: "700", minWidth: 44 },
  tableValue: { fontSize: 14, fontWeight: "800", flex: 1, textAlign: "center" },
  tableWkg: { fontSize: 12, fontWeight: "700", minWidth: 64, textAlign: "right", fontVariant: ["tabular-nums"] },
  tableSource: { fontSize: 12, fontWeight: "600", minWidth: 72, textAlign: "right" },
});
