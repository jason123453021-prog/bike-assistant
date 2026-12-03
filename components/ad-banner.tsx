import * as Application from "expo-application";
import React, { useEffect, useMemo, useState } from "react";
import { BannerAd, BannerAdSize, MobileAds } from "react-native-google-mobile-ads";
import { ADMOB_BANNER_UNIT_ID, resolveIsFreeVariant } from "@/lib/app-variant";
import { isAdFreeActive, loadAdFreeUntil, subscribeAdFree } from "@/lib/ad-free-store";

/**
 * 免費版橫幅（R105／R106）：只有 free 變體（applicationId 以 `.free` 結尾）會初始化 AdMob 並顯示橫幅；
 * paid（一次付費版）／subscription（訂閱版）一律渲染 null——**不初始化 SDK、不發送任何廣告請求**。
 * R106：觀看獎勵影片取得的「無廣告時段」內也渲染 null（訂閱 ad-free-store 即時反應）。
 * web 平台請改用 `ad-banner.web.tsx`（本檔不得被 web bundle 引用）。
 * v17 的 LARGE_ANCHORED_ADAPTIVE_BANNER 為錨定自適應尺寸（自動依裝置寬度調整，不需傳寬度）。
 */
export const AdBanner = React.memo(function AdBanner() {
  const isFreeVariant = useMemo(() => resolveIsFreeVariant(Application.applicationId), []);
  const [adFreeActive, setAdFreeActive] = useState(false);

  useEffect(() => {
    let mounted = true;
    void loadAdFreeUntil().then((until) => {
      if (mounted) setAdFreeActive(isAdFreeActive(until));
    });
    const unsubscribe = subscribeAdFree((until) => {
      if (mounted) setAdFreeActive(isAdFreeActive(until));
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isFreeVariant || adFreeActive) return;
    // 廣告 SDK 只在免費版且非無廣告時段初始化；初始化失敗不影響任何騎乘功能。
    void MobileAds()
      .initialize()
      .catch(() => undefined);
  }, [isFreeVariant, adFreeActive]);

  if (!isFreeVariant || adFreeActive) return null;
  return (
    <BannerAd
      unitId={ADMOB_BANNER_UNIT_ID}
      size={BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER}
    />
  );
});