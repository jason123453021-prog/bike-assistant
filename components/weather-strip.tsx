/**
 * R57：自 `app/(tabs)/map.tsx` 抽離的天氣列。
 *
 * 純呈現元件：顯示即時時鐘、溫濕度、風向（騎乘中為相對風、未騎乘為絕對風向）、
 * 風強與降雨機率，以及暫停徽章。樣式沿用 `components/map-styles.ts`。
 */
import React from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { LiveClockText } from "@/components/live-clock-text";
import { styles } from "@/components/map-styles";
import {
  getAbsoluteWindLabel,
  getWindIntensity,
  windIntensityI18nKey,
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
}

export const WeatherStrip = React.memo(function WeatherStrip({
  weather,
  isActive,
  relativeWindInfo,
  isPaused,
}: WeatherStripProps) {
  const { t } = useTranslation();

  if (!weather && !isActive) return null;

  const windIntensity = weather ? getWindIntensity(weather.windSpeed) : "弱";

  return (
    <View style={styles.weatherRow}>
      <LiveClockText style={styles.weatherItem} />
      {weather && (
        <>
          <Text style={styles.weatherSep}>·</Text>
          <Text style={styles.weatherItem}>{weather.temperature}°C</Text>
          <Text style={styles.weatherSep}>·</Text>
          <Text style={styles.weatherItem}>{weather.humidity}%</Text>
        </>
      )}
      {weather && (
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
            {isActive && relativeWindInfo
              ? relativeWindInfo.label
              : getAbsoluteWindLabel(weather.windDirection, weather.windSpeed)}
          </Text>
          <Text style={styles.weatherIntensity}>
            {t(windIntensityI18nKey(windIntensity))}
          </Text>
        </>
      )}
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
