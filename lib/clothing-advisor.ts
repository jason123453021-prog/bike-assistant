/**
 * R114：依體感溫度的騎乘穿搭建議（純邏輯，可單獨單元測試）。
 *
 * 體感溫度（Open-Meteo apparent_temperature）已綜合氣溫、濕度、風與日照，
 * 直接以體感分級即可涵蓋春夏秋冬與寒流情境；分級參考自行車運動常見的
 * 穿衣分層建議（分層穿搭：底層排汗＋中層保暖＋外層防風雨）。
 */

export type ClothingLevel =
  | "freezing" // < 0°C 嚴寒（寒流／冰點以下）
  | "cold" // 0–9°C 寒冷
  | "cool" // 10–15°C 涼爽
  | "mild" // 16–21°C 溫和
  | "warm" // 22–27°C 溫暖
  | "hot" // 28–32°C 炎熱
  | "extremeHeat"; // ≥ 33°C 酷熱

export const CLOTHING_LEVELS: readonly ClothingLevel[] = [
  "freezing",
  "cold",
  "cool",
  "mild",
  "warm",
  "hot",
  "extremeHeat",
];

/** 各級體感溫度上限（°C，不含本身）；freezing 無下限、extremeHeat 無上限。 */
export const CLOTHING_LEVEL_UPPER_BOUNDS: Record<
  Exclude<ClothingLevel, "extremeHeat">,
  number
> = {
  freezing: 0,
  cold: 10,
  cool: 16,
  mild: 22,
  warm: 28,
  hot: 33,
};

/**
 * 依體感溫度解析穿搭建議等級；非有限值（null／undefined／NaN／±Infinity）回 null，
 * 由呼叫端決定不顯示。
 */
export function resolveClothingLevel(
  apparentTemperatureC: number | null | undefined,
): ClothingLevel | null {
  if (
    typeof apparentTemperatureC !== "number" ||
    !Number.isFinite(apparentTemperatureC)
  ) {
    return null;
  }
  if (apparentTemperatureC < CLOTHING_LEVEL_UPPER_BOUNDS.freezing) return "freezing";
  if (apparentTemperatureC < CLOTHING_LEVEL_UPPER_BOUNDS.cold) return "cold";
  if (apparentTemperatureC < CLOTHING_LEVEL_UPPER_BOUNDS.cool) return "cool";
  if (apparentTemperatureC < CLOTHING_LEVEL_UPPER_BOUNDS.mild) return "mild";
  if (apparentTemperatureC < CLOTHING_LEVEL_UPPER_BOUNDS.warm) return "warm";
  if (apparentTemperatureC < CLOTHING_LEVEL_UPPER_BOUNDS.hot) return "hot";
  return "extremeHeat";
}

/** 等級名稱的 i18n 鍵（`clothing.freezing` … `clothing.extremeHeat`）。 */
export function clothingLevelLabelKey(level: ClothingLevel): string {
  return `clothing.${level}`;
}

/** 建議內容的 i18n 鍵（`clothing.adviceFreezing` … `clothing.adviceExtremeHeat`）。 */
export function clothingAdviceKey(level: ClothingLevel): string {
  return `clothing.advice${level.charAt(0).toUpperCase()}${level.slice(1)}`;
}
