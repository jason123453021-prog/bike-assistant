/**
 * 天氣服務 — 使用 Open-Meteo 免費 API（無需 API Key）
 * https://open-meteo.com/
 */

export interface WeatherData {
  temperature: number;       // °C
  /** R85：體感溫度 °C（Open-Meteo apparent_temperature；缺值時等同溫度）。 */
  apparentTemperature: number;
  humidity: number;          // % 相對濕度
  windSpeed: number;         // km/h
  windDirection: number;     // degrees
  /** R94：實際氣壓 Pa（Open-Meteo surface_pressure × 100）；缺值時 101325（海平面標準）。 */
  pressurePa?: number;
  precipitationProb: number; // %
  weatherCode: number;
  description: string;
  forecast: WeatherForecastHour[];
}

export interface WeatherForecastHour {
  time: string;
  temperature: number;
  /** R85：體感溫度 °C。 */
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  windDirection: number;
  /** R94：實際氣壓 Pa；缺值時 101325。 */
  pressurePa?: number;
  precipitationProb: number;
}

const WMO_CODES: Record<number, string> = {
  0: "晴天", 1: "大致晴天", 2: "部分多雲", 3: "陰天",
  45: "霧", 48: "霜霧",
  51: "毛毛雨", 53: "毛毛雨", 55: "濃毛毛雨",
  61: "小雨", 63: "中雨", 65: "大雨",
  71: "小雪", 73: "中雪", 75: "大雪",
  80: "陣雨", 81: "中陣雨", 82: "強陣雨",
  95: "雷雨", 96: "雷雨夾冰雹", 99: "強雷雨",
};

// 記憶體快取：同一座標在 5 分鐘內不重新請求
const _cache = new Map<string, { data: WeatherData; ts: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 分鐘

async function _doFetch(url: string): Promise<WeatherData | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000); // 5 秒 timeout
  try {
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!response.ok) return null;
    const data = await response.json();
    const c = data.current;
    const hourly = data.hourly ?? {};
    const nowIndex = Math.max(0, (hourly.time ?? []).findIndex((time: string) => time >= (c.time ?? "")));
    const forecast = Array.from({ length: 4 }, (_, index) => nowIndex + index * 2)
      .filter((index) => hourly.time?.[index])
      .map((index) => ({
        time: hourly.time[index],
        temperature: Math.round(hourly.temperature_2m?.[index] ?? c.temperature_2m),
        apparentTemperature: Math.round(
          hourly.apparent_temperature?.[index] ??
            hourly.temperature_2m?.[index] ??
            c.apparent_temperature ??
            c.temperature_2m,
        ),
        humidity: Math.round(hourly.relative_humidity_2m?.[index] ?? c.relative_humidity_2m ?? 60),
        windSpeed: Math.round(hourly.wind_speed_10m?.[index] ?? c.wind_speed_10m),
        windDirection: hourly.wind_direction_10m?.[index] ?? c.wind_direction_10m,
        pressurePa: Math.round(
          (hourly.surface_pressure?.[index] ?? c.surface_pressure ?? 1013.25) * 100,
        ),
        precipitationProb: Math.round(hourly.precipitation_probability?.[index] ?? 0),
      }));
    return {
      temperature: Math.round(c.temperature_2m),
      apparentTemperature: Math.round(c.apparent_temperature ?? c.temperature_2m),
      humidity: Math.round(c.relative_humidity_2m ?? 60),
      windSpeed: Math.round(c.wind_speed_10m),
      windDirection: c.wind_direction_10m,
      pressurePa: Math.round((c.surface_pressure ?? 1013.25) * 100),
      precipitationProb: c.precipitation_probability ?? 0,
      weatherCode: c.weather_code,
      description: WMO_CODES[c.weather_code] ?? "未知",
      forecast,
    };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export async function fetchWeather(
  latitude: number,
  longitude: number
): Promise<WeatherData | null> {
  // 座標四捨五入到小數點後一位作為快取 key
  const key = `${latitude.toFixed(1)},${longitude.toFixed(1)}`;
  const cached = _cache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    return cached.data;
  }

  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${latitude}&longitude=${longitude}` +
      `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation_probability,weather_code,apparent_temperature,surface_pressure` +
      `&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation_probability,apparent_temperature,surface_pressure` +
    `&wind_speed_unit=kmh&timezone=auto&forecast_days=1`;

  // 第一次嘗試
  let result = await _doFetch(url);
  // 失敗則等待 1 秒後重試一次
  if (!result) {
    await new Promise((r) => setTimeout(r, 1000));
    result = await _doFetch(url);
  }

  if (result) {
    _cache.set(key, { data: result, ts: Date.now() });
  }
  return result;
}

// ─── 降雨臨近預報（R89）──────────────────────────────────────────────────────

/** 降雨預報的 15 分鐘間隔數（共 2 小時）。 */
export const RAIN_FORECAST_SLOTS = 8;
/** 判定「有雨」的最低降水量（mm／15 分鐘）。 */
export const RAIN_PRECIPITATION_THRESHOLD_MM = 0.1;

/**
 * 抓取未來 2 小時的 15 分鐘降水預報（Open-Meteo minutely_15）。
 * 失敗（離線／逾時／格式錯誤）回 `null`，不拋錯。
 */
export async function fetchRainForecast(
  latitude: number,
  longitude: number,
): Promise<number[] | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${latitude}&longitude=${longitude}` +
      `&minutely_15=precipitation&forecast_minutely_15=${RAIN_FORECAST_SLOTS}` +
      `&timezone=auto`;
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!response.ok) return null;
    const data: unknown = await response.json();
    if (typeof data !== "object" || data === null) return null;
    const minutely = (data as Record<string, unknown>).minutely_15;
    if (typeof minutely !== "object" || minutely === null) return null;
    const precipitation = (minutely as Record<string, unknown>).precipitation;
    if (!Array.isArray(precipitation)) return null;
    const values = precipitation.filter(
      (value): value is number => typeof value === "number" && Number.isFinite(value),
    );
    return values.length === precipitation.length ? values : null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

/**
 * 由 15 分鐘降水序列解析「幾分鐘內會下雨」。
 *
 * 回傳第一個達到門檻的時距上界（分鐘）：第 0 個時距有雨 → 15 分鐘內、
 * 第 1 個 → 30 分鐘內，依此類推。完全沒有雨回 `null`。
 */
export function resolveRainAlertMinutes(
  precipitationBy15Min: readonly number[],
  thresholdMm: number = RAIN_PRECIPITATION_THRESHOLD_MM,
): number | null {
  for (let index = 0; index < precipitationBy15Min.length; index += 1) {
    const value = precipitationBy15Min[index];
    if (typeof value === "number" && Number.isFinite(value) && value >= thresholdMm) {
      return (index + 1) * 15;
    }
  }
  return null;
}

/** R114：WMO 天氣代碼是否代表「有降水」（雨／毛毛雨／陣雨／雷雨／雪）。 */
export function isRainyWeatherCode(
  weatherCode: number | null | undefined,
): boolean {
  if (typeof weatherCode !== "number" || !Number.isFinite(weatherCode)) {
    return false;
  }
  return (
    weatherCode === 51 ||
    weatherCode === 53 ||
    weatherCode === 55 ||
    weatherCode === 61 ||
    weatherCode === 63 ||
    weatherCode === 65 ||
    weatherCode === 71 ||
    weatherCode === 73 ||
    weatherCode === 75 ||
    weatherCode === 80 ||
    weatherCode === 81 ||
    weatherCode === 82 ||
    weatherCode === 95 ||
    weatherCode === 96 ||
    weatherCode === 99
  );
}

/**
 * 將風向角度轉換為風速分量（逆風為正，用於功率計算）
 * headingDeg: 騎行方向（0=北, 90=東...）
 * windDirDeg: 風的來向（0=北風, 90=東風...）
 * windSpeedKmh: 風速 km/h
 */
export function getHeadwindMs(
  headingDeg: number,
  windDirDeg: number,
  windSpeedKmh: number
): number {
  const diff = ((windDirDeg - headingDeg + 360) % 360) * (Math.PI / 180);
  const headwindKmh = windSpeedKmh * Math.cos(diff);
  return headwindKmh / 3.6; // 轉換為 m/s
}

export interface RelativeWindInfo {
  /** 相對風向文字 */
  label: string;
  /** 風势強度：弱/中/強 */
  intensity: "弱" | "中" | "強";
  /** 風向圖示（SF Symbols 名稱） */
  icon: string;
  /** 風向對騎乘的影響（正數=逆風阻力，負數=順風助力） */
  headwindKmh: number;
}

/** 依風速絕對值分級：<10 弱、<25 中、其餘強。非有限值視為 0。 */
export function getWindIntensity(
  windSpeedKmh: number,
): RelativeWindInfo["intensity"] {
  const speed = Number.isFinite(windSpeedKmh) ? Math.max(0, windSpeedKmh) : 0;
  if (speed < 10) return "弱";
  if (speed < 25) return "中";
  return "強";
}

/**
 * 未騎乘（尚無可靠航向）時顯示的風速文字（R93：不再顯示方位）。
 *
 * 相對風向必須有真實騎行方向才有意義；沒有航向基準時只呈現風速，
 * 不再顯示「東北風」等方位文字。
 */
export function getAbsoluteWindLabel(windSpeedKmh: number): string {
  const speed = Number.isFinite(windSpeedKmh)
    ? Math.max(0, Math.round(windSpeedKmh))
    : 0;
  return `${speed} km/h`;
}

/**
 * 依騎行方向與風向計算相對風向分類與強度
 * @param headingDeg 騎行方向（0=北, 90=東...）
 * @param windDirDeg 風的來向（0=北風, 90=東風...）
 * @param windSpeedKmh 風速 km/h
 */
export function getRelativeWindInfo(
  headingDeg: number,
  windDirDeg: number,
  windSpeedKmh: number
): RelativeWindInfo {
  // 風向與騎行方向的夹角（順時针）
  const angleDiff = (windDirDeg - headingDeg + 360) % 360;
  // 逆風分量（正=逆風，負=順風）
  const headwindKmh = windSpeedKmh * Math.cos((angleDiff * Math.PI) / 180);

  // 強度分級（依風速絕對値）
  const intensity = getWindIntensity(windSpeedKmh);

  // R93：相對風向二分類——headwindKmh >= 0（風從前半圓來，含正側風）＝逆風；
  // < 0（風從後半圓來）＝順風。不再細分左／右側風。
  // （windDirDeg 為風的「來向」，與 getHeadwindMs 同一物理語意）
  const isHeadwind = headwindKmh >= 0;
  const label = `${isHeadwind ? "逆風" : "順風"} ${windSpeedKmh.toFixed(0)} km/h`;
  const icon = isHeadwind ? "arrow.up" : "arrow.down";

  return { label, intensity, icon, headwindKmh };
}
