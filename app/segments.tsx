/**
 * 分段管理頁（R51）
 *
 * 讓使用者以「目前位置」標記分段的起點與終點，建立本機分段；騎乘結束後
 * `lib/ride-context.tsx` 會自動比對軌跡並寫入 `RideRecord.segmentAchievements`。
 *
 * **完全本機**：沒有伺服器、沒有公開排行榜、不與他人比較。
 * 依 `.clinerules` §4.1：計算都在 `lib/segments.ts` 的純函式，本頁只負責呈現。
 */
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import * as Location from "expo-location";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/use-colors";
import { useLanguage } from "@/lib/i18n/language-provider";
import { reportRecoverableIssue } from "@/lib/release-safe-log";
import {
  createRideSegment,
  loadRideSegments,
  saveRideSegments,
  SEGMENT_DEFAULT_RADIUS_M,
  SEGMENT_MAX_RADIUS_M,
  SEGMENT_MIN_RADIUS_M,
  segmentLengthM,
  type RideSegment,
} from "@/lib/segments";

function createLocalId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

interface DraftPoint {
  latitude: number;
  longitude: number;
}

export default function SegmentsScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const insets = useSafeAreaInsets();

  const [segments, setSegments] = useState<RideSegment[]>([]);
  const [nameInput, setNameInput] = useState("");
  const [startPoint, setStartPoint] = useState<DraftPoint | null>(null);
  const [endPoint, setEndPoint] = useState<DraftPoint | null>(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    let active = true;
    void loadRideSegments().then((loaded) => {
      if (active) setSegments(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback((next: RideSegment[]) => {
    setSegments(next);
    void saveRideSegments(next);
  }, []);

  const captureCurrentLocation = useCallback(
    async (target: "start" | "end") => {
      setLocating(true);
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (!permission.granted) {
          Alert.alert(t("segments.title"), t("segments.locationFailed"));
          return;
        }
        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });
        const point: DraftPoint = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        if (target === "start") setStartPoint(point);
        else setEndPoint(point);
      } catch (error) {
        reportRecoverableIssue("[Segments] 取得目前位置失敗", error);
        Alert.alert(t("segments.title"), t("segments.locationFailed"));
      } finally {
        setLocating(false);
      }
    },
    [t],
  );

  const handleCreate = useCallback(() => {
    if (!startPoint || !endPoint) {
      Alert.alert(t("segments.title"), t("segments.needBothPoints"));
      return;
    }
    const segment = createRideSegment({
      id: createLocalId(),
      name: nameInput,
      startLat: startPoint.latitude,
      startLon: startPoint.longitude,
      endLat: endPoint.latitude,
      endLon: endPoint.longitude,
      radiusM: SEGMENT_DEFAULT_RADIUS_M,
      createdAtMs: Date.now(),
    });
    if (!segment) {
      Alert.alert(t("segments.title"), t("segments.createFailed"));
      return;
    }
    persist([...segments, segment]);
    setNameInput("");
    setStartPoint(null);
    setEndPoint(null);
  }, [endPoint, nameInput, persist, segments, startPoint, t]);

  const handleDelete = useCallback(
    (segmentId: string) => {
      Alert.alert(t("segments.deleteConfirmTitle"), t("segments.deleteConfirmMessage"), [
        { text: t("segments.cancel"), style: "cancel" },
        {
          text: t("segments.delete"),
          style: "destructive",
          onPress: () => persist(segments.filter((entry) => entry.id !== segmentId)),
        },
      ]);
    },
    [persist, segments, t],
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
          {t("segments.title")}
        </Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          {t("segments.listTitle")}
        </Text>
        {segments.length === 0 ? (
          <Text style={[styles.empty, { color: colors.muted }]}>
            {t("segments.noSegments")}
          </Text>
        ) : (
          segments.map((segment) => (
            <View
              key={segment.id}
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.cardHeader}>
                <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                  {segment.name}
                </Text>
                <Pressable
                  accessibilityLabel={t("segments.delete")}
                  onPress={() => handleDelete(segment.id)}
                  style={({ pressed }) => [styles.deleteBtn, pressed && { opacity: 0.6 }]}
                >
                  <Text style={[styles.deleteText, { color: colors.error }]}>
                    {t("segments.delete")}
                  </Text>
                </Pressable>
              </View>
              <View style={styles.metricRow}>
                <Text style={[styles.metricLabel, { color: colors.muted }]}>
                  {t("segments.length")}
                </Text>
                <Text style={[styles.metricValue, { color: colors.foreground }]}>
                  {t("segments.lengthValue", {
                    km: (segmentLengthM(segment) / 1_000).toFixed(2),
                  })}
                </Text>
              </View>
              <View style={styles.metricRow}>
                <Text style={[styles.metricLabel, { color: colors.muted }]}>
                  {t("segments.radius")}
                </Text>
                <Text style={[styles.metricValue, { color: colors.foreground }]}>
                  {t("segments.radiusValue", { m: segment.radiusM })}
                </Text>
              </View>
            </View>
          ))
        )}

        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          {t("segments.addSegment")}
        </Text>
        <Text style={[styles.sectionHint, { color: colors.muted }]}>
          {t("segments.addHint", {
            min: SEGMENT_MIN_RADIUS_M,
            max: SEGMENT_MAX_RADIUS_M,
          })}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.fieldLabel, { color: colors.muted }]}>
            {t("segments.name")}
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
            placeholder={t("segments.namePlaceholder")}
            placeholderTextColor={colors.muted}
          />

          <View style={styles.metricRow}>
            <Text style={[styles.metricLabel, { color: colors.muted }]}>
              {t("segments.startPoint")}
            </Text>
            <Text style={[styles.metricValue, { color: colors.foreground }]}>
              {startPoint
                ? `${startPoint.latitude.toFixed(5)}, ${startPoint.longitude.toFixed(5)}`
                : t("segments.notSet")}
            </Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={[styles.metricLabel, { color: colors.muted }]}>
              {t("segments.endPoint")}
            </Text>
            <Text style={[styles.metricValue, { color: colors.foreground }]}>
              {endPoint
                ? `${endPoint.latitude.toFixed(5)}, ${endPoint.longitude.toFixed(5)}`
                : t("segments.notSet")}
            </Text>
          </View>

          <Pressable
            onPress={() => void captureCurrentLocation("start")}
            disabled={locating}
            style={({ pressed }) => [
              styles.secondaryBtn,
              {
                borderColor: colors.primary,
                opacity: locating ? 0.5 : pressed ? 0.7 : 1,
              },
            ]}
          >
            {locating ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
                {t("segments.setStart")}
              </Text>
            )}
          </Pressable>
          <Pressable
            onPress={() => void captureCurrentLocation("end")}
            disabled={locating}
            style={({ pressed }) => [
              styles.secondaryBtn,
              {
                borderColor: colors.primary,
                opacity: locating ? 0.5 : pressed ? 0.7 : 1,
              },
            ]}
          >
            <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
              {t("segments.setEnd")}
            </Text>
          </Pressable>
          <Pressable
            onPress={handleCreate}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Text style={[styles.primaryBtnText, { color: colors.onAccent }]}>
              {t("segments.create")}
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
  sectionHint: { fontSize: 13, lineHeight: 19, fontWeight: "500", marginBottom: 10 },
  card: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 12 },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    gap: 8,
  },
  cardTitle: { fontSize: 16, fontWeight: "800", flex: 1 },
  deleteBtn: { paddingHorizontal: 6, paddingVertical: 2 },
  deleteText: { fontSize: 13, fontWeight: "700" },
  metricRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
    gap: 8,
  },
  metricLabel: { fontSize: 13, fontWeight: "700" },
  metricValue: { fontSize: 14, fontWeight: "800" },
  empty: { fontSize: 14, lineHeight: 20, fontWeight: "500", paddingVertical: 8 },
  fieldLabel: { fontSize: 13, fontWeight: "700", marginTop: 4, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 8,
  },
  primaryBtn: {
    marginTop: 12,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  primaryBtnText: { fontSize: 15, fontWeight: "800" },
  secondaryBtn: {
    marginTop: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  secondaryBtnText: { fontSize: 15, fontWeight: "800" },
});
