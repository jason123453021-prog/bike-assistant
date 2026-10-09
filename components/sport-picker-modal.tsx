/**
 * R56：自 `app/(tabs)/map.tsx` 抽離的運動選擇器 Modal（約 94 行）。
 *
 * 純呈現元件：`visible`／`query`／`options`／`selectedSportType` 由 `MapScreen` 持有，
 * 選擇行為以 `onSelectSport` 回呼。樣式沿用 `components/map-styles.ts`。
 */
import React from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";

import { IconSymbol } from "@/components/ui/icon-symbol";
import { styles } from "@/components/map-styles";
import { SPORT_META, type SportType } from "@/lib/sport-metrics";

export interface SportPickerModalProps {
  visible: boolean;
  onClose: () => void;
  /** 底部安全區高度（`insets.bottom`）。 */
  insetsBottom: number;
  query: string;
  onQueryChange: (value: string) => void;
  /** 已依查詢字串過濾的運動清單。 */
  options: SportType[];
  selectedSportType: SportType;
  onSelectSport: (sportType: SportType) => void;
}

export const SportPickerModal = React.memo(function SportPickerModal({
  visible,
  onClose,
  insetsBottom,
  query,
  onQueryChange,
  options,
  selectedSportType,
  onSelectSport,
}: SportPickerModalProps) {
  const { t } = useTranslation();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.sportPickerBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sportPickerSheet,
            { paddingBottom: insetsBottom + 20 },
          ]}
        >
          <View style={styles.sportPickerHandle} />
          <View style={styles.sportPickerHeader}>
            <Text style={styles.sportPickerTitle}>
              {t("audit.chooseSport")}
            </Text>
            <Pressable
              accessibilityLabel={t("audit.closeSportPicker")}
              onPress={onClose}
              style={styles.sportPickerClose}
            >
              <IconSymbol name="xmark" size={24} color="#FFFFFF" />
            </Pressable>
          </View>
          <View style={styles.sportPickerSearch}>
            <IconSymbol
              name="magnifyingglass"
              size={20}
              color="rgba(255,255,255,0.55)"
            />
            <TextInput
              value={query}
              onChangeText={onQueryChange}
              placeholder={t("audit.searchSports")}
              placeholderTextColor="rgba(255,255,255,0.42)"
              style={styles.sportPickerSearchInput}
              returnKeyType="done"
            />
          </View>
          <Text style={styles.sportPickerSectionTitle}>
            {t("audit.yourSports")}
          </Text>
          {options.map((sportType) => {
            const meta = SPORT_META[sportType];
            const selected = selectedSportType === sportType;
            return (
              <Pressable
                key={sportType}
                accessibilityLabel={`${t("audit.chooseSport")}: ${meta.label}`}
                style={({ pressed }) => [
                  styles.sportPickerRow,
                  { opacity: pressed ? 0.68 : 1 },
                ]}
                onPress={() => onSelectSport(sportType)}
              >
                <View
                  style={[
                    styles.sportPickerIcon,
                    {
                      backgroundColor: selected
                        ? `${meta.accent}2A`
                        : "rgba(255,255,255,0.09)",
                    },
                  ]}
                >
                  <Text style={styles.sportPickerIconText}>{meta.icon}</Text>
                </View>
                <Text
                  style={[
                    styles.sportPickerRowLabel,
                    selected && { color: meta.accent },
                  ]}
                >
                  {meta.label}
                </Text>
                {selected ? (
                  <Text
                    style={[styles.sportPickerCheck, { color: meta.accent }]}
                  >
                    ✓
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>
    </Modal>
  );
});
