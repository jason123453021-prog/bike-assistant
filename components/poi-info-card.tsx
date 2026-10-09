/**
 * R57：自 `app/(tabs)/map.tsx` 抽離的 POI 資訊卡。
 *
 * 純呈現元件：關閉與「釘選為目的地」的副作用留在 `MapScreen`，以回呼傳入。
 * 樣式沿用 `components/map-styles.ts`。
 */
import React from "react";
import { Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { useTranslation } from "react-i18next";

import { IconSymbol } from "@/components/ui/icon-symbol";
import { styles } from "@/components/map-styles";
import { haversineDistance } from "@/lib/power-calc";
import type { PoiMarker } from "@/lib/poi-layer";

export interface PoiInfoCardProps {
  poi: PoiMarker | null;
  /** 卡片距底部的位移（`dynamicCollapsedH + 16`）。 */
  bottomOffset: number;
  isRTL: boolean;
  currentPos: { lat: number; lon: number } | null;
  onClose: () => void;
  onPinDestination: () => void;
}

export const PoiInfoCard = React.memo(function PoiInfoCard({
  poi,
  bottomOffset,
  isRTL,
  currentPos,
  onClose,
  onPinDestination,
}: PoiInfoCardProps) {
  const { t } = useTranslation();

  if (!poi) return null;

  return (
    <View
      testID="poi-info-sheet"
      style={[styles.poiCard, { bottom: bottomOffset }]}
    >
      <View
        style={[
          styles.poiCardHeader,
          { flexDirection: isRTL ? "row-reverse" : "row" },
        ]}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            style={[
              styles.poiCardTitle,
              { textAlign: isRTL ? "right" : "left" },
            ]}
            numberOfLines={2}
          >
            {poi.name}
          </Text>
          <View
            style={[
              styles.poiCategoryBadge,
              {
                alignSelf: isRTL ? "flex-end" : "flex-start",
                backgroundColor:
                  poi.kind === "water_refill" ? "#0A84FF" : "#FF9500",
              },
            ]}
          >
            <Text style={styles.poiCategoryBadgeText}>
              {t(`poiLayers.categories.${poi.category}`)}
            </Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("poiLayers.close")}
          style={styles.pinCardClose}
          onPress={onClose}
        >
          <IconSymbol name="xmark.circle.fill" size={20} color="#666" />
        </Pressable>
      </View>
      {poi.imageUrl ? (
        <Image
          source={{ uri: poi.imageUrl }}
          accessibilityLabel={t("poiLayers.previewImage", { name: poi.name })}
          allowDownscaling
          cachePolicy="disk"
          contentFit="cover"
          decodeFormat="rgb"
          enforceEarlyResizing
          priority="low"
          recyclingKey={poi.id}
          style={styles.poiPreviewImage}
          transition={150}
        />
      ) : null}
      <View style={styles.poiCardBody}>
        {poi.description ? (
          <Text
            style={[
              styles.poiDescription,
              { textAlign: isRTL ? "right" : "left" },
            ]}
            numberOfLines={2}
          >
            {poi.description}
          </Text>
        ) : null}
        <Text
          style={[styles.poiDistance, { textAlign: isRTL ? "right" : "left" }]}
        >
          {currentPos
            ? t("poiLayers.distanceAway", {
                distance: (
                  haversineDistance(
                    currentPos.lat,
                    currentPos.lon,
                    poi.latitude,
                    poi.longitude,
                  ) / 1000
                ).toFixed(1),
              })
            : t("poiLayers.distanceUnavailable")}
        </Text>
        <Text
          style={[styles.poiDataNotice, { textAlign: isRTL ? "right" : "left" }]}
        >
          {t("poiLayers.dataNotice")}
        </Text>
      </View>
      <Pressable
        testID="poi-pin-destination"
        accessibilityRole="button"
        accessibilityLabel={t("poiLayers.pinDestination", { name: poi.name })}
        style={({ pressed }) => [
          styles.poiPinButton,
          { opacity: pressed ? 0.78 : 1 },
        ]}
        onPress={onPinDestination}
      >
        <IconSymbol name="mappin.circle.fill" size={18} color="#fff" />
        <Text style={styles.poiPinButtonText}>
          {t("poiLayers.pinDestination", { name: poi.name })}
        </Text>
      </Pressable>
    </View>
  );
});
