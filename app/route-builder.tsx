/**
 * 路線建立頁（R50）
 *
 * 讓使用者以「地址搜尋」或「目前位置」加入 2–10 個途經點，再以
 * `fetchBikeRouteViaWaypoints` 一次規劃多點自行車路線（Brouter 原生支援
 * `lonlats` 多點，不需逐段串接），最後可儲存為本機路線並前往導航頁。
 *
 * 依 `.clinerules` §4.1「畫面與邏輯分離」：途經點管理與 GPX 轉換都在
 * `lib/route-builder.ts` 的純函式，路由在 `lib/route-service.ts`，本頁只負責呈現。
 */
import React, { useCallback, useMemo, useState } from "react";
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
import { useGpx } from "@/lib/gpx-context";
import { reportRecoverableIssue } from "@/lib/release-safe-log";
import { formatRouteDistance, formatRouteDuration, fetchBikeRouteViaWaypoints, type RouteResult } from "@/lib/route-service";
import {
  appendRouteWaypoint,
  buildGpxRouteFromResult,
  canAddRouteWaypoint,
  canBuildRoute,
  createRouteWaypoint,
  formatWaypointIndex,
  moveRouteWaypoint,
  removeRouteWaypoint,
  ROUTE_BUILDER_MAX_WAYPOINTS,
  toRouteCoordinates,
  totalWaypointDistanceM,
  type RouteWaypoint,
} from "@/lib/route-builder";

function createLocalId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function RouteBuilderScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const insets = useSafeAreaInsets();
  const { setSharedRoute } = useGpx();

  const [waypoints, setWaypoints] = useState<RouteWaypoint[]>([]);
  const [addressInput, setAddressInput] = useState("");
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [building, setBuilding] = useState(false);
  const [result, setResult] = useState<RouteResult | null>(null);

  const straightLineM = useMemo(() => totalWaypointDistanceM(waypoints), [waypoints]);
  const ready = canBuildRoute(waypoints);
  const canAdd = canAddRouteWaypoint(waypoints);

  const addWaypoint = useCallback(
    (latitude: number, longitude: number) => {
      const waypoint = createRouteWaypoint({
        id: createLocalId(),
        latitude,
        longitude,
      });
      setWaypoints((current) => appendRouteWaypoint(current, waypoint));
      setResult(null);
    },
    [],
  );

  const handleSearch = useCallback(async () => {
    const query = addressInput.trim();
    if (!query) return;
    setSearching(true);
    try {
      const matches = await Location.geocodeAsync(query);
      const first = matches[0];
      if (!first) {
        Alert.alert(t("routeBuilder.title"), t("routeBuilder.searchFailed"));
        return;
      }
      addWaypoint(first.latitude, first.longitude);
      setAddressInput("");
    } catch (error) {
      reportRecoverableIssue("[RouteBuilder] 地址搜尋失敗", error);
      Alert.alert(t("routeBuilder.title"), t("routeBuilder.searchFailed"));
    } finally {
      setSearching(false);
    }
  }, [addWaypoint, addressInput, t]);

  const handleUseCurrentLocation = useCallback(async () => {
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(t("routeBuilder.title"), t("routeBuilder.locationFailed"));
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      addWaypoint(position.coords.latitude, position.coords.longitude);
    } catch (error) {
      reportRecoverableIssue("[RouteBuilder] 取得目前位置失敗", error);
      Alert.alert(t("routeBuilder.title"), t("routeBuilder.locationFailed"));
    } finally {
      setLocating(false);
    }
  }, [addWaypoint, t]);

  const handleBuild = useCallback(async () => {
    if (!ready) return;
    setBuilding(true);
    try {
      const route = await fetchBikeRouteViaWaypoints(toRouteCoordinates(waypoints));
      if (!route) {
        Alert.alert(t("routeBuilder.title"), t("routeBuilder.buildFailed"));
        return;
      }
      setResult(route);
    } catch (error) {
      reportRecoverableIssue("[RouteBuilder] 建立路線失敗", error);
      Alert.alert(t("routeBuilder.title"), t("routeBuilder.buildFailed"));
    } finally {
      setBuilding(false);
    }
  }, [ready, t, waypoints]);

  const handleSaveAndNavigate = useCallback(() => {
    if (!result) return;
    const name = t("routeBuilder.generatedName", { count: waypoints.length });
    setSharedRoute(buildGpxRouteFromResult(name, result));
    router.push("/map");
  }, [result, setSharedRoute, t, waypoints.length]);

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
          {t("routeBuilder.title")}
        </Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          {t("routeBuilder.waypoints")}
        </Text>
        <Text style={[styles.sectionHint, { color: colors.muted }]}>
          {t("routeBuilder.maxWaypoints", { count: ROUTE_BUILDER_MAX_WAYPOINTS })}
        </Text>

        {waypoints.length === 0 ? (
          <Text style={[styles.empty, { color: colors.muted }]}>
            {t("routeBuilder.noWaypoints")}
          </Text>
        ) : (
          waypoints.map((waypoint, index) => (
            <View
              key={waypoint.id}
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.cardHeader}>
                <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                  {t("routeBuilder.waypointLabel", {
                    index: formatWaypointIndex(index),
                  })}
                </Text>
                <Text style={[styles.cardCoords, { color: colors.muted }]}>
                  {waypoint.latitude.toFixed(5)}, {waypoint.longitude.toFixed(5)}
                </Text>
              </View>
              <View style={styles.actionRow}>
                <Pressable
                  accessibilityLabel={t("routeBuilder.moveUp")}
                  onPress={() =>
                    setWaypoints((current) => moveRouteWaypoint(current, waypoint.id, -1))
                  }
                  style={({ pressed }) => [
                    styles.actionBtn,
                    { borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Text style={[styles.actionText, { color: colors.foreground }]}>
                    {t("routeBuilder.moveUp")}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityLabel={t("routeBuilder.moveDown")}
                  onPress={() =>
                    setWaypoints((current) => moveRouteWaypoint(current, waypoint.id, 1))
                  }
                  style={({ pressed }) => [
                    styles.actionBtn,
                    { borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Text style={[styles.actionText, { color: colors.foreground }]}>
                    {t("routeBuilder.moveDown")}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityLabel={t("routeBuilder.remove")}
                  onPress={() => {
                    setWaypoints((current) => removeRouteWaypoint(current, waypoint.id));
                    setResult(null);
                  }}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    { borderColor: colors.error, opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Text style={[styles.actionText, { color: colors.error }]}>
                    {t("routeBuilder.remove")}
                  </Text>
                </Pressable>
              </View>
            </View>
          ))
        )}

        {waypoints.length > 1 && (
          <Text style={[styles.straightLine, { color: colors.muted }]}>
            {t("routeBuilder.straightLine", {
              distance: formatRouteDistance(straightLineM),
            })}
          </Text>
        )}

        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          {t("routeBuilder.addByAddress")}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <TextInput
            style={[
              styles.input,
              {
                color: colors.foreground,
                borderColor: colors.border,
                backgroundColor: colors.background,
              },
            ]}
            value={addressInput}
            onChangeText={setAddressInput}
            placeholder={t("routeBuilder.addressPlaceholder")}
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            onSubmitEditing={() => void handleSearch()}
          />
          <Pressable
            onPress={() => void handleSearch()}
            disabled={searching || !canAdd}
            style={({ pressed }) => [
              styles.primaryBtn,
              {
                backgroundColor: colors.primary,
                opacity: searching || !canAdd ? 0.5 : pressed ? 0.8 : 1,
              },
            ]}
          >
            {searching ? (
              <ActivityIndicator color={colors.onAccent} />
            ) : (
              <Text style={[styles.primaryBtnText, { color: colors.onAccent }]}>
                {t("routeBuilder.search")}
              </Text>
            )}
          </Pressable>
          <Pressable
            onPress={() => void handleUseCurrentLocation()}
            disabled={locating || !canAdd}
            style={({ pressed }) => [
              styles.secondaryBtn,
              {
                borderColor: colors.primary,
                opacity: locating || !canAdd ? 0.5 : pressed ? 0.7 : 1,
              },
            ]}
          >
            {locating ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
                {t("routeBuilder.useCurrentLocation")}
              </Text>
            )}
          </Pressable>
        </View>

        <Pressable
          onPress={() => void handleBuild()}
          disabled={!ready || building}
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              backgroundColor: colors.primary,
              opacity: !ready || building ? 0.5 : pressed ? 0.8 : 1,
            },
          ]}
        >
          {building ? (
            <ActivityIndicator color={colors.onAccent} />
          ) : (
            <Text style={[styles.primaryBtnText, { color: colors.onAccent }]}>
              {t("routeBuilder.build")}
            </Text>
          )}
        </Pressable>
        {!ready && (
          <Text style={[styles.sectionHint, { color: colors.muted }]}>
            {t("routeBuilder.needTwoWaypoints")}
          </Text>
        )}

        {result && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              {t("routeBuilder.result")}
            </Text>
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.metricRow}>
                <Text style={[styles.metricLabel, { color: colors.muted }]}>
                  {t("routeBuilder.distance")}
                </Text>
                <Text style={[styles.metricValue, { color: colors.foreground }]}>
                  {formatRouteDistance(result.distanceM)}
                </Text>
              </View>
              <View style={styles.metricRow}>
                <Text style={[styles.metricLabel, { color: colors.muted }]}>
                  {t("routeBuilder.duration")}
                </Text>
                <Text style={[styles.metricValue, { color: colors.foreground }]}>
                  {formatRouteDuration(result.durationSec)}
                </Text>
              </View>
              <View style={styles.metricRow}>
                <Text style={[styles.metricLabel, { color: colors.muted }]}>
                  {t("routeBuilder.turns")}
                </Text>
                <Text style={[styles.metricValue, { color: colors.foreground }]}>
                  {result.steps.length}
                </Text>
              </View>
              <Pressable
                onPress={handleSaveAndNavigate}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <Text style={[styles.primaryBtnText, { color: colors.onAccent }]}>
                  {t("routeBuilder.saveAndNavigate")}
                </Text>
              </Pressable>
            </View>
          </>
        )}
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
  cardTitle: { fontSize: 15, fontWeight: "800" },
  cardCoords: { fontSize: 12, fontWeight: "600" },
  actionRow: { flexDirection: "row", gap: 8 },
  actionBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: "center",
  },
  actionText: { fontSize: 13, fontWeight: "800" },
  straightLine: { fontSize: 13, fontWeight: "600", marginBottom: 12 },
  empty: { fontSize: 14, lineHeight: 20, fontWeight: "500", paddingVertical: 8 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: "600",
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
  metricRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  metricLabel: { fontSize: 13, fontWeight: "700" },
  metricValue: { fontSize: 15, fontWeight: "800" },
});
