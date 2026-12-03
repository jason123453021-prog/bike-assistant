/**
 * R115：攔截系統「開啟方式」傳入的外部 GPX URI，避免 expo-router 閃一下
 * 「找不到網頁」（+not-found）畫面。
 *
 * 背景：LINE／檔案管理員以 VIEW intent 傳入 `content://` 或 `file://` URI，
 * expo-router 會把該 URI 當深層連結解析——因為它不是 App 路由，就會落到
 * `+not-found`；隨後 `app/_layout.tsx` 的 ExternalGpxReceiver 才完成匯入並
 * 導航到 `/navigate`，使用者因此先看到錯誤畫面再跳到匯入結果。
 *
 * expo-router 官方擴充點是 `app/+native-intent.ts` 的 `redirectSystemPath`
 * （見 node_modules/expo-router/build/getLinkingConfig.js）：冷啟動
 * （initial: true）與 App 已在前景時的 url 事件（initial: false）都會經過它。
 * 把外部 GPX URI 改寫成 App 根路徑後，router 就停在首頁，不再有 not-found；
 * 實際匯入流程完全不受影響——ExternalGpxReceiver 直接訂閱 RN Linking，
 * 取得的仍是未改寫的原始 URI。
 */

/** expo-router `+native-intent` 傳入的事件（initial 區分冷啟動與前景 url 事件）。 */
export interface SystemPathRedirectEvent {
  path: string;
  initial: boolean;
}

/**
 * 只有 Android 檔案 URI（content://、file://）需要改寫：它們是「開啟方式」
 * 傳入的 GPX，永遠不會是 App 路由。App 自身 scheme（manus20260617://）與
 * 一般 https 連結保持原樣，避免影響未來的深層連結。
 */
const ANDROID_FILE_URI_PATTERN = /^(?:content|file):\/\//i;

/** 外部 GPX 系統 URI 改寫後的落點（App 根路徑＝首頁）。 */
export const EXTERNAL_GPX_FALLBACK_PATH = "/";

/**
 * 供 `app/+native-intent.ts` 重新匯出。外部 GPX URI 回傳根路徑，其餘原樣返回。
 */
export function redirectSystemPath({
  path,
}: SystemPathRedirectEvent): string {
  if (!path) return path;
  if (ANDROID_FILE_URI_PATTERN.test(path)) return EXTERNAL_GPX_FALLBACK_PATH;
  return path;
}