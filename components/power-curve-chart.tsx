/**
 * PowerCurveChart（R48）
 *
 * 跨活動功率曲線：以純 View 直方圖呈現各時距的最佳平均功率
 * （沿用 `components/climb-profile-chart.tsx` 的「不新增繪圖依賴」模式）。
 * 資料由 `lib/power-curve.ts` 的純函式產生。
 */
import React, { memo, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/use-colors";
import {
  formatPowerCurveDuration,
  peakPowerCurveWatts,
  type PowerCurvePoint,
} from "@/lib/power-curve";

export interface PowerCurveChartProps {
  points: readonly PowerCurvePoint[];
  /** 圖表高度（px）。 */
  height?: number;
  /** 長條顏色。 */
  accentColor?: string;
  /** 峰值長條顏色。 */
  peakColor?: string;
}

function PowerCurveChartInner({
  points,
  height = 120,
  accentColor = "#3B82F6",
  peakColor = "#F59E0B",
}: PowerCurveChartProps) {
  const { t } = useTranslation();
  const colors = useColors();

  const peak = useMemo(() => peakPowerCurveWatts(points), [points]);

  if (points.length === 0 || peak === undefined || peak <= 0) {
    return (
      <Text style={[styles.empty, { color: colors.muted }]}>
        {t("training.powerCurveEmpty")}
      </Text>
    );
  }

  return (
    <View>
      <View style={[styles.chart, { height }]}>
        {points.map((point) => {
          const ratio = Math.max(0.04, point.watts / peak);
          const isPeak = point.watts === peak;
          return (
            <View key={point.seconds} style={styles.column}>
              <Text style={[styles.value, { color: colors.muted }]} numberOfLines={1}>
                {point.watts}
              </Text>
              <View
                style={[
                  styles.bar,
                  {
                    height: Math.max(3, ratio * (height - 34)),
                    backgroundColor: isPeak ? peakColor : accentColor,
                  },
                ]}
              />
            </View>
          );
        })}
      </View>
      <View style={styles.axis}>
        {points.map((point) => (
          <Text
            key={`label-${point.seconds}`}
            style={[styles.axisLabel, { color: colors.muted }]}
            numberOfLines={1}
          >
            {formatPowerCurveDuration(point.seconds)}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 4,
  },
  column: { flex: 1, alignItems: "center", justifyContent: "flex-end" },
  value: { fontSize: 10, fontWeight: "700", marginBottom: 2 },
  bar: { width: "100%", borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  axis: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 4,
    marginTop: 4,
  },
  axisLabel: { flex: 1, fontSize: 10, fontWeight: "600", textAlign: "center" },
  empty: { fontSize: 14, lineHeight: 20, fontWeight: "500", paddingVertical: 12 },
});

export const PowerCurveChart = memo(PowerCurveChartInner);
PowerCurveChart.displayName = "PowerCurveChart";
