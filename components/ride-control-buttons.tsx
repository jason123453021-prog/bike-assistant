/**
 * R57：自 `app/(tabs)/map.tsx` 抽離的控制按鈕列（含展開／收縮提示）。
 *
 * 純呈現元件：開始／暫停／繼續／結束與面板切換的副作用留在 `MapScreen`，以回呼傳入。
 * 樣式沿用 `components/map-styles.ts`。
 */
import React from "react";
import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { IconSymbol } from "@/components/ui/icon-symbol";
import { StartRideButton } from "@/components/start-ride-button";
import { styles } from "@/components/map-styles";
import { SPORT_META, type SportType } from "@/lib/sport-metrics";

export interface RideControlButtonsProps {
  /** 騎乘中（含暫停）。 */
  isActive: boolean;
  /** 正在記錄（非暫停）。 */
  isRiding: boolean;
  sportType: SportType;
  panelExpanded: boolean;
  onOpenSportPicker: () => void;
  onStart: () => Promise<void>;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onTogglePanel: () => void;
}

export const RideControlButtons = React.memo(function RideControlButtons({
  isActive,
  isRiding,
  sportType,
  panelExpanded,
  onOpenSportPicker,
  onStart,
  onPause,
  onResume,
  onStop,
  onTogglePanel,
}: RideControlButtonsProps) {
  const { t } = useTranslation();

  return (
    <>
      <View style={styles.btnRow}>
        {!isActive ? (
          <View style={styles.preRideControls}>
            <Pressable
              accessibilityLabel={t("dashboard.selectSport")}
              style={({ pressed }) => [
                styles.sportInlineTrigger,
                {
                  borderColor: SPORT_META[sportType].accent,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
              onPress={onOpenSportPicker}
            >
              <Text style={styles.sportInlineIcon}>
                {SPORT_META[sportType].icon}
              </Text>
              <Text style={styles.sportInlineLabel}>
                {t(
                  `sports.${sportType === "trail_running" ? "trailRunning" : sportType}`,
                )}
              </Text>
            </Pressable>
            <StartRideButton label={t("dashboard.start")} onStart={onStart} />
          </View>
        ) : (
          <View style={styles.activeButtons}>
            {isRiding ? (
              <Pressable
                style={({ pressed }) => [
                  styles.controlBtn,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
                onPress={onPause}
              >
                <IconSymbol name="pause.fill" size={22} color="#fff" />
              </Pressable>
            ) : (
              <Pressable
                style={({ pressed }) => [
                  styles.controlBtn,
                  { borderColor: "#00C853", opacity: pressed ? 0.7 : 1 },
                ]}
                onPress={onResume}
              >
                <IconSymbol name="play.fill" size={22} color="#00C853" />
              </Pressable>
            )}
            <Pressable
              style={({ pressed }) => [
                styles.startBtn,
                styles.stopBtn,
                { opacity: pressed ? 0.85 : 1 },
              ]}
              onPress={onStop}
            >
              <IconSymbol name="stop.fill" size={18} color="#fff" />
              <Text style={styles.startBtnText}>{t("audit.finishRide")}</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* 展開/收縮提示 */}
      <Pressable style={styles.expandHint} onPress={onTogglePanel}>
        <Text style={styles.expandHintText}>
          {panelExpanded ? t("audit.collapsePanel") : t("audit.expandPanel")}
        </Text>
        <IconSymbol
          name="chevron.right"
          size={12}
          color="rgba(255,255,255,0.3)"
          style={{
            transform: [{ rotate: panelExpanded ? "90deg" : "-90deg" }],
          }}
        />
      </Pressable>
    </>
  );
});
