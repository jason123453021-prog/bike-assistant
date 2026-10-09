/**
 * 裝備與保養頁（R49）
 *
 * 兩個區塊：
 * 1. **裝備清單**：累計里程、距上次保養里程、保養進度條；可標記已保養或刪除。
 * 2. **新增裝備**：名稱、類型、既有里程、保養間隔。
 *
 * 依 `.clinerules` §4.1「畫面與邏輯分離」：所有計算都在 `lib/gear-store.ts`
 * 的純函式，本頁只負責呈現與呼叫。
 * 裝備與里程完全保存在裝置本機，**不連網**。
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/use-colors";
import { useLanguage } from "@/lib/i18n/language-provider";
import { useRide } from "@/lib/ride-context";
import {
  calculateAllGearUsage,
  createGearItem,
  formatGearDistance,
  loadGearItems,
  markGearMaintained,
  saveGearItems,
  type GearItem,
  type GearType,
} from "@/lib/gear-store";

const TYPE_OPTIONS: GearType[] = ["bike", "shoes", "other"];

const TYPE_I18N_KEY: Record<GearType, string> = {
  bike: "gear.typeBike",
  shoes: "gear.typeShoes",
  other: "gear.typeOther",
};

function createLocalId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function GearScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const insets = useSafeAreaInsets();
  const { state, loadRecords } = useRide();

  const [items, setItems] = useState<GearItem[]>([]);
  const [nameInput, setNameInput] = useState("");
  const [type, setType] = useState<GearType>("bike");
  const [initialDistanceInput, setInitialDistanceInput] = useState("");
  const [intervalInput, setIntervalInput] = useState("");

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    let active = true;
    void loadGearItems().then((loaded) => {
      if (active) setItems(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback((next: GearItem[]) => {
    setItems(next);
    void saveGearItems(next);
  }, []);

  const usages = useMemo(
    () => calculateAllGearUsage(items, state.records),
    [items, state.records],
  );

  const handleAdd = useCallback(() => {
    const created = createGearItem({
      id: createLocalId(),
      name: nameInput,
      type,
      addedAtMs: Date.now(),
      initialDistanceKm: initialDistanceInput,
      maintenanceIntervalKm: intervalInput,
    });
    if (!created.name) return;
    persist([...items, created]);
    setNameInput("");
    setInitialDistanceInput("");
    setIntervalInput("");
  }, [initialDistanceInput, intervalInput, items, nameInput, persist, type]);

  const handleDelete = useCallback(
    (gearId: string) => {
      Alert.alert(t("gear.deleteConfirmTitle"), t("gear.deleteConfirmMessage"), [
        { text: t("gear.cancel"), style: "cancel" },
        {
          text: t("gear.delete"),
          style: "destructive",
          onPress: () => persist(items.filter((item) => item.id !== gearId)),
        },
      ]);
    },
    [items, persist, t],
  );

  const handleMarkMaintained = useCallback(
    (gearId: string) => {
      persist(markGearMaintained(items, gearId, usages, Date.now()));
    },
    [items, persist, usages],
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 12,
            backgroundColor: colors.background,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.6 }]}
        >
          <Text
            style={[
              styles.backText,
              { color: colors.primary, textAlign: isRTL ? "right" : "left" },
            ]}
          >
            {isRTL ? "→" : "←"} {t("audit.back")}
          </Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>
          {t("gear.title")}
        </Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          {t("gear.listTitle")}
        </Text>
        {usages.length === 0 ? (
          <Text style={[styles.empty, { color: colors.muted }]}>
            {t("gear.noGear")}
          </Text>
        ) : (
          usages.map((usage) => {
            const percent = Math.round(usage.maintenanceProgress * 100);
            const barColor = usage.maintenanceDue ? colors.error : colors.primary;
            return (
              <View
                key={usage.gear.id}
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.cardHeader}>
                  <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                    {usage.gear.name}
                  </Text>
                  <Text style={[styles.cardType, { color: colors.muted }]}>
                    {t(TYPE_I18N_KEY[usage.gear.type])}
                  </Text>
                </View>

                <View style={styles.metricRow}>
                  <Text style={[styles.metricLabel, { color: colors.muted }]}>
                    {t("gear.totalDistance")}
                  </Text>
                  <Text style={[styles.metricValue, { color: colors.foreground }]}>
                    {formatGearDistance(usage.totalDistanceM)}
                  </Text>
                </View>

                {usage.gear.maintenanceIntervalKm > 0 ? (
                  <>
                    <View style={styles.metricRow}>
                      <Text style={[styles.metricLabel, { color: colors.muted }]}>
                        {t("gear.sinceMaintenance")}
                      </Text>
                      <Text
                        style={[
                          styles.metricValue,
                          { color: usage.maintenanceDue ? colors.error : colors.foreground },
                        ]}
                      >
                        {formatGearDistance(usage.distanceSinceMaintenanceM)}
                      </Text>
                    </View>
                    <View
                      style={[styles.progressTrack, { backgroundColor: colors.surfaceInset }]}
                    >
                      <View
                        style={[
                          styles.progressFill,
                          { width: `${percent}%`, backgroundColor: barColor },
                        ]}
                      />
                    </View>
                    <Text
                      style={[
                        styles.maintenanceStatus,
                        { color: usage.maintenanceDue ? colors.error : colors.muted },
                      ]}
                    >
                      {usage.maintenanceDue
                        ? t("gear.maintenanceDue")
                        : t("gear.maintenanceIntervalLabel", {
                            km: usage.gear.maintenanceIntervalKm,
                          })}
                    </Text>
                  </>
                ) : (
                  <Text style={[styles.maintenanceStatus, { color: colors.muted }]}>
                    {t("gear.maintenanceOff")}
                  </Text>
                )}

                {usage.gear.lastMaintenanceAtMs ? (
                  <Text style={[styles.maintenanceStatus, { color: colors.muted }]}>
                    {t("gear.lastMaintained", {
                      date: new Date(usage.gear.lastMaintenanceAtMs).toLocaleDateString(),
                    })}
                  </Text>
                ) : null}

                <View style={styles.actionRow}>
                  <Pressable
                    onPress={() => handleMarkMaintained(usage.gear.id)}
                    style={({ pressed }) => [
                      styles.actionBtn,
                      { borderColor: colors.primary, opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Text style={[styles.actionText, { color: colors.primary }]}>
                      {t("gear.markMaintained")}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityLabel={t("gear.delete")}
                    onPress={() => handleDelete(usage.gear.id)}
                    style={({ pressed }) => [
                      styles.actionBtn,
                      { borderColor: colors.error, opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Text style={[styles.actionText, { color: colors.error }]}>
                      {t("gear.delete")}
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}

        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          {t("gear.addGear")}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.fieldLabel, { color: colors.muted }]}>
            {t("gear.name")}
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                color: colors.foreground,
                borderColor: colors.border,
                backgroundColor: colors.background,
              },
            ]}
            value={nameInput}
            onChangeText={setNameInput}
            placeholder={t("gear.namePlaceholder")}
            placeholderTextColor={colors.muted}
          />

          <Text style={[styles.fieldLabel, { color: colors.muted }]}>
            {t("gear.type")}
          </Text>
          <View style={styles.chipRow}>
            {TYPE_OPTIONS.map((option) => {
              const selected = type === option;
              return (
                <Pressable
                  key={option}
                  onPress={() => setType(option)}
                  style={[
                    styles.chip,
                    {
                      borderColor: selected ? colors.primary : colors.border,
                      backgroundColor: selected ? `${colors.primary}22` : colors.background,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: selected ? colors.primary : colors.muted },
                    ]}
                  >
                    {t(TYPE_I18N_KEY[option])}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.fieldLabel, { color: colors.muted }]}>
            {t("gear.initialDistance")}
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                color: colors.foreground,
                borderColor: colors.border,
                backgroundColor: colors.background,
              },
            ]}
            value={initialDistanceInput}
            onChangeText={setInitialDistanceInput}
            keyboardType="numeric"
            placeholder={t("gear.initialDistancePlaceholder")}
            placeholderTextColor={colors.muted}
          />

          <Text style={[styles.fieldLabel, { color: colors.muted }]}>
            {t("gear.maintenanceInterval")}
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                color: colors.foreground,
                borderColor: colors.border,
                backgroundColor: colors.background,
              },
            ]}
            value={intervalInput}
            onChangeText={setIntervalInput}
            keyboardType="numeric"
            placeholder={t("gear.maintenanceIntervalPlaceholder")}
            placeholderTextColor={colors.muted}
          />

          <Pressable
            onPress={handleAdd}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Text style={[styles.primaryBtnText, { color: colors.onAccent }]}>
              {t("gear.create")}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { minWidth: 64 },
  backText: { fontSize: 15, fontWeight: "700" },
  headerTitle: { fontSize: 17, fontWeight: "800" },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 16 },
  sectionTitle: { fontSize: 20, fontWeight: "800", marginTop: 8, marginBottom: 10 },
  card: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 12 },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    gap: 8,
  },
  cardTitle: { fontSize: 16, fontWeight: "800", flex: 1 },
  cardType: { fontSize: 12, fontWeight: "700" },
  metricRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 3,
  },
  metricLabel: { fontSize: 13, fontWeight: "700" },
  metricValue: { fontSize: 14, fontWeight: "800" },
  progressTrack: { height: 8, borderRadius: 4, overflow: "hidden", marginTop: 6 },
  progressFill: { height: "100%", borderRadius: 4 },
  maintenanceStatus: { fontSize: 12, fontWeight: "700", marginTop: 6 },
  actionRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  actionBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: "center",
  },
  actionText: { fontSize: 13, fontWeight: "800" },
  empty: { fontSize: 14, lineHeight: 20, fontWeight: "500", paddingVertical: 8 },
  fieldLabel: { fontSize: 13, fontWeight: "700", marginTop: 10, marginBottom: 6 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  chipText: { fontSize: 13, fontWeight: "700" },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: "600",
  },
  primaryBtn: {
    marginTop: 14,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  primaryBtnText: { fontSize: 15, fontWeight: "800" },
});
