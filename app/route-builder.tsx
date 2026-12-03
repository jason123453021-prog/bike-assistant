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
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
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
import { ClimbProPreview } from "@/components/climb-pro-preview";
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
import {
  createSavedRoute,
  deleteSavedRoute,
  findSavedRouteByName,
  loadSavedRoutes,
  saveSavedRoutes,
  SAVED_ROUTE_NAME_MAX_LENGTH,
  upsertSavedRoute,
  type SavedRoute,
} from "@/lib/saved-routes";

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
  // R63：路線命名與本機儲存
  const [routeName, setRouteName] = useState("");
  const [savedRoutes, setSavedRoutes] = useState<SavedRoute[]>([]);
  const [savingRoute, setSavingRoute] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const routes = await loadSavedRoutes();
      if (!cancelled) setSavedRoutes(routes);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const straightLineM = useMemo(() => totalWaypointDistanceM(waypoints), [waypoints]);
  const ready = canBuildRoute(waypoints);
  const canAdd = canAddRouteWaypoint(waypoints);

  const addWaypoint = useCallback(
    (latitude: number, longitude: number, label: string) => {
      const waypoint = createRouteWaypoint({
        id: createLocalId(),
        latitude,
        longitude,
        label,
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
      // R63：以使用者輸入的地址／地標作為途經點名稱，取代「第 N 點」。
      addWaypoint(first.latitude, first.longitude, query);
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
      addWaypoint(
        position.coords.latitude,
        position.coords.longitude,
        t("routeBuilder.currentLocationLabel"),
      );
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

  /** R63：路線名稱（使用者輸入優先，否則用預設名稱）。 */
  const resolveRouteName = useCallback(
    () =>
      routeName.trim() ||
      t("routeBuilder.generatedName", { count: waypoints.length }),
    [routeName, t, waypoints.length],
  );

  const handleSaveAndNavigate = useCallback(() => {
    if (!result) return;
    setSharedRoute(buildGpxRouteFromResult(resolveRouteName(), result));
    router.push("/map");
  }, [resolveRouteName, result, setSharedRoute]);

  /** R63：把目前規劃結果命名並儲存到本機（同名視為更新）。 */
  const handleSaveRoute = useCallback(async () => {
    if (!result) return;
    const name = resolveRouteName();
    const existing = findSavedRouteByName(savedRoutes, name);
    const saved = createSavedRoute({
      id: existing?.id ?? createLocalId(),
      name,
      waypoints,
      distanceM: result.distanceM,
      durationSec: result.durationSec,
      gpx: buildGpxRouteFromResult(name, result),
    });
    if (!saved) {
      Alert.alert(t("routeBuilder.title"), t("routeBuilder.saveFailed"));
      return;
    }
    setSavingRoute(true);
    try {
      const next = upsertSavedRoute(savedRoutes, saved);
      setSavedRoutes(next);
      await saveSavedRoutes(next);
      setRouteName(name);
      Alert.alert(
        t("routeBuilder.title"),
        t("routeBuilder.saveSuccess", { name }),
      );
    } finally {
      setSavingRoute(false);
    }
  }, [resolveRouteName, result, savedRoutes, t, waypoints]);

  /** R63：載入已儲存路線的途經點與名稱，供編輯後重新建立。 */
  const handleLoadSavedRoute = useCallback((route: SavedRoute) => {
    setWaypoints(route.waypoints);
    setRouteName(route.name);
    setResult(null);
  }, []);

  /** R63：直接用已儲存的路線幾何前往導航（不需重新連線規劃）。 */
  const handleNavigateSavedRoute = useCallback(
    (route: SavedRoute) => {
      setSharedRoute(route.gpx);
      router.push("/map");
    },
    [setSharedRoute],
  );

  /** R63：刪除已儲存路線。 */
  const handleDeleteSavedRoute = useCallback(
    async (id: string) => {
      const next = deleteSavedRoute(savedRoutes, id);
      setSavedRoutes(next);
      await saveSavedRoutes(next);
    },
    [savedRoutes],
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
          {t("routeBuilder.title")}
        </Text>
        <View style={styles.backBtn} />
      </View>

      {/* R91：鍵盤避讓（與 navigate.tsx 同慣例）——地址／路線名稱輸入時
          內容不被輸入法遮蓋；鍵盤開啟時按鈕第一下直接生效。 */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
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
                <Text
                  style={[styles.cardTitle, { color: colors.foreground }]}
                  numberOfLines={2}
                >
                  {waypoint.label ||
                    t("routeBuilder.waypointLabel", {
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
{/* ClimbPro 爬坡預覽 */}
              {result.elevations && result.elevations.length > 0 && (
                <View style={{ marginTop: 12 }}>
                  <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{t("insight.climbLabel")}</Text>
                  <ClimbProPreview
                    profilePoints={result.coordinates.map((coord, index) => ({
                      distanceM: (index / Math.max(1, result.coordinates.length - 1)) * result.distanceM,
                      elevationM: result.elevations![index] ?? null,
                    }))}
                  />
                </View>
              )}
              {/* R63：路線命名與本機儲存 */}
              <Text style={[styles.metricLabel, { color: colors.muted, marginTop: 12 }]}>
                {t("routeBuilder.routeNameLabel")}
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    color: colors.foreground,
                    borderColor: colors.border,
                    backgroundColor: colors.background,
                    marginTop: 6,
                  },
                ]}
                value={routeName}
                onChangeText={setRouteName}
                placeholder={t("routeBuilder.routeNamePlaceholder")}
                placeholderTextColor={colors.muted}
                maxLength={SAVED_ROUTE_NAME_MAX_LENGTH}
                returnKeyType="done"
              />
              <Pressable
                onPress={() => void handleSaveRoute()}
                disabled={savingRoute}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  {
                    borderColor: colors.primary,
                    opacity: savingRoute ? 0.5 : pressed ? 0.7 : 1,
                  },
                ]}
              >
                {savingRoute ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
                    {t("routeBuilder.saveRoute")}
                  </Text>
                )}
              </Pressable>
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

        {/* R63：已儲存路線（本機；可載入編輯或直接導航） */}
        {savedRoutes.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              {t("routeBuilder.savedRoutes")}
            </Text>
            <Text style={[styles.sectionHint, { color: colors.muted }]}>
              {t("routeBuilder.savedRoutesHint")}
            </Text>
            {savedRoutes.map((route) => (
              <View
                key={route.id}
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.cardHeader}>
                  <Text
                    style={[styles.cardTitle, { color: colors.foreground }]}
                    numberOfLines={2}
                  >
                    {route.name}
                  </Text>
                  <Text style={[styles.cardCoords, { color: colors.muted }]}>
                    {formatRouteDistance(route.distanceM)} ·{" "}
                    {formatRouteDuration(route.durationSec)}
                  </Text>
                </View>
                <View style={styles.actionRow}>
                  <Pressable
                    accessibilityLabel={t("routeBuilder.loadRoute")}
                    onPress={() => handleLoadSavedRoute(route)}
                    style={({ pressed }) => [
                      styles.actionBtn,
                      { borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Text style={[styles.actionText, { color: colors.foreground }]}>
                      {t("routeBuilder.loadRoute")}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityLabel={t("routeBuilder.navigateRoute")}
                    onPress={() => handleNavigateSavedRoute(route)}
                    style={({ pressed }) => [
                      styles.actionBtn,
                      { borderColor: colors.primary, opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Text style={[styles.actionText, { color: colors.primary }]}>
                      {t("routeBuilder.navigateRoute")}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityLabel={t("routeBuilder.deleteRoute")}
                    onPress={() => void handleDeleteSavedRoute(route.id)}
                    style={({ pressed }) => [
                      styles.actionBtn,
                      { borderColor: colors.error, opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Text style={[styles.actionText, { color: colors.error }]}>
                      {t("routeBuilder.deleteRoute")}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </>
        )}
      </ScrollView>
      </KeyboardAvoidingView>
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
  cardTitle: { flex: 1, fontSize: 15, fontWeight: "800" },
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
