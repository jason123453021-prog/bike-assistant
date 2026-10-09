/**
 * ClimbProfileChart（R45）
 *
 * ClimbPro 的**坡度剖面圖**：以純 View 直方圖呈現爬坡剖面（不新增任何繪圖依賴），
 * 並標示目前位置。資料由 `lib/climb-profile-chart.ts` 的純函式產生。
 */
import React, { memo } from "react";
import { StyleSheet, View } from "react-native";
import type { ClimbChartData } from "@/lib/climb-profile-chart";

export interface ClimbProfileChartProps {
  data: ClimbChartData;
  /** 圖表高度（px）。 */
  height?: number;
  /** 剖面顏色。 */
  accentColor?: string;
  /** 底色。 */
  trackColor?: string;
  /** 目前位置標記顏色。 */
  markerColor?: string;
}

function ClimbProfileChartInner({
  data,
  height = 44,
  accentColor = "#F59E0B",
  trackColor = "rgba(148,163,184,0.25)",
  markerColor = "#FFFFFF",
}: ClimbProfileChartProps) {
  if (data.points.length === 0) return null;

  return (
    <View
      style={[styles.chart, { height, backgroundColor: trackColor }]}
      accessibilityRole="image"
    >
      <View style={styles.bars}>
        {data.points.map((point, index) => (
          <View
            key={`${index}-${point.distanceM}`}
            style={[
              styles.bar,
              {
                height: Math.max(2, point.y * height),
                backgroundColor: accentColor,
              },
            ]}
          />
        ))}
      </View>
      {data.currentX !== null && (
        <View
          style={[
            styles.marker,
            {
              left: `${Math.round(data.currentX * 100)}%`,
              backgroundColor: markerColor,
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: {
    width: "100%",
    borderRadius: 6,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  bars: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: "100%",
  },
  bar: { flex: 1, marginHorizontal: 0.5, borderTopLeftRadius: 1, borderTopRightRadius: 1 },
  marker: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 2,
    opacity: 0.9,
  },
});

export const ClimbProfileChart = memo(ClimbProfileChartInner);
ClimbProfileChart.displayName = "ClimbProfileChart";
