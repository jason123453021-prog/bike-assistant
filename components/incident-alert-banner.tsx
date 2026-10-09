/**
 * IncidentAlertBanner（R61）
 *
 * 摔車偵測的畫面警示：`confirming` 階段顯示倒數與「我還好」按鈕；
 * `alert` 階段顯示已發出警報與救援動作。
 *
 * 依 `.clinerules` §4.1：判定邏輯全在 `lib/incident-detection.ts`（純函式），
 * 本元件只負責呈現與呼叫回呼。`React.memo` 純呈現，不自帶計時器
 * （倒數秒數由父層節拍傳入）。
 */
import React, { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/use-colors";
import type { IncidentPhase } from "@/lib/incident-detection";

export interface IncidentAlertBannerProps {
  /** 目前階段；`idle` 時不顯示。 */
  phase: IncidentPhase;
  /** 確認視窗剩餘秒數（`confirming` 階段）。 */
  remainingSec: number | null;
  /** 使用者按下「我還好」。 */
  onCancel: () => void;
  /** 使用者按下「撥打緊急電話」。 */
  onCallEmergency: () => void;
  /** 使用者按下「傳送簡訊給緊急聯絡人」。 */
  onSendSms: () => void;
  /** 是否已設定緊急聯絡人（未設定時停用簡訊按鈕）。 */
  hasEmergencyContact: boolean;
}

function IncidentAlertBannerInner({
  phase,
  remainingSec,
  onCancel,
  onCallEmergency,
  onSendSms,
  hasEmergencyContact,
}: IncidentAlertBannerProps) {
  const colors = useColors();
  const { t } = useTranslation();

  if (phase === "idle") return null;

  const isAlert = phase === "alert";

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        {
          backgroundColor: isAlert ? colors.error : colors.warning,
          borderColor: colors.border,
        },
      ]}
    >
      <Text style={[styles.title, { color: colors.onError }]}>
        {isAlert ? t("incident.alertTitle") : t("incident.confirmTitle")}
      </Text>
      <Text style={[styles.body, { color: colors.onError }]}>
        {isAlert
          ? t("incident.alertBody")
          : t("incident.confirmBody", { seconds: remainingSec ?? 0 })}
      </Text>

      <View style={styles.actions}>
        {!isAlert && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("incident.imFine")}
            onPress={onCancel}
            style={({ pressed }) => [
              styles.button,
              {
                backgroundColor: colors.surface,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text style={[styles.buttonText, { color: colors.foreground }]}>
              {t("incident.imFine")}
            </Text>
          </Pressable>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("incident.callEmergency")}
          onPress={onCallEmergency}
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: colors.surface,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <Text style={[styles.buttonText, { color: colors.foreground }]}>
            {t("incident.callEmergency")}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("incident.sendSms")}
          accessibilityState={{ disabled: !hasEmergencyContact }}
          disabled={!hasEmergencyContact}
          onPress={onSendSms}
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: colors.surface,
              opacity: !hasEmergencyContact ? 0.45 : pressed ? 0.8 : 1,
            },
          ]}
        >
          <Text style={[styles.buttonText, { color: colors.foreground }]}>
            {t("incident.sendSms")}
          </Text>
        </Pressable>
      </View>

      {isAlert && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("incident.dismiss")}
          onPress={onCancel}
          style={({ pressed }) => [styles.dismiss, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={[styles.dismissText, { color: colors.onError }]}>
            {t("incident.dismiss")}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export const IncidentAlertBanner = memo(IncidentAlertBannerInner);

const styles = StyleSheet.create({
  banner: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  title: { fontSize: 16, fontWeight: "800" },
  body: { fontSize: 13, lineHeight: 19, fontWeight: "600" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  button: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { fontSize: 14, fontWeight: "800" },
  dismiss: { alignSelf: "center", paddingVertical: 6 },
  dismissText: { fontSize: 13, fontWeight: "700", textDecorationLine: "underline" },
});
