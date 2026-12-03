/**
 * web 平台 stub（R106）：react-native-google-mobile-ads 不支援 web，
 * web bundle 一律解析到本檔——不顯示插頁廣告、不引用廣告 SDK。
 */
export async function maybeShowInterstitialAfterRide(): Promise<void> {
  // web 不支援廣告 SDK——no-op。
}