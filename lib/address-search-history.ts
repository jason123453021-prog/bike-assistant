/**
 * 地址搜尋型別與導航資料新鮮度說明。
 *
 * R63：使用者回報「最近搜尋」清單會擋住地圖，因此移除該 UI 與其持久化
 * （`loadRecentAddressSearches`／`saveRecentAddressSearches`／
 * `mergeRecentAddressSearches`）。本檔僅保留仍被使用的型別與純函式。
 */

/** 地址搜尋的候選結果（`PinAddressOverlay` 的 `candidates`）。 */
export interface RecentAddressSearch {
  label: string;
  latitude: number;
  longitude: number;
  usedAt: number;
}

export function formatNavigationDataFreshness(refreshedAt: number | null): string {
  if (!refreshedAt) return "路線將在計算時向線上服務重新請求道路資料";
  const minutes = Math.max(0, Math.floor((Date.now() - refreshedAt) / 60_000));
  return minutes === 0 ? "已剛向線上服務重新請求道路資料" : `${minutes} 分鐘前向線上服務重新請求道路資料`;
}

