/**
 * ClimbProPreview（R108 新增）
 *
 * 爬坡預覽列表：顯示路線/剖面中所有偵測到的爬坡段。
 * 可用於路線建立頁面、導航頁面或獨立的爬坡規劃頁面。
 * 依 `.clinerules` §4.1：純呈現元件，計算邏輯委託給 `lib/climb-pro.ts`。
 */
import React, { memo, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View, FlatList, TouchableOpacity } from "react-native";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/use-colors";
import { useSettings } from "@/lib/settings-context";
import {
  buildClimbProfile,
  detectClimbs,
  CLIMB_SENSITIVITY_THRESHOLDS,
  type ClimbProfileInputPoint,
  type ClimbSegment,
} from "@/lib/climb-pro";
import { ClimbProfileChart } from "@/components/climb-profile-chart";
import { buildClimbChartData } from "@/lib/climb-profile-chart";

export interface ClimbProPreviewProps {
  /** 爬坡剖面輸入點（累計距離 + 海拔）。 */
  profilePoints: ClimbProfileInputPoint[];
  /** 目前位置距離（m），用於高亮顯示當前爬坡。 */
  currentDistanceM?: number;
  /** 點擊爬坡項目的回呼。 */
  onClimbPress?: (climb: ClimbSegment) => void;
  /** 是否顯示坡度剖面圖。 */
  showChart?: boolean;
}

function formatKm(meters: number): string {
  return (meters / 1_000).toFixed(1);
}

function getCategoryColor(category: ClimbSegment["category"]): string {
  switch (category) {
    case "HC":
      return "#8B0000";
    case "1":
      return "#FF3B30";
    case "2":
      return "#FF9F0A";
    case "3":
      return "#FFD60A";
    case "4":
      return "#34C759";
  }
}

function ClimbProPreviewInner({
  profilePoints,
  currentDistanceM = 0,
  onClimbPress,
  showChart = true,
}: ClimbProPreviewProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const { settings } = useSettings();

  const climbProEnabled = settings.climbProEnabled !== false;
  const minScore = CLIMB_SENSITIVITY_THRESHOLDS[settings.climbProSensitivity ?? "medium"];

  const [climbs, setClimbs] = useState<ClimbSegment[]>([]);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  const profileRef = useRef<ReturnType<typeof buildClimbProfile>>([]);

  useEffect(() => {
    if (!climbProEnabled || profilePoints.length < 2) {
      setClimbs([]);
      return;
    }
    const profile = buildClimbProfile(profilePoints);
    profileRef.current = profile;
    const detected = detectClimbs(profile, minScore);
    setClimbs(detected);
  }, [climbProEnabled, profilePoints, minScore]);

  if (!climbProEnabled) {
    return (
      <View style={styles.disabledContainer}>
        <Text style={styles.disabledText}>{t("insight.climbProDisabled")}</Text>
      </View>
    );
  }

  if (climbs.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>{t("insight.noClimbsDetected")}</Text>
      </View>
    );
  }

  const renderItem = ({ item, index }: { item: ClimbSegment; index: number }) => {
    const isCurrent =
      currentDistanceM >= item.startDistanceM && currentDistanceM <= item.endDistanceM;
    const isExpanded = expandedIndex === index;
    const categoryColor = getCategoryColor(item.category);

    // 注意：renderItem 是 FlatList 的回呼，不得在內部呼叫 Hook（Rules of Hooks）；
    // 展開時直接計算剖面圖資料（48 點降採樣，成本可忽略）。
    const chartData =
      showChart && isExpanded
        ? buildClimbChartData({
            profile: profileRef.current,
            segment: item,
            currentDistanceM,
          })
        : null;

    return (
      <TouchableOpacity
        style={[
          styles.climbItem,
          isCurrent && styles.climbItemCurrent,
          isExpanded && styles.climbItemExpanded,
        ]}
        onPress={() => {
          setExpandedIndex(isExpanded ? null : index);
          onClimbPress?.(item);
        }}
        activeOpacity={0.8}
      >
        <View style={styles.headerRow}>
          <View
            style={[
              styles.categoryBadge,
              { backgroundColor: `${categoryColor}22`, borderColor: categoryColor },
            ]}
          >
            <Text
              style={[
                styles.categoryText,
                { color: categoryColor },
              ]}
            >
              {t("insight.climbCategory", { category: item.category })}
            </Text>
          </View>
          <View style={styles.infoColumn}>
            <Text style={styles.distanceText}>
              {t("insight.climbPreviewDistance", {
                start: formatKm(item.startDistanceM),
                end: formatKm(item.endDistanceM),
              })}
            </Text>
            <Text style={styles.statsText}>
              {t("insight.climbPreviewStats", {
                length: formatKm(item.lengthM),
                ascent: Math.round(item.ascentM),
                grade: item.averageGradePct.toFixed(1),
                score: Math.round(item.score),
              })}
            </Text>
          </View>
          {isCurrent && (
            <View style={styles.currentBadge}>
              <Text style={styles.currentBadgeText}>{t("insight.climbCurrent")}</Text>
            </View>
          )}
        </View>

        {isExpanded && (
          <View style={styles.expandedContent}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("insight.climbRemainingAscent")}</Text>
              <Text style={styles.detailValue}>
                {t("insight.climbRemainingAscent", { ascent: Math.round(item.ascentM) })}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("insight.climbAverageGrade")}</Text>
              <Text style={styles.detailValue}>
                {t("insight.climbAverageGrade", { grade: item.averageGradePct.toFixed(1) })}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>{t("insight.climbScore")}</Text>
              <Text style={styles.detailValue}>
                {t("insight.climbScore", { score: Math.round(item.score) })}
              </Text>
            </View>
            {chartData && (
              <View style={styles.chartContainer}>
                <ClimbProfileChart
                  data={chartData}
                  accentColor={categoryColor}
                  trackColor={colors.border}
                  height={60}
                />
              </View>
            )}
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={climbs}
        renderItem={renderItem}
        keyExtractor={(item) => `${item.startDistanceM}-${item.endDistanceM}`}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        contentContainerStyle={styles.listContent}
        initialNumToRender={6}
        windowSize={3}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    paddingVertical: 8,
    gap: 8,
  },
  separator: {
    height: 1,
    backgroundColor: "rgba(148,163,184,0.15)",
  },
  climbItem: {
    backgroundColor: "rgba(20, 24, 32, 0.92)",
    borderRadius: 10,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(148,163,184,0.2)",
  },
  climbItemCurrent: {
    borderColor: "#F59E0B",
    borderWidth: 2,
    backgroundColor: "rgba(245, 158, 11, 0.1)",
  },
  climbItemExpanded: {
    paddingBottom: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  categoryBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  infoColumn: {
    flex: 1,
    gap: 2,
  },
  distanceText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#fff",
  },
  statsText: {
    fontSize: 11,
    color: "rgba(255,255,255,0.7)",
  },
  currentBadge: {
    marginLeft: "auto",
    backgroundColor: "#F59E0B",
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  currentBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#000",
  },
  expandedContent: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(148,163,184,0.15)",
    gap: 6,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  detailLabel: {
    fontSize: 11,
    color: "rgba(255,255,255,0.6)",
  },
  detailValue: {
    fontSize: 11,
    fontWeight: "600",
    color: "#fff",
    fontVariant: ["tabular-nums"],
  },
  chartContainer: {
    marginTop: 6,
    borderRadius: 6,
    overflow: "hidden",
  },
  disabledContainer: {
    padding: 20,
    alignItems: "center",
    backgroundColor: "rgba(20, 24, 32, 0.92)",
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(148,163,184,0.2)",
  },
  disabledText: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 14,
  },
  emptyContainer: {
    padding: 20,
    alignItems: "center",
    backgroundColor: "rgba(20, 24, 32, 0.92)",
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(148,163,184,0.2)",
  },
  emptyText: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 14,
  },
});

export const ClimbProPreview = memo(ClimbProPreviewInner);
ClimbProPreview.displayName = "ClimbProPreview";