/**
 * expo-router 系統意圖攔截點（特殊檔案，不會被當成路由——見 expo-router
 * build/getRoutesCore.js 的忽略清單）。
 *
 * LINE／檔案管理員以 VIEW intent 傳入 `content://`／`file://` GPX 時，
 * 若不攔截，expo-router 會把該 URI 當路由解析並閃一下 `+not-found`
 * （「找不到網頁」）才完成匯入。這裡改寫成 App 根路徑，讓 router 停在首頁；
 * 匯入仍由 `app/_layout.tsx` 的 ExternalGpxReceiver 以原始 URI 完成。
 *
 * 純邏輯與測試見 `lib/external-gpx-route-redirect.ts`。
 */
export { redirectSystemPath } from "../lib/external-gpx-route-redirect";