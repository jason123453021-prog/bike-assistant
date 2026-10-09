/**
 * R56：自 `app/(tabs)/map.tsx` 抽離的觸控鎖遮罩（約 70 行）。
 *
 * 純呈現元件：`Animated` 值、ref 與計時器仍由 `MapScreen` 持有，以 props 傳入。
 * 樣式沿用 `components/map-styles.ts`。
 */
import React from "react";
import {
  Animated,
  Pressable,
  Text,
  View,
  type GestureResponderEvent,
} from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useTranslation } from "react-i18next";

import { IconSymbol } from "@/components/ui/icon-symbol";
import { styles } from "@/components/map-styles";

export interface TouchGuardOverlayProps {
  visible: boolean;
  /** 頂部安全區高度（`insets.top`）。 */
  insetsTop: number;
  /** 長按解鎖所需毫秒數。 */
  unlockHoldMs: number;
  hintOpacity: Animated.Value;
  /** 指標是否仍按在遮罩上（決定是否顯示進度環）。 */
  pointerActiveRef: React.MutableRefObject<boolean>;
  /** 長按進度 0～1。 */
  holdProgress: number;
  /** 長按秒數標籤（已本地化）。 */
  holdLabel: string;
  showUnlockSuccess: boolean;
  unlockSuccessOpacity: Animated.Value;
  unlockSuccessScale: Animated.Value;
  /** 觸控時喚醒亮度（避免調暗後無法還原）。 */
  onUserInteraction: () => void;
  onHoldStart: (event: GestureResponderEvent) => void;
  onHoldReset: () => void;
  onUnlockComplete: (event: GestureResponderEvent) => void;
}

export const TouchGuardOverlay = React.memo(function TouchGuardOverlay({
  visible,
  insetsTop,
  unlockHoldMs,
  hintOpacity,
  pointerActiveRef,
  holdProgress,
  holdLabel,
  showUnlockSuccess,
  unlockSuccessOpacity,
  unlockSuccessScale,
  onUserInteraction,
  onHoldStart,
  onHoldReset,
  onUnlockComplete,
}: TouchGuardOverlayProps) {
  const { t } = useTranslation();

  if (!visible) return null;

  return (
    <>
      <Pressable
        style={styles.touchGuard}
        onPressIn={(event) => {
          // 觸控鎖遮罩覆蓋全螢幕；觸控時必須同時喚醒亮度，否則調暗後無法還原。
          onUserInteraction();
          onHoldStart(event);
        }}
        onPressOut={onHoldReset}
        onResponderTerminate={onHoldReset}
        onTouchCancel={onHoldReset}
        onLongPress={(event) => {
          onUnlockComplete(event);
        }}
        delayLongPress={unlockHoldMs}
      >
        <View
          style={[
            styles.touchGuardStatusStack,
            { top: insetsTop + 202, pointerEvents: "none" },
          ]}
        >
          <Animated.View
            style={[styles.touchGuardCornerHint, { opacity: hintOpacity }]}
          >
            <IconSymbol name="lock.fill" size={14} color="#9CFFB5" />
            <Text style={styles.touchGuardCornerText}>
              {t("audit.touchGuardLocked", { duration: holdLabel })}
            </Text>
          </Animated.View>
          {pointerActiveRef.current && holdProgress > 0 && (
            <View style={styles.touchGuardProgressRing}>
              <Svg width={56} height={56} viewBox="0 0 56 56">
                <Circle
                  cx="28"
                  cy="28"
                  r="23"
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="4"
                  fill="rgba(5, 21, 14, 0.62)"
                />
                <Circle
                  cx="28"
                  cy="28"
                  r="23"
                  stroke="#9CFFB5"
                  strokeWidth="4"
                  strokeLinecap="round"
                  fill="transparent"
                  strokeDasharray="144.5 144.5"
                  strokeDashoffset={144.5 * (1 - holdProgress)}
                  transform="rotate(-90 28 28)"
                />
              </Svg>
              <Text style={styles.touchGuardProgressText}>
                {Math.round(holdProgress * 100)}%
              </Text>
              <Text style={styles.touchGuardProgressLabel}>
                {t("audit.touchGuardHolding")}
              </Text>
            </View>
          )}
        </View>
      </Pressable>

      {showUnlockSuccess && (
        <Animated.View
          style={[
            styles.touchGuardUnlockSuccess,
            {
              top: insetsTop + 56,
              opacity: unlockSuccessOpacity,
              pointerEvents: "none",
              transform: [{ scale: unlockSuccessScale }],
            },
          ]}
        >
          <Text style={styles.touchGuardUnlockSuccessCheck}>✓</Text>
        </Animated.View>
      )}
    </>
  );
});
