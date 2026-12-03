/**
 * ETA 配速表編輯頁（本輪新增）
 *
 * 事前手動排定每個休息點的目標到達時間 → 騎乘中由 `EtaPacingBanner`
 * 比較目標與預測 → 提示超前／落後 → 由使用者決定是否啟動滾動修正。
 *
 * 依 `.clinerules` §4.1：所有計算都在 `lib/eta-pacing.ts` 的純函式，本頁只負責呈現。
 * 完全本機：計畫存於 AsyncStorage，不上傳任何伺服器。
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
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/use-colors";
import {
  computeSegmentTargets,
  createEtaRestStop,
  formatEtaClock,
  parseClockToMin,
  undoLastEtaCorrection,
  validateEtaPlanSequence,
  ETA_MAX_STOPS,
  type EtaCorrectionMode,
  type EtaPlan,
  type EtaRestStop,
} from "@/lib/eta-pacing";
import {
  createEtaPlanDraft,
  deleteEtaPlan,
  loadActiveEtaPlanId,
  loadEtaPlans,
  saveActiveEtaPlanId,
  saveEtaPlans,
  upsertEtaPlan,
} from "@/lib/eta-pacing-store";

function createLocalId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const CORRECTION_MODES: readonly EtaCorrectionMode[] = [
  "off",
  "predictOnly",
  "suggest",
  "auto",
  "hybrid",
];

export default function EtaPlanScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ planId?: string }>();

  const [plans, setPlans] = useState<EtaPlan[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editing, setEditing] = useState<EtaPlan | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all([loadEtaPlans(), loadActiveEtaPlanId()]).then(
      ([loadedPlans, loadedActiveId]) => {
        if (!active) return;
        setPlans(loadedPlans);
        setActiveId(loadedActiveId);
        setLoaded(true);
        if (typeof params.planId === "string" && params.planId) {
          const found = loadedPlans.find((plan) => plan.id === params.planId);
          if (found) setEditing(found);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [params.planId]);

  const persistPlans = useCallback((next: EtaPlan[]) => {
    setPlans(next);
    void saveEtaPlans(next);
  }, []);

  const persistEditing = useCallback(
    (next: EtaPlan) => {
      setEditing(next);
      persistPlans(upsertEtaPlan(plans, next));
      if (activeId === next.id) void saveActiveEtaPlanId(next.id);
    },
    [activeId, plans, persistPlans],
  );

  const handleCreatePlan = useCallback(() => {
    const draft = createEtaPlanDraft(t("eta.defaultPlanName"));
    if (!draft) return;
    persistPlans(upsertEtaPlan(plans, draft));
    setEditing(draft);
  }, [plans, persistPlans, t]);

  const handleDeletePlan = useCallback(
    (id: string) => {
      Alert.alert(t("eta.title"), t("eta.deleteConfirm"), [
        { text: t("eta.cancel"), style: "cancel" },
        {
          text: t("eta.delete"),
          style: "destructive",
          onPress: () => {
            persistPlans(deleteEtaPlan(plans, id));
            if (activeId === id) {
              setActiveId(null);
              void saveActiveEtaPlanId(null);
            }
            if (editing?.id === id) setEditing(null);
          },
        },
      ]);
    },
    [activeId, editing, plans, persistPlans, t],
  );

  const handleToggleActive = useCallback(
    (id: string) => {
      const next = activeId === id ? null : id;
      setActiveId(next);
      void saveActiveEtaPlanId(next);
    },
    [activeId],
  );

  const updateStop = useCallback(
    (stopId: string, patch: Partial<EtaRestStop>) => {
      if (!editing) return;
      const stops = editing.stops.map((stop) =>
        stop.id === stopId ? { ...stop, ...patch } : stop,
      );
      persistEditing({ ...editing, stops, updatedAtMs: Date.now() });
    },
    [editing, persistEditing],
  );

  const handleAddStop = useCallback(() => {
    if (!editing) return;
    if (editing.stops.length >= ETA_MAX_STOPS) {
      Alert.alert(t("eta.title"), t("eta.maxStopsReached"));
      return;
    }
    const last = editing.stops[editing.stops.length - 1];
    const stop = createEtaRestStop({
      id: createLocalId(),
      name: "",
      cumulativeDistanceM: last ? last.cumulativeDistanceM + 10_000 : 10_000,
      dwellMin: 15,
    });
    if (!stop) return;
    persistEditing({
      ...editing,
      stops: [...editing.stops, stop],
      updatedAtMs: Date.now(),
    });
  }, [editing, persistEditing, t]);

  const handleRemoveStop = useCallback(
    (stopId: string) => {
      if (!editing) return;
      persistEditing({
        ...editing,
        stops: editing.stops.filter((stop) => stop.id !== stopId),
        updatedAtMs: Date.now(),
      });
    },
    [editing, persistEditing],
  );

  const sequenceIssues = useMemo(
    () => (editing ? validateEtaPlanSequence(editing) : []),
    [editing],
  );
  const segments = useMemo(
    () => (editing ? computeSegmentTargets(editing) : []),
    [editing],
  );

  if (!loaded) {
    return <View style={[styles.container, { backgroundColor: colors.background }]} />;
  }

  // ─── 計畫清單 ─────────────────────────────────────────────────────────────
  if (!editing) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Text style={[styles.backText, { color: colors.accent }]}>
              {t("eta.back")}
            </Text>
          </Pressable>
          <Text style={[styles.title, { color: colors.foreground }]}>
            {t("eta.title")}
          </Text>
          <Pressable onPress={handleCreatePlan} hitSlop={8}>
            <Text style={[styles.backText, { color: colors.accent }]}>
              {t("eta.newPlan")}
            </Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.listContent}>
          {plans.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.muted }]}>
              {t("eta.empty")}
            </Text>
          ) : (
            plans.map((plan) => (
              <View
                key={plan.id}
                style={[styles.card, { backgroundColor: colors.surface }]}
              >
                <Pressable style={styles.cardMain} onPress={() => setEditing(plan)}>
                  <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                    {plan.name}
                  </Text>
                  <Text style={[styles.cardMeta, { color: colors.muted }]}>
                    {t("eta.planMeta", {
                      stops: plan.stops.length,
                      start: formatEtaClock(plan.startTimeMin),
                    })}
                  </Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.activeBadge,
                    {
                      backgroundColor: activeId === plan.id ? colors.accent : colors.background,
                    },
                  ]}
                  onPress={() => handleToggleActive(plan.id)}
                >
                  <Text
                    style={[
                      styles.activeBadgeText,
                      { color: activeId === plan.id ? "#fff" : colors.muted },
                    ]}
                  >
                    {activeId === plan.id ? t("eta.active") : t("eta.setActive")}
                  </Text>
                </Pressable>
                <Pressable onPress={() => handleDeletePlan(plan.id)} hitSlop={8}>
                  <Text style={[styles.deleteText, { color: "#FF3B30" }]}>
                    {t("eta.delete")}
                  </Text>
                </Pressable>
              </View>
            ))
          )}
        </ScrollView>
      </View>
    );
  }

  // ─── 計畫編輯器 ───────────────────────────────────────────────────────────
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => setEditing(null)} hitSlop={8}>
          <Text style={[styles.backText, { color: colors.accent }]}>{t("eta.back")}</Text>
        </Pressable>
        <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
          {editing.name}
        </Text>
        <Pressable
          onPress={() => {
            const restored = undoLastEtaCorrection(editing, Date.now());
            persistEditing(restored);
          }}
          hitSlop={8}
        >
          <Text
            style={[
              styles.backText,
              {
                color: editing.corrections.length > 0 ? colors.accent : colors.muted,
              },
            ]}
          >
            {t("eta.undo")}
          </Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.listContent}>
        <Text style={[styles.sectionLabel, { color: colors.muted }]}>
          {t("eta.planNameLabel")}
        </Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.surface, color: colors.foreground }]}
          value={editing.name}
          onChangeText={(text) =>
            persistEditing({ ...editing, name: text, updatedAtMs: Date.now() })
          }
          placeholder={t("eta.defaultPlanName")}
          placeholderTextColor={colors.muted}
        />
        <Text style={[styles.sectionLabel, { color: colors.muted }]}>
          {t("eta.startTimeLabel")}
        </Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.surface, color: colors.foreground }]}
          value={formatEtaClock(editing.startTimeMin)}
          onChangeText={(text) => {
            const parsed = parseClockToMin(text);
            if (parsed !== null) {
              persistEditing({ ...editing, startTimeMin: parsed, updatedAtMs: Date.now() });
            }
          }}
          placeholder="HH:mm"
          placeholderTextColor={colors.muted}
          keyboardType="numbers-and-punctuation"
        />
        <Text style={[styles.sectionLabel, { color: colors.muted }]}>
          {t("eta.correctionModeLabel")}
        </Text>
        <View style={styles.modeGrid}>
          {CORRECTION_MODES.map((mode) => (
            <Pressable
              key={mode}
              style={[
                styles.modeChip,
                {
                  backgroundColor: editing.correctionMode === mode ? colors.accent : colors.surface,
                },
              ]}
              onPress={() =>
                persistEditing({
                  ...editing,
                  correctionMode: mode,
                  updatedAtMs: Date.now(),
                })
              }
            >
              <Text
                style={[
                  styles.modeChipText,
                  {
                    color: editing.correctionMode === mode ? "#fff" : colors.foreground,
                  },
                ]}
              >
                {t(`eta.mode_${mode}`)}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.hint, { color: colors.muted }]}>
          {t(`eta.modeHint_${editing.correctionMode}`)}
        </Text>
        <View style={styles.thresholdRow}>
          <View style={styles.thresholdItem}>
            <Text style={[styles.thresholdLabel, { color: colors.muted }]}>
              {t("eta.alertThreshold")}
            </Text>
            <TextInput
              style={[
                styles.input,
                styles.thresholdInput,
                { backgroundColor: colors.surface, color: colors.foreground },
              ]}
              value={String(editing.alertThresholdMin)}
              onChangeText={(text) => {
                const value = Number(text);
                if (Number.isFinite(value) && value >= 1 && value <= 60) {
                  persistEditing({
                    ...editing,
                    alertThresholdMin: Math.round(value),
                    updatedAtMs: Date.now(),
                  });
                }
              }}
              keyboardType="number-pad"
            />
          </View>
          <View style={styles.thresholdItem}>
            <Text style={[styles.thresholdLabel, { color: colors.muted }]}>
              {t("eta.correctionThreshold")}
            </Text>
            <TextInput
              style={[
                styles.input,
                styles.thresholdInput,
                { backgroundColor: colors.surface, color: colors.foreground },
              ]}
              value={String(editing.correctionThresholdMin)}
              onChangeText={(text) => {
                const value = Number(text);
                if (Number.isFinite(value) && value >= 1 && value <= 120) {
                  persistEditing({
                    ...editing,
                    correctionThresholdMin: Math.round(value),
                    updatedAtMs: Date.now(),
                  });
                }
              }}
              keyboardType="number-pad"
            />
          </View>
          <View style={styles.thresholdItem}>
            <Text style={[styles.thresholdLabel, { color: colors.muted }]}>
              {t("eta.capabilitySpeed")}
            </Text>
            <TextInput
              style={[
                styles.input,
                styles.thresholdInput,
                { backgroundColor: colors.surface, color: colors.foreground },
              ]}
              value={String(editing.capabilitySpeedKmh)}
              onChangeText={(text) => {
                const value = Number(text);
                if (Number.isFinite(value) && value >= 0 && value <= 60) {
                  persistEditing({
                    ...editing,
                    capabilitySpeedKmh: value,
                    updatedAtMs: Date.now(),
                  });
                }
              }}
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        <Text style={[styles.sectionLabel, { color: colors.muted }]}>
          {t("eta.stopsLabel")}
        </Text>
        {sequenceIssues.length > 0 ? (
          <View style={[styles.warningBox, { backgroundColor: colors.surface }]}>
            {sequenceIssues.map((issue) => (
              <Text
                key={`${issue.stopId}-${issue.kind}`}
                style={[styles.warningText, { color: "#FF9500" }]}
              >
                {issue.kind === "timeOrder"
                  ? t("eta.timeOrderIssue", { stop: issue.stopName || t("eta.stopFallbackName") })
                  : t("eta.distanceOrderIssue", { stop: issue.stopName || t("eta.stopFallbackName") })}
              </Text>
            ))}
          </View>
        ) : null}
        {editing.stops.map((stop, index) => {
          const segment = segments[index - 1];
          return (
            <View key={stop.id} style={[styles.stopCard, { backgroundColor: colors.surface }]}>
              <View style={styles.stopHeader}>
                <Text style={[styles.stopIndex, { color: colors.muted }]}>
                  {t("eta.stopIndex", { index: index + 1 })}
                </Text>
                <Pressable
                  onPress={() => updateStop(stop.id, { locked: !stop.locked })}
                  hitSlop={8}
                >
                  <Text
                    style={[styles.lockText, { color: stop.locked ? colors.accent : colors.muted }]}
                  >
                    {stop.locked ? t("eta.locked") : t("eta.unlocked")}
                  </Text>
                </Pressable>
                <Pressable onPress={() => handleRemoveStop(stop.id)} hitSlop={8}>
                  <Text style={[styles.deleteText, { color: "#FF3B30" }]}>
                    {t("eta.delete")}
                  </Text>
                </Pressable>
              </View>
              <TextInput
                style={[styles.input, { backgroundColor: colors.background, color: colors.foreground }]}
                value={stop.name}
                onChangeText={(text) => updateStop(stop.id, { name: text })}
                placeholder={t("eta.stopNamePlaceholder", { index: index + 1 })}
                placeholderTextColor={colors.muted}
              />
              <View style={styles.stopRow}>
                <View style={styles.stopField}>
                  <Text style={[styles.thresholdLabel, { color: colors.muted }]}>
                    {t("eta.stopDistance")}
                  </Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.background, color: colors.foreground }]}
                    value={String(Math.round(stop.cumulativeDistanceM / 100) / 10)}
                    onChangeText={(text) => {
                      const km = Number(text);
                      if (Number.isFinite(km) && km >= 0) {
                        updateStop(stop.id, { cumulativeDistanceM: Math.round(km * 1_000) });
                      }
                    }}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={styles.stopField}>
                  <Text style={[styles.thresholdLabel, { color: colors.muted }]}>
                    {t("eta.stopTargetTime")}
                  </Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.background, color: colors.foreground }]}
                    value={stop.targetArrivalMin !== null ? formatEtaClock(stop.targetArrivalMin) : ""}
                    onChangeText={(text) => {
                      const parsed = parseClockToMin(text);
                      updateStop(stop.id, { targetArrivalMin: parsed });
                    }}
                    placeholder="HH:mm"
                    placeholderTextColor={colors.muted}
                    keyboardType="numbers-and-punctuation"
                  />
                </View>
                <View style={styles.stopField}>
                  <Text style={[styles.thresholdLabel, { color: colors.muted }]}>
                    {t("eta.stopDwell")}
                  </Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.background, color: colors.foreground }]}
                    value={String(stop.dwellMin)}
                    onChangeText={(text) => {
                      const value = Number(text);
                      if (Number.isFinite(value) && value >= 0 && value <= 240) {
                        updateStop(stop.id, { dwellMin: Math.round(value) });
                      }
                    }}
                    keyboardType="number-pad"
                  />
                </View>
              </View>
              <TextInput
                style={[styles.input, { backgroundColor: colors.background, color: colors.foreground }]}
                value={stop.note}
                onChangeText={(text) => updateStop(stop.id, { note: text })}
                placeholder={t("eta.stopNotePlaceholder")}
                placeholderTextColor={colors.muted}
              />
              {segment && !segment.feasible ? (
                <Text style={[styles.warningText, { color: "#FF9500" }]}>
                  {t("eta.infeasibleSegment", { speed: segment.requiredSpeedLabel })}
                </Text>
              ) : null}
            </View>
          );
        })}
        <Pressable
          style={[styles.addStopButton, { backgroundColor: colors.surface }]}
          onPress={handleAddStop}
        >
          <Text style={[styles.addStopText, { color: colors.accent }]}>
            {t("eta.addStop")}
          </Text>
        </Pressable>
        {editing.corrections.length > 0 ? (
          <>
            <Text style={[styles.sectionLabel, { color: colors.muted }]}>
              {t("eta.correctionHistoryLabel")}
            </Text>
            {editing.corrections.slice(0, 10).map((record) => (
              <View key={record.id} style={[styles.historyRow, { backgroundColor: colors.surface }]}>
                <Text
                  style={[styles.historyText, { color: colors.foreground }]}
                  numberOfLines={2}
                >
                  {t("eta.correctionHistoryItem", {
                    stop: record.stopName || t("eta.stopFallbackName"),
                    from: formatEtaClock(record.oldTargetMin),
                    to: formatEtaClock(record.newTargetMin),
                  })}
                </Text>
              </View>
            ))}
          </>
        ) : null}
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
    paddingBottom: 8,
    gap: 8,
  },
  backText: { fontSize: 15, fontWeight: "700" },
  title: { fontSize: 17, fontWeight: "800", flexShrink: 1 },
  listContent: { paddingHorizontal: 16, paddingBottom: 40, gap: 8 },
  emptyText: { textAlign: "center", marginTop: 48, fontSize: 14 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  cardMain: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: "800" },
  cardMeta: { fontSize: 12, marginTop: 2 },
  activeBadge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  activeBadgeText: { fontSize: 11, fontWeight: "800" },
  deleteText: { fontSize: 12, fontWeight: "700" },
  sectionLabel: { fontSize: 12, fontWeight: "700", marginTop: 8 },
  input: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
  },
  hint: { fontSize: 12, lineHeight: 17 },
  modeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  modeChip: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  modeChipText: { fontSize: 12, fontWeight: "700" },
  thresholdRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  thresholdItem: { flex: 1 },
  thresholdLabel: { fontSize: 11, marginBottom: 4 },
  thresholdInput: { textAlign: "center" },
  warningBox: { borderRadius: 8, padding: 10, gap: 4 },
  warningText: { fontSize: 12, fontWeight: "700", lineHeight: 17 },
  stopCard: { borderRadius: 12, padding: 12, gap: 8 },
  stopHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  stopIndex: { fontSize: 12, fontWeight: "800", flex: 1 },
  lockText: { fontSize: 12, fontWeight: "700" },
  stopRow: { flexDirection: "row", gap: 8 },
  stopField: { flex: 1 },
  addStopButton: {
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 4,
  },
  addStopText: { fontSize: 14, fontWeight: "800" },
  historyRow: { borderRadius: 8, padding: 10 },
  historyText: { fontSize: 12, lineHeight: 17 },
});
