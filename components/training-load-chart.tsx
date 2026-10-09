/**
 * TrainingLoadChart（R48）
 *
 * 訓練負荷圖表：把 `lib/training-load.ts` 的逐日序列（CTL／ATL／TSB）畫成折線圖。
 * 三條線共用同一個 Y 軸（與 intervals.icu 一致），並以虛線標示 0 基準。
 *
 * 依 `.clinerules` §4.1：計算全在 `lib/`，本元件只負責呈現。
 */
import React, { memo, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/use-colors";
import { LineChart, formatChartAxisValue } from "@/components/line-chart";
import { resolveChartScale } from "@/lib/chart-scale";
import type { TrainingLoadPoint } from "@/lib/training-load";

export interface TrainingLoadChartProps {
  /** 逐日序列（依日期升冪）。 */
  series: readonly TrainingLoadPoint[];
  /** 圖表高度（px）。 */
  height?: number;
}

/** CTL／ATL／TSB 的固定色（與主題無關，確保三條線在深淺色都易辨識）。 */
export const TRAINING_LOAD_COLORS = {
  ctl: "#3B82F6",
  atl: "#F97316",
  tsb: "#10B981",
} as const;

function TrainingLoadChartInner({ series, height = 190 }: TrainingLoadChartProps) {
  const { t } = useTranslation();
  const colors = useColors();

  const scale = useMemo(() => {
    const values = series.flatMap((point) => [point.ctl, point.atl, point.tsb]);
    return resolveChartScale(values, { includeZero: true, paddingRatio: 0.08 });
  }, [series]);

  const chartSeries = useMemo(
    () => [
      { key: "ctl", values: series.map((point) => point.ctl), color: TRAINING_LOAD_COLORS.ctl },
      { key: "atl", values: series.map((point) => point.atl), color: TRAINING_LOAD_COLORS.atl },
      { key: "tsb", values: series.map((point) => point.tsb), color: TRAINING_LOAD_COLORS.tsb },
    ],
    [series],
  );

  const formatDay = (dayStartMs: number): string => {
    const date = new Date(dayStartMs);
    if (Number.isNaN(date.getTime())) return "";
    return `${date.getMonth() + 1}/${date.getDate()}`;
  };

  if (series.length < 2) {
    return (
      <Text style={[styles.empty, { color: colors.muted }]}>
        {t("training.loadEmpty")}
      </Text>
    );
  }

  return (
    <View>
      <LineChart
        series={chartSeries}
        height={height}
        scale={scale}
        zeroLine
        gridLines={3}
        yMaxLabel={formatChartAxisValue(scale.max)}
        yMinLabel={formatChartAxisValue(scale.min)}
        xStartLabel={formatDay(series[0].dayStartMs)}
        xEndLabel={formatDay(series[series.length - 1].dayStartMs)}
        gridColor={colors.border}
        labelColor={colors.muted}
        accessibilityLabel={t("training.loadChartA11y")}
      />
      <View style={styles.legend}>
        <LegendItem color={TRAINING_LOAD_COLORS.ctl} label={t("training.ctl")} />
        <LegendItem color={TRAINING_LOAD_COLORS.atl} label={t("training.atl")} />
        <LegendItem color={TRAINING_LOAD_COLORS.tsb} label={t("training.tsb")} />
      </View>
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  const colors = useColors();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={[styles.legendLabel, { color: colors.muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { fontSize: 14, lineHeight: 20, fontWeight: "500", paddingVertical: 12 },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
    marginTop: 10,
    justifyContent: "center",
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { fontSize: 13, fontWeight: "700" },
});

export const TrainingLoadChart = memo(TrainingLoadChartInner);
TrainingLoadChart.displayName = "TrainingLoadChart";
