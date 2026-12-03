/**
 * R57：自 `app/(tabs)/map.tsx` 抽離的釘選地址搜尋覆蓋層。
 *
 * 純呈現元件：地址解析與候選選擇的副作用留在 `MapScreen`，以回呼傳入。
 * 樣式沿用 `components/map-styles.ts`。
 *
 * R63：移除「最近搜尋」清單（使用者回報會擋住地圖）。搜尋候選（`candidates`）
 * 仍保留——那是按下搜尋後才出現的結果，不是自動展開的歷史清單。
 */
import React from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";

import { styles } from "@/components/map-styles";
import type { RecentAddressSearch } from "@/lib/address-search-history";

export interface PinAddressOverlayProps {
  visible: boolean;
  /** 頂部安全區高度（`insets.top`）。 */
  insetsTop: number;
  address: string;
  onAddressChange: (value: string) => void;
  isResolving: boolean;
  onResolveAddress: () => void;
  notice: string | null;
  candidates: RecentAddressSearch[];
  onSelectCandidate: (candidate: RecentAddressSearch) => void;
  /** R87：開啟路線建立彈窗（多途經點）。 */
  onOpenRouteBuilder: () => void;
}

export const PinAddressOverlay = React.memo(function PinAddressOverlay({
  visible,
  insetsTop,
  address,
  onAddressChange,
  isResolving,
  onResolveAddress,
  notice,
  candidates,
  onSelectCandidate,
  onOpenRouteBuilder,
}: PinAddressOverlayProps) {
  const { t } = useTranslation();

  if (!visible) return null;

  return (
    <View style={[styles.pinAddressOverlay, { top: insetsTop + 10 }]}>
      <View style={styles.pinAddressBar}>
        <TextInput
          value={address}
          onChangeText={onAddressChange}
          placeholder={t("audit.addressPlaceholder")}
          placeholderTextColor="rgba(255,255,255,0.52)"
          style={styles.pinAddressInput}
          returnKeyType="search"
          autoCorrect={false}
          onSubmitEditing={onResolveAddress}
        />
        <Pressable
          style={[
            styles.pinAddressSearchButton,
            isResolving && styles.pinAddressSearchButtonDisabled,
          ]}
          disabled={isResolving}
          onPress={onResolveAddress}
        >
          <Text style={styles.pinAddressSearchText}>
            {isResolving ? t("audit.searching") : t("audit.search")}
          </Text>
        </Pressable>
      </View>
      {/* R87：路線建立（多途經點）入口——掛勾在釘選流程內。 */}
      <Pressable
        style={styles.pinAddressRouteBuilderButton}
        onPress={onOpenRouteBuilder}
        accessibilityRole="button"
      >
        <Text style={styles.pinAddressRouteBuilderText}>
          {t("routeBuilder.entry")}
        </Text>
      </Pressable>
      {notice && (
        <View style={styles.pinAddressNotice} accessibilityLiveRegion="polite">
          <Text style={styles.pinAddressNoticeText}>{notice}</Text>
        </View>
      )}
      {candidates.length > 1 && (
        <View style={styles.pinAddressResults}>
          <Text style={styles.pinAddressResultsTitle}>
            {t("audit.chooseDestination")}
          </Text>
          {candidates.map((candidate, index) => (
            <Pressable
              key={`${candidate.latitude}-${candidate.longitude}`}
              style={styles.pinAddressResultRow}
              onPress={() => onSelectCandidate(candidate)}
            >
              <Text style={styles.pinAddressResultTitle}>{candidate.label}</Text>
              <Text style={styles.pinAddressResultMeta}>
                {t("audit.candidate", {
                  index: index + 1,
                  latitude: candidate.latitude.toFixed(5),
                  longitude: candidate.longitude.toFixed(5),
                })}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
});
