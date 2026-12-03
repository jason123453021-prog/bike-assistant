/**
 * RideDashboardPanel（R53）
 *
 * 儀表板區塊葉節點：**收縮面板六格**、**展開面板溢位格**、**摘要列**。
 *
 * ## 為什麼要抽出來（B2 效能破口，R41 遺留）
 *
 * `app/(tabs)/map.tsx` 原本在 `MapScreen` 頂層呼叫 `useRideLiveReadings()`，
 * 並以 `live` 推導 `avgSpeed`／`sportSpeedKmh`／`sportVam`／`sportGapPace`／
 * `sportDashboardMetrics`／`expandedPanelData`。這些值在 `elapsed`／`distance` 等
 * 高頻欄位變更時就更新（騎乘中約每秒一次），使 **8,500 行的主畫面每秒整體重繪**。
 *
 * 本元件自行訂閱高頻讀數並在內部完成上述推導，主畫面只傳入與 `live` 無關的 props
 * （`currentGrade` 為 GPS 事件驅動的 state、欄位清單、版面尺寸、低頻統計）。
 *
 * 依 `.clinerules` §4.1「畫面與邏輯分離」：計算都在 `lib/` 的純函式，本元件只負責呈現。
 */
import React, { memo, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  type DimensionValue,
} from "react-native";
import { useTranslation } from "react-i18next";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useRideLiveReadings } from "@/lib/ride-context";
import { useSettings } from "@/lib/settings-context";
import {
  buildSportDashboardMetrics,
  calculateGapPaceSecPerKm,
  calculateVamMPerHour,
  smoothSpeedKmh,
  type SportType,
} from "@/lib/sport-metrics";
import type { NormalFieldKey } from "@/lib/settings-context";
import type { NavigationDashboardSummaryKey } from "@/lib/navigation-dashboard-summary";
import { formatDuration } from "@/lib/power-calc";
import {
  calculatePowerToWeightWkg,
  formatPowerToWeightWkg,
} from "@/lib/power-to-weight";

/**
 * 儀表格可接受的資料形狀。
 *
 * 同時支援兩種命名（`RideLiveReadingsValue` 的 `currentSpeed` 與
 * `RideLiveReadingsData` 的 `speed`），以及低頻統計欄位。
 * 取代原本的 `state: any`（`.clinerules` §3.1 嚴禁 `any`）。
 */
export interface DashboardMetricState {
  // 高頻：RideLiveReadingsValue 命名
  currentSpeed?: number;
  currentPower?: number;
  currentAltitude?: number;
  currentSweatRatePerHour?: number;
  // 高頻：RideLiveReadingsData 命名
  speed?: number;
  power?: number;
  altitude?: number;
  // 共用
  distance?: number;
  elapsed?: number;
  totalAscent?: number;
  totalCalories?: number;
  maxPower?: number;
  // 低頻統計
  totalPausedSec?: number;
  gradeDistribution?: number[];
  gradeAscentDistribution?: number[];
}

function BigMetric({
  label,
  value,
  unit,
  accent,
  highlight,
  warn,
  wide,
  columnCount,
}: {
  label: string;
  value: string;
  unit: string;
  accent?: boolean;
  highlight?: boolean;
  warn?: boolean;
  wide?: boolean;
  columnCount: 2 | 3;
}) {
  const color = accent
    ? "#00E676"
    : highlight
      ? "#fff"
      : warn
        ? "#F59E0B"
        : "rgba(255,255,255,0.9)";
  const fontSize = highlight ? 32 : wide ? 26 : 22;
  return (
    <View
      style={[
        bigMetricStyles.cell,
        { width: `${100 / columnCount}%` },
        wide && bigMetricStyles.wideCell,
      ]}
    >
      <Text style={bigMetricStyles.label}>{label}</Text>
      <View style={bigMetricStyles.valueRow}>
        <Text style={[bigMetricStyles.value, { color, fontSize }]}>
          {value}
        </Text>
        {unit ? <Text style={bigMetricStyles.unit}>{unit}</Text> : null}
      </View>
    </View>
  );
}

const bigMetricStyles = StyleSheet.create({
  cell: {
    alignItems: "center",
    paddingVertical: 10,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: "rgba(255,255,255,0.06)",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.06)",
  },
  wideCell: {},
  label: {
    color: "rgba(255,255,255,0.76)",
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 16,
    marginBottom: 3,
    letterSpacing: 0.3,
    textAlign: "center",
  },
  valueRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 3,
  },
  value: {
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    textAlign: "center",
  },
  unit: {
    fontSize: 11,
    color: "rgba(255,255,255,0.72)",
    fontWeight: "600",
    textAlign: "center",
  },
});

/**
 * 依 `fieldKey` 渲染對應的儀表板欄位。
 *
 * 支援兩種資料格式：`RideLiveReadingsValue`（`currentSpeed`／`currentPower`／
 * `currentAltitude`）與 `RideLiveReadingsData`（`speed`／`power`／`altitude`）。
 * 所有被解引用的欄位都補上安全預設值，避免缺欄位時出現 `NaN` 或拋錯。
 */
function DashMetric({
  fieldKey,
  state,
  isActive,
  currentGrade,
  avgSpeed,
  weightKg,
  columnCount,
}: {
  fieldKey: NormalFieldKey;
  state: DashboardMetricState;
  isActive: boolean;
  currentGrade: number;
  avgSpeed: number;
  /** 騎手體重（kg）；推力比（W/kg）的分母。 */
  weightKg: number;
  columnCount: 2 | 3;
}) {
  const { t } = useTranslation();

  const s = {
    ...state,
    currentSpeed: state.currentSpeed ?? state.speed ?? 0,
    currentPower: state.currentPower ?? state.power ?? 0,
    currentAltitude: state.currentAltitude ?? state.altitude ?? 0,
    currentSweatRatePerHour: state.currentSweatRatePerHour ?? 0,
    distance: state.distance ?? 0,
    elapsed: state.elapsed ?? 0,
    maxPower: state.maxPower ?? 0,
    totalAscent: state.totalAscent ?? 0,
    totalCalories: state.totalCalories ?? 0,
    totalPausedSec: state.totalPausedSec ?? 0,
    gradeDistribution: state.gradeDistribution ?? [],
  };

  switch (fieldKey) {
    case "showElapsed":
      return (
        <BigMetric
          label={t("dashboard.rideTime")}
          value={formatDuration(s.elapsed)}
          unit=""
          columnCount={columnCount}
        />
      );
    case "showSpeed":
      return (
        <BigMetric
          label={t("dashboard.speed")}
          value={s.currentSpeed > 0 ? s.currentSpeed.toFixed(2) : "--"}
          unit="km/h"
          highlight
          columnCount={columnCount}
        />
      );
    case "showDistance":
      return (
        <BigMetric
          label={t("dashboard.distance")}
          value={(s.distance / 1000).toFixed(3)}
          unit="km"
          columnCount={columnCount}
        />
      );
    case "showGrade":
      return (
        <BigMetric
          label={t("dashboard.grade")}
          value={
            isActive
              ? `${currentGrade > 0 ? "+" : ""}${currentGrade.toFixed(2)}`
              : "--"
          }
          unit="%"
          warn={currentGrade > 5}
          columnCount={columnCount}
        />
      );
    case "showPower":
      return (
        <BigMetric
          label={t("dashboard.power")}
          value={isActive ? s.currentPower.toFixed(1) : "--"}
          unit="W"
          accent
          columnCount={columnCount}
        />
      );
    case "showPowerToWeight": {
      // R108：推力比（功率體重比，W/kg）——即時功率 ÷ 體重；體重無效時顯示 --。
      const powerToWeight = isActive
        ? calculatePowerToWeightWkg(s.currentPower, weightKg)
        : null;
      return (
        <BigMetric
          label={t("dashboard.powerToWeight")}
          value={formatPowerToWeightWkg(powerToWeight)}
          unit="W/kg"
          accent
          columnCount={columnCount}
        />
      );
    }
    case "showAvgSpeed":
      return (
        <BigMetric
          label={t("dashboard.averageSpeed")}
          value={avgSpeed > 0 ? avgSpeed.toFixed(1) : "--"}
          unit="km/h"
          columnCount={columnCount}
        />
      );
    case "showCalories":
      return (
        <BigMetric
          label={t("dashboard.calories")}
          value={`${Math.round(s.totalCalories)}`}
          unit="kcal"
          columnCount={columnCount}
        />
      );
    case "showPausedTime":
      return (
        <BigMetric
          label={t("dashboard.pausedTime")}
          value={formatDuration(s.totalPausedSec)}
          unit=""
          columnCount={columnCount}
        />
      );
    case "showTotalAscent":
      return (
        <BigMetric
          label={t("dashboard.totalAscent")}
          value={s.totalAscent ? s.totalAscent.toFixed(1) : "0"}
          unit="m"
          columnCount={columnCount}
        />
      );
    case "showCurrentAltitude":
      return (
        <BigMetric
          label={t("dashboard.currentAltitude")}
          value={s.currentAltitude ? s.currentAltitude.toFixed(0) : "--"}
          unit="m"
          columnCount={columnCount}
        />
      );
    case "showGradeDistribution": {
      const totalDist = s.gradeDistribution.reduce((a, b) => a + b, 0);
      const gradePcts =
        totalDist > 0
          ? s.gradeDistribution.map((d) => ((d / totalDist) * 100).toFixed(0))
          : ["0", "0", "0", "0", "0", "0"];
      const barColors = [
        "#34C759",
        "#FFD60A",
        "#FF9500",
        "#FF6B6B",
        "#FF453A",
        "#8B0000",
      ];
      const legends = ["1-5%", "6-10%", "11-15%", "16-20%", "21-25%", "26%+"];
      return (
        <View style={styles.gradeDistributionContainer}>
          <Text style={styles.gradeDistributionLabel}>
            {t("dashboard.gradeDistribution")}
          </Text>
          <View style={styles.gradeDistributionBars}>
            {barColors.map((color, index) => (
              <View
                key={color}
                style={[
                  styles.gradeBar,
                  {
                    width: `${Math.max(5, parseInt(gradePcts[index] ?? "0", 10))}%`,
                    backgroundColor: color,
                  },
                ]}
              />
            ))}
          </View>
          <View style={styles.gradeDistributionLabels}>
            {legends.map((legend) => (
              <Text key={legend} style={styles.gradeDistributionLegend}>
                {legend}
              </Text>
            ))}
          </View>
        </View>
      );
    }
    default:
      return null;
  }
}

/** 系統時鐘與地圖視覺更新不應重算未變動的儀表格。 */
const MemoizedDashMetric = React.memo(DashMetric);

/** 摘要列只補上主儀表板未呈現的獨立指標；總爬升僅保留一處。 */
function DashboardSummaryMetric({
  metric,
  state,
  isActive,
  currentGrade,
  avgSpeed,
}: {
  metric: NavigationDashboardSummaryKey;
  state: DashboardMetricState;
  isActive: boolean;
  currentGrade: number;
  avgSpeed: number;
}) {
  const { t } = useTranslation();
  if (metric === "grade") {
    const color =
      currentGrade > 8
        ? "#EF4444"
        : currentGrade > 5
          ? "#F59E0B"
          : "rgba(255,255,255,0.9)";
    return (
      <View style={styles.ascentItem}>
        <IconSymbol name="arrow.down" size={13} color="#4FC3F7" />
        <Text style={styles.ascentLabel}>{t("dashboard.grade")}</Text>
        <Text style={[styles.ascentValue, { color }]}>
          {isActive
            ? `${currentGrade > 0 ? "+" : ""}${currentGrade.toFixed(2)}`
            : "--"}
        </Text>
        <Text style={styles.ascentUnit}>%</Text>
      </View>
    );
  }

  if (metric === "avgSpeed") {
    return (
      <View style={styles.ascentItem}>
        <IconSymbol name="speedometer" size={13} color="#A7D8FF" />
        <Text style={styles.ascentLabel}>{t("dashboard.averageSpeed")}</Text>
        <Text style={styles.ascentValue}>
          {avgSpeed > 0 ? avgSpeed.toFixed(1) : "--"}
        </Text>
        <Text style={styles.ascentUnit}>km/h</Text>
      </View>
    );
  }

  if (metric === "currentAltitude") {
    const rawAltitude = state.currentAltitude ?? state.altitude;
    const altitude = Number.isFinite(rawAltitude)
      ? Math.round(rawAltitude as number)
      : "--";
    return (
      <View style={styles.ascentItem}>
        <IconSymbol name="arrow.up" size={13} color="#00C853" />
        <Text style={styles.ascentLabel}>{t("dashboard.currentAltitude")}</Text>
        <Text style={styles.ascentValue}>{altitude}</Text>
        <Text style={styles.ascentUnit}>m</Text>
      </View>
    );
  }

  return (
    <View style={styles.ascentItem}>
      <IconSymbol name="bolt.fill" size={13} color="#00E676" />
      <Text style={styles.ascentLabel}>{t("dashboard.maxPower")}</Text>
      <Text style={[styles.ascentValue, { color: "#00E676" }]}>
        {state.maxPower ?? 0}
      </Text>
      <Text style={styles.ascentUnit}>W</Text>
    </View>
  );
}

export interface RideDashboardPanelProps {
  sportType: SportType;
  isActive: boolean;
  /** 坡度（%）；由 GPS 事件驅動的 state，非高頻讀數。 */
  currentGrade: number;
  /** 面板是否展開（展開後才顯示溢位格、摘要列與 `children`）。 */
  panelExpanded: boolean;
  /** 收縮面板的欄位（最多 6 格）。 */
  dashPanelFields: NormalFieldKey[];
  /** 展開面板的溢位欄位。 */
  dashOverflowFields: NormalFieldKey[];
  /** 摘要列要顯示的指標。 */
  dashboardSummaryKeys: NavigationDashboardSummaryKey[];
  dashboardColumnCount: 2 | 3;
  dashboardCellWidth: DimensionValue;
  dashboardCellMinHeight: number;
  /** 低頻統計（來自 `RideState`）。 */
  totalPausedSec: number;
  gradeDistribution: number[];
  gradeAscentDistribution: number[];
  /** 展開區的其餘內容（補給進度、騎乘洞察）；由主畫面提供以維持原本的視覺順序。 */
  children?: React.ReactNode;
}

function RideDashboardPanelInner({
  sportType,
  isActive,
  currentGrade,
  panelExpanded,
  dashPanelFields,
  dashOverflowFields,
  dashboardSummaryKeys,
  dashboardColumnCount,
  dashboardCellWidth,
  dashboardCellMinHeight,
  totalPausedSec,
  gradeDistribution,
  gradeAscentDistribution,
  children,
}: RideDashboardPanelProps) {
  const { t } = useTranslation();
  const live = useRideLiveReadings();
  const { settings } = useSettings();

  const avgSpeed = useMemo(() => {
    if (live.elapsed < 5 || live.distance < 10) return 0;
    return live.distance / 1000 / (live.elapsed / 3600);
  }, [live.elapsed, live.distance]);

  const sportSpeedKmh = useMemo(() => {
    if (live.sportType === "cycling" || live.route.length === 0)
      return live.currentSpeed;
    return smoothSpeedKmh(
      live.route.slice(-12).map((point) => ({
        speedKmh: Math.max(0, (point.speed ?? 0) * 3.6),
        timestamp: point.timestamp,
      })),
    );
  }, [live.currentSpeed, live.route, live.sportType]);

  const sportVam = useMemo(
    () =>
      calculateVamMPerHour(
        live.route.slice(-20).map((point) => ({
          altitudeM: point.altitude,
          timestamp: point.timestamp,
        })),
      ),
    [live.route],
  );

  const sportGapPace = useMemo(() => {
    const paceSeconds = sportSpeedKmh > 0 ? 3600 / sportSpeedKmh : 0;
    return calculateGapPaceSecPerKm(paceSeconds, currentGrade);
  }, [currentGrade, sportSpeedKmh]);

  const sportDashboardMetrics = useMemo(
    () =>
      buildSportDashboardMetrics(
        {
          sportType: live.sportType,
          speedKmh: sportSpeedKmh,
          averageSpeedKmh: avgSpeed,
          distanceM: live.distance,
          elapsedSec: live.elapsed,
          altitudeM: live.currentAltitude,
          totalAscentM: live.totalAscent,
          gradePct: currentGrade,
          gapPaceSecPerKm: sportGapPace,
          vamMPerHour: sportVam,
          powerW: live.currentPower,
          weightKg: settings.weight,
        },
        t,
      ),
    [
      avgSpeed,
      currentGrade,
      sportGapPace,
      sportSpeedKmh,
      sportVam,
      live.currentAltitude,
      live.distance,
      live.elapsed,
      live.sportType,
      live.totalAscent,
      live.currentPower,
      settings.weight,
      t,
    ],
  );

  // 供展開面板使用的合併資料：高頻欄位來自 live，低頻欄位來自 props。
  const expandedPanelData = useMemo<DashboardMetricState>(
    () => ({
      ...live,
      totalPausedSec,
      gradeDistribution,
      gradeAscentDistribution,
    }),
    [live, totalPausedSec, gradeDistribution, gradeAscentDistribution],
  );

  return (
    <>
      {/* ── 儀表板（依排序動態顯示，前 6 格在收縮面板） ── */}
      <View style={styles.sixGrid}>
        {sportType === "cycling"
          ? dashPanelFields.map((key) => (
              <MemoizedDashMetric
                key={key}
                fieldKey={key}
                state={live}
                isActive={isActive}
                currentGrade={currentGrade}
                avgSpeed={avgSpeed}
                weightKg={settings.weight}
                columnCount={dashboardColumnCount}
              />
            ))
          : sportDashboardMetrics.map((metric) => (
              <View
                key={metric.label}
                style={[
                  styles.sportMetric,
                  {
                    width: dashboardCellWidth,
                    minHeight: dashboardCellMinHeight,
                  },
                ]}
              >
                <Text style={styles.sportMetricLabel}>{metric.label}</Text>
                <View style={styles.sportMetricValueRow}>
                  <Text style={styles.sportMetricValue}>{metric.value}</Text>
                  {metric.unit ? (
                    <Text style={styles.sportMetricUnit}>{metric.unit}</Text>
                  ) : null}
                </View>
              </View>
            ))}
      </View>

      {/* ── 展開後：溢位格 + 摘要列 + 主畫面提供的其餘區塊 ── */}
      {panelExpanded && (
        <View style={styles.expandedSection}>
          {dashOverflowFields.length > 0 && (
            <View style={[styles.sixGrid, styles.overflowGrid]}>
              {dashOverflowFields.map((key) => (
                <MemoizedDashMetric
                  key={key}
                  fieldKey={key}
                  state={expandedPanelData}
                  isActive={isActive}
                  currentGrade={currentGrade}
                  avgSpeed={avgSpeed}
                  weightKg={settings.weight}
                  columnCount={dashboardColumnCount}
                />
              ))}
            </View>
          )}
          <View style={styles.ascentRow}>
            {dashboardSummaryKeys.map((metric, index) => (
              <React.Fragment key={metric}>
                <DashboardSummaryMetric
                  metric={metric}
                  state={expandedPanelData}
                  isActive={isActive}
                  currentGrade={currentGrade}
                  avgSpeed={avgSpeed}
                />
                {index < dashboardSummaryKeys.length - 1 ? (
                  <View style={styles.ascentDivider} />
                ) : null}
              </React.Fragment>
            ))}
          </View>
          {children}
        </View>
      )}
    </>
  );
}

export const RideDashboardPanel = memo(RideDashboardPanelInner);
RideDashboardPanel.displayName = "RideDashboardPanel";

const styles = StyleSheet.create({
  // 六格儀表板
  sixGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.16)",
    marginTop: 2,
  },
  overflowGrid: { marginBottom: 8 },
  sportMetric: {
    width: "33.333%",
    minHeight: 76,
    alignItems: "center",
    justifyContent: "center",
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.16)",
    paddingHorizontal: 4,
  },
  sportMetricLabel: {
    color: "rgba(255,255,255,0.84)",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 17,
    textAlign: "center",
  },
  sportMetricValueRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    justifyContent: "center",
    marginTop: 6,
  },
  sportMetricValue: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.7,
    textAlign: "center",
  },
  sportMetricUnit: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 11,
    marginLeft: 3,
    fontWeight: "600",
    textAlign: "center",
  },

  // 展開區域
  expandedSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.08)",
    paddingTop: 12,
    marginTop: 4,
  },

  // 摘要列
  ascentRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 10,
    paddingVertical: 10,
    marginBottom: 12,
  },
  ascentItem: {
    flex: 1,
    minWidth: 96,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    flexWrap: "wrap",
  },
  ascentDivider: {
    width: 1,
    height: 24,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  ascentLabel: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 16,
    textAlign: "center",
  },
  ascentValue: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
    textAlign: "center",
  },
  ascentUnit: {
    color: "rgba(255,255,255,0.74)",
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 16,
    textAlign: "center",
  },

  // 坡度分布
  gradeDistributionContainer: {
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  gradeDistributionLabel: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 8,
  },
  gradeDistributionBars: {
    flexDirection: "row",
    height: 24,
    gap: 2,
    marginBottom: 8,
    borderRadius: 4,
    overflow: "hidden",
  },
  gradeBar: { flex: 1, borderRadius: 2 },
  gradeDistributionLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 2,
  },
  gradeDistributionLegend: {
    color: "rgba(255,255,255,0.45)",
    fontSize: 9,
    flex: 1,
    textAlign: "center",
  },
});
