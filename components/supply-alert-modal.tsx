/**
 * R57：自 `app/(tabs)/map.tsx` 抽離的補給提醒 Modal 容器。
 *
 * 把原本散在畫面層的 props 計算（自訂補給清單、間隔提醒清單、`allowSnooze`、
 * `onDismiss` 的批次略過邏輯）內聚到此元件；`MapScreen` 只傳原始資料與回呼。
 */
import React, { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";

import { SupplyModal } from "@/components/supply-modal";
import type { SupplyItem } from "@/lib/settings-context";
import type { SupplyIntervalKind } from "@/lib/supply-interval";
import type { SupplyNotificationKind } from "@/lib/supply-notification-action-model";

export interface SupplyAlertModalProps {
  /** 補給提醒總開關（關閉時不顯示任何提醒）。 */
  supplyReminderEnabled: boolean;
  calorieAlert: boolean;
  waterAlert: boolean;
  /** 已排序的自訂補給品觸發 id 清單。 */
  sortedActiveAlerts: string[];
  supplyItems: SupplyItem[];
  intervalSupplyAlerts: Partial<Record<SupplyIntervalKind, boolean>>;
  supplyEnergyTimeIntervalMinutes: number;
  supplyEnergyDistanceIntervalKm: number;
  supplyWaterTimeIntervalMinutes: number;
  supplyWaterDistanceIntervalKm: number;
  smartEnergySupplyEnabled: boolean;
  smartWaterSupplyEnabled: boolean;
  onConfirmCustomSupply: (id: string, type: "time" | "distance") => void;
  onConfirmIntervalSupply: (kind: SupplyIntervalKind) => void;
  onConfirmCalorie: () => void;
  onConfirmWater: () => void;
  onSnoozeSupply: (
    kind: SupplyNotificationKind,
    customItemId?: string,
    notificationsAlreadyCleared?: boolean,
  ) => void;
  onClearAllSupplyNotifications: () => Promise<void>;
}

export const SupplyAlertModal = React.memo(function SupplyAlertModal({
  supplyReminderEnabled,
  calorieAlert,
  waterAlert,
  sortedActiveAlerts,
  supplyItems,
  intervalSupplyAlerts,
  supplyEnergyTimeIntervalMinutes,
  supplyEnergyDistanceIntervalKm,
  supplyWaterTimeIntervalMinutes,
  supplyWaterDistanceIntervalKm,
  smartEnergySupplyEnabled,
  smartWaterSupplyEnabled,
  onConfirmCustomSupply,
  onConfirmIntervalSupply,
  onConfirmCalorie,
  onConfirmWater,
  onSnoozeSupply,
  onClearAllSupplyNotifications,
}: SupplyAlertModalProps) {
  const { t } = useTranslation();

  const customSupplyAlerts = useMemo(
    () => [
      ...sortedActiveAlerts.map((id) => {
        const item = supplyItems.find((i) => i.id === id);
        return {
          id,
          name: item?.name || t("audit.unnamedSupply"),
          target: item?.target ?? ("energy" as const),
          onConfirm: () =>
            onConfirmCustomSupply(id, item?.triggerType || "time"),
        };
      }),
      ...(intervalSupplyAlerts["energy-time"]
        ? [
            {
              id: "supply-interval-energy-time",
              name: t("audit.energyTimeReminder", {
                minutes: supplyEnergyTimeIntervalMinutes,
              }),
              target: "energy" as const,
              onConfirm: () => onConfirmIntervalSupply("energy-time"),
            },
          ]
        : []),
      ...(intervalSupplyAlerts["energy-distance"]
        ? [
            {
              id: "supply-interval-energy-distance",
              name: t("audit.energyDistanceReminder", {
                distance: supplyEnergyDistanceIntervalKm,
              }),
              target: "energy" as const,
              onConfirm: () => onConfirmIntervalSupply("energy-distance"),
            },
          ]
        : []),
      ...(intervalSupplyAlerts["water-time"]
        ? [
            {
              id: "supply-interval-water-time",
              name: t("audit.waterTimeReminder", {
                minutes: supplyWaterTimeIntervalMinutes,
              }),
              target: "water" as const,
              onConfirm: () => onConfirmIntervalSupply("water-time"),
            },
          ]
        : []),
      ...(intervalSupplyAlerts["water-distance"]
        ? [
            {
              id: "supply-interval-water-distance",
              name: t("audit.waterDistanceReminder", {
                distance: supplyWaterDistanceIntervalKm,
              }),
              target: "water" as const,
              onConfirm: () => onConfirmIntervalSupply("water-distance"),
            },
          ]
        : []),
    ],
    [
      sortedActiveAlerts,
      supplyItems,
      intervalSupplyAlerts,
      supplyEnergyTimeIntervalMinutes,
      supplyEnergyDistanceIntervalKm,
      supplyWaterTimeIntervalMinutes,
      supplyWaterDistanceIntervalKm,
      onConfirmCustomSupply,
      onConfirmIntervalSupply,
      t,
    ],
  );

  const handleDismiss = useCallback(() => {
    void onClearAllSupplyNotifications().finally(() => {
      if (calorieAlert) onSnoozeSupply("calorie", undefined, true);
      if (waterAlert) onSnoozeSupply("water", undefined, true);
      sortedActiveAlerts.forEach((id) => {
        const item = supplyItems.find((candidate) => candidate.id === id);
        onSnoozeSupply(
          item?.target === "water" ? "custom-water" : "custom-energy",
          id,
          true,
        );
      });
      (
        Object.entries(intervalSupplyAlerts) as [SupplyIntervalKind, boolean][]
      )
        .filter(([, active]) => active)
        .forEach(([kind]) =>
          onSnoozeSupply(
            `interval-${kind}` as SupplyNotificationKind,
            undefined,
            true,
          ),
        );
    });
  }, [
    onClearAllSupplyNotifications,
    calorieAlert,
    waterAlert,
    sortedActiveAlerts,
    supplyItems,
    intervalSupplyAlerts,
    onSnoozeSupply,
  ]);

  return (
    <SupplyModal
      calorieAlert={supplyReminderEnabled && calorieAlert}
      waterAlert={supplyReminderEnabled && waterAlert}
      customSupplyAlerts={customSupplyAlerts}
      onConfirmCalorie={onConfirmCalorie}
      onConfirmWater={onConfirmWater}
      allowSnooze={
        (!calorieAlert || !smartEnergySupplyEnabled) &&
        (!waterAlert || !smartWaterSupplyEnabled)
      }
      onDismiss={handleDismiss}
    />
  );
});
