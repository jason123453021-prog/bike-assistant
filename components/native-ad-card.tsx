import * as Application from "expo-application";
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import {
  NativeAdView,
  NativeAsset,
  NativeAssetType,
  NativeMediaView,
  useNativeAd,
} from "react-native-google-mobile-ads";
import { ADMOB_NATIVE_UNIT_ID, resolveIsFreeVariant } from "@/lib/app-variant";
import { useColors } from "@/hooks/use-colors";

/**
 * 原生廣告卡片（R106）：插入歷史頁騎乘記錄清單，與記錄卡片同風格（深色卡片＋圓角）。
 * 只有 free 變體會載入（非 free 變體 adUnitId 傳 null——v17 契約：hook 保持 idle、不發送任何請求）。
 * AdMob 政策：原生廣告必須以「廣告」標示清楚標明（ads.sponsored）。
 * web 平台請改用 `native-ad-card.web.tsx`（本檔不得被 web bundle 引用）。
 */
export const NativeAdCard = React.memo(function NativeAdCard() {
  const colors = useColors();
  const { t } = useTranslation();
  const isFreeVariant = useMemo(() => resolveIsFreeVariant(Application.applicationId), []);
  const { status, nativeAd } = useNativeAd({
    adUnitId: isFreeVariant ? ADMOB_NATIVE_UNIT_ID : null,
  });

  if (!isFreeVariant || status !== "loaded" || !nativeAd) return null;

  return (
    <NativeAdView
      nativeAd={nativeAd}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      {/* 廣告標示（AdMob 政策必備） */}
      <View style={styles.badgeRow}>
        <View style={[styles.badge, { borderColor: colors.muted }]}>
          <Text style={[styles.badgeText, { color: colors.muted }]}>{t("ads.sponsored")}</Text>
        </View>
      </View>
      <NativeMediaView style={styles.media} />
      <NativeAsset assetType={NativeAssetType.HEADLINE}>
        <Text style={[styles.headline, { color: colors.foreground }]} numberOfLines={2}>
          {nativeAd.headline ?? ""}
        </Text>
      </NativeAsset>
      <NativeAsset assetType={NativeAssetType.BODY}>
        <Text style={[styles.body, { color: colors.muted }]} numberOfLines={2}>
          {nativeAd.body ?? ""}
        </Text>
      </NativeAsset>
      <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
        <View style={[styles.cta, { backgroundColor: colors.accent }]}>
          <Text style={styles.ctaText}>{nativeAd.callToAction ?? ""}</Text>
        </View>
      </NativeAsset>
    </NativeAdView>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
    overflow: "hidden",
  },
  badgeRow: {
    flexDirection: "row",
    marginBottom: 8,
  },
  badge: {
    borderRadius: 4,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  media: {
    height: 160,
    borderRadius: 10,
    marginBottom: 10,
    width: "100%",
  },
  headline: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 4,
  },
  body: {
    fontSize: 13,
    marginBottom: 10,
  },
  cta: {
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: "center",
  },
  ctaText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});