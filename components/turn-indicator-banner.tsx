/**
 * TurnIndicatorBanner（R116）
 *
 * Google 導航式的「下一個路口轉彎」橫幅：浮動在**地圖上方**，導航中即時顯示
 * 轉彎方向（左／右）與距離。正常模式與精簡模式都由主畫面渲染同一元件
 * （精簡導航覆蓋層未涵蓋此資訊）。
 *
 * 依 `.clinerules` §4.1 葉節點模式：本元件為 `React.memo` 純呈現葉節點——
 * 無 state、無 setInterval、不訂閱任何高頻讀數；轉彎資料由主畫面以 props 傳入。
 * 轉彎偵測與距離格式化分別重用 `lib/cog-navigation.ts` 的 `findNextRouteTurn`
 * 與 `lib/turn-indicator.ts` 的純函式。
 */
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import {
  formatTurnDistance,
  turnDirectionArrow,
  type TurnIndicatorDisplay,
} from "@/lib/turn-indicator";

export interface TurnIndicatorBannerProps {
  /** 下一個轉彎；null 表示前方無明顯岔路（不顯示）。 */
  turn: TurnIndicatorDisplay | null;
  /** 橫幅的絕對 top（px）；由主畫面傳入以避開其他浮動卡片。 */
  topOffset: number;
}

function TurnIndicatorBannerInner({ turn, topOffset }: TurnIndicatorBannerProps) {
  const { t } = useTranslation();
  if (!turn) return null;

  const distance = formatTurnDistance(turn.distanceM);
  const distanceText =
    distance.unit === "km"
      ? t("nav.turnDistanceKm", { value: distance.value })
      : t("nav.turnDistanceM", { value: distance.value });
  const directionText = t(
    turn.direction === "right" ? "nav.turnRight" : "nav.turnLeft",
  );

  return (
    <View
      style={[styles.wrap, { top: topOffset }]}
      pointerEvents="none"
      accessibilityRole="text"
    >
      <View style={styles.arrowBox}>
        <Text style={styles.arrow}>{turnDirectionArrow(turn.direction)}</Text>
      </View>
      <Text style={styles.distance} numberOfLines={1}>
        {distanceText}
      </Text>
      <Text style={styles.direction} numberOfLines={1}>
        {directionText}
      </Text>
    </View>
  );
}

export const TurnIndicatorBanner = React.memo(
  function TurnIndicatorBanner(props: TurnIndicatorBannerProps) {
    return <TurnIndicatorBannerInner {...props} />;
  },
);

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 16,
    // 避開右側工具列（與課表浮動卡片、爬坡橫幡同寬）。
    right: 76,
    // R116：必須高於精簡導航覆蓋層（zIndex 9999）——精簡模式也要看得到轉彎橫幅；
    // pointerEvents: "none" 確保不攔截精簡覆蓋層的 onDismiss 點擊。
    zIndex: 10001,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: "rgba(0,0,0,0.85)",
    // 陰影避免與地圖底圖混淆（與課表浮動卡片一致）。
    elevation: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  arrowBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#007AFF",
  },
  arrow: {
    fontSize: 22,
    lineHeight: 26,
    color: "#FFFFFF",
    fontWeight: "700",
  },
  distance: {
    fontSize: 20,
    lineHeight: 24,
    color: "#FFFFFF",
    fontWeight: "700",
  },
  direction: {
    fontSize: 16,
    lineHeight: 22,
    color: "rgba(255,255,255,0.9)",
    fontWeight: "600",
  },
});