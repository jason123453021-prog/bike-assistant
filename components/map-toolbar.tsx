/**
 * R55：自 `app/(tabs)/map.tsx` 抽離的右側工具列（約 175 行）。
 *
 * 純呈現元件：所有狀態與副作用仍由 `MapScreen` 持有，透過 props 傳入；
 * 樣式沿用 `components/map-styles.ts`，確保外觀與抽離前完全一致。
 */
import React from "react";
import {
  Pressable,
  Text,
  View,
  type GestureResponderEvent,
} from "react-native";
import type { EdgeInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { IconSymbol } from "@/components/ui/icon-symbol";
import { styles } from "@/components/map-styles";

export interface MapToolbarLocationModeControl {
  icon:
    | "arrow.up.circle.fill"
    | "hand.raised.fill"
    | "location.north.circle.fill";
  label: string;
  accessibilityLabel: string;
  color: string;
  backgroundColor: string;
  isFreeHeading: boolean;
}

export interface MapToolbarProps {
  insets: EdgeInsets;
  /** 騎乘中（含暫停）。 */
  isActive: boolean;
  /** 地圖騎乘模式（用於 GPX 清除按鈕的顯示條件）。 */
  mapRideActive: boolean;
  locationModeControl: MapToolbarLocationControl;
  onCycleLocationCameraMode: () => void;
  /** 設定值：是否顯示觸控鎖按鈕。 */
  showTouchGuard: boolean;
  /** 狀態值：觸控鎖目前是否啟用。 */
  touchGuardEnabled: boolean;
  touchGuardUnlockHoldMs: number;
  onEnableTouchGuard: () => void;
  onTouchGuardPressIn: (event: GestureResponderEvent) => void;
  onTouchGuardPressOut: () => void;
  onTouchGuardLongPress: (event: GestureResponderEvent) => void;
  hasExistingRouteLayers: boolean;
  onClearNavigationLayers: () => void;
  simplifiedNavMode: string;
  simplifiedNavVisible: boolean;
  onShowSimplifiedNav: () => void;
  pinSelectMode: boolean;
  onPinPress: () => void;
}

type MapToolbarLocationControl = MapToolbarLocationModeControl;

export const MapToolbar = React.memo(function MapToolbar({
  insets,
  isActive,
  mapRideActive,
  locationModeControl,
  onCycleLocationCameraMode,
  showTouchGuard,
  touchGuardEnabled,
  touchGuardUnlockHoldMs,
  onEnableTouchGuard,
  onTouchGuardPressIn,
  onTouchGuardPressOut,
  onTouchGuardLongPress,
  hasExistingRouteLayers,
  onClearNavigationLayers,
  simplifiedNavMode,
  simplifiedNavVisible,
  onShowSimplifiedNav,
  pinSelectMode,
  onPinPress,
}: MapToolbarProps) {
  const { t } = useTranslation();

  return (
    <View style={[styles.toolBar, { top: insets.top + 8, right: 16 }]}>
      {/* 三階段定位：COG 朝前 → 自由角度 → 正北置中。 */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={locationModeControl.accessibilityLabel}
        style={[
          styles.toolBtn,
          locationModeControl.isFreeHeading && styles.freeHeadingToolBtn,
          {
            backgroundColor: locationModeControl.backgroundColor,
            borderColor: locationModeControl.color,
          },
        ]}
        onPress={onCycleLocationCameraMode}
      >
        <IconSymbol
          name={locationModeControl.icon}
          size={20}
          color={locationModeControl.color}
        />
        <Text
          style={[styles.returnBtnLabel, { color: locationModeControl.color }]}
        >
          {locationModeControl.label}
        </Text>
      </Pressable>
      {isActive && showTouchGuard && (
        <Pressable
          style={[
            styles.toolBtn,
            touchGuardEnabled && styles.touchGuardToolBtnActive,
          ]}
          onPress={onEnableTouchGuard}
          onPressIn={onTouchGuardPressIn}
          onPressOut={onTouchGuardPressOut}
          onResponderTerminate={onTouchGuardPressOut}
          onTouchCancel={onTouchGuardPressOut}
          onLongPress={onTouchGuardLongPress}
          delayLongPress={touchGuardUnlockHoldMs}
        >
          <Text
            style={{
              color: touchGuardEnabled ? "#34C759" : "rgba(255,255,255,0.8)",
              fontSize: 16,
              fontWeight: "800",
            }}
          >
            {touchGuardEnabled
              ? t("audit.touchGuardOn")
              : t("audit.touchGuardOff")}
          </Text>
          <Text
            style={[
              styles.returnBtnLabel,
              {
                color: touchGuardEnabled
                  ? "#34C759"
                  : "rgba(255,255,255,0.8)",
              },
            ]}
          >
            {t("audit.touchControl")}
          </Text>
        </Pressable>
      )}
      {/* GPX 路線狀態指示（有路線時顯示清除按鈕） */}
      {hasExistingRouteLayers && !mapRideActive && (
        <Pressable style={styles.toolBtn} onPress={onClearNavigationLayers}>
          <IconSymbol name="xmark.circle.fill" size={20} color="#FF3B30" />
        </Pressable>
      )}
      {/* 精簡導航手動觸發按鈕（騎乘中且設定為手動模式時顯示） */}
      {isActive && simplifiedNavMode === "manual" && (
        <Pressable
          style={[
            styles.toolBtn,
            simplifiedNavVisible && styles.toolBtnActive,
          ]}
          onPress={onShowSimplifiedNav}
        >
          <Text
            style={{
              fontSize: 16,
              color: simplifiedNavVisible
                ? "#FFD60A"
                : "rgba(255,255,255,0.8)",
            }}
          >
            &#9632;
          </Text>
          <Text
            style={[
              styles.returnBtnLabel,
              {
                color: simplifiedNavVisible
                  ? "#FFD60A"
                  : "rgba(255,255,255,0.8)",
              },
            ]}
          >
            {t("audit.simplified")}
          </Text>
        </Pressable>
      )}
      {/* 釘選按鈕（中心圖釘釋選導航位置） */}
      <Pressable
        style={[styles.toolBtn, pinSelectMode && styles.toolBtnActive]}
        onPress={onPinPress}
      >
        <IconSymbol
          name="mappin.circle.fill"
          size={20}
          color={pinSelectMode ? "#FFD60A" : "#fff"}
        />
        <Text
          style={[
            styles.returnBtnLabel,
            { color: pinSelectMode ? "#FFD60A" : "rgba(255,255,255,0.8)" },
          ]}
        >
          {pinSelectMode ? "確認" : "釘選"}
        </Text>
      </Pressable>
    </View>
  );
});
