/**
 * R57：自 `app/(tabs)/map.tsx` 抽離的釘選地址搜尋覆蓋層。
 *
 * 純呈現元件：地址解析與候選選擇的副作用留在 `MapScreen`，以回呼傳入。
 * 樣式沿用 `components/map-styles.ts`。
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
  recentSearches: RecentAddressSearch[];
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
  recentSearches,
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
      {!address.trim() && candidates.length === 0 && recentSearches.length > 0 && (
        <View style={styles.pinAddressResults}>
          <Text style={styles.pinAddressResultsTitle}>
            {t("audit.recentSearches")}
          </Text>
          {recentSearches.slice(0, 3).map((item) => (
            <Pressable
              key={`${item.label}-${item.latitude}-${item.longitude}`}
              style={styles.pinAddressResultRow}
              onPress={() => onSelectCandidate(item)}
            >
              <Text style={styles.pinAddressResultTitle}>{item.label}</Text>
              <Text style={styles.pinAddressResultMeta}>
                {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
});
