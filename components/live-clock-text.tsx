import { memo, useEffect, useState } from "react";
import { Text, type StyleProp, type TextStyle } from "react-native";
import { formatClockTime } from "@/lib/clock-format";

interface LiveClockTextProps {
  style?: StyleProp<TextStyle>;
  locale?: string;
}

/**
 * 每秒更新一次的時鐘文字。
 *
 * 計時狀態留在這個葉節點內，避免整個地圖頁面（含 8000 行 JSX 與 WebView 地圖）
 * 每秒重新渲染一次；舊版把 `currentClock` 放在 MapScreen，等於每秒全頁重繪。
 * React.memo：父層（WeatherStrip／MapScreen）重繪時，props（模組級樣式物件與
 * locale 字串）身分不變即可整棵跳過 diff（§7.6 效能契約：葉節點一律 memo）。
 */
export const LiveClockText = memo(function LiveClockText({
  style,
  locale = "zh-TW",
}: LiveClockTextProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1_000);
    return () => clearInterval(timer);
  }, []);

  return <Text style={style}>{formatClockTime(now, locale)}</Text>;
});
