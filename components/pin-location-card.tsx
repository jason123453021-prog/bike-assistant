/**
 * R56：自 `app/(tabs)/map.tsx` 抽離的釘選地點卡片（約 170 行）。
 *
 * 純呈現元件：路線計算與導航啟動的副作用留在 `MapScreen`，以回呼傳入。
 * 樣式沿用 `components/map-styles.ts`。
 */
import React from "react";
import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { IconSymbol } from "@/components/ui/icon-symbol";
import { styles } from "@/components/map-styles";
import { formatNavigationDataFreshness } from "@/lib/address-search-history";

export interface PinLocationCardProps {
  visible: boolean;
  pinnedLocation: { lat: number; lon: number } | null;
  pinnedLocationLabel: string | null;
  /** 卡片距底部的位移（`dynamicCollapsedH + 16`）。 */
  bottomOffset: number;
  isFetchingPinRoute: boolean;
  pinRouteInfo: { distM: number; durSec: number } | null;
  lastNavigationDataRefreshAt: number | null;
  onRefreshMapData: () => void;
  onCalculateRoute: () => void;
  onStartNavigation: () => void;
  onClose: () => void;
}

export const PinLocationCard = React.memo(function PinLocationCard({
  visible,
  pinnedLocation,
  pinnedLocationLabel,
  bottomOffset,
  isFetchingPinRoute,
  pinRouteInfo,
  lastNavigationDataRefreshAt,
  onRefreshMapData,
  onCalculateRoute,
  onStartNavigation,
  onClose,
}: PinLocationCardProps) {
  const { t } = useTranslation();

  if (!visible || !pinnedLocation) return null;

  return (
    <View style={[styles.pinCard, { bottom: bottomOffset }]}>
      <View style={styles.pinCardHeader}>
        <Text style={styles.pinCardTitle}>
          {pinnedLocationLabel ?? t("audit.pinnedLocation")}
        </Text>
        <Pressable style={styles.pinCardClose} onPress={onClose}>
          <IconSymbol name="xmark.circle.fill" size={20} color="#666" />
        </Pressable>
      </View>
      <View style={styles.pinCardBody}>
        <Text style={styles.pinCardCoord}>
          {pinnedLocation.lat.toFixed(4)}, {pinnedLocation.lon.toFixed(4)}
        </Text>
        {isFetchingPinRoute && (
          <Text style={styles.pinCardStatus}>
            {t("audit.calculatingRoute")}
          </Text>
        )}
        {pinRouteInfo && (
          <View style={styles.pinCardRoute}>
            <Text style={styles.pinCardRouteDist}>
              {t("audit.routeDistance", {
                distance: (pinRouteInfo.distM / 1000).toFixed(2),
              })}
            </Text>
            <Text style={styles.pinCardRouteDur}>
              {t("audit.routeDuration", {
                minutes: Math.round(pinRouteInfo.durSec / 60),
              })}
            </Text>
          </View>
        )}
        <View style={styles.pinDataFreshnessRow}>
          <View style={styles.pinDataFreshnessTextWrap}>
            <Text style={styles.pinDataFreshness}>
              {formatNavigationDataFreshness(lastNavigationDataRefreshAt)}
            </Text>
            <Text style={styles.pinDataFreshnessNote}>
              {t("audit.mapDataNotice")}
            </Text>
          </View>
          <Pressable
            style={styles.pinDataRefreshButton}
            onPress={onRefreshMapData}
          >
            <Text style={styles.pinDataRefreshText}>
              {t("audit.refreshMapData")}
            </Text>
          </Pressable>
        </View>
      </View>
      <View style={styles.pinCardBtns}>
        <Pressable
          style={[styles.pinCardBtn, { backgroundColor: "#007AFF" }]}
          onPress={onCalculateRoute}
        >
          <IconSymbol name="location.fill" size={16} color="#fff" />
          <Text style={styles.pinCardBtnText}>
            {t("audit.calculateRoute")}
          </Text>
        </Pressable>
        <Pressable
          style={[styles.pinCardBtn, { backgroundColor: "#34C759" }]}
          onPress={onStartNavigation}
        >
          <IconSymbol name="play.fill" size={16} color="#fff" />
          <Text style={styles.pinCardBtnText}>
            {t("audit.startNavigation")}
          </Text>
        </Pressable>
        <Pressable
          style={[styles.pinCardBtn, { backgroundColor: "#FF3B30" }]}
          onPress={onClose}
        >
          <IconSymbol name="xmark.circle.fill" size={16} color="#fff" />
          <Text style={styles.pinCardBtnText}>{t("audit.cancel")}</Text>
        </Pressable>
      </View>
    </View>
  );
});
