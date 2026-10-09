/**
 * R57：自 `app/(tabs)/map.tsx` 抽離的崩潰恢復橫幅。
 *
 * 純呈現元件：恢復／放棄的副作用留在 `MapScreen`，以回呼傳入。
 * 樣式沿用 `components/map-styles.ts`。
 */
import React from "react";
import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { styles } from "@/components/map-styles";
import { formatDuration } from "@/lib/power-calc";

export interface RideRecoveryBannerProps {
  visible: boolean;
  /** 崩潰前的騎乘快照（僅需 elapsed／distance）。 */
  snapshot: { elapsed?: number; distance?: number } | null;
  /** 頂部安全區高度（`insets.top`）。 */
  insetsTop: number;
  onResume: () => void;
  onDiscard: () => void;
}

export const RideRecoveryBanner = React.memo(function RideRecoveryBanner({
  visible,
  snapshot,
  insetsTop,
  onResume,
  onDiscard,
}: RideRecoveryBannerProps) {
  const { t } = useTranslation();

  if (!visible || !snapshot) return null;

  return (
    <View style={[styles.recoveryBanner, { top: insetsTop + 8 }]}>
      <Text style={styles.recoveryTitle}>{t("audit.recoveryTitle")}</Text>
      <Text style={styles.recoveryDesc}>
        {t("audit.recoveryDescription", {
          time: formatDuration(snapshot.elapsed ?? 0),
          distance: ((snapshot.distance ?? 0) / 1000).toFixed(2),
        })}
      </Text>
      <View style={styles.recoveryBtns}>
        <Pressable
          style={[styles.recoveryBtn, { backgroundColor: "#007AFF" }]}
          onPress={onResume}
        >
          <Text style={styles.recoveryBtnText}>{t("audit.resumeRide")}</Text>
        </Pressable>
        <Pressable
          style={[
            styles.recoveryBtn,
            { backgroundColor: "rgba(255,255,255,0.15)" },
          ]}
          onPress={onDiscard}
        >
          <Text style={styles.recoveryBtnText}>{t("audit.newRide")}</Text>
        </Pressable>
      </View>
    </View>
  );
});
