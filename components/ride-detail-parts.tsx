/**
 * 騎乘詳情頁的共用摘要子元件（R132 自 app/ride-detail.tsx 抽離，行為不變）。
 *
 * 包含：ActivitySummaryHeader（摘要標題）、CoreActivitySummaryGrid（核心六格）、
 * DetailCell（統計格），以及各自的專屬樣式（detailStyles／partsStyles）。
 * 樣式值與原檔完全一致；呼叫端只改 import 來源，JSX props 與顯示完全不變。
 */

import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AdaptiveFormText } from "@/components/adaptive-form-text";
import { translatedDetailLabel } from "@/lib/ride-detail-helpers";
import { formatDuration } from "@/lib/power-calc";
import {
  calculatePowerToWeightWkg,
  formatPowerToWeightWkg,
} from "@/lib/power-to-weight";
import {
  calculateGapPaceSecPerKm,
  formatPaceFromKmh,
  formatPaceSeconds,
  type SportType,
} from "@/lib/sport-metrics";

export function CoreActivitySummaryGrid({
  distanceKm,
  ascentM,
  movingDuration,
  averagePowerW,
  averageSpeedKmh,
  calories,
  sportType,
  averageGrade,
  altitudeM,
  riderWeightKg,
}: {
  distanceKm: number;
  ascentM: number;
  movingDuration: number;
  averagePowerW: number;
  averageSpeedKmh: number;
  calories: number;
  sportType: SportType;
  averageGrade: number;
  altitudeM: number;
  /** 騎手體重（kg）；R109 平均推力比（W/kg）的分母，缺漏時不顯示該格。 */
  riderWeightKg?: number;
}) {
  const { t } = useTranslation();
  const pace = formatPaceFromKmh(averageSpeedKmh);
  const gap = formatPaceSeconds(
    calculateGapPaceSecPerKm(
      averageSpeedKmh > 0 ? 3600 / averageSpeedKmh : 0,
      averageGrade,
    ),
  );
  const vam = movingDuration > 0 ? (ascentM / movingDuration) * 3600 : 0;
  // R109：平均推力比（W/kg）——以騎乘當下的體重（calculationProfile）換算。
  const powerToWeightText =
    averagePowerW > 0 && riderWeightKg && riderWeightKg > 0
      ? formatPowerToWeightWkg(
          calculatePowerToWeightWkg(averagePowerW, riderWeightKg),
        )
      : null;
  const entries =
    sportType === "running"
      ? ([
          ["距離", `${distanceKm.toFixed(2)} 公里`],
          ["總爬升", `${Math.round(ascentM)} 公尺`],
          ["移動時間", formatDuration(movingDuration)],
          ["平均配速", `${pace} /公里`],
          ["平均速度", `${averageSpeedKmh.toFixed(1)} 公里/小時`],
          ["卡路里", `${Math.round(calories)} 卡`],
        ] as const)
      : sportType === "hiking"
        ? ([
            ["距離", `${distanceKm.toFixed(2)} 公里`],
            ["總爬升", `${Math.round(ascentM)} 公尺`],
            ["移動時間", formatDuration(movingDuration)],
            ["爬升速度", `${Math.round(vam)} 公尺/小時`],
            ["最高海拔", `${Math.round(altitudeM)} 公尺`],
            ["卡路里", `${Math.round(calories)} 卡`],
          ] as const)
        : sportType === "trail_running"
          ? ([
              ["距離", `${distanceKm.toFixed(2)} 公里`],
              ["總爬升", `${Math.round(ascentM)} 公尺`],
              ["移動時間", formatDuration(movingDuration)],
              ["平均配速", `${pace} /公里`],
              ["GAP", `${gap} /公里`],
              ["卡路里", `${Math.round(calories)} 卡`],
            ] as const)
          : [
              ["距離", `${distanceKm.toFixed(2)} 公里`],
              ["爬升海拔", `${Math.round(ascentM).toLocaleString()} 公尺`],
              ["移動時間", formatDuration(movingDuration)],
              ["平均功率", `${Math.round(averagePowerW)} 瓦`],
              ...(powerToWeightText
                ? [["平均推力比", powerToWeightText]]
                : []),
              ["平均速度", `${averageSpeedKmh.toFixed(1)} 公里/小時`],
              ["卡路里", `${Math.round(calories).toLocaleString()} 卡`],
            ];

  return (
    <View style={partsStyles.coreActivitySummaryGrid}>
      {entries.map(([label, value]) => (
        <View key={label} style={partsStyles.coreActivitySummaryMetric}>
          <Text style={partsStyles.coreActivitySummaryLabel}>
            {translatedDetailLabel(t, label)}
          </Text>
          <Text style={partsStyles.coreActivitySummaryValue}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

export function ActivitySummaryHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  const { t } = useTranslation();
  return (
    <View style={partsStyles.activitySummaryHeader}>
      <Text style={partsStyles.activitySummaryEyebrow}>{t("detail.summary")}</Text>
      <AdaptiveFormText
        baseFontSize={21}
        minFontScale={0.72}
        maxLinesBeforeShrink={1}
        style={partsStyles.activitySummaryTitle}
      >
        {title}
      </AdaptiveFormText>
      <AdaptiveFormText
        baseFontSize={12}
        minFontScale={0.78}
        maxLinesBeforeShrink={2}
        style={partsStyles.activitySummarySubtitle}
      >
        {subtitle}
      </AdaptiveFormText>
    </View>
  );
}

export function DetailCell({
  label,
  value,
  unit,
  accent,
  color,
}: {
  label: string;
  value: string;
  unit: string;
  accent?: boolean;
  color?: string;
}) {
  const { t } = useTranslation();
  const textColor = color ?? (accent ? "#00E676" : "#fff");
  return (
    <View style={detailStyles.cell}>
      <Text style={[detailStyles.value, { color: textColor }]}>{value}</Text>
      <Text style={detailStyles.unit}>{unit}</Text>
      <Text style={detailStyles.label}>{translatedDetailLabel(t, label)}</Text>
    </View>
  );
}

const detailStyles = StyleSheet.create({
  cell: { width: "25%", alignItems: "center", paddingVertical: 10 },
  value: { fontSize: 16, fontWeight: "700", fontVariant: ["tabular-nums"] },
  unit: { fontSize: 9, color: "rgba(255,255,255,0.4)", marginTop: 1 },
  label: { fontSize: 9, color: "rgba(255,255,255,0.4)", marginTop: 2 },
});

const partsStyles = StyleSheet.create({
  activitySummaryHeader: { width: "100%" },
  activitySummaryEyebrow: {
    color: "#00E676",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  activitySummaryTitle: {
    color: "#fff",
    fontSize: 21,
    fontWeight: "800",
    marginTop: 3,
  },
  activitySummarySubtitle: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 5,
  },
  coreActivitySummaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 22,
    rowGap: 24,
  },
  coreActivitySummaryMetric: {
    width: "50%",
    alignItems: "center",
    paddingHorizontal: 6,
  },
  coreActivitySummaryLabel: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 5,
  },
  coreActivitySummaryValue: {
    color: "#fff",
    fontSize: 23,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    textAlign: "center",
  },
});
