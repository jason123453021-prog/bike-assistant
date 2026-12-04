import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { router } from "expo-router";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  TextInput,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as DocumentPicker from "expo-document-picker";
import Svg, {
  Circle,
  Polyline,
  Line,
  Rect,
  Text as SvgText,
} from "react-native-svg";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol, type IconSymbolName } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import type { ThemeColorPalette } from "@/constants/theme";
import { useSettings } from "@/lib/settings-context";
import { useRide } from "@/lib/ride-context";
import { deriveAutoPersonalMetrics } from "@/lib/auto-personal-metrics";
import {
  buildGpxRouteFromResult,
} from "@/lib/route-builder";
import {
  matchCuratedRoutes,
  CURATED_REGION_FILTERS,
  resolveCuratedRouteDistanceM,
  type CuratedRegionFilter,
  type CuratedRoute,
} from "@/lib/popular-routes-curated";
import {
  fetchBikeRouteViaWaypoints,
} from "@/lib/route-service";
import { calculateAgeFromBirthday } from "@/lib/personal-profile";
import * as Location from "expo-location";
import { type GpxRoute } from "@/lib/gpx-parser";
import { useGpx } from "@/lib/gpx-context";
import {
  DEFAULT_ROAD_BIKE_MASS_KG,
  formatDuration,
  formatDistance,
  calcAirDensity,
} from "@/lib/power-calc";
import { maxOf, minOf } from "@/lib/numeric-aggregate";
import {
  fetchWeather,
  getRelativeWindInfo,
  isRainyWeatherCode,
  type WeatherData,
} from "@/lib/weather-service";
import {
  clothingAdviceKey,
  clothingLevelLabelKey,
  resolveClothingLevel,
} from "@/lib/clothing-advisor";
import { routeLookaheadHeading } from "@/lib/cog-navigation";
import { useTranslation } from "react-i18next";
import { useLanguage } from "@/lib/i18n/language-provider";
import { buildRouteEstimateSnapshot } from "@/lib/route-estimate-snapshot";
import { buildRouteEstimateSnapshot } from "@/lib/route-estimate-snapshot";
import { parseGpx } from "@/lib/gpx-parser";
import {
  searchPopularRoutesAllSources,
  popularRouteToGpxXml,
} from "@/lib/popular-route-sources";
import {
  filterPopularRoutesByName,
  type PopularRoute,
  type PopularRouteSource,
} from "@/lib/popular-routes";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CHART_WIDTH = SCREEN_WIDTH - 48;
const CHART_HEIGHT = 120;

export function getRouteWeatherDescriptionKey(weatherCode: number): string {
  if (weatherCode === 0) return "routes.weatherClear";
  if (weatherCode === 1) return "routes.weatherMostlyClear";
  if (weatherCode === 2) return "routes.weatherPartlyCloudy";
  if (weatherCode === 3) return "routes.weatherOvercast";
  if (weatherCode === 45 || weatherCode === 48) return "routes.weatherFog";
  if ([51, 53, 55].includes(weatherCode)) return "routes.weatherDrizzle";
  if ([61, 63, 65].includes(weatherCode)) return "routes.weatherRain";
  if ([71, 73, 75].includes(weatherCode)) return "routes.weatherSnow";
  if ([80, 81, 82].includes(weatherCode)) return "routes.weatherShowers";
  if ([95, 96, 99].includes(weatherCode)) return "routes.weatherThunderstorm";
  return "routes.weatherUnknown";
}

export default function NavigateScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const { settings } = useSettings();
  const { state: rideState } = useRide();
  const { sharedRoute, setSharedRoute, importExternalRoute } = useGpx();

  const [route, setRoute] = useState<GpxRoute | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // R136：熱門路線搜尋（單車／登山；名稱搜尋後載入為導航路線）
  const [popularSport, setPopularSport] = useState<"cycling" | "hiking">("cycling");
  const [popularQueryDraft, setPopularQueryDraft] = useState("");
  const [popularResults, setPopularResults] = useState<PopularRoute[]>([]);
  const [popularLoading, setPopularLoading] = useState(false);
  const [popularError, setPopularError] = useState<string | null>(null);
  // R137：精選路線（內建全台資料；點選後 Brouter 多點規劃 → 既有匯入路徑）
  const [curatedRegion, setCuratedRegion] = useState<CuratedRegionFilter>("all");
  const [curatedRouteLoadingId, setCuratedRouteLoadingId] = useState<string | null>(null);
  // 即時天氣（進入頁面即自動取得）
  const [routeWeather, setRouteWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  // 是否已將天氣連結到路線起點（GPX 匯入後更新）
  const [weatherLinkedToRoute, setWeatherLinkedToRoute] = useState(false);
  // R114：依體感溫度的穿搭建議等級（四季／寒流；無天氣資料時為 null 不顯示）。
  const clothingLevel = useMemo(
    () => resolveClothingLevel(routeWeather?.apparentTemperature),
    [routeWeather],
  );

  // 使用設定頁的體重與自行車重量，以及 App 本機推定的訓練數據。
  const riderKg = settings.weight || 70;
  const bikeKg = settings.bikeWeight ?? DEFAULT_ROAD_BIKE_MASS_KG;
  const totalMassKg = riderKg + bikeKg;
  const autoMetrics = useMemo(
    () =>
      deriveAutoPersonalMetrics(rideState.records, {
        ftpW: settings.ftp,
        age: settings.age,
        birthday: settings.birthday,
        maxHeartRate: settings.maxHeartRate,
        restingHeartRate: settings.restingHeartRate,
      }),
    [
      rideState.records,
      settings.age,
      settings.birthday,
      settings.ftp,
      settings.maxHeartRate,
      settings.restingHeartRate,
    ],
  );

  // 天氣連動溫度：如果已取得路線天氣則使用即時溫度，否則預設 25°C
  const forecastEnvironment = useMemo(() => {
    const hours = routeWeather?.forecast?.length
      ? routeWeather.forecast
      : routeWeather
        ? [routeWeather]
        : [];
    if (!hours.length)
      return {
        temperature: 25,
        apparentTemperature: 25,
        humidity: 60,
        windSpeed: 0,
        windDirection: 0,
        weatherCode: 1,
        precipitationProb: 0,
      };
    const average = (
      key:
        | "temperature"
        | "apparentTemperature"
        | "humidity"
        | "windSpeed"
        | "precipitationProb",
    ) => hours.reduce((sum, hour) => sum + hour[key], 0) / hours.length;
    const directionX = hours.reduce(
      (sum, hour) => sum + Math.cos((hour.windDirection * Math.PI) / 180),
      0,
    );
    const directionY = hours.reduce(
      (sum, hour) => sum + Math.sin((hour.windDirection * Math.PI) / 180),
      0,
    );
    return {
      temperature: average("temperature"),
      apparentTemperature: average("apparentTemperature"),
      humidity: average("humidity"),
      windSpeed: average("windSpeed"),
      windDirection:
        ((Math.atan2(directionY, directionX) * 180) / Math.PI + 360) % 360,
      weatherCode: routeWeather?.weatherCode ?? 1,
      precipitationProb: average("precipitationProb"),
    };
  }, [routeWeather]);
  const routeTempC = forecastEnvironment.temperature;
  const localizedWeatherDescription = t(
    getRouteWeatherDescriptionKey(routeWeather?.weatherCode ?? -1),
  );
  // 顯示用空氣密度必須與卡片顯示的即時溫濕度一致；路線時間估算仍使用 forecast 平均。
  const routeAirDensity = calcAirDensity(
    routeWeather?.temperature ?? routeTempC,
    routeWeather?.humidity ?? forecastEnvironment.humidity,
    routeWeather?.pressurePa ?? 101_325,
  );
  // 導航路線起點的行進方向；有路線時風向以順風／逆風呈現。
  const routeHeadingDeg = useMemo(
    () => (route ? routeLookaheadHeading(route.points, 0) : null),
    [route],
  );
  const routeRelativeWind = useMemo(() => {
    if (!routeWeather || routeHeadingDeg == null) return null;
    return getRelativeWindInfo(
      routeHeadingDeg,
      routeWeather.windDirection,
      routeWeather.windSpeed,
    );
  }, [routeWeather, routeHeadingDeg]);
  const routeEstimate = useMemo(() => {
    if (!route) return null;
    return buildRouteEstimateSnapshot({
      route,
      ftpW: autoMetrics.ftpW,
      riderWeightKg: riderKg,
      bikeWeightKg: bikeKg,
      heightCm: settings.height,
      ageYears: calculateAgeFromBirthday(settings.birthday) ?? settings.age,
      temperatureC: routeTempC,
      apparentTemperatureC: forecastEnvironment.apparentTemperature,
      humidityPct: forecastEnvironment.humidity,
      windSpeedKmh: forecastEnvironment.windSpeed,
      windDirection: forecastEnvironment.windDirection,
      weatherCode: forecastEnvironment.weatherCode,
      precipitationProb: forecastEnvironment.precipitationProb,
      sweatRateCalibrationMultiplier: settings.sweatRateCalibrationMultiplier,
      energyServingCarbohydrateG: settings.energyServingCarbohydrateG,
      energyCarbohydrateHourlyLimitMode:
        settings.energyCarbohydrateHourlyLimitMode,
      energyCarbohydrateHourlyLimitG: settings.energyCarbohydrateHourlyLimitG,
    });
  }, [
    autoMetrics.ftpW,
    bikeKg,
    forecastEnvironment,
    riderKg,
    route,
    routeTempC,
    settings.age,
    settings.birthday,
    settings.energyCarbohydrateHourlyLimitG,
    settings.energyCarbohydrateHourlyLimitMode,
    settings.energyServingCarbohydrateG,
    settings.height,
    settings.sweatRateCalibrationMultiplier,
  ]);
  const routeTimeEstimate = routeEstimate?.time ?? null;
  const avgSpeedKmh = routeTimeEstimate?.movingAverageKmh ?? 20;

  const handleImportGpx = async () => {
    setError(null);
    setRouteWeather(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/gpx+xml", "text/xml", "application/xml", "*/*"],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      setLoading(true);
      const file = result.assets[0];
      const parsed = await importExternalRoute(file.uri, file.size);
      setRoute(parsed);
      setSharedRoute(parsed);
      // 自動取得路線起點天氣（優先用 GPX 第一點座標）
      fetchRouteWeather(parsed.points[0].lat, parsed.points[0].lon);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : t("routes.importFailed"),
      );
    } finally {
      setLoading(false);
    }
  };

  // 離線天氣備用：保留上次成功取得的天氣資料
  const lastWeatherRef = useRef<WeatherData | null>(null);
  // 是否為離線備用天氣
  const [weatherOffline, setWeatherOffline] = useState(false);

  // 取得路線起點天氣
  // 進入頁面自動取得即時位置天氣
  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") return;
        setWeatherLoading(true);
        setWeatherOffline(false);
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const w = await fetchWeather(loc.coords.latitude, loc.coords.longitude);
        if (w) {
          setRouteWeather(w);
          lastWeatherRef.current = w;
        } else if (lastWeatherRef.current) {
          // 離線時保留上次資料
          setRouteWeather(lastWeatherRef.current);
          setWeatherOffline(true);
        }
      } catch {
        if (lastWeatherRef.current) {
          setRouteWeather(lastWeatherRef.current);
          setWeatherOffline(true);
        }
      } finally {
        setWeatherLoading(false);
      }
    })();
  }, []);

  const fetchRouteWeather = async (lat: number, lon: number) => {
    setWeatherLoading(true);
    setWeatherLinkedToRoute(true);
    setWeatherOffline(false);
    try {
      const w = await fetchWeather(lat, lon);
      if (w) {
        setRouteWeather(w);
        lastWeatherRef.current = w;
      } else if (lastWeatherRef.current) {
        setRouteWeather(lastWeatherRef.current);
        setWeatherOffline(true);
      }
    } catch {
      if (lastWeatherRef.current) {
        setRouteWeather(lastWeatherRef.current);
        setWeatherOffline(true);
      }
    } finally {
      setWeatherLoading(false);
    }
  };

  // 外部「開啟方式」傳入 GPX 時，統一先在此頁顯示預覽與完成時間確認。
  useEffect(() => {
    if (!sharedRoute) return;
    setRoute(sharedRoute);
    setError(null);
    const firstPoint = sharedRoute.points[0];
    if (firstPoint) void fetchRouteWeather(firstPoint.lat, firstPoint.lon);
  }, [sharedRoute]);

  // R127：搜尋熱門路線（Overpass／TDX／自訂 URL 併行；單一來源失敗不影響其他）。
  const handleSearchPopularRoutes = async () => {
    if (popularLoading) return;
    setPopularLoading(true);
    setPopularError(null);
    try {
      const results = await searchPopularRoutesAllSources({
        query: popularQueryDraft,
        sport: popularSport,
        tdxClientId: settings.tdxClientId,
        tdxClientSecret: settings.tdxClientSecret,
        customUrl: settings.popularRouteCustomUrl,
      });
      const merged = results.flatMap((sourceResult) =>
        filterPopularRoutesByName(sourceResult.routes, popularQueryDraft),
      );
      setPopularResults(merged);
      if (!merged.length) {
        const failedSources = results.filter((r) => r.error).length;
        setPopularError(
          failedSources >= 2 ? t("routes.popularFailed") : null,
        );
      }
    } catch {
      setPopularError(t("routes.popularFailed"));
    } finally {
      setPopularLoading(false);
    }
  };

  // R127：把熱門路線轉成 GPX 字串後走既有 parseGpx 匯入路徑（預覽＋導航）。
  const handleUsePopularRoute = async (popular: PopularRoute) => {
    const xml = popularRouteToGpxXml(popular);
    if (!xml) {
      setPopularError(t("routes.popularFailed"));
      return;
    }
    try {
      const parsed = parseGpx(xml);
      if (!parsed) {
        setPopularError(t("routes.popularFailed"));
        return;
      }
      setRoute(parsed);
      setSharedRoute(parsed);
      setError(null);
      const firstPoint = parsed.points[0];
      if (firstPoint) fetchRouteWeather(firstPoint.lat, firstPoint.lon);
    } catch (importError) {
      setError(
        importError instanceof Error ? importError.message : t("routes.popularFailed"),
      );
    }
  };

  const popularSourceLabel = (source: PopularRouteSource) =>
    source === "tdx"
      ? t("routes.popularSourceTdx")
      : source === "custom"
        ? t("routes.popularSourceCustom")
        : t("routes.popularSourceOverpass");

  // R137：精選路線清單（僅單車；沿用搜尋輸入即時過濾＋地區 chips）。
  const curatedList = useMemo(
    () => (popularSport === "cycling" ? matchCuratedRoutes(popularQueryDraft, curatedRegion) : []),
    [popularSport, popularQueryDraft, curatedRegion],
  );

  const curatedRegionLabel = (region: CuratedRegionFilter) =>
    region === "all"
      ? t("routes.popularRegionAll")
      : region === "north"
        ? t("routes.popularRegionNorth")
        : region === "central"
          ? t("routes.popularRegionCentral")
          : region === "south"
            ? t("routes.popularRegionSouth")
            : region === "east"
              ? t("routes.popularRegionEast")
              : region === "island"
                ? t("routes.popularRegionIsland")
                : t("routes.popularRegionRound");

  const curatedTagLabel = (tag: CuratedRoute["tag"]) =>
    tag === "climb"
      ? t("routes.popularTagClimb")
      : tag === "riverbank"
        ? t("routes.popularTagRiverbank")
        : tag === "coast"
          ? t("routes.popularTagCoast")
          : tag === "roundIsland"
            ? t("routes.popularTagRound")
            : t("routes.popularTagTouring");

  // R137：點選精選路線 → Brouter 多點規劃 → 既有 parseGpx 匯入路徑（預覽＋導航）。
  const handleUseCuratedRoute = async (entry: CuratedRoute) => {
    if (curatedRouteLoadingId) return;
    setCuratedRouteLoadingId(entry.id);
    setPopularError(null);
    try {
      const result = await fetchBikeRouteViaWaypoints(
        entry.waypoints.map((w) => ({ latitude: w.lat, longitude: w.lon })),
      );
      const parsed = result ? buildGpxRouteFromResult(entry.name, result) : null;
      if (!parsed || parsed.points.length < 2) {
        setPopularError(t("routes.popularCuratedFailed"));
        return;
      }
      setRoute(parsed);
      setSharedRoute(parsed);
      setError(null);
      const firstPoint = parsed.points[0];
      if (firstPoint) void fetchRouteWeather(firstPoint.lat, firstPoint.lon);
    } catch {
      setPopularError(t("routes.popularCuratedFailed"));
    } finally {
      setCuratedRouteLoadingId(null);
    }
  };

  // ─── 高度剖面圖 ──────────────────────────────────────────────────────────────
  const renderElevationChart = () => {
    if (!route || route.elevationProfile.length < 2) return null;

    const elevations = route.elevationProfile.map((p) => p.elevation);
    const distances = route.elevationProfile.map((p) => p.distance);
    // R124：剖面點數隨路線長度成長，不得用展開運算子聚合（RangeError 風險＋N 份複製）。
    const minEle = minOf(elevations) ?? 0;
    const maxEle = maxOf(elevations) ?? 0;
    const maxDist = maxOf(distances) ?? 0;
    const eleRange = maxEle - minEle || 1;

    const PAD = { top: 10, bottom: 24, left: 36, right: 8 };
    const chartW = CHART_WIDTH - PAD.left - PAD.right;
    const chartH = CHART_HEIGHT - PAD.top - PAD.bottom;

    const points = route.elevationProfile
      .map((p) => {
        const x = PAD.left + (p.distance / maxDist) * chartW;
        const y =
          PAD.top + chartH - ((p.elevation - minEle) / eleRange) * chartH;
        return `${x},${y}`;
      })
      .join(" ");

    const yLabels = [minEle, (minEle + maxEle) / 2, maxEle].map((v) =>
      Math.round(v),
    );
    const xLabels = [0, 0.25, 0.5, 0.75, 1].map((pct) => ({
      x: PAD.left + pct * chartW,
      label: `${((maxDist / 1000) * pct).toFixed(1)}`,
    }));

    return (
      <View style={[styles.chartContainer, { borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          {t("routes.elevationProfile")}
        </Text>
        <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
          {[0, 0.5, 1].map((pct, i) => {
            const y = PAD.top + chartH - pct * chartH;
            return (
              <Line
                key={i}
                x1={PAD.left}
                y1={y}
                x2={PAD.left + chartW}
                y2={y}
                stroke={colors.border}
                strokeWidth={0.5}
              />
            );
          })}
          <Polyline
            points={points}
            fill="none"
            stroke={colors.accent}
            strokeWidth={2}
          />
          {yLabels.map((label, i) => {
            const y = PAD.top + chartH - (i / 2) * chartH;
            return (
              <SvgText
                key={i}
                x={PAD.left - 4}
                y={y + 4}
                fontSize={9}
                fill={colors.muted}
                textAnchor="end"
              >
                {label}
              </SvgText>
            );
          })}
          {xLabels.map((item, i) => (
            <SvgText
              key={i}
              x={item.x}
              y={CHART_HEIGHT - 4}
              fontSize={9}
              fill={colors.muted}
              textAnchor="middle"
            >
              {item.label}
            </SvgText>
          ))}
        </Svg>
        <Text style={[styles.chartAxisLabel, { color: colors.muted }]}>
          {t("routes.distanceAxis")}
        </Text>
      </View>
    );
  };

  return (
    <ScreenContainer containerClassName="bg-background">
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 40) },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.foreground }]}>
              {t("routes.title")}
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              {t("routes.subtitle")}
            </Text>
          </View>

          {/* 快速動作（R91：路線建立主要功能在 /route-builder 頁，與匯入 GPX 並排；
              釘選的「路線建立」按鈕只負責跳轉到本頁） */}
          <View style={styles.quickActions}>
            <Pressable
              style={({ pressed }) => [
                styles.quickAction,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
              onPress={() => router.push("/route-builder")}
              accessibilityRole="button"
              accessibilityLabel={t("routeBuilder.entry")}
            >
              <IconSymbol name="map.fill" size={26} color={colors.accent} />
              <Text style={[styles.quickActionTitle, { color: colors.foreground }]}>
                {t("routeBuilder.entry")}
              </Text>
              <Text
                style={[styles.quickActionHint, { color: colors.muted }]}
                numberOfLines={2}
              >
                {t("routeBuilder.entryHint")}
              </Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.quickAction,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
              onPress={handleImportGpx}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={colors.accent} />
              ) : (
                <>
                  <IconSymbol name="doc.fill" size={26} color={colors.accent} />
                  <Text style={[styles.quickActionTitle, { color: colors.foreground }]}>
                    {route ? t("routes.reimportGpx") : t("routes.importGpx")}
                  </Text>
                  <Text
                    style={[styles.quickActionHint, { color: colors.muted }]}
                    numberOfLines={2}
                  >
                    {t("routes.gpxFormat")}
                  </Text>
                </>
              )}
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.quickAction,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
              onPress={() => router.push("/eta-plan")}
              accessibilityRole="button"
              accessibilityLabel={t("eta.entry")}
            >
              <IconSymbol name="timer" size={26} color={colors.accent} />
              <Text style={[styles.quickActionTitle, { color: colors.foreground }]}>
                {t("eta.entry")}
              </Text>
              <Text
                style={[styles.quickActionHint, { color: colors.muted }]}
                numberOfLines={2}
              >
                {t("eta.entryHint")}
              </Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.quickAction,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
              onPress={() => router.push("/group-ride")}
              accessibilityRole="button"
              accessibilityLabel={t("groupRide.entry")}
            >
              <IconSymbol name="person.2.fill" size={26} color={colors.accent} />
              <Text style={[styles.quickActionTitle, { color: colors.foreground }]}>
                {t("groupRide.entry")}
              </Text>
              <Text
                style={[styles.quickActionHint, { color: colors.muted }]}
                numberOfLines={2}
              >
                {t("groupRide.entryHint")}
              </Text>
            </Pressable>
          </View>

          {/* ── 熱門路線搜尋（R127：單車／登山熱門路線名稱搜尋 → 載入導航） ── */}
          <View
            style={[
              styles.weightCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text
              style={[styles.weightCardTitle, { color: colors.foreground }]}
            >
              {t("routes.popularTitle")}
            </Text>
            <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
              {(["cycling", "hiking"] as const).map((sport) => {
                const active = popularSport === sport;
                return (
                  <Pressable
                    key={sport}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={({ pressed }) => ({
                      flex: 1,
                      paddingVertical: 8,
                      borderRadius: 8,
                      backgroundColor: active ? colors.primary : colors.background,
                      borderWidth: 1,
                      borderColor: active ? colors.primary : colors.border,
                      opacity: pressed ? 0.8 : 1,
                    })}
                    onPress={() => setPopularSport(sport)}
                  >
                    <Text
                      style={{
                        textAlign: "center",
                        fontSize: 13,
                        fontWeight: "700",
                        color: active ? colors.onAccent : colors.foreground,
                      }}
                    >
                      {sport === "cycling"
                        ? t("routes.popularCycling")
                        : t("routes.popularHiking")}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {popularSport === "cycling" && (
              <View style={{ marginTop: 10, gap: 8 }}>
                <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: "700" }}>
                  {t("routes.popularCuratedTitle")}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  {t("routes.popularCuratedHint")}
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {CURATED_REGION_FILTERS.map((region) => {
                    const active = curatedRegion === region;
                    return (
                      <Pressable
                        key={region}
                        accessibilityRole="button"
                        onPress={() => setCuratedRegion(region)}
                        style={({ pressed }) => ({
                          paddingVertical: 5,
                          paddingHorizontal: 10,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: active ? colors.accent : colors.border,
                          backgroundColor: active ? colors.accent : colors.background,
                          opacity: pressed ? 0.7 : 1,
                        })}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: "700",
                            color: active ? colors.onAccent : colors.foreground,
                          }}
                        >
                          {curatedRegionLabel(region)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {curatedList.length > 0 && (
                  <View style={{ gap: 8 }}>
                    {curatedList.map((entry) => {
                      const loading = curatedRouteLoadingId === entry.id;
                      return (
                        <Pressable
                          key={entry.id}
                          accessibilityRole="button"
                          style={({ pressed }) => ({
                            paddingVertical: 10,
                            paddingHorizontal: 12,
                            borderRadius: 10,
                            borderWidth: 1,
                            borderColor: colors.border,
                            backgroundColor: colors.background,
                            opacity: pressed || loading ? 0.7 : 1,
                          })}
                          onPress={() => void handleUseCuratedRoute(entry)}
                        >
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 8,
                            }}
                          >
                            <Text
                              style={{
                                flex: 1,
                                flexShrink: 1,
                                color: colors.foreground,
                                fontSize: 14,
                                fontWeight: "700",
                              }}
                              numberOfLines={2}
                            >
                              {entry.name}
                            </Text>
                            {loading ? (
                              <ActivityIndicator size="small" color={colors.accent} />
                            ) : (
                              <Text style={{ color: colors.muted, fontSize: 12 }}>
                                {(resolveCuratedRouteDistanceM(entry) / 1000).toFixed(1)} km
                              </Text>
                            )}
                          </View>
                          <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
                            {t("routes.popularSourceCurated")} · {curatedTagLabel(entry.tag)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            )}
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TextInput
                value={popularQueryDraft}
                onChangeText={setPopularQueryDraft}
                placeholder={t("routes.popularSearchPlaceholder")}
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                onSubmitEditing={() => void handleSearchPopularRoutes()}
                style={{
                  flex: 1,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  color: colors.foreground,
                  fontSize: 14,
                  backgroundColor: colors.background,
                }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("routes.popularSearch")}
                disabled={popularLoading}
                style={({ pressed }) => ({
                  paddingHorizontal: 14,
                  borderRadius: 8,
                  backgroundColor: colors.accent,
                  justifyContent: "center",
                  opacity: pressed || popularLoading ? 0.7 : 1,
                })}
                onPress={() => void handleSearchPopularRoutes()}
              >
                {popularLoading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>
                    {t("routes.popularSearch")}
                  </Text>
                )}
              </Pressable>
            </View>
            {popularError ? (
              <Text style={{ color: colors.error, fontSize: 12, marginTop: 8 }}>
                {popularError}
              </Text>
            ) : null}
            {popularResults.length > 0 && (
              <View style={{ marginTop: 10, gap: 8 }}>
                {popularResults.map((popular) => (
                  <Pressable
                    key={popular.id}
                    accessibilityRole="button"
                    style={({ pressed }) => ({
                      paddingVertical: 10,
                      paddingHorizontal: 12,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.background,
                      opacity: pressed ? 0.7 : 1,
                    })}
                    onPress={() => void handleUsePopularRoute(popular)}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <Text
                        style={{
                          flex: 1,
                          flexShrink: 1,
                          color: colors.foreground,
                          fontSize: 14,
                          fontWeight: "700",
                        }}
                        numberOfLines={2}
                      >
                        {popular.name}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 12 }}>
                        {(popular.distanceM / 1000).toFixed(1)} km
                      </Text>
                    </View>
                    <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
                      {popularSourceLabel(popular.source)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          {/* ── 自動騎乘條件 ─────────────────────────────────────────────────── */}
          <View
            style={[
              styles.weightCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text
              style={[styles.weightCardTitle, { color: colors.foreground }]}
            >
              {t("routes.ridingConditions")}
            </Text>
            <Text style={[styles.weightCardSub, { color: colors.muted }]}>
              {t("routes.ridingConditionsHint")}
            </Text>
            <View
              style={[styles.totalMassRow, { borderTopColor: colors.border }]}
            >
              <Text style={[styles.totalMassLabel, { color: colors.muted }]}>
                {t("routes.totalMass")}
              </Text>
              <Text style={[styles.totalMassValue, { color: colors.accent }]}>
                {totalMassKg.toFixed(1)} kg
              </Text>
            </View>
            <View
              style={[styles.totalMassRow, { borderTopColor: colors.border }]}
            >
              <Text style={[styles.totalMassLabel, { color: colors.muted }]}>
                {autoMetrics.sources.ftp === "history"
                  ? t("routes.automaticFtpFromHistory", {
                      count: autoMetrics.sourceRideCount,
                    })
                  : t("routes.automaticFtpDefault")}
              </Text>
              <Text style={[styles.totalMassValue, { color: colors.accent }]}>
                {autoMetrics.ftpW} W
              </Text>
            </View>
          </View>

          {/* GPX 匯入按鈕已於 R59 併入上方「快速動作」區 */}

          {/* Error */}
          {error && (
            <View
              style={[
                styles.errorBox,
                {
                  backgroundColor: colors.error + "15",
                  borderColor: colors.error + "40",
                },
              ]}
            >
              <IconSymbol
                name="exclamationmark.triangle.fill"
                size={16}
                color={colors.error}
              />
              <Text style={[styles.errorText, { color: colors.error }]}>
                {error}
              </Text>
            </View>
          )}

          {/* ── 天氣資訊卡片（常驐顯示，不需要路線） ────────────────────────────────────────── */}
          <View
            style={[
              styles.weatherCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.weatherHeader}>
              <Text style={[styles.weatherTitle, { color: colors.foreground }]}>
                {weatherLinkedToRoute
                  ? t("routes.routeStartWeather")
                  : t("routes.currentWeather")}
              </Text>
              {weatherLoading && (
                <ActivityIndicator size="small" color={colors.accent} />
              )}
              {!weatherLoading && !routeWeather && (
                <Text style={[styles.weatherFetching, { color: colors.muted }]}>
                  {t("routes.fetching")}
                </Text>
              )}
              {weatherOffline && routeWeather && (
                <Text
                  style={[styles.weatherFetching, { color: colors.warning }]}
                >
                  {t("routes.offlineFallback")}
                </Text>
              )}
            </View>
            {routeWeather ? (
              <>
                <View style={styles.weatherGrid}>
                  <WeatherCell
                    icon="thermometer"
                    label={t("routes.temperature")}
                    // R114：體感溫度恆顯示（原本「與氣溫相同則隱藏」會讓使用者以為功能不存在）。
                    value={`${routeWeather.temperature}°C · ${t("dashboard.feelsLike", {
                      temp: Math.round(routeWeather.apparentTemperature),
                    })}`}
                    colors={colors}
                  />
                  <WeatherCell
                    icon="drop.fill"
                    label={t("routes.humidity")}
                    value={`${routeWeather.humidity}%`}
                    colors={colors}
                  />
                  <WeatherCell
                    icon="wind"
                    label={t("routes.windSpeed")}
                    value={`${routeWeather.windSpeed} km/h`}
                    colors={colors}
                  />
                  <WeatherCell
                    icon={routeRelativeWind?.icon ?? "arrow.up"}
                    label={t("routes.windDirection")}
                    value={
                      routeRelativeWind
                        ? routeRelativeWind.label
                        : `${routeWeather.windSpeed} km/h`
                    }
                    colors={colors}
                  />
                </View>
                <View
                  style={[
                    styles.airDensityRow,
                    { borderTopColor: colors.border },
                  ]}
                >
                  <Text
                    style={[styles.airDensityLabel, { color: colors.muted }]}
                  >
                    {t("routes.airDensity", {
                      temperature: routeWeather.temperature,
                    })}
                  </Text>
                  <Text
                    style={[styles.airDensityValue, { color: colors.accent }]}
                  >
                    {routeAirDensity.toFixed(3)} kg/m³
                  </Text>
                </View>
                <Text style={[styles.weatherDesc, { color: colors.muted }]}>
                  {t("routes.weatherDescription", {
                    description: localizedWeatherDescription,
                    precipitation: routeWeather.precipitationProb,
                  })}
                </Text>
                {clothingLevel && (
                  <View
                    style={[
                      styles.clothingCard,
                      {
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <IconSymbol name="tshirt" size={18} color={colors.accent} />
                    <View style={styles.clothingBody}>
                      <Text
                        style={[styles.clothingTitle, { color: colors.foreground }]}
                      >
                        {t("clothing.title")} ·{" "}
                        {t(clothingLevelLabelKey(clothingLevel))}
                      </Text>
                      <Text style={[styles.clothingAdvice, { color: colors.muted }]}>
                        {t(clothingAdviceKey(clothingLevel))}
                      </Text>
                      {isRainyWeatherCode(routeWeather.weatherCode) && (
                        <Text style={[styles.clothingRain, { color: colors.warning }]}>
                          {t("clothing.rainGear")}
                        </Text>
                      )}
                    </View>
                  </View>
                )}
              </>
            ) : (
              !weatherLoading && (
                <Text style={[styles.weatherNoData, { color: colors.muted }]}>
                  {t("routes.weatherFallback", { temp: 25 })}
                </Text>
              )
            )}
          </View>

          {/* Route Info */}
          {route && routeEstimate && (
            <>
              {/* Route Name */}
              <View
                style={[
                  styles.routeNameCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <IconSymbol
                  name="location.fill"
                  size={18}
                  color={colors.accent}
                />
                <Text style={[styles.routeName, { color: colors.foreground }]}>
                  {route.name}
                </Text>
              </View>

              <RoutePreview route={route} colors={colors} />

              {/* Basic Stats Grid */}
              <View style={[styles.statsGrid, { borderColor: colors.border }]}>
                <RouteStatCell
                  label={t("routes.routeDistance")}
                  value={formatDistance(route.totalDistance)}
                  colors={colors}
                />
                <RouteStatCell
                  label={t("routes.estimatedMovingTime")}
                  value={formatDuration(
                    routeTimeEstimate?.estimatedDurationSeconds ??
                      route.estimatedDuration,
                  )}
                  colors={colors}
                  accent
                />
                <RouteStatCell
                  label={t("routes.elevationGain")}
                  value={`${Math.round(route.totalAscent)} m`}
                  colors={colors}
                />
                <RouteStatCell
                  label={t("routes.elevationLoss")}
                  value={`${Math.round(route.totalDescent)} m`}
                  colors={colors}
                />
                <RouteStatCell
                  label={t("routes.estimatedAvgSpeed")}
                  value={`${avgSpeedKmh} km/h`}
                  colors={colors}
                />
                <RouteStatCell
                  label={t("routes.targetPower")}
                  value={`${routeTimeEstimate?.targetPowerW ?? autoMetrics.ftpW} W`}
                  colors={colors}
                />
              </View>

              {routeTimeEstimate && (
                <View
                  style={[
                    styles.routeConfirmCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={styles.routeConfirmHeading}>
                    <View
                      style={[
                        styles.routeConfirmIcon,
                        { backgroundColor: colors.accent + "18" },
                      ]}
                    >
                      <IconSymbol
                        name="clock.fill"
                        size={19}
                        color={colors.accent}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.sectionTitle,
                          { color: colors.foreground, marginBottom: 2 },
                        ]}
                      >
                        {t("routes.startConfirmation")}
                      </Text>
                      <Text
                        style={[
                          styles.routeConfirmMain,
                          { color: colors.accent },
                        ]}
                      >
                        {formatDuration(
                          routeTimeEstimate.estimatedDurationSeconds,
                        )}
                      </Text>
                      <Text
                        style={[
                          styles.routeConfirmSub,
                          { color: colors.muted },
                        ]}
                      >
                        {t("routes.movingTimeRange", {
                          lower: formatDuration(
                            routeTimeEstimate.lowerDurationSeconds,
                          ),
                          upper: formatDuration(
                            routeTimeEstimate.upperDurationSeconds,
                          ),
                        })}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={[
                      styles.routeConfirmFactors,
                      { color: colors.muted },
                    ]}
                  >
                    {routeTimeEstimate.factors.join(" · ")}
                  </Text>
                  <View
                    style={[
                      styles.energyCarryCard,
                      {
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View style={styles.energyCarryHeader}>
                      <Text
                        style={[
                          styles.energyCarryTitle,
                          { color: colors.foreground },
                        ]}
                      >
                        {t("routes.energyCarry")}
                      </Text>
                      <Text
                        style={[
                          styles.energyCarryUnit,
                          { color: colors.muted },
                        ]}
                      >
                        {t("routes.servingCarbohydrate", {
                          grams:
                            routeEstimate.energySupplyCarry
                              .standardServingCarbohydrateG,
                        })}
                      </Text>
                    </View>
                    <View style={styles.energyCarryCounts}>
                      <View style={styles.energyCarryCount}>
                        <Text
                          style={[
                            styles.energyCarryLabel,
                            { color: colors.muted },
                          ]}
                        >
                          {t("routes.minimumCarry")}
                        </Text>
                        <Text
                          style={[
                            styles.energyCarryValue,
                            { color: colors.accent },
                          ]}
                        >
                          {routeEstimate.energySupplyCarry.minimumServings}{" "}
                          <Text style={styles.energyCarrySuffix}>
                            {t("routes.servings")}
                          </Text>
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.energyCarryDivider,
                          { backgroundColor: colors.border },
                        ]}
                      />
                      <View style={styles.energyCarryCount}>
                        <Text
                          style={[
                            styles.energyCarryLabel,
                            { color: colors.muted },
                          ]}
                        >
                          {t("routes.maximumCarry")}
                        </Text>
                        <Text
                          style={[
                            styles.energyCarryValue,
                            { color: colors.foreground },
                          ]}
                        >
                          {routeEstimate.energySupplyCarry.maximumServings}{" "}
                          <Text style={styles.energyCarrySuffix}>
                            {t("routes.servings")}
                          </Text>
                        </Text>
                      </View>
                    </View>
                    <Text
                      style={[
                        styles.energyCarryFactors,
                        { color: colors.muted },
                      ]}
                    >
                      {t("routes.carryFactors", {
                        factors:
                          routeEstimate.energySupplyCarry.factors.join(" · "),
                      })}
                    </Text>
                  </View>
                  <Text
                    style={[styles.routeConfirmNotice, { color: colors.muted }]}
                  >
                    {t("routes.offlinePlanningNote")}
                  </Text>
                  <Pressable
                    style={({ pressed }) => [
                      styles.startRouteBtn,
                      {
                        backgroundColor: colors.accent,
                        opacity: pressed ? 0.82 : 1,
                        // R59：RTL 鏡像（原本由匯入 GPX 卡片的 chevron 負責）
                        flexDirection: isRTL ? "row-reverse" : "row",
                      },
                    ]}
                    onPress={() => {
                      setSharedRoute(route);
                      router.push("/map");
                    }}
                  >
                    <IconSymbol name="play.fill" size={17} color="#fff" />
                    <Text style={styles.startRouteBtnText}>
                      {t("routes.startNavigation")}
                    </Text>
                  </Pressable>
                </View>
              )}

              {routeWeather && (
                <View
                  style={[
                    styles.forecastCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[styles.sectionTitle, { color: colors.foreground }]}
                  >
                    {t("routes.forecastTitle")}
                  </Text>
                  <Text
                    style={[styles.forecastCurrent, { color: colors.muted }]}
                  >
                    {t("routes.forecastCurrent", {
                      description: localizedWeatherDescription,
                      temperature: routeWeather.temperature,
                      windSpeed: routeWeather.windSpeed,
                      windDirection: Math.round(routeWeather.windDirection),
                    })}
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.forecastRow}
                  >
                    {(routeWeather.forecast ?? []).map((hour) => (
                      <View
                        key={hour.time}
                        style={[
                          styles.forecastPill,
                          {
                            backgroundColor: colors.background,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[styles.forecastHour, { color: colors.muted }]}
                        >
                          {hour.time.slice(11, 16)}
                        </Text>
                        <Text
                          style={[
                            styles.forecastValue,
                            { color: colors.foreground },
                          ]}
                        >
                          {hour.temperature}°
                        </Text>
                        <Text
                          style={[styles.forecastMeta, { color: colors.muted }]}
                        >
                          {t("routes.forecastWind", {
                            windSpeed: hour.windSpeed,
                          })}
                        </Text>
                        <Text
                          style={[styles.forecastMeta, { color: colors.muted }]}
                        >
                          {t("routes.forecastPrecipitation", {
                            windDirection: Math.round(hour.windDirection),
                            precipitation: hour.precipitationProb,
                          })}
                        </Text>
                      </View>
                    ))}
                  </ScrollView>
                </View>
              )}

              {/* ── 卡路里分析卡片 ──────────────────────────────────────────── */}
              <View
                style={[
                  styles.calorieCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={[styles.sectionTitle, { color: colors.foreground }]}
                >
                  {t("routes.calorieAnalysis")}
                </Text>
                <Text style={[styles.calorieFormula, { color: colors.muted }]}>
                  {t("routes.calorieFormula")}
                </Text>
                <View style={styles.calorieTotalRow}>
                  <Text
                    style={[styles.calorieTotalValue, { color: colors.accent }]}
                  >
                    {routeEstimate.estimatedCaloriesKcal.toLocaleString()}
                  </Text>
                  <Text
                    style={[styles.calorieTotalUnit, { color: colors.muted }]}
                  >
                    kcal
                  </Text>
                </View>
                <View
                  style={[
                    styles.breakdownGrid,
                    { borderTopColor: colors.border },
                  ]}
                >
                  <BreakdownItem
                    label={t("routes.estimatedWaterLoss")}
                    sublabel={t("routes.estimatedWaterLossHint")}
                    value={routeEstimate.estimatedWaterLossMl}
                    pct={0}
                    color="#38BDF8"
                    colors={colors}
                    unit="ml"
                  />
                  <BreakdownItem
                    label={t("routes.suggestedWater")}
                    sublabel={t("routes.suggestedWaterHint")}
                    value={routeEstimate.suggestedWaterMl}
                    pct={0}
                    color="#22C55E"
                    colors={colors}
                    unit="ml"
                  />
                  <BreakdownItem
                    label={t("routes.suggestedEnergy")}
                    sublabel={t("routes.suggestedEnergyHint")}
                    value={routeEstimate.suggestedEnergyKcal}
                    pct={0}
                    color="#F97316"
                    colors={colors}
                    unit="kcal"
                  />
                </View>
                <Text style={[styles.calorieNote, { color: colors.muted }]}>
                  {t("routes.calorieNote")}
                </Text>
              </View>

              {/* Elevation Chart */}
              {renderElevationChart()}

              {/* ── 坡度分析卡片 ───────────────────────────────────────── */}
              <View
                style={[
                  styles.gradientCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={[styles.sectionTitle, { color: colors.foreground }]}
                >
                  {t("routes.gradientDistribution")}
                </Text>
                <Text style={[styles.gradDistTitle, { color: colors.muted }]}>
                  {t("routes.gradientDistanceShare")}
                </Text>

                {[
                  {
                    bucket: 0,
                    labelKey: "gradientFlat",
                    range: "< 1%",
                    color: "#94A3B8",
                  },
                  {
                    bucket: 1,
                    labelKey: "gradientGentle",
                    range: "1% – 5%",
                    color: "#22C55E",
                  },
                  {
                    bucket: 2,
                    labelKey: "gradientModerate",
                    range: "6% – 10%",
                    color: "#84CC16",
                  },
                  {
                    bucket: 3,
                    labelKey: "gradientSteep",
                    range: "11% – 15%",
                    color: "#F59E0B",
                  },
                  {
                    bucket: 4,
                    labelKey: "gradientVerySteep",
                    range: "16% – 20%",
                    color: "#F97316",
                  },
                  {
                    bucket: 5,
                    labelKey: "gradientExtreme",
                    range: "21% – 25%",
                    color: "#EF4444",
                  },
                  {
                    bucket: 6,
                    labelKey: "gradientMaximum",
                    range: "≥ 26%",
                    color: "#9333EA",
                  },
                ].map(({ bucket, labelKey, range, color }) => {
                  const pct = route.gradientDistribution[bucket] ?? 0;
                  return (
                    <View key={bucket} style={styles.gradRow}>
                      <View style={styles.gradLabelWrap}>
                        <Text
                          style={[
                            styles.gradLabelMain,
                            { color: colors.foreground },
                          ]}
                        >
                          {t(`routes.${labelKey}`)}
                        </Text>
                        <Text
                          style={[
                            styles.gradLabelRange,
                            { color: colors.muted },
                          ]}
                        >
                          {range}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.gradBarBg,
                          { backgroundColor: colors.border },
                        ]}
                      >
                        <View
                          style={[
                            styles.gradBarFill,
                            {
                              width: `${pct}%`,
                              backgroundColor: pct > 0 ? color : "transparent",
                            },
                          ]}
                        />
                      </View>
                      <Text
                        style={[
                          styles.gradPct,
                          { color: pct > 0 ? colors.foreground : colors.muted },
                        ]}
                      >
                        {pct > 0 ? `${pct}%` : "–"}
                      </Text>
                    </View>
                  );
                })}
              </View>

              {/* Tips */}
              <View
                style={[
                  styles.tipsBox,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.tipsTitle, { color: colors.foreground }]}>
                  {t("routes.ridingTips")}
                </Text>
                <Text style={[styles.tipsText, { color: colors.muted }]}>
                  {route.totalAscent > 500
                    ? t("routes.ridingTipHigh", {
                        ascent: Math.round(route.totalAscent),
                        calories: routeEstimate.estimatedCaloriesKcal,
                      })
                    : route.totalAscent > 200
                      ? t("routes.ridingTipMedium", {
                          calories: routeEstimate.estimatedCaloriesKcal,
                        })
                      : t("routes.ridingTipLow", {
                          calories: routeEstimate.estimatedCaloriesKcal,
                        })}
                </Text>
              </View>
            </>
          )}

          {/* Empty State */}
          {!route && !loading && !error && (
            <View style={styles.emptyState}>
              <IconSymbol name="map.fill" size={56} color={colors.border} />
              <Text style={[styles.emptyTitle, { color: colors.muted }]}>
                {t("routes.emptyTitle")}
              </Text>
              <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
                {t("routes.emptyDescription")}
              </Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

// ─── 子元件 ───────────────────────────────────────────────────────────────────

function RoutePreview({ route, colors }: { route: GpxRoute; colors: ThemeColorPalette }) {
  const { t } = useTranslation();
  const lats = route.points.map((point) => point.lat);
  const lons = route.points.map((point) => point.lon);
  // R124：GPX 匯入路線點數無上限（環島／長途路線可達數萬點），
  // `Math.min(...lats)` 超出引擎參數上限會直接拋 RangeError 讓導航頁崩潰。
  // 改用 lib/numeric-aggregate 的單次迴圈聚合（零額外配置、無參數上限）。
  const minLat = minOf(lats) ?? 0;
  const maxLat = maxOf(lats) ?? 0;
  const minLon = minOf(lons) ?? 0;
  const maxLon = maxOf(lons) ?? 0;
  const width = CHART_WIDTH;
  const height = 170;
  const pad = 18;
  const latSpan = Math.max(maxLat - minLat, 0.0001);
  const lonSpan = Math.max(maxLon - minLon, 0.0001);
  const scale = Math.min(
    (width - pad * 2) / lonSpan,
    (height - pad * 2) / latSpan,
  );
  const drawWidth = lonSpan * scale;
  const drawHeight = latSpan * scale;
  const offsetX = (width - drawWidth) / 2;
  const offsetY = (height - drawHeight) / 2;
  const points = route.points
    .map(
      (point) =>
        `${offsetX + (point.lon - minLon) * scale},${offsetY + (maxLat - point.lat) * scale}`,
    )
    .join(" ");
  const start = route.points[0];
  const end = route.points.at(-1)!;
  const project = (point: typeof start) => ({
    x: offsetX + (point.lon - minLon) * scale,
    y: offsetY + (maxLat - point.lat) * scale,
  });
  const startPoint = project(start);
  const endPoint = project(end);
  return (
    <View
      style={[
        styles.routePreview,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.routePreviewHeader}>
        <Text
          style={[
            styles.sectionTitle,
            { color: colors.foreground, marginBottom: 0 },
          ]}
        >
          {t("routes.routePreview")}
        </Text>
        <Text style={[styles.routePreviewHint, { color: colors.muted }]}>
          {t("routes.routePreviewHint")}
        </Text>
      </View>
      <Svg width={width} height={height}>
        <Rect
          x={0}
          y={0}
          width={width}
          height={height}
          rx={12}
          fill={colors.background}
        />
        <Polyline
          points={points}
          fill="none"
          stroke={colors.accent}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx={startPoint.x} cy={startPoint.y} r={5} fill="#22C55E" />
        <Circle cx={endPoint.x} cy={endPoint.y} r={5} fill="#EF4444" />
      </Svg>
      <View style={styles.routePreviewLegend}>
        <Text style={[styles.routePreviewLegendText, { color: colors.muted }]}>
          ● {t("routes.start")}
        </Text>
        <Text style={[styles.routePreviewLegendText, { color: colors.muted }]}>
          ● {t("routes.finish")}
        </Text>
      </View>
    </View>
  );
}

function RouteStatCell({
  label,
  value,
  colors,
  accent,
}: {
  label: string;
  value: string;
  colors: ThemeColorPalette;
  accent?: boolean;
}) {
  return (
    <View style={[styles.statCell, { borderColor: colors.border }]}>
      <Text
        style={[
          styles.statValue,
          { color: accent ? colors.accent : colors.foreground },
        ]}
      >
        {value}
      </Text>
      <Text style={[styles.statLabel, { color: colors.muted }]}>{label}</Text>
    </View>
  );
}

function BreakdownItem({
  label,
  sublabel,
  value,
  pct,
  color,
  colors,
  unit = "kcal",
}: {
  label: string;
  sublabel: string;
  value: number;
  pct: number;
  color: string;
  colors: ThemeColorPalette;
  unit?: string;
}) {
  return (
    <View style={styles.breakdownItem}>
      <View style={styles.breakdownLeft}>
        <View style={[styles.breakdownDot, { backgroundColor: color }]} />
        <View>
          <Text style={[styles.breakdownLabel, { color: colors.foreground }]}>
            {label}
          </Text>
          <Text style={[styles.breakdownSublabel, { color: colors.muted }]}>
            {sublabel}
          </Text>
        </View>
      </View>
      <View style={styles.breakdownRight}>
        <Text style={[styles.breakdownValue, { color }]}>
          {value} {unit}
        </Text>
        {pct > 0 && (
          <Text style={[styles.breakdownPct, { color: colors.muted }]}>
            {pct}%
          </Text>
        )}
      </View>
    </View>
  );
}

function WeatherCell({
  icon,
  label,
  value,
  colors,
}: {
  icon: IconSymbolName;
  label: string;
  value: string;
  colors: ThemeColorPalette;
}) {
  return (
    <View style={styles.weatherCellWrap}>
      <IconSymbol name={icon} size={14} color={colors.accent} />
      <View>
        <Text style={[styles.weatherCellLabel, { color: colors.muted }]}>
          {label}
        </Text>
        <Text style={[styles.weatherCellValue, { color: colors.foreground }]}>
          {value}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 40 /* internal spacing */ },
  header: { marginBottom: 20 /* internal spacing */ },
  title: { fontSize: 28, fontWeight: "700", letterSpacing: -0.5 },
  subtitle: { fontSize: 15, lineHeight: 21, fontWeight: "500", marginTop: 5 },

  // Weight Card
  weightCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16 /* internal spacing */,
  },
  weightCardTitle: {
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 4 /* internal spacing */,
  },
  weightCardSub: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14 /* internal spacing */,
  },
  totalMassRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  totalMassLabel: { fontSize: 13, fontWeight: "500" },
  totalMassValue: { fontSize: 17, fontWeight: "800" },

  // 快速動作（R59：路線建立與匯入 GPX 並排，取代原本兩張滿版大卡片）
  quickActions: { flexDirection: "row", gap: 10, marginBottom: 16 },
  quickAction: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 16,
    paddingHorizontal: 10,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 112,
  },
  quickActionTitle: { fontSize: 15, fontWeight: "800", textAlign: "center" },
  quickActionHint: {
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 16,
  },

  // Error
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 16 /* internal spacing */,
  },
  errorText: { fontSize: 13, flex: 1 },

  // Route
  routeNameCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 16 /* internal spacing */,
  },
  routeName: { fontSize: 16, fontWeight: "700", flex: 1, flexShrink: 1 },

  // Stats Grid
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 16 /* internal spacing */,
  },
  statCell: {
    width: "50%",
    minWidth: 132,
    flexGrow: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  statValue: { fontSize: 20, fontWeight: "800" },
  statLabel: { fontSize: 13, lineHeight: 18, fontWeight: "600", marginTop: 4 },

  routePreview: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 12,
    marginBottom: 16,
    overflow: "hidden",
  },
  routePreviewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 8,
  },
  routePreviewHint: { fontSize: 12, fontWeight: "600", flexShrink: 1 },
  routePreviewLegend: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    marginTop: 4,
  },
  routePreviewLegendText: { fontSize: 12, fontWeight: "600" },

  routeConfirmCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  routeConfirmHeading: {
    flexDirection: "row",
    gap: 11,
    alignItems: "center",
    flexWrap: "wrap",
  },
  routeConfirmIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  routeConfirmMain: { fontSize: 27, fontWeight: "700", letterSpacing: -0.5 },
  routeConfirmSub: { fontSize: 13, lineHeight: 18, marginTop: 3 },
  routeConfirmFactors: { fontSize: 12, lineHeight: 18, marginTop: 13 },
  energyCarryCard: {
    marginTop: 13,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 12,
  },
  energyCarryHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    flexWrap: "wrap",
    gap: 8,
  },
  energyCarryTitle: { fontSize: 14, fontWeight: "800", flexShrink: 1 },
  energyCarryUnit: {
    fontSize: 12,
    flexShrink: 1,
    textAlign: "auto",
    fontWeight: "600",
  },
  energyCarryCounts: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 11,
  },
  energyCarryCount: { flex: 1 },
  energyCarryLabel: { fontSize: 12, fontWeight: "600" },
  energyCarryValue: { fontSize: 25, fontWeight: "700", marginTop: 2 },
  energyCarrySuffix: { fontSize: 13, fontWeight: "600" },
  energyCarryDivider: {
    width: StyleSheet.hairlineWidth,
    height: 34,
    marginHorizontal: 12,
  },
  energyCarryFactors: { fontSize: 12, lineHeight: 18, marginTop: 10 },
  routeConfirmNotice: { fontSize: 12, lineHeight: 18, marginTop: 8 },
  startRouteBtn: {
    marginTop: 15,
    minHeight: 48,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  startRouteBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },

  forecastCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  forecastCurrent: { fontSize: 12, lineHeight: 18, marginBottom: 12 },
  forecastRow: { gap: 8 },
  forecastPill: {
    width: 94,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    padding: 9,
  },
  forecastHour: { fontSize: 11 },
  forecastValue: { fontSize: 17, fontWeight: "700", marginTop: 3 },
  forecastMeta: { fontSize: 10, marginTop: 2 },

  planningCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  planningHint: { fontSize: 11, lineHeight: 16, marginBottom: 8 },
  planningRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 11,
  },
  planningDot: { width: 10, height: 10, borderRadius: 5 },
  planningTitle: { fontSize: 13, fontWeight: "600" },
  planningMeta: { fontSize: 11, marginTop: 3 },

  // Calorie Card
  calorieCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16 /* internal spacing */,
  },
  calorieFormula: {
    fontSize: 11,
    marginTop: 2,
    marginBottom: 14 /* internal spacing */,
    lineHeight: 16,
  },
  calorieTotalRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
    marginBottom: 16 /* internal spacing */,
  },
  calorieTotalValue: { fontSize: 48, fontWeight: "700", letterSpacing: -1 },
  calorieTotalUnit: { fontSize: 16, fontWeight: "500" },

  // Breakdown
  breakdownGrid: {
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  breakdownItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  breakdownLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    minWidth: 180,
  },
  breakdownDot: { width: 10, height: 10, borderRadius: 5 },
  breakdownLabel: { fontSize: 14, fontWeight: "500" },
  breakdownSublabel: { fontSize: 11, marginTop: 1 },
  breakdownRight: { alignItems: "flex-end" },
  breakdownValue: { fontSize: 15, fontWeight: "600" },
  breakdownPct: { fontSize: 11, marginTop: 1 },

  // Compare
  compareRow: {
    flexDirection: "row",
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  compareItem: { flex: 1, alignItems: "center" },
  compareDivider: { width: StyleSheet.hairlineWidth, marginHorizontal: 8 },
  compareValue: { fontSize: 18, fontWeight: "700" },
  compareLabel: { fontSize: 12, marginTop: 4 },

  calorieNote: { fontSize: 11, marginTop: 12, lineHeight: 16 },

  // Chart
  chartContainer: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16 /* internal spacing */,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8 /* internal spacing */,
  },
  chartAxisLabel: { fontSize: 10, textAlign: "center", marginTop: 2 },

  // Tips
  tipsBox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 16,
  },
  tipsTitle: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8 /* internal spacing */,
  },
  tipsText: { fontSize: 13, lineHeight: 20 },

  // Empty
  emptyState: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyTitle: { fontSize: 18, fontWeight: "600" },
  emptySubtitle: { fontSize: 14, textAlign: "center", lineHeight: 22 },

  // Weather Card
  weatherCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16 /* internal spacing */,
  },
  weatherHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 12 /* internal spacing */,
  },
  weatherTitle: { fontSize: 14, fontWeight: "600", flexShrink: 1 },
  weatherFetching: { fontSize: 12 },
  weatherGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 8 /* internal spacing */,
  },
  weatherCellWrap: {
    width: "48%",
    minWidth: 130,
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  weatherCellLabel: { fontSize: 11 },
  weatherCellValue: { fontSize: 14, fontWeight: "600" },
  airDensityRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 10,
    marginTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginBottom: 6 /* internal spacing */,
  },
  airDensityLabel: { fontSize: 12, flex: 1, flexShrink: 1, paddingEnd: 8 },
  airDensityValue: { fontSize: 13, fontWeight: "700" },
  weatherDesc: { fontSize: 12, marginTop: 4 },
  weatherNoData: { fontSize: 12, marginTop: 4 },
  // ── 穿搭建議卡（R114：依體感溫度的四季／寒流建議） ─────────────────────────────
  clothingCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginTop: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  clothingBody: { flex: 1, flexShrink: 1, gap: 3 },
  clothingTitle: { fontSize: 13, fontWeight: "700" },
  clothingAdvice: { fontSize: 12, lineHeight: 17 },
  clothingRain: { fontSize: 12, fontWeight: "600", lineHeight: 17 },
  // ── 坡度分析卡片 ──────────────────────────────────────────────────────────────
  gradientCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12 /* internal spacing */,
  },
  gradSummaryRow: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 12 /* internal spacing */,
    marginBottom: 12 /* internal spacing */,
  },
  gradSummaryItem: { flex: 1, alignItems: "center" },
  gradSummaryDivider: {
    width: StyleSheet.hairlineWidth,
    height: 36,
    marginHorizontal: 8,
  },
  gradSummaryValue: { fontSize: 26, fontWeight: "700", letterSpacing: -0.5 },
  gradSummaryLabel: { fontSize: 11, marginTop: 2, textAlign: "center" },
  gradDistTitle: { fontSize: 11, marginBottom: 8 /* internal spacing */ },
  gradRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6 /* internal spacing */,
  },
  gradLabel: { fontSize: 12, width: 80 },
  gradLabelWrap: { width: 88, gap: 1, flexShrink: 0 },
  gradLabelMain: { fontSize: 13, fontWeight: "600" },
  gradLabelRange: { fontSize: 10 },
  gradBarBg: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
    marginHorizontal: 8,
  },
  gradBarFill: { height: 8, borderRadius: 4 },
  gradPct: { fontSize: 12, width: 32, textAlign: "right", fontWeight: "500" },
});
