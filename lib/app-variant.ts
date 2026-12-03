/**
 * App 變體設定（R105：三種付費模式）：
 * - `paid`（一次付費版）：基底套件 `com.jason123453021.bikeassistant`（Play 既有 App），無廣告。
 * - `free`（免費版）：applicationId 後綴 `.free`，**有廣告**（AdMob 橫幅）。
 * - `subscription`（訂閱版）：applicationId 後綴 `.subscription`，無廣告。
 * - 變體判定以 applicationId 後綴為準（Gradle flavor `applicationIdSuffix`）。
 * - 以下 AdMob ID 為 **正式 ID**（R107 起替換 Google 官方測試 ID）；與
 *   `android/app/src/main/AndroidManifest.xml` 的 APPLICATION_ID、`plugins/with-android-app-variants.cjs` 保持同步。
 */
export type AppVariant = "paid" | "free" | "subscription";

/** 免費版 applicationId 後綴（Gradle flavor `free` 的 applicationIdSuffix）。 */
export const FREE_VARIANT_ID_SUFFIX = ".free";

/** 訂閱版 applicationId 後綴（Gradle flavor `subscription` 的 applicationIdSuffix）。 */
export const SUBSCRIPTION_VARIANT_ID_SUFFIX = ".subscription";

/** 正式 AdMob App ID（R107；與 AndroidManifest 的 APPLICATION_ID meta-data 同步）。 */
export const ADMOB_APPLICATION_ID = "ca-app-pub-8921484876808342~1723510666";

/** 正式橫幅廣告單元 ID（R107）。 */
export const ADMOB_BANNER_UNIT_ID = "ca-app-pub-8921484876808342/9246952471";

/** 正式插頁廣告單元 ID（R106 插入點；R107 替換為正式 ID）。 */
export const ADMOB_INTERSTITIAL_UNIT_ID = "ca-app-pub-8921484876808342/4915368956";

/** 正式獎勵影片廣告單元 ID（R106 設定頁「看影片 → 1 小時無廣告」；R107 替換為正式 ID）。 */
export const ADMOB_REWARDED_UNIT_ID = "ca-app-pub-8921484876808342/8032486885";

/** 正式原生廣告單元 ID（R106 歷史頁記錄清單中的廣告卡片；R107 替換為正式 ID）。 */
export const ADMOB_NATIVE_UNIT_ID = "ca-app-pub-8921484876808342/1280657530";

/** 獎勵影片的獎勵內容：無廣告時長（1 小時）。 */
export const AD_FREE_REWARD_MS = 60 * 60 * 1000;

/** 插頁廣告頻率上限：兩次顯示的最小間隔（15 分鐘，AdMob 政策友善）。 */
export const INTERSTITIAL_COOLDOWN_MS = 15 * 60 * 1000;

/**
 * 依 applicationId 解析變體。
 * null／undefined／空字串或無法辨識的後綴一律視為 `paid`（無廣告——寧可不顯示廣告，也不誤初始化 SDK）。
 */
export function resolveAppVariant(applicationId: string | null | undefined): AppVariant {
  if (typeof applicationId !== "string" || applicationId.length === 0) return "paid";
  if (applicationId.endsWith(SUBSCRIPTION_VARIANT_ID_SUFFIX)) return "subscription";
  if (
    applicationId.length > FREE_VARIANT_ID_SUFFIX.length &&
    applicationId.endsWith(FREE_VARIANT_ID_SUFFIX)
  ) {
    return "free";
  }
  return "paid";
}

/**
 * 是否為免費版（＝唯一會顯示廣告的變體）。
 * paid／subscription／web／未知變體一律回 false——不初始化廣告 SDK、不發送任何廣告請求。
 */
export function resolveIsFreeVariant(applicationId: string | null | undefined): boolean {
  return resolveAppVariant(applicationId) === "free";
}