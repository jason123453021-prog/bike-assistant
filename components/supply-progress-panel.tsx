/**
 * SupplyProgressPanel（R52）
 *
 * 補給進度區塊葉節點：**卡路里進度條**、**自訂補給品進度條**、**水分進度條**。
 *
 * ## 為什麼要抽出來（B2 效能破口）
 *
 * `app/(tabs)/map.tsx` 原本在 `MapScreen` 頂層呼叫 `useRideLiveReadings()`。
 * 該 hook 的回傳物件在 `elapsed`／`distance`／`calories`／`sweatSinceLastRefill`
 * 等高頻欄位變更時就會更新（騎乘中約每秒一次），因此 **8,800 行的主畫面每秒整體重繪**。
 *
 * 本元件自行訂閱高頻讀數，主畫面不再訂閱；重繪範圍縮到這個葉節點。
 * 依 `.clinerules` §4.1「畫面與邏輯分離」：計算都在 `lib/` 的純函式，本元件只負責呈現。
 */
import React, { memo } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { IconSymbol } from "@/components/ui/icon-symbol";
import SupplyLossText from "@/components/supply-loss-text";
import { useRideLiveReadings } from "@/lib/ride-context";
import { formatDuration } from "@/lib/power-calc";
import { formatSweatRate } from "@/lib/hydration-calc";
import type { AppSettings, SupplyItem } from "@/lib/settings-context";
import type { SupplyIntervalTracker } from "@/lib/supply-interval";

/** 自訂補給品的本機追蹤器（與 `map.tsx` 的定義一致）。 */
export interface CustomSupplyTracker {
  lastTriggerTime: number;
  lastTriggerDistance: number;
  triggered: boolean;
  dismissTimeoutId: ReturnType<typeof setTimeout> | null;
  repeatIntervalId: ReturnType<typeof setInterval> | null;
}

export interface SupplyProgressPanelProps {
  /** 騎乘進行中（含暫停）。 */
  isActive: boolean;
  settings: AppSettings;
  smartEnergySupplyEnabled: boolean;
  smartWaterSupplyEnabled: boolean;
  /** 智慧補給觸發門檻。 */
  calorieTriggerKcal: number;
  waterTriggerMl: number;
  /** 本輪倒數剩餘秒數（絕對時間制）；`null` 代表尚未建立本輪。 */
  calorieCountdownRemainingSec: number | null;
  waterCountdownRemainingSec: number | null;
  /** 自訂補給品追蹤器（ref；葉節點每次重繪時讀取最新值）。 */
  supplyItemsTrackerRef: React.MutableRefObject<Record<string, CustomSupplyTracker>>;
  /** 手動能量／補水間隔追蹤器（ref）。 */
  intervalSupplyTrackerRef: React.MutableRefObject<SupplyIntervalTracker>;
  pendingCalorie: boolean;
  pendingWater: boolean;
  customSupplyAlerts: Record<string, boolean>;
  onConfirmCustomSupply: (id: string, triggerType: SupplyItem["triggerType"]) => void;
  calorieWidth: Animated.AnimatedInterpolation<string>;
  waterWidth: Animated.AnimatedInterpolation<string>;
}

function SupplyProgressPanelInner({
  isActive,
  settings,
  smartEnergySupplyEnabled,
  smartWaterSupplyEnabled,
  calorieTriggerKcal,
  waterTriggerMl,
  calorieCountdownRemainingSec,
  waterCountdownRemainingSec,
  supplyItemsTrackerRef,
  intervalSupplyTrackerRef,
  pendingCalorie,
  pendingWater,
  customSupplyAlerts,
  onConfirmCustomSupply,
  calorieWidth,
  waterWidth,
}: SupplyProgressPanelProps) {
  const { t } = useTranslation();
  const live = useRideLiveReadings();

  const sweatCurrent = Math.round(live.sweatSinceLastRefill);
  const calorieTarget = Math.round(calorieTriggerKcal);
  const sweatTarget = Math.round(waterTriggerMl);

  // 水分進度條顏色：依「已流失 ÷ 門檻」分級（<50% 藍、<80% 橘、其餘紅）。
  const waterProgress = sweatTarget > 0 ? sweatCurrent / sweatTarget : 0;
  const waterBarColor =
    waterProgress < 0.5 ? "#4FC3F7" : waterProgress < 0.8 ? "#F59E0B" : "#EF4444";

  const calorieLossText =
    calorieCountdownRemainingSec === null
      ? null
      : t("dashboard.energyCountdownReadout", {
          time: formatDuration(calorieCountdownRemainingSec),
        });
  const calorieLossHint =
    calorieCountdownRemainingSec === null
      ? null
      : t("dashboard.energyLossSecondary", { lost: Math.round(live.calories) });
  const waterLossText =
    waterCountdownRemainingSec === null
      ? null
      : t("dashboard.waterCountdownReadout", {
          time: formatDuration(waterCountdownRemainingSec),
        });
  const waterLossHint =
    waterCountdownRemainingSec === null
      ? null
      : t("dashboard.waterLossSecondary", { lost: sweatCurrent });

  const manualEnergyDashboard = !smartEnergySupplyEnabled
    ? settings.supplyEnergyTimeIntervalEnabled
      ? {
          label: t("dashboard.energyCountdown"),
          value: `${formatDuration(Math.max(0, live.elapsed - (intervalSupplyTrackerRef.current["energy-time"] ?? 0)))} / ${settings.supplyEnergyTimeIntervalMinutes} ${t("forms.supplyItem.minutes")}`,
        }
      : settings.supplyEnergyDistanceIntervalEnabled
        ? {
            label: t("dashboard.energyCountdown"),
            value: `${Math.max(0, live.distance / 1000 - (intervalSupplyTrackerRef.current["energy-distance"] ?? 0)).toFixed(1)} / ${settings.supplyEnergyDistanceIntervalKm} km`,
          }
        : null
    : null;
  const manualWaterDashboard = !smartWaterSupplyEnabled
    ? settings.supplyWaterTimeIntervalEnabled
      ? {
          label: t("dashboard.hydrationCountdown"),
          value: `${formatDuration(Math.max(0, live.elapsed - (intervalSupplyTrackerRef.current["water-time"] ?? 0)))} / ${settings.supplyWaterTimeIntervalMinutes} ${t("forms.supplyItem.minutes")}`,
        }
      : settings.supplyWaterDistanceIntervalEnabled
        ? {
            label: t("dashboard.hydrationCountdown"),
            value: `${Math.max(0, live.distance / 1000 - (intervalSupplyTrackerRef.current["water-distance"] ?? 0)).toFixed(1)} / ${settings.supplyWaterDistanceIntervalKm} km`,
          }
        : null
    : null;

  const sweatRateLabel =
    isActive && live.currentSweatRatePerHour > 0
      ? formatSweatRate(live.currentSweatRatePerHour)
      : null;

  const enabledSupplyItems = settings.supplyReminderEnabled
    ? settings.supplyItems.filter((item) => item.enabled)
    : [];

  return (
    <>
      {/* 卡路里進度條 */}
      <View style={styles.progressSection}>
        <View style={styles.progressHeader}>
          <View style={styles.progressLabelRow}>
            <IconSymbol name="flame.fill" size={13} color="#F59E0B" />
            <Text style={styles.progressLabel}>
              {smartEnergySupplyEnabled
                ? t("dashboard.energyLossLabel")
                : (manualEnergyDashboard?.label ?? t("dashboard.calories"))}
            </Text>
          </View>
          {smartEnergySupplyEnabled ? (
            <SupplyLossText
              lossText={calorieLossText}
              lossHintText={calorieLossHint}
              lossHintStyle={styles.supplyLossHint}
              pendingText={pendingCalorie ? t("dashboard.refuel") : null}
              calculatingText={t("dashboard.calculating")}
              style={styles.progressValue}
            />
          ) : (
            <Text style={styles.progressValue}>
              {manualEnergyDashboard
                ? manualEnergyDashboard.value
                : `${Math.round(live.calories)} / ${calorieTarget} kcal`}
            </Text>
          )}
        </View>
        <View style={styles.progressTrack}>
          <Animated.View
            style={[
              styles.progressFill,
              { width: calorieWidth, backgroundColor: "#F59E0B" },
            ]}
          />
        </View>
      </View>

      {/* 自訂補給品進度條 */}
      {enabledSupplyItems.map((item) => {
        const tracker = supplyItemsTrackerRef.current[item.id] || {
          lastTriggerTime: 0,
          lastTriggerDistance: 0,
          triggered: false,
          dismissTimeoutId: null,
          repeatIntervalId: null,
        };
        let progress = 0;
        let currentVal = 0;
        let targetVal = 0;
        let unit = "";

        if (item.triggerType === "time") {
          const targetSec =
            (item.triggerHours || 0) * 3600 +
            (item.triggerMinutes || 0) * 60 +
            (item.triggerSeconds || 0);
          if (targetSec > 0) {
            currentVal = live.elapsed - tracker.lastTriggerTime;
            targetVal = targetSec;
            progress = Math.min(1, currentVal / targetVal);
            unit = t("forms.supplyItem.minutes");
            currentVal = Math.floor(currentVal / 60);
            targetVal = Math.floor(targetVal / 60);
          }
        } else if (item.triggerValue && item.triggerValue > 0) {
          currentVal = live.distance / 1000 - tracker.lastTriggerDistance;
          targetVal = item.triggerValue;
          progress = Math.min(1, currentVal / targetVal);
          unit = "km";
          currentVal = Number(currentVal.toFixed(1));
        }

        const isAlerting = customSupplyAlerts[item.id];
        const barColor = isAlerting ? "#EF4444" : "#9C27B0";

        return (
          <View key={item.id} style={[styles.progressSection, styles.progressSpacing]}>
            <View style={styles.progressHeader}>
              <View style={styles.progressLabelRow}>
                <IconSymbol name="bag.fill" size={13} color={barColor} />
                <Text style={styles.progressLabel}>{item.name}</Text>
              </View>
              <Text style={styles.progressValue}>
                {currentVal} / {targetVal} {unit}
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${progress * 100}%`, backgroundColor: barColor },
                ]}
              />
            </View>
            {isAlerting && (
              <Pressable
                style={[styles.supplyConfirmBtn, { backgroundColor: barColor }]}
                onPress={() => onConfirmCustomSupply(item.id, item.triggerType)}
              >
                <Text style={styles.supplyConfirmText}>
                  {t("dashboard.confirmRefuel")}
                </Text>
              </Pressable>
            )}
          </View>
        );
      })}

      {/* 水分進度條 */}
      <View style={[styles.progressSection, styles.progressSpacing]}>
        <View style={styles.progressHeader}>
          <View style={styles.progressLabelRow}>
            <IconSymbol name="drop.fill" size={13} color={waterBarColor} />
            <Text style={styles.progressLabel}>
              {smartWaterSupplyEnabled
                ? t("dashboard.waterLossLabel")
                : (manualWaterDashboard?.label ?? t("dashboard.hydrationCountdown"))}
            </Text>
            {sweatRateLabel && (
              <View
                style={[styles.ratePill, { backgroundColor: waterBarColor + "30" }]}
              >
                <Text style={[styles.rateText, { color: waterBarColor }]}>
                  {sweatRateLabel}
                </Text>
              </View>
            )}
          </View>
          {smartWaterSupplyEnabled ? (
            <SupplyLossText
              lossText={waterLossText}
              lossHintText={waterLossHint}
              lossHintStyle={styles.supplyLossHint}
              pendingText={pendingWater ? t("dashboard.hydrate") : null}
              calculatingText={t("dashboard.calculating")}
              style={styles.progressValue}
            />
          ) : (
            <Text style={styles.progressValue}>
              {manualWaterDashboard
                ? manualWaterDashboard.value
                : `${sweatCurrent} / ${sweatTarget} ml`}
            </Text>
          )}
        </View>
        <View style={styles.progressTrack}>
          <Animated.View
            style={[
              styles.progressFill,
              { width: waterWidth, backgroundColor: waterBarColor },
            ]}
          />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  progressSection: {},
  progressSpacing: { marginTop: 10 },
  progressHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  progressLabelRow: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 5,
  },
  progressLabel: {
    color: "rgba(255,255,255,0.82)",
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 18,
  },
  progressValue: {
    color: "rgba(255,255,255,0.94)",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18,
    textAlign: "right",
  },
  progressTrack: {
    height: 5,
    backgroundColor: "rgba(255,255,255,0.22)",
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: { height: 4, borderRadius: 2 },
  ratePill: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 8 },
  rateText: { fontSize: 10, fontWeight: "600" },
  supplyLossHint: { fontSize: 10, fontWeight: "600", color: "#94A3B8" },
  supplyConfirmBtn: {
    marginTop: 8,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  supplyConfirmText: { color: "#fff", fontSize: 13, fontWeight: "600" },
});

export const SupplyProgressPanel = memo(SupplyProgressPanelInner);
SupplyProgressPanel.displayName = "SupplyProgressPanel";
