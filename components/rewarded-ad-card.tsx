import * as Application from "expo-application";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import {
  AdEventType,
  RewardedAd,
  RewardedAdEventType,
} from "react-native-google-mobile-ads";
import { ADMOB_REWARDED_UNIT_ID, resolveIsFreeVariant } from "@/lib/app-variant";
import {
  grantAdFree,
  isAdFreeActive,
  loadAdFreeUntil,
  subscribeAdFree,
} from "@/lib/ad-free-store";
import { useColors } from "@/hooks/use-colors";
import { reportRecoverableIssue } from "@/lib/release-safe-log";

/**
 * 獎勵影片卡片（R106）：設定頁的「觀看影片 → 1 小時無廣告」。
 * AdMob 政策：獎勵廣告必須由使用者主動選擇且獎勵事先明確揭露——本卡片即為 opt-in 入口。
 * 只有 free 變體渲染（paid／subscription／web 一律 null，不發送任何廣告請求）。
 * web 平台請改用 `rewarded-ad-card.web.tsx`（本檔不得被 web bundle 引用）。
 */
export const RewardedAdCard = React.memo(function RewardedAdCard() {
  const colors = useColors();
  const { t } = useTranslation();
  const isFreeVariant = useMemo(() => resolveIsFreeVariant(Application.applicationId), []);
  const [adFreeUntil, setAdFreeUntil] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isFreeVariant) return;
    let mounted = true;
    void loadAdFreeUntil().then((until) => {
      if (mounted) setAdFreeUntil(until);
    });
    const unsubscribe = subscribeAdFree((until) => {
      if (mounted) setAdFreeUntil(until);
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [isFreeVariant]);

  const handleWatch = useCallback(() => {
    if (loading) return;
    setLoading(true);
    const rewarded = RewardedAd.createForAdRequest(ADMOB_REWARDED_UNIT_ID);
    const unsubscribers: (() => void)[] = [];
    const unsubscribeAll = () => {
      while (unsubscribers.length) unsubscribers.pop?.();
      setLoading(false);
    };
    unsubscribers.push(
      rewarded.addAdEventListener(RewardedAdEventType.LOADED, () => {
        void rewarded.show().catch(() => undefined);
      }),
    );
    unsubscribers.push(
      rewarded.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        // 使用者看完整部影片——授予 1 小時無廣告（與現有獎勵疊加）。
        void grantAdFree()
          .then((until) => setAdFreeUntil(until))
          .catch(() => undefined);
      }),
    );
    unsubscribers.push(
      rewarded.addAdEventListener(AdEventType.ERROR, (error) => {
        reportRecoverableIssue("[Ads] 獎勵影片載入失敗", error);
        unsubscribeAll();
      }),
    );
    unsubscribers.push(
      rewarded.addAdEventListener(AdEventType.CLOSED, () => {
        unsubscribeAll();
      }),
    );
    try {
      rewarded.load();
    } catch (error) {
      reportRecoverableIssue("[Ads] 獎勵影片請求失敗", error);
      unsubscribeAll();
    }
  }, [loading]);

  if (!isFreeVariant) return null;
  const adFreeActive = isAdFreeActive(adFreeUntil);
  const adFreeUntilText = adFreeActive
    ? t("ads.adFreeUntil", {
        time: new Date(adFreeUntil ?? 0).toLocaleTimeString(undefined, {
          hour: "2-digit",
          minute: "2-digit",
        }),
      })
    : t("ads.removeAdsHint");

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: colors.foreground }]}>
          {t("ads.removeAdsTitle")}
        </Text>
        {adFreeActive ? (
          <Text style={[styles.activeBadge, { color: colors.success }]}>
            {t("ads.adFreeActive")}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.hint, { color: colors.muted }]}>{adFreeUntilText}</Text>
      <Pressable
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 },
        ]}
        onPress={handleWatch}
        disabled={loading}
        accessibilityRole="button"
        accessibilityLabel={t("ads.watchVideo")}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" size="small" />
        ) : (
          <Text style={styles.buttonText}>{t("ads.watchVideo")}</Text>
        )}
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  title: {
    fontSize: 15,
    fontWeight: "700",
  },
  activeBadge: {
    fontSize: 12,
    fontWeight: "700",
  },
  hint: {
    fontSize: 13,
    marginBottom: 12,
  },
  button: {
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    minHeight: 44,
    justifyContent: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});