/**
 * R57：自 `app/(tabs)/map.tsx` 抽離的天氣列。
 *
 * 純呈現元件：顯示即時時鐘、溫濕度、風向（順風／逆風二分類）與降雨機率，
 * 以及暫停徽章。樣式沿用 `components/map-styles.ts`。
 * R93：不再顯示風強文字（微風／和風／強風）與方位（東北風等）。
 */
import React from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { LiveClockText } from "@/components/live-clock-text";
import { styles } from "@/components/map-styles";
import {
  getAbsoluteWindLabel,
  getRelativeWindInfo,
  getWindIntensity,
  type RelativeWindInfo,
  type WeatherData,
} from "@/lib/weather-service";

export interface WeatherStripProps {
  weather: WeatherData | null;
  /** 騎乘中（含暫停）。 */
  isActive: boolean;
  /** 相對風向資訊（僅騎乘中有意義）。 */
  relativeWindInfo: RelativeWindInfo | null;
  isPaused: boolean;
  /**
   * 導航路線起點的行進方向（度）。
   * 未騎乘時據此把風向分類為順風／逆風；
   * 沒有路線（null）時只顯示風速（如「20 km/h」）。
   */
  routeHeadingDeg?: number | null;
}

export const WeatherStrip = React.memo(function WeatherStrip({
  weather,
  isActive,
  relativeWindInfo,
  isPaused,
  routeHeadingDeg,
}: WeatherStripProps) {
  const { t } = useTranslation();

  if (!weather && !isActive) return null;

  const windIntensity = weather ? getWindIntensity(weather.windSpeed) : "弱";
  // 騎乘中以真實航向分類；未騎乘時若有導航路線，以路線行進方向分類；
  // 兩者都沒有時只顯示風速（R93：不再顯示方位）。
  const windLabel =
    isActive && relativeWindInfo
      ? relativeWindInfo.label
      : weather && routeHeadingDeg != null && Number.isFinite(routeHeadingDeg)
        ? getRelativeWindInfo(
            routeHeadingDeg,
            weather.windDirection,
            weather.windSpeed,
          ).label
        : weather
          ? getAbsoluteWindLabel(weather.windSpeed)
          : "";

  return (
    <View style={styles.weatherRow}>
      <LiveClockText style={styles.weatherItem} />
      {weather && (
        <>
          <Text style={styles.weatherSep}>·</Text>
          <Text style={styles.weatherItem}>{weather.temperature}°C</Text>
          {/* R85：體感溫度顯示在目前溫度隔壁；與溫度相同時省略避免冗餘。 */}
          {Math.round(weather.apparentTemperature) !== weather.temperature && (
            <>
              <Text style={styles.weatherSep}>·</Text>
              <Text style={styles.weatherItem}>
                {t("dashboard.feelsLike", {
                  temp: Math.round(weather.apparentTemperature),
                })}
              </Text>
            </>
          )}
          <Text style={styles.weatherSep}>·</Text>
          <Text style={styles.weatherItem}>{weather.humidity}%</Text>
        </>
      )}
      {weather || (isActive && relativeWindInfo) ? (
        <>
          <Text style={styles.weatherSep}>·</Text>
          <Text
            style={[
              styles.weatherItem,
              {
                color:
                  windIntensity === "強"
                    ? "#EF4444"
                    : windIntensity === "中"
                      ? "#F59E0B"
                      : "rgba(255,255,255,0.5)",
              },
            ]}
          >
            {windLabel}
          </Text>
        </>
      ) : null}
      {weather && weather.precipitationProb > 0 && (
        <>
          <Text style={styles.weatherSep}>·</Text>
          <Text style={styles.weatherItem}>
            {t("dashboard.rainChance", {
              probability: weather.precipitationProb,
            })}
          </Text>
        </>
      )}
      {isPaused && (
        <View style={styles.pausedBadge}>
          <Text style={styles.pausedText}>{t("audit.paused")}</Text>
        </View>
      )}
    </View>
  );
});
