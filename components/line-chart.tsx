/**
 * LineChart（R48）
 *
 * 通用多序列折線圖葉節點：以 `react-native-svg` 繪製，**不新增任何繪圖依賴**。
 * 座標計算全部委由 `lib/chart-scale.ts` 的純函式（可單獨單元測試），
 * 本元件只負責呈現。
 *
 * 依 `.clinerules` §4.1「畫面與邏輯分離」與 `components/climb-profile-chart.tsx`
 * 的既有模式：`React.memo` 葉節點，避免高頻父層重繪。
 */
import React, { memo, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Line, Path, Text as SvgText } from "react-native-svg";
import {
  buildChartPath,
  buildChartPoints,
  buildGridRatios,
  chartValueAtRatio,
  resolveChartScale,
  type ChartScale,
} from "@/lib/chart-scale";

export interface LineChartSeries {
  key: string;
  values: readonly number[];
  color: string;
  /** 是否填滿線下方區域。 */
  fill?: boolean;
}

export interface LineChartProps {
  series: readonly LineChartSeries[];
  /** 圖表高度（px）。 */
  height?: number;
  /** Y 軸範圍；未提供時由所有序列自動推導。 */
  scale?: ChartScale;
  /** 是否畫 0 基準線（TSB 這類有正負意義的序列）。 */
  zeroLine?: boolean;
  /** 水平格線數量（含上下緣）；預設 3。 */
  gridLines?: number;
  /** Y 軸頂端標籤。 */
  yMaxLabel?: string;
  /** Y 軸底部標籤。 */
  yMinLabel?: string;
  /** X 軸左端標籤。 */
  xStartLabel?: string;
  /** X 軸右端標籤。 */
  xEndLabel?: string;
  /** 格線顏色。 */
  gridColor?: string;
  /** 標籤顏色。 */
  labelColor?: string;
  /** 無障礙描述。 */
  accessibilityLabel?: string;
}

const PADDING = { top: 10, right: 8, bottom: 20, left: 40 } as const;

function LineChartInner({
  series,
  height = 180,
  scale,
  zeroLine = false,
  gridLines = 3,
  yMaxLabel,
  yMinLabel,
  xStartLabel,
  xEndLabel,
  gridColor = "rgba(148,163,184,0.35)",
  labelColor = "#94A3B8",
  accessibilityLabel,
}: LineChartProps) {
  const [width, setWidth] = useState(0);

  const resolvedScale = useMemo<ChartScale>(() => {
    if (scale) return scale;
    const allValues = series.flatMap((entry) => [...entry.values]);
    return resolveChartScale(allValues, { includeZero: zeroLine });
  }, [scale, series, zeroLine]);

  const plotWidth = Math.max(1, width - PADDING.left - PADDING.right);
  const plotHeight = Math.max(1, height - PADDING.top - PADDING.bottom);

  const paths = useMemo(
    () =>
      series.map((entry) => {
        const points = buildChartPoints(
          entry.values,
          resolvedScale,
          plotWidth,
          plotHeight,
        );
        const shifted = points.map((point) =>
          point ? { x: point.x + PADDING.left, y: point.y + PADDING.top } : null,
        );
        return {
          key: entry.key,
          color: entry.color,
          path: buildChartPath(shifted),
        };
      }),
    [series, resolvedScale, plotWidth, plotHeight],
  );

  const gridRatios = useMemo(() => buildGridRatios(gridLines), [gridLines]);
  const zeroRatio = zeroLine
    ? (() => {
        const range = resolvedScale.max - resolvedScale.min;
        if (!Number.isFinite(range) || range <= 0) return null;
        const ratio = (0 - resolvedScale.min) / range;
        return ratio >= 0 && ratio <= 1 ? ratio : null;
      })()
    : null;

  return (
    <View
      style={[styles.container, { height }]}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      {width > 0 && (
        <Svg width={width} height={height}>
          {gridRatios.map((ratio) => {
            const y = PADDING.top + plotHeight - ratio * plotHeight;
            return (
              <Line
                key={`grid-${ratio}`}
                x1={PADDING.left}
                x2={PADDING.left + plotWidth}
                y1={y}
                y2={y}
                stroke={gridColor}
                strokeWidth={1}
              />
            );
          })}
          {zeroRatio !== null && (
            <Line
              x1={PADDING.left}
              x2={PADDING.left + plotWidth}
              y1={PADDING.top + plotHeight - zeroRatio * plotHeight}
              y2={PADDING.top + plotHeight - zeroRatio * plotHeight}
              stroke={labelColor}
              strokeWidth={1}
              strokeDasharray="4 3"
            />
          )}
          {paths.map((entry) => (
            <Path
              key={entry.key}
              d={entry.path}
              fill="none"
              stroke={entry.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          {yMaxLabel !== undefined && (
            <SvgText x={4} y={PADDING.top + 4} fill={labelColor} fontSize={10}>
              {yMaxLabel}
            </SvgText>
          )}
          {yMinLabel !== undefined && (
            <SvgText
              x={4}
              y={PADDING.top + plotHeight}
              fill={labelColor}
              fontSize={10}
            >
              {yMinLabel}
            </SvgText>
          )}
          {xStartLabel !== undefined && (
            <SvgText x={PADDING.left} y={height - 5} fill={labelColor} fontSize={10}>
              {xStartLabel}
            </SvgText>
          )}
          {xEndLabel !== undefined && (
            <SvgText
              x={PADDING.left + plotWidth}
              y={height - 5}
              fill={labelColor}
              fontSize={10}
              textAnchor="end"
            >
              {xEndLabel}
            </SvgText>
          )}
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: "100%" },
});

export const LineChart = memo(LineChartInner);
LineChart.displayName = "LineChart";

/** 由比例取刻度值；供呼叫端產生 `yMaxLabel`／`yMinLabel`。 */
export function chartAxisValueAtRatio(scale: ChartScale, ratio: number): number {
  return chartValueAtRatio(scale, ratio);
}

/** 刻度文字格式：整數為主，避免小數造成視覺雜訊。 */
export function formatChartAxisValue(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return `${Math.round(value)}`;
}
