/**
 * 時鐘顯示格式化
 *
 * 地圖頁面的天氣列需要顯示現在時間；此純函式讓顯示邏輯可被測試，
 * 也讓 `components/live-clock-text.tsx` 只負責計時與渲染。
 */
export function formatClockTime(date: Date, locale = "zh-TW"): string {
  return date.toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}
