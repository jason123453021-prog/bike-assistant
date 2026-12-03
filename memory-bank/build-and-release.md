# 本機建置路徑與方法（build-and-release.md）

## 最新建置交付（R113：三變體 APK＋AAB 1.0.191／10191，2026-11-09——Play 上傳版號 bump 二連）

- **R113 本輪性質：版號 bump**（10190 上傳當下即被占用——AAB 上傳成功＝versionCode 永久占用，與送審成功與否無關；程式邏輯零改動）。版號同步五處＋`.tmp\r108-verify-apks.cjs` 斷言。
- **建置入口**：`.tmp\build-apk-1.0.191.cmd`（分離啟動 `.tmp\r113-launch-build.cjs`）→ 六任務 `BUILD SUCCESSFUL`、`GRADLE_EXIT=0`（log `.tmp\build-1.0.191.log`）。
- **產物（1.0.191／10191，全部 V2 憑證 `51766319dfd24ed0...`／AAB SHA1 `1C:8E:BA:...`）**：paid APK 57,571,612 bytes（`816ef2a431e9ad23`）／AAB 51,861,415（`98d940376b58e1ee`）；free APK 57,571,616（`c9ddd251d24b4548`）／AAB 51,861,409（`84e513f8d70f41cf`）；subscription APK 57,571,632（`cc8438c7be12b774`）／AAB 51,861,485（`7a5c450fc9db21a7`）。
- **驗證**：版號測試 6 passed；`tsc --noEmit` 0 錯；`.tmp\r108-verify-apks.cjs` → `VERIFY_ALL_OK=1`；`.tmp\r55-pika-check.cjs` ×3 → `PIKA_GUARD_OK=1`。
- **交付**：`copy-apk-to-worksheet.cjs 1.0.191 10191` → COPY OK ×3（先刪 1.0.190）；`compress-apk-for-line-keep.cjs` → ZIP OK ×3（26,694,503／26,694,452／26,695,018 bytes）；`copy-aab-to-worksheet.cjs` → COPY OK ×3。
- **廣告 ID 宣告（Play Console）**：付費版／訂閱版＝**否**（`ad-banner.tsx` 的 `resolveIsFreeVariant` 閘門保證 SDK 從不初始化；Play 發布時自動移除 AD_ID 權限）；免費版＝**是**＋用途「廣告或行銷」。AAB base manifest 含 `com.google.android.gms.permission.AD_ID` 已驗證（`.tmp\r113-aab-adid-check.cjs`）。
- **待使用者**：捨棄「10189 開始全面推出」舊待審變更 → 新正式版上傳 `D:\工作表\bike_assistant-1.0.191-10191-release.aab` → 100% 送審發布。
- **教訓**：**上傳 AAB 前先完成所有會擋送審的宣告／表單**（廣告 ID、資料安全等），否則 versionCode 白燒。

## 最新建置交付（R112：三變體 APK＋AAB 1.0.190／10190，2026-11-09——Play API 36 合規版號 bump）

- **R112 本輪性質：版號 bump**（Play 回報 versionCode 10189 已被占用——上傳嘗試即占用；程式邏輯零改動）。版號同步五處：`app.config.ts`（version／versionCode／runtimeVersion）、`package.json`、`android\app\build.gradle`、`tests\expo-go-runtime-compat.test.ts`、`tests\android-device-compatibility-plugin.test.ts`；`.tmp\r108-verify-apks.cjs` 斷言同步。
- **建置入口**：`.tmp\build-apk-1.0.190.cmd`（分離啟動 `.tmp\r112-launch-build.cjs`）→ 六任務 `BUILD SUCCESSFUL in 27m 51s`、`GRADLE_EXIT=0`（log `.tmp\build-1.0.190.log`）。
- **產物（1.0.190／10190）**：paid APK 57,571,612（`dcf70dc247082097`）／AAB 51,861,408（`3d43780d38fc321c`）；free APK 57,571,616（`acc9d3e7b45a45e4`）／AAB 51,861,406（`098f6a7bf857b50d`）；subscription APK 57,571,632（`ead53d9b1357079f`）／AAB 51,861,471（`7d99724773a7242d`）。
- **後續**：10190 上傳當下被占用 → 見 R113。

## 最新建置交付（R111：三變體 APK＋AAB 1.0.189／10189，2026-11-03——ETA 配速表＋團騎＋relay）

- **R111 本輪性質：功能新增**（ETA 配速表 P0+P1+P2 全套＋團騎功能＋後端 relay 伺服器 `server/`）。建置入口：`.tmp\build-apk-1.0.189.cmd`（分離啟動 `.tmp\r111-launch-build.cmd`）→ 六任務 `BUILD SUCCESSFUL in 14m 29s`、`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.189-recheck.cmd`（log `.tmp\build-1.0.189-recheck.log`）：1m6s、`GRADLE_EXIT=0`、六任務全 `UP-TO-DATE`。
- **產物（1.0.189／10189，全部 V2 憑證 `51766319dfd24ed0...`／AAB SHA1 `1C:8E:BA:...`）**：paid APK 57,571,612 bytes（`0e78e4c9a281b694`）／AAB 51,861,396（`234a680da05b967c`）；free APK 57,571,616（`60156e72cbc022a2`）／AAB 51,861,400（`1727ae06b5651f90`）；subscription APK 57,571,632（`0cb90fe629fd5791`）／AAB 51,861,474（`139314ae8d5d9c65`）。
- **驗證**：`.tmp\r108-verify-apks.cjs`（版號斷言已更新 10189）→ `VERIFY_ALL_OK=1`；`.tmp\r55-pika-check.cjs` ×3 → `PIKA_GUARD_OK=1`。
- **交付**：`copy-apk-to-worksheet.cjs 1.0.189 10189` → COPY OK ×3（先刪 1.0.188）；`compress-apk-for-line-keep.cjs` → ZIP OK ×3（26,694,496／26,694,441／26,695,022 bytes）；`copy-aab-to-worksheet.cjs` → COPY OK ×3。
- **§7.6**：`cleanup-build-artifacts.cjs` 釋放 3,708.6 MB。
- **新增目錄**：`server/`（團騎 relay；`npm install && npm start`，PORT 預設 8787；部署說明見 `server/README.md`）。

## 最新建置交付（R109：三變體 APK＋AAB 1.0.187／10187，2026-10-29）

- **R109 本輪性質：四項優化**（磁碟清理 6.4 GB／推力比延伸三處 UI／ClimbProModal 自動彈出／背景追蹤維護 Hook 抽離）。建置入口：`.tmp\build-apk-1.0.187.cmd`（分離啟動）→ 六任務 `BUILD SUCCESSFUL in 28m 55s`、`GRADLE_EXIT=0`（heap 4096m 下六任務一次建置成功，無 OOM）；凍結複核 `.tmp\build-apk-1.0.187-recheck.cmd`：1m22s、`GRADLE_EXIT=0`、六任務關鍵任務全 `UP-TO-DATE`。
- **產物（1.0.187／10187，全部 V2 憑證 `51766319dfd24ed0...`／AAB SHA1 `1C:8E:BA:...`）**：paid APK 57,480,476 bytes（`52bb84eae325c2ba`）／AAB 51,821,530（`ad83a3969d371b6d`）；free APK 57,480,476（`3fd7ff061f381fb3`）／AAB 51,821,527（`8f4bfbea63ac6d8c`）；subscription APK 57,480,492（`d7253c981b40c625`）／AAB 51,821,601（`5629ead360418cdf`）。
- **驗證**：`.tmp\r108-verify-apks.cjs`（版號斷言 10187）→ `VERIFY_ALL_OK=1`；pika BG-4 三變體 `PIKA_GUARD_OK=1`。
- **交付**：`copy-apk-to-worksheet.cjs` → **COPY OK ×3**；`compress-apk-for-line-keep.cjs` → **ZIP OK ×3**（26,653,303／26,653,265／26,653,568 bytes）；`copy-aab-to-worksheet.cjs` → **COPY OK ×3**（舊 1.0.186 已清理）。
- **磁碟**：本輪清理釋放約 6.4 GB（.tmp 白名單制 770.9 MB＋intermediates 5,666.3 MB——後者為 Gradle 快取，建置自動重建）。

## 最新建置交付（R108：三變體 APK＋AAB 1.0.186／10186，2026-10-29——已被 R109 取代）

- **R108 本輪性質：推力比（功率體重比 W/kg）功能**。建置入口：`.tmp\build-apk-1.0.186.cmd`（分離啟動）——首次六任務在 `:app:packagePaidReleaseBundle` **Java heap space** 失敗（22m23s、`GRADLE_EXIT=1`）→ `android\gradle.properties` heap 2048m→**4096m** 後分兩段重跑：`.tmp\build-aab-1.0.186.cmd`（三個 bundle 任務，`GRADLE_EXIT=0`）＋`.tmp\build-apk2-1.0.186.cmd`（三個 assemble 任務，1m8s——free／subscription APK 為 R107 舊殘留需重新打包）。
- 凍結複核 `.tmp\build-apk-1.0.186-recheck.cmd`：`BUILD SUCCESSFUL in 1m 1s`，六任務關鍵任務全 `UP-TO-DATE` ⇒ 交付產物＝現行原始碼。
- **輸出路徑**：APK＝`android\app\build\outputs\apk\<variant>\release\app-<variant>-release.apk`；AAB＝`android\app\build\outputs\bundle\<variant>Release\app-<variant>-release.aab`。
- **產物（1.0.186／10186，全部 V2 憑證 `51766319dfd24ed0...`／AAB SHA1 `1C:8E:BA:...`）**：paid APK 57,475,376 bytes（`7ebc0ff2b0641905`）／AAB 51,819,185（`b700d186587530ec`）；free APK 57,475,380（`81f38d393f6d21d2`）／AAB 51,819,181（`659414608f519050`）；subscription APK 57,475,396（`84ebd768ddac0699`）／AAB 51,819,258（`8a98ee62d4165c03`）。
- **驗證**：`.tmp\r108-verify-apks.cjs` → `VERIFY_ALL_OK=1`（三變體套件名／版號 1.0.186／10186／label／ABI／APK 簽章／AAB jarsigner＋SHA1 全對）；pika BG-4 三變體 `PIKA_GUARD_OK=1`。
- **交付**：`copy-apk-to-worksheet.cjs` → **COPY OK ×3**；`compress-apk-for-line-keep.cjs` → **ZIP OK ×3**（26,649,562／26,649,529／26,649,478 bytes）；`copy-aab-to-worksheet.cjs` → **COPY OK ×3**。
- **⚠️ 教訓**：①六任務一次建置在 2048m heap 下 AAB 打包會 OOM（已提高至 4096m）②建置中斷後 free／subscription APK 可能殘留舊版號——交付前必須以 badging 驗證三變體版號（本輪即抓到 10185 殘留）。

## 最新建置交付（R107：三變體 APK＋AAB 1.0.185／10185，2026-10-21——已被 R108 取代）

- **R107 本輪性質：正式 AdMob ID 替換**。建置入口：`.tmp\build-apk-1.0.185.cmd`（分離啟動）→ 六任務 → `BUILD SUCCESSFUL in 29m 12s`、`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.185-recheck.cmd`：1m5s 全 UP-TO-DATE。
- **輸出路徑**：APK＝`android\app\build\outputs\apk\<variant>\release\app-<variant>-release.apk`；**AAB＝`android\app\build\outputs\bundle\<variant>Release\app-<variant>-release.aab`（⚠️ 與 APK 的目錄結構不同）**。
- **產物**：paid APK 57,457,952 bytes（`93079ebcd5810e34`）／AAB 51,809,233（`3e2911a4b00b60af`）；free APK 57,457,956（`92c60d2c6a93cc44`）／AAB 51,809,239（`e98ddc92f0f4ac61`）；subscription APK 57,457,972（`3fb5bac57e77dfe4`）／AAB 51,809,319（`ef745e75a626f932`）——全部 1.0.185／10185、V2 憑證 `51766319dfd24ed0...`／AAB SHA1 `1C:8E:BA:...`。
- **驗證**：`.tmp\r107-verify-apks.cjs` → `VERIFY_ALL_OK=1`（含 `ADMOB_APP_ID=PROD OK` ×3——APK manifest 內含正式 App ID）；pika BG-4 三變體 FOUND。
- **交付**：`copy-apk-to-worksheet.cjs` → **COPY OK ×3**；`compress-apk-for-line-keep.cjs` → **ZIP OK ×3**（26,645,329／26,645,360／26,645,498）；`copy-aab-to-worksheet.cjs` → **COPY OK ×3**。
- **廣告 ID**：正式 ID（發佈商 `ca-app-pub-8921484876808342`）已於本輪替換——`lib\app-variant.ts`／plugin／manifest 三處同步；新單元需數小時～數天投放。

## R106（三變體 APK＋AAB 1.0.184／10184，2026-10-21——已被 R107 取代）

- **R106 本輪性質：四種廣告格式（免費版營利）**。建置入口：`.tmp\build-apk-1.0.184.cmd`（分離啟動）→ 六任務 → `BUILD SUCCESSFUL in 25m 19s`、`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.184-recheck.cmd`：1m12s 全 UP-TO-DATE。
- **輸出路徑**：APK＝`android\app\build\outputs\apk\<variant>\release\app-<variant>-release.apk`；**AAB＝`android\app\build\outputs\bundle\<variant>Release\app-<variant>-release.aab`（⚠️ 與 APK 的目錄結構不同）**。
- **產物**：paid APK 57,457,840 bytes（`66086b9ac64d85f6`）／AAB 51,809,612（`3166fa76cadc0408`）；free APK 57,457,840（`81376b94f083257e`）／AAB 51,809,626（`1b65656db2b77c69`）；subscription APK 57,457,860（`ed466e5ecb3d88da`）／AAB 51,809,702（`482bb60d4d051a1a`）——全部 1.0.184／10184、V2 憑證 `51766319dfd24ed0...`／AAB SHA1 `1C:8E:BA:...`。
- **驗證**：`.tmp\r106-verify-apks.cjs` → `VERIFY_ALL_OK=1`；pika BG-4 三變體 FOUND。
- **交付**：`copy-apk-to-worksheet.cjs` → **COPY OK ×3**；`compress-apk-for-line-keep.cjs` → **ZIP OK ×3**；`copy-aab-to-worksheet.cjs` → **COPY OK ×3**。
- **⚠️ 廣告 ID**：四種格式目前皆為 Google 測試 ID（`lib\app-variant.ts`）——正式 ID 替換後需重建交付。

## R105（三變體 APK＋AAB 1.0.183／10183，2026-10-20——已被 R106 取代）

- **R105 本輪性質：三種付費模式變體（paid／free／subscription）**。建置入口：`.tmp\build-apk-1.0.183.cmd`（分離啟動）→ `gradlew.bat assemblePaidRelease assembleFreeRelease assembleSubscriptionRelease bundlePaidRelease bundleFreeRelease bundleSubscriptionRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`（4 個 `PLAY_UPLOAD_*` 簽章環境變數；不跑 `expo prebuild`）→ `BUILD SUCCESSFUL in 16m 57s`、`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.183-recheck.cmd`：1m 六任務全 UP-TO-DATE。
- **輸出路徑**：APK＝`android\app\build\outputs\apk\<variant>\release\app-<variant>-release.apk`；**AAB＝`android\app\build\outputs\bundle\<variant>Release\app-<variant>-release.aab`（⚠️ 與 APK 的目錄結構不同）**。
- **產物**：paid APK 57,443,204 bytes（`1e4fe41c1ecc9c15`）／AAB 51,801,788（`da420cf98151fd24`）；free APK 57,443,208（`d718d6411d50502a`）／AAB 51,801,792（`ab278fa1a5a4f82b`）；subscription APK 57,443,224（`07e0c29641bd300d`）／AAB 51,801,872（`c9fbfaa088a9e919`）——全部 1.0.183／10183、V2 憑證 `51766319dfd24ed0...`／AAB SHA1 `1C:8E:BA:...`。
- **驗證**：`.tmp\r105-verify-apks.cjs` → `VERIFY_ALL_OK=1`（三變體套件名／版號／label／ABI／APK 簽章／AAB jarsigner＋SHA1）；pika BG-4 三變體 FOUND（`.tmp\r55-pika-check.cjs <apk>`）。
- **交付**：`node scripts\copy-apk-to-worksheet.cjs 1.0.183 10183` → **COPY OK ×3**；`node scripts\compress-apk-for-line-keep.cjs 1.0.183 10183` → **ZIP OK ×3**；`node scripts\copy-aab-to-worksheet.cjs 1.0.183 10183` → **COPY OK ×3**（AAB 檔名 `bike_assistant[-free|-subscription]-<v>-<c>-release.aab`）。
- **Play AAB**：paid（Play 既有 App）用 `bundlePaidRelease`；free／subscription 上架時用 `bundleFreeRelease`／`bundleSubscriptionRelease`。

## R104（雙變體 APK 1.0.182／10182，2026-10-20——已被 R105 取代）

- **R104 本輪性質：雙變體架構（standard＋ad 廣告版）**。建置入口：`.tmp\build-apk-1.0.182.cmd`（分離啟動）→ `gradlew.bat assembleStandardRelease assembleAdRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`（4 個 `PLAY_UPLOAD_*` 簽章環境變數；不跑 `expo prebuild`）→ `BUILD SUCCESSFUL in 13m 46s`、`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.182-recheck.cmd`：1m49s 全 UP-TO-DATE。
- **輸出路徑**：`android\app\build\outputs\apk\standard\release\app-standard-release.apk`（57,442,712 bytes、SHA-256[:16] `82823590cf784f39`）與 `android\app\build\outputs\apk\ad\release\app-ad-release.apk`（57,442,732 bytes、`9b6061b530614019`）。
- **驗證**：`.tmp\r104-verify-apks.cjs` → `VERIFY_ALL_OK=1`（套件名／版號 1.0.182／10182／label／ABI／V2 憑證 `51766319dfd24ed0...`）；pika BG-4 兩變體 FOUND（`.tmp\r55-pika-check.cjs <apk>` 支援路徑參數）。
- **交付**：`node scripts\copy-apk-to-worksheet.cjs 1.0.182 10182` → **COPY OK ×2**（桌面 `bike_assistant-1.0.182-10182-arm-release.apk`＋`bike_assistant-ad-1.0.182-10182-arm-release.apk`）；`node scripts\compress-apk-for-line-keep.cjs 1.0.182 10182` → **ZIP OK ×2**。
- **Play AAB（雙變體）**：standard 用 `bundleStandardRelease`（`bundle\standard\release\`）；ad 用 `bundleAdRelease`（`bundle\ad\release\`，廣告版上架時）。
- **⚠️ 環境陷阱**：pnpm 12 重裝無視 `node-linker=hoisted`（`.npmrc`）→ 需 `pnpm install --config.node-linker=hoisted`＋重跑 `scripts\patch-expo-location-records.cjs`＋清理 `android\build`／`android\.gradle`／`android\app\build`；AdMob meta-data 需 `tools:replace="android:value"`；v17 `BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER`。

## R103（Play 上傳 AAB 1.0.181／10181，2026-10-20）

- **R103 本輪性質：版號 bump ＋ Play 上傳 AAB 重建**（Play 回報 versionCode 10180 也已被占用；10179、10180 皆被上傳嘗試占用）。版號同步 1.0.180／10180 → **1.0.181／10181**（`app.config.ts` version／versionCode／runtimeVersion、`package.json`、`android\app\build.gradle`、兩個版號測試）；程式邏輯零改動。
- **驗證**：版號測試 2 檔 6 passed；`tsc --noEmit` 0 錯；改動檔 ESLint 0 errors。
- **AAB 建置**：`.tmp\build-aab-1.0.181.cmd`（分離啟動 `.tmp\r103-launch-aab.cmd`）於 `android\` 執行 `gradlew.bat bundleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數（本機 `release.keystore`）；不執行 `expo prebuild`。log `.tmp\build-aab-1.0.181.log`：`BUILD SUCCESSFUL in 5m 29s`、`GRADLE_EXIT=0`。
- **版號落地證據**：`android\app\build\generated\source\buildConfig\release\com\jason123453021\bikeassistant\BuildConfig.java` → `VERSION_CODE = 10181`、`VERSION_NAME = "1.0.181"`。
- **AAB 驗證**：`jarsigner -verify -verbose -certs`（JDK 17）→ `jar verified.`、Signed by `CN=BikeAssistant`；`keytool -printcert -jarfile` → SHA1 **`1C:8E:BA:07:B7:52:A9:01:88:10:77:A5:FD:EF:5F:6E:F6:B2:53:22`** ✓（Play 期望的原始憑證）；驗證工具 `.tmp\r102-verify-aab.cjs`。
- **AAB 交付**：**47,166,866 bytes**、SHA-256[:16] `aaee44ef9b666c1a`；原位 `android\app\build\outputs\bundle\release\app-release.aab`；備份 `.tmp\app-release-1.0.181.aab`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.181-10181-release.aab`（`.tmp\r103-copy-aab.cjs` → `COPY OK`，三份雜湊一致）。
- **Play 上傳**：上傳 **1.0.181-10181** 的 AAB（不要再傳 1.0.179／1.0.180）；⚠️ R99 上傳金鑰重設（登記 `1C:8E:BA`）核准前上傳仍會被拒。
- **教訓**：Play 的 versionCode 一經上傳嘗試即被永久占用——上傳被拒後下一次交付必須先 bump versionCode；連續兩次占用（10179、10180）後，若再發生應先至 Play Console 版本庫查已被占用的最高代碼。

## R102（Play 上傳 AAB 1.0.180／10180，2026-10-19——10180 亦被占用，已被 R103 取代）

- **R102 本輪性質：版號 bump ＋ Play 上傳 AAB 重建**（Play 回報 versionCode 10179 已被占用）。版號同步 1.0.179／10179 → **1.0.180／10180**（`app.config.ts` version／versionCode／runtimeVersion、`package.json`、`android\app\build.gradle`、兩個版號測試）；程式邏輯零改動。
- **驗證**：版號測試 2 檔 6 passed；`tsc --noEmit` 0 錯；改動檔 ESLint 0 errors。
- **AAB 建置**：`.tmp\build-aab-1.0.180.cmd`（分離啟動 `.tmp\r102-launch-aab.cmd`）於 `android\` 執行 `gradlew.bat bundleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數（本機 `release.keystore`）；不執行 `expo prebuild`。log `.tmp\build-aab-1.0.180.log`：`BUILD SUCCESSFUL in 12m 1s`、`GRADLE_EXIT=0`（app.config 版號變更 → JS bundle 重新打包）。
- **版號落地證據**：`android\app\build\generated\source\buildConfig\release\com\jason123453021\bikeassistant\BuildConfig.java` → `VERSION_CODE = 10180`、`VERSION_NAME = "1.0.180"`。
- **AAB 驗證**：`jarsigner -verify -verbose -certs`（JDK 17）→ `jar verified.`、Signed by `CN=BikeAssistant`；`keytool -printcert -jarfile` → SHA1 **`1C:8E:BA:07:B7:52:A9:01:88:10:77:A5:FD:EF:5F:6E:F6:B2:53:22`** ✓（Play 期望的原始憑證）；驗證工具 `.tmp\r102-verify-aab.cjs`。
- **AAB 交付**：**47,166,868 bytes**、SHA-256[:16] `a79d320d4dee6a5b`；原位 `android\app\build\outputs\bundle\release\app-release.aab`；備份 `.tmp\app-release-1.0.180.aab`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.180-10180-release.aab`（`.tmp\r102-copy-aab.cjs` → `COPY OK`，三份雜湊一致）。
- **Play 上傳**：上傳 **1.0.180-10180** 的 AAB（不要再傳 1.0.179-10179）；⚠️ R99 上傳金鑰重設（登記 `1C:8E:BA`）核准前上傳仍會被拒。
- **教訓**：Play 的 versionCode 一經上傳嘗試即被永久占用——上傳被拒後下一次交付必須先 bump versionCode。

## R96（Play 上傳 AAB 1.0.178／10178，2026-10-14，已被 R101／R102 取代）

- **R96 本輪性質：最後健檢＋Play 上傳 AAB**。健檢：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **231／1267 全過 0 failed**；原始碼與已交付 APK 同源（R95 凍結複核 `UP-TO-DATE`）。
- **AAB 建置**：`.tmp\build-aab-1.0.178.cmd` 於 `android\` 執行 `gradlew.bat bundleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數（與 APK 同組）；不執行 `expo prebuild`；分離啟動 `.tmp\r96-launch-aab.cmd`。log `.tmp\build-aab-1.0.178.log`：`BUILD SUCCESSFUL in 1m`、`GRADLE_EXIT=0`（JS bundle 重用 APK 建置的 UP-TO-DATE 產物＝與交付 APK 同源）。
- **AAB 驗證**：`jarsigner -verify -verbose -certs`（`C:\Program Files\Microsoft\jdk-17.0.20.101-hotspot\bin\jarsigner.exe`）exit 0——Signed by `CN=BikeAssistant, OU=Mobile, O=BikeAssistant, L=Taipei, ST=Taiwan, C=TW`（Play 上傳金鑰；Play 上傳後以 App Signing 金鑰重新簽署）；版號 10178／1.0.178 來自同一 `build.gradle`。
- **AAB 交付**：**47,164,641 bytes**、SHA-256 前 16 碼 `3c213b0a4e2d24d0`；原位 `android\app\build\outputs\bundle\release\app-release.aab`；備份 `.tmp\app-release-1.0.178.aab`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.178-10178-release.aab`（`.tmp\r96-copy-aab.cjs` → `COPY OK`，三份雜湊一致；**使用者明示要求的 Play 上傳產物交付**——AAB 不在 §6.5 的 APK 例外內，屬使用者直接指示）。
- **Play 上傳**：Play Console → Create new release → 上傳 AAB（首次需完成 App Signing 設定——「由 Google 管理簽章金鑰」）；versionCode 10178 須高於 Play 現有版本；Play 依裝置 ABI 自動分流。

## R95（1.0.178／10178 APK，2026-10-14）

- **R95 本輪性質：功能還原（混合契約）**（還原前景自動暫停——僅前台生效；背景任務維持 R92 連續記錄不自動暫停）。程式面改動：`app/(tabs)/map.tsx`（以 `git show 2de2344` 精確還原 GPS 低速暫停／恢復、看門狗、加速度計 500ms、登山建議、拒絕樣本恢復、`resumedFromAutomaticPause` 閘門；**全部加 `isAppForegroundRef` 前景閘門**；imports×4＋常數＋refs×2）、`lib/settings-context.tsx`（`idleAutoPauseEnabled` interface＋預設值）、`app/(tabs)/settings.tsx`（開關 ToggleRow 還原；秒數輸入不還原）；新增 `tests/r95-foreground-auto-pause-hybrid.test.ts`（6 tests）；改寫 6 個 R92 守衛；版號同步四處＋`package.json`。
- `.tmp\build-apk-1.0.178.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r95-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.178.log`：`BUILD SUCCESSFUL in 5m 33s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.178-recheck.cmd`／`.tmp\build-1.0.178-recheck.log`：`BUILD SUCCESSFUL in 45s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝ 現行原始碼產物。
- APK **54,601,652 bytes**、SHA-256 前 16 碼 `2441cad7b0aa7a94`；`versionName 1.0.178`／`versionCode 10178`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`PIKA_GUARD_OK=1`。
- 交付一致性：`.tmp\r95-delivery-check.cjs` → 三份皆 `2441cad7b0aa7a94`、`DISTINCT_SHA=1`、**`RESTORED_OK=1`**（`shouldRunMissingSampleWatchdog` FOUND——匯入函式名落地證據；`resumedFromAutomaticPause` 等區域識別字被 Hermes 壓縮屬預期，落地證據＝守衛測試＋凍結複核，R76 慣例）、`KEPT_OK=1`、`STILL_REMOVED_OK=1`、`ZIP_PRESENT=1`。
- 交付：`node scripts\copy-apk-to-worksheet.cjs 1.0.178 10178` → 先刪舊版 1.0.177，再複製 → `COPY OK`；§6.6：`node scripts\compress-apk-for-line-keep.cjs 1.0.178 10178` → `ZIP OK`（`bike_assistant-1.0.178-10178-release.zip`，24,406,293 bytes）。
- APK 原位：`android\app\build\outputs\apk\release\app-release.apk`；專案備份：`.tmp\app-release-1.0.178-arm.apk`（`PROMOTE OK`）；桌面交付：`C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.178-10178-arm-release.apk`；LINE Keep zip：`C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.178-10178-release.zip`（上傳 Keep 由使用者手動完成）。

## R94（1.0.177／10177，2026-10-14，已被 R95 取代）

- **R94 本輪性質：計算模型強化**（功率計算納入氣壓＋體感溫度熱應力）。程式面改動：`lib/weather-service.ts`（`surface_pressure` 抓取＋`pressurePa` 欄位）、`lib/power-calc.ts`（`calcAirDensity` 第三參數）、`lib/power-guide.ts`（`resolveHeatStressPowerFactor`＋`heatStressFactor`）、`app/(tabs)/map.tsx`（4 處氣壓接線＋`RideInsightPanel` 傳體感溫度）、`lib/background-location.ts`（`environment.pressurePa`）、`app/(tabs)/navigate.tsx`（顯示用空氣密度帶氣壓）、`components/ride-insight-panel.tsx`（`apparentTemperatureC` prop）；新增 `tests/power-environment-hardening.test.ts`（6 tests）；版號同步四處＋`package.json`。
- `.tmp\build-apk-1.0.177.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r94-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.177.log`：`BUILD SUCCESSFUL in 5m 51s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.177-recheck.cmd`／`.tmp\build-1.0.177-recheck.log`：`BUILD SUCCESSFUL in 44s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝ 現行原始碼產物。
- APK **54,587,316 bytes**、SHA-256 前 16 碼 `3242ea2989a00c6e`；`versionName 1.0.177`／`versionCode 10177`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`PIKA_GUARD_OK=1`。
- 交付一致性：`.tmp\r94-delivery-check.cjs` → 三份皆 `3242ea2989a00c6e`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（`surface_pressure` FOUND——URL 字面常數落地證據；熱應力為純邏輯無新字串，落地證據＝守衛測試＋凍結複核，R76 慣例）、`KEPT_OK=1`、`STILL_REMOVED_OK=1`、`ZIP_PRESENT=1`。
- 交付：`node scripts\copy-apk-to-worksheet.cjs 1.0.177 10177` → 先刪舊版 1.0.176，再複製 → `COPY OK`；§6.6：`node scripts\compress-apk-for-line-keep.cjs 1.0.177 10177` → `ZIP OK`（`bike_assistant-1.0.177-10177-release.zip`，24,398,356 bytes）。
- APK 原位：`android\app\build\outputs\apk\release\app-release.apk`；專案備份：`.tmp\app-release-1.0.177-arm.apk`（`PROMOTE OK`）；桌面交付：`C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.177-10177-arm-release.apk`；LINE Keep zip：`C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.177-10177-release.zip`（上傳 Keep 由使用者手動完成）。

## R93（1.0.176／10176，2026-10-14，已被 R94 取代）

- **R93 本輪性質：顯示簡化**（風向只顯示順風／逆風——移除八方方位、側風分類、風強文字）。程式面改動：`lib/weather-service.ts`（`getRelativeWindInfo` 二分類＋`getAbsoluteWindLabel` 移除方位＋移除 `getCompassLabel`／`COMPASS_LABELS`／`windIntensityI18nKey`）、`components/weather-strip.tsx`（移除風強文字）、`app/(tabs)/navigate.tsx`（fallback 改風速）、`components/map-styles.ts`（移除 `weatherIntensity` 樣式）、3 個守衛測試同步；版號同步四處＋`package.json`。
- `.tmp\build-apk-1.0.176.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r93-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.176.log`：`BUILD SUCCESSFUL in 5m 1s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.176-recheck.cmd`／`.tmp\build-1.0.176-recheck.log`：`BUILD SUCCESSFUL in 44s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝ 現行原始碼產物。
- APK **54,586,424 bytes**、SHA-256 前 16 碼 `e6c078c7be0144bc`；`versionName 1.0.176`／`versionCode 10176`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`PIKA_GUARD_OK=1`。
- 交付一致性：`.tmp\r93-delivery-check.cjs` → 三份皆 `e6c078c7be0144bc`、`DISTINCT_SHA=1`、**`REMOVED_OK=1`**（`左側風`／`右側風` ABSENT）、`KEPT_OK=1`（`順風`／`逆風`／既有功能全 FOUND）、`STILL_REMOVED_OK=1`、`ZIP_PRESENT=1`。
- 交付：`node scripts\copy-apk-to-worksheet.cjs 1.0.176 10176` → 先刪舊版 1.0.175，再複製 → `COPY OK`；§6.6：`node scripts\compress-apk-for-line-keep.cjs 1.0.176 10176` → `ZIP OK`（`bike_assistant-1.0.176-10176-release.zip`，24,398,545 bytes）。
- APK 原位：`android\app\build\outputs\apk\release\app-release.apk`；專案備份：`.tmp\app-release-1.0.176-arm.apk`（`PROMOTE OK`）；桌面交付：`C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.176-10176-arm-release.apk`；LINE Keep zip：`C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.176-10176-release.zip`（上傳 Keep 由使用者手動完成）。

## R92（1.0.175／10175，2026-10-14，已被 R93 取代）

- **R92 本輪性質：功能移除 ＋ 錯誤修正**（自動暫停全移除——前景＋背景；修正「背景執行時中斷紀錄與軌跡」）。程式面改動：`map.tsx` 移除 GPS 自動暫停／恢復、缺樣本看門狗、加速度計靜止判定、idle_monitor 效應與分支、bg 快照 autoPause 欄位、SET_AUTO_PAUSED_SECONDS；`background-location.ts` 移除 `advanceBackgroundAutoPause`（時間永遠累積）；`settings-context.tsx`＋`settings.tsx` 移除 `idleAutoPauseEnabled`／`idleAutoPauseSeconds`；9 檔守衛測試改寫；版號同步四處＋`package.json`。
- `.tmp\build-apk-1.0.175.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r92-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.175.log`：`BUILD SUCCESSFUL in 5m 28s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.175-recheck.cmd`／`.tmp\build-1.0.175-recheck.log`：`BUILD SUCCESSFUL in 47s`，三關鍵任務全 `UP-TO-DATE`。
- APK **54,587,448 bytes**、SHA-256 前 16 碼 `619de56c8e5d54fd`；`versionName 1.0.175`／`versionCode 10175`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`PIKA_GUARD_OK=1`。
- 交付一致性：`.tmp\r92-delivery-check.cjs` → 三份皆 `619de56c8e5d54fd`、`DISTINCT_SHA=1`、**`REMOVED_OK=1`**（App 層自動暫停字串已從 bundle 消失）、**`KEPT_OK=1`**、**`STILL_REMOVED_OK=1`**、`ZIP_PRESENT=1`。
- 交付：`node scripts\copy-apk-to-worksheet.cjs 1.0.175 10175` → `COPY OK`；§6.6：`node scripts\compress-apk-for-line-keep.cjs 1.0.175 10175` → `ZIP OK`（`bike_assistant-1.0.175-10175-release.zip`，24,399,206 bytes）。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## R91 建置交付（1.0.174／10174，2026-10-14）

- **R91 本輪性質：功能入口重構**（釘選「路線建立」只跳轉路線頁；主要功能回歸 `/route-builder` 頁）。程式面改動：`map.tsx` 移除 `RouteBuilderModal`＋routeBuilder state/handlers/imports、`handleOpenRouteBuilder` 改 `router.push("/navigate")`；`navigate.tsx` 加回「路線建立」快速動作；`route-builder.tsx` 補 `KeyboardAvoidingView`＋`keyboardShouldPersistTaps`；`leaflet-map.tsx` 移除 `routeWaypoints` prop／effect／WebView case；刪除 `route-builder-modal.tsx`（備份 `.tmp/r91-removed-route-builder-modal/`）；r87 測試需求 12 重寫、r90 測試改指 route-builder 頁；版號同步四處＋`package.json`。
- `.tmp\build-apk-1.0.174.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r91-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.174.log`：`BUILD SUCCESSFUL in 7m 31s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.174-recheck.cmd`／`.tmp\build-1.0.174-recheck.log`：`BUILD SUCCESSFUL in 1m 11s`，三關鍵任務全 `UP-TO-DATE`。
- APK **54,604,472 bytes**、SHA-256 前 16 碼 `505a29609ed8a1f1`；`versionName 1.0.174`／`versionCode 10174`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`PIKA_GUARD_OK=1`。
- 交付一致性：`.tmp\r91-delivery-check.cjs` → 三份皆 `505a29609ed8a1f1`、`DISTINCT_SHA=1`、**`REMOVED_OK=1`**（`setRouteWaypoints`／`route-waypoint-marker` 已消失——modal 移除的落地證據）、**`KEPT_OK=1`**、**`STILL_REMOVED_OK=1`**、`ZIP_PRESENT=1`。
- 交付：`node scripts\copy-apk-to-worksheet.cjs 1.0.174 10174` → 先刪舊版 1.0.173，再複製 → `COPY OK`；§6.6：`node scripts\compress-apk-for-line-keep.cjs 1.0.174 10174` → `ZIP OK`（`bike_assistant-1.0.174-10174-release.zip`，24,407,797 bytes）。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## R90 建置交付（1.0.173／10173，2026-10-14）

- **R90 本輪性質：UI 錯誤修正**（路線建立／自訂課表彈窗被輸入法遮蓋）。程式面改動：`components/route-builder-modal.tsx` 與 `app/workouts.tsx` 編輯器 Modal 包 `KeyboardAvoidingView`（`behavior="padding"`）＋`keyboardShouldPersistTaps="handled"`；新增 `tests/r90-keyboard-modal-resilience.test.ts` 2 tests；版號同步四處＋`package.json`。
- `.tmp\build-apk-1.0.173.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r90-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.173.log`：`BUILD SUCCESSFUL in 7m 46s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.173-recheck.cmd`／`.tmp\build-1.0.173-recheck.log`：`BUILD SUCCESSFUL in 1m 1s`，三關鍵任務全 `UP-TO-DATE`。
- APK **54,615,992 bytes**、SHA-256 前 16 碼 `6bb759345850f575`；`versionName 1.0.173`／`versionCode 10173`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`PIKA_GUARD_OK=1`。
- 交付一致性：`.tmp\r90-delivery-check.cjs` → 三份皆 `6bb759345850f575`、`DISTINCT_SHA=1`、**`KEPT_OK=1`**（11 個既有標記全 FOUND——UI 修正無新字串，落地證據＝守衛測試＋凍結複核，R76 慣例）、**`STILL_REMOVED_OK=1`**、`ZIP_PRESENT=1`。
- 交付：`node scripts\copy-apk-to-worksheet.cjs 1.0.173 10173` → `COPY OK`；§6.6：`node scripts\compress-apk-for-line-keep.cjs 1.0.173 10173` → `ZIP OK`（`bike_assistant-1.0.173-10173-release.zip`，24,411,806 bytes）。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## R89 建置交付（1.0.172／10172，2026-10-14）

- **R89 本輪性質：九項功能邏輯優化**（偏離重新規劃／即時分段／DEM 海拔／rTSS／自訂課表／降雨警示／汗率校正（既有確認）／抵達提示／課表中途調整）。程式面改動：新增 `lib/elevation-correction.ts`、`lib/live-segment-tracker.ts`、`lib/custom-workouts.ts`、`components/live-segment-banner.tsx`；修改 `lib/tss-calc.ts`、`lib/workout-session.ts`、`lib/weather-service.ts`、`lib/feedback-service.ts`、`lib/ride-context.tsx`、`components/workout-progress-panel.tsx`、`app/workouts.tsx`、`app/(tabs)/map.tsx`；13 語系 i18n 39 鍵；新增 7 測試檔 40 tests；版號同步四處＋`package.json`。
- `.tmp\build-apk-1.0.172.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r89-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.172.log`：`BUILD SUCCESSFUL in 7m 9s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.172-recheck.cmd`／`.tmp\build-1.0.172-recheck.log`：`BUILD SUCCESSFUL in 1m 38s`，三關鍵任務全 `UP-TO-DATE`。
- APK **54,615,856 bytes**、SHA-256 前 16 碼 `ae4f1d21868d3635`；`versionName 1.0.172`／`versionCode 10172`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`PIKA_GUARD_OK=1`。
- 交付一致性：`.tmp\r89-delivery-check.cjs` → 三份皆 `ae4f1d21868d3635`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（10 個 R89 標記全 FOUND）、**`STILL_REMOVED_OK=1`**、**`KEPT_OK=1`**、`ZIP_PRESENT=1`。
- 交付：`node scripts\copy-apk-to-worksheet.cjs 1.0.172 10172` → 先刪舊版 1.0.171，再複製 → `COPY OK`；§6.6：`node scripts\compress-apk-for-line-keep.cjs 1.0.172 10172` → `ZIP OK`（`bike_assistant-1.0.172-10172-release.zip`，24,411,783 bytes）。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## R88 建置交付（1.0.171／10171，2026-10-13）

- **R88 本輪性質：優化**（磁碟釋放 2,031.7 MB＋歷史軌跡熟悉度加權；無新增使用者可見字串）。程式面改動：新增 `lib/route-familiarity.ts`；`route-service.ts` 的 `selectBikeRouteCandidate`／`fetchBikeRoute`／`fetchBikeRouteViaWaypoints` 加可選 `familiarCells`；`map.tsx` 以 useMemo 建立並傳入兩個規劃入口；新增 `tests/route-familiarity.test.ts` 6 tests；版號同步四處＋`package.json`。
- `.tmp\build-apk-1.0.171.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r86-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.171.log`：`BUILD SUCCESSFUL in 6m 18s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.171-recheck.cmd`／`.tmp\build-1.0.171-recheck.log`：`BUILD SUCCESSFUL in 56s`，三關鍵任務全 `UP-TO-DATE`。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,571,452 bytes、SHA-256[:16] `83a3bb7e6d14e69b`；專案備份 `.tmp\app-release-1.0.171-arm.apk`（`PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.171-10171-arm-release.apk`；**LINE Keep zip** `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.171-10171-release.zip`（24,390,540 bytes）。
- R87 產物（已被取代）：1.0.170／10170，APK 54,566,256 bytes、SHA-256[:16] `cdcf00f079fe0c11`。

## R87 建置交付（1.0.170／10170，2026-10-13）

- **R87 本輪性質：功能新增 ＋ 行為變更**（路線建立掛勾釘選＋對標 Strava 規劃＋岔路語音／調暗喚醒放大／偏離提醒彈窗）。程式面改動：`navigate.tsx` 移除路線建立入口；`PinAddressOverlay` 加 `onOpenRouteBuilder`；新增 `components/route-builder-modal.tsx`；`leaflet-map.tsx` 新增 `routeWaypoints` prop；`map.tsx` route-builder 接線＋導航提醒（`speakTurnAlert`／`speakOffRouteAlert`／`wakeUp`＋zoom 18／偏離彈窗）；`route-service.ts` 門檻 1.3→1.15＋時間效益條件；13 語系 `nav` 6 鍵；新增 `tests/r87-pin-route-builder-navigation.test.ts` 11 tests；版號同步四處＋`package.json`。
- `.tmp\build-apk-1.0.170.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r86-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.170.log`：`BUILD SUCCESSFUL in 6m 2s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.170-recheck.cmd`／`.tmp\build-1.0.170-recheck.log`：`BUILD SUCCESSFUL in 56s`，三關鍵任務全 `UP-TO-DATE`。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,566,256 bytes、SHA-256[:16] `cdcf00f079fe0c11`；專案備份 `.tmp\app-release-1.0.170-arm.apk`（`PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.170-10170-arm-release.apk`；**LINE Keep zip** `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.170-10170-release.zip`（24,389,213 bytes）。
- R86 產物（已被取代）：1.0.169／10169，APK 54,549,032 bytes、SHA-256[:16] `033b6137bcbe2569`。

## R86 建置交付（1.0.169／10169，2026-10-13）

- **R86 本輪性質：功能新增**（釘選導航——搜尋彈窗移至上方／黃點預覽／計算路線後沿途軌跡；體感溫度已於 1.0.168 交付）。程式面改動：`components/leaflet-map.tsx` 新增 `pinnedDestination`／`pinRoutePolyline` props＋訊息；`app/(tabs)/map.tsx` 接線＋`fitToCoordinates`＋搜尋 Alert 改 notice；新增 `tests/pin-navigation-preview.test.ts` 5 tests；版號同步四處＋`package.json`。
- `.tmp\build-apk-1.0.169.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r86-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.169.log`：`BUILD SUCCESSFUL in 5m 44s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.169-recheck.cmd`／`.tmp\build-1.0.169-recheck.log`：`BUILD SUCCESSFUL in 45s`，三關鍵任務全 `UP-TO-DATE`。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,549,032 bytes、SHA-256[:16] `033b6137bcbe2569`；專案備份 `.tmp\app-release-1.0.169-arm.apk`（`PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.169-10169-arm-release.apk`；**LINE Keep zip** `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.169-10169-release.zip`（24,381,932 bytes）。
- R85 產物（已被取代）：1.0.168／10168，APK 54,545,868 bytes、SHA-256[:16] `04a5573b87106fce`。

## R85 建置交付（1.0.168／10168，2026-10-13）

- **R85 本輪性質：錯誤修正**（歷史數據對標 Strava——移動時間塌縮／均速暴衝／平均功率暴衝）。程式面改動：`lib/activity-statistics.ts` 新增 `resolveMovingGapIntervalSec`；`app/(tabs)/map.tsx`／`lib/background-location.ts`／`lib/ride-recovery/ride-session-recovery.ts` 三處長區間接線；`lib/ride-record-normalizer.ts` 放寬＋塌縮修復＋均速夾 120；`lib/ride-detail-helpers.ts` 功率分母反推；新增 `tests/strava-moving-time-alignment.test.ts` 10 tests。
- `.tmp\build-apk-1.0.168.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r85-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.168.log`：`BUILD SUCCESSFUL in 1m 25s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.168-recheck.cmd`／`.tmp\build-1.0.168-recheck.log`：`BUILD SUCCESSFUL in 45s`，三關鍵任務全 `UP-TO-DATE`。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,545,868 bytes、SHA-256[:16] `04a5573b87106fce`；專案備份 `.tmp\app-release-1.0.168-arm.apk`（`PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.168-10168-arm-release.apk`；**LINE Keep zip** `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.168-10168-release.zip`（24,381,167 bytes）。
- R84 產物（已被取代）：1.0.167／10167，APK 54,543,464 bytes、SHA-256[:16] `589372eb7bd8dbb0`。

## R84 建置交付（1.0.167／10167，2026-10-12；同日 R77～R83）

- **R84 本輪性質：功能新增**（ClimbPro 爬坡橫幅，地圖上方 Garmin 式）。程式面改動：新增 `components\\climb-pro-banner.tsx`（memo 葉節點，重用 `lib\\climb-pro.ts` 偵測與 `RideInsightPanel` 取樣常數）；`app\\(tabs)\\map.tsx` 渲染 `<ClimbProBanner />`（課表作用中 `topOffset` 讓位）；13 個 i18n 新增 `insight.climbRemainingAscent`；新增 `tests\\climb-pro-banner.test.ts` 5 tests；版號同步四處＋`package.json`。
- `.tmp\\build-apk-1.0.167.cmd` 於 `android\\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\\nvm4w\\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\\r84-launch-build.cmd`）。
- 建置 log `.tmp\\build-1.0.167.log`：`BUILD SUCCESSFUL in 5m 9s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\\build-apk-1.0.167-recheck.cmd`／`.tmp\\build-1.0.167-recheck.log`：`BUILD SUCCESSFUL in 48s`，三關鍵任務全 `UP-TO-DATE`。
- 產物：原位 `android\\app\\build\\outputs\\apk\\release\\app-release.apk`＝54,543,464 bytes、SHA-256[:16] `589372eb7bd8dbb0`；專案備份 `.tmp\\app-release-1.0.167-arm.apk`（`PROMOTE OK`）；桌面交付 `C:\\Users\\YEE\\Desktop\\工作表\\bike_assistant-1.0.167-10167-arm-release.apk`；**LINE Keep zip** `C:\\Users\\YEE\\Desktop\\工作表\\bike_assistant-1.0.167-10167-release.zip`（24,378,796 bytes）。
- R83 產物（已被取代）：1.0.166／10166，APK 54,539,732 bytes、SHA-256[:16] `a98bf83bf7f7dca5`。

## 前次建置交付（R83：1.0.166／10166，2026-10-12；同日 R77～R82）

- **R83 本輪性質：功能移除**（即時體力）。程式面改動：刪除 `lib\stamina-model.ts`＋`tests\stamina-model.test.ts`（備份 `.tmp\r83-removed-stamina\`）；`lib\power-guide.ts` 搬入 `sustainablePowerForDurationW`＋`estimateWPrimeJ`；`components\ride-insight-panel.tsx` 移除體力顯示/狀態機/每秒推進；`lib\settings-context.tsx` 移除 `staminaEnabled`；13 個 i18n 移除兩鍵；`tests\ride-insight-i18n.test.ts`／`tests\power-guide.test.ts` 同步；版號同步四處＋`package.json`。
- `.tmp\build-apk-1.0.166.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r83-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.166.log`：`BUILD SUCCESSFUL in 5m 15s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.166-recheck.cmd`／`.tmp\build-1.0.166-recheck.log`：三關鍵任務全 `UP-TO-DATE`。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,539,732 bytes、SHA-256[:16] `a98bf83bf7f7dca5`；專案備份 `.tmp\app-release-1.0.166-arm.apk`（`PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.166-10166-arm-release.apk`；**LINE Keep zip** `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.166-10166-release.zip`（24,376,686 bytes）。
- R82 產物（已被取代）：1.0.165／10165，APK 54,543,340 bytes、SHA-256[:16] `3c7b616ac6e81565`。

## 前次建置交付（R82：1.0.165／10165，2026-10-12；同日 R77～R81）

- **R82 本輪性質：計算模型盤點 ＋ 缺口補齊**（補水補給邏輯）。程式面改動：`lib\ride-context.tsx`（`RideState.currentEnvironmentLoad`＋`SWEAT_UPDATE.environmentLoad?`）；`app\(tabs)\map.tsx`（GPS 樣本 `supplyPlanInput` 加 `gradePct: grade`；`SWEAT_UPDATE` dispatch 帶 `environmentLoad`；fallback 改用實際天氣／坡度／環境負荷；確認補水過渡計畫改用 `state.currentEnvironmentLoad`）；新增 `tests\supply-factor-wiring.test.ts` 5 tests；版號同步四處＋`package.json`。
- `.tmp\build-apk-1.0.165.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r82-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.165.log`：`BUILD SUCCESSFUL in 5m 9s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.165-recheck.cmd`／`.tmp\build-1.0.165-recheck.log`。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,543,340 bytes、SHA-256[:16] `3c7b616ac6e81565`；專案備份 `.tmp\app-release-1.0.165-arm.apk`（`PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.165-10165-arm-release.apk`；**LINE Keep zip** `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.165-10165-release.zip`（24,379,891 bytes）。
- R81 產物（已被取代）：1.0.164／10164，APK 54,543,100 bytes、SHA-256[:16] `4995773019dc9d7f`。

## 前次建置交付（R81：1.0.164／10164，2026-10-12；同日 R77～R80）

- **R81 本輪性質：錯誤修正**（手勢縮放保留）。程式面改動：`app\(tabs)\map.tsx`（GPS 跟隨命令移除 `zoom: 17`；新增 `DEFAULT_FOLLOW_ZOOM = 17`；`recenterForLocationMode` 新增 `resetZoom` 選項；`selectLocationCameraMode` 傳遞 `resetZoom`；`cycleLocationCameraMode` 帶 `{ resetZoom: true }`）；新增 `tests\map-zoom-preservation.test.ts` 4 tests；同步 `tests\map-heading-stability-ui.test.ts` 斷言；版號同步四處＋`package.json`。
- `.tmp\build-apk-1.0.164.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r81-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.164.log`：`BUILD SUCCESSFUL in 5m 13s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.164-recheck.cmd`／`.tmp\build-1.0.164-recheck.log`。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,543,100 bytes、SHA-256[:16] `4995773019dc9d7f`；專案備份 `.tmp\app-release-1.0.164-arm.apk`（`PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.164-10164-arm-release.apk`；**LINE Keep zip** `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.164-10164-release.zip`（24,379,110 bytes）。
- R80 產物（已被取代）：1.0.163／10163，APK 54,542,940 bytes、SHA-256[:16] `991f604bb93dea94`。

## 前次建置交付（R80：1.0.163／10163，2026-10-12；同日 R77～R79）

- **R80 本輪性質：顯示精度優化**（儀表板速度／距離／坡度／功率／總爬升）。程式面改動：`app\(tabs)\map.tsx`（坡度上游捨入 0.1→0.01、功率整數→1 位小數）；`components\ride-dashboard-panel.tsx`（五項顯示精度）；`lib\sport-metrics.ts`（運動儀表同步）；`components\simplified-nav-overlay.tsx`（精簡覆蓋層同步）；新增 `tests\dashboard-precision.test.ts` 5 tests；版號同步四處＋`package.json`。
- `.tmp\build-apk-1.0.163.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r80-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.163.log`：`BUILD SUCCESSFUL in 6m 10s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.163-recheck.cmd`／`.tmp\build-1.0.163-recheck.log`。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,542,940 bytes、SHA-256[:16] `991f604bb93dea94`；專案備份 `.tmp\app-release-1.0.163-arm.apk`（`PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.163-10163-arm-release.apk`；**LINE Keep zip** `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.163-10163-release.zip`（24,379,565 bytes）。
- R79 產物（已被取代）：1.0.162／10162，APK 54,543,004 bytes、SHA-256[:16] `ef4dadda3cf21778`。

## 前次建置交付（R79：1.0.162／10162，2026-10-12；同日 R77／R78）

- **R79 本輪性質：錯誤修正**（鎖屏軌跡斷點）。程式面改動：`app\(tabs)\map.tsx`（新增 `foregroundTrailHoldRef` 前景軌跡寫入閘門：背景期間與補抓未完成時前景 GPS 樣本不寫入軌跡；AppState 進背景設 true、drain `finally` 清、`startRideInternal` 同步段與 `finalizeStopRide` 重置）；新增 `tests\foreground-trail-background-gate.test.ts` 4 tests；版號同步四處＋`package.json`。
- `.tmp\build-apk-1.0.162.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r79-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.162.log`：末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.162-recheck.cmd`／`.tmp\build-1.0.162-recheck.log`。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,543,004 bytes、SHA-256[:16] `ef4dadda3cf21778`；專案備份 `.tmp\app-release-1.0.162-arm.apk`（`PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.162-10162-arm-release.apk`；**LINE Keep zip** `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.162-10162-release.zip`（24,379,096 bytes）。
- R78 產物（已被取代）：1.0.161／10161，APK 54,542,808 bytes、SHA-256[:16] `57120552b6012cbb`。

## 前次建置交付（R78：1.0.161／10161，2026-10-12；同日 R77：1.0.160／10160）

- **R78 本輪性質：錯誤修正**（軌跡開頭切西瓜）。程式面改動：`lib\track-point-quality.ts`（`TRACK_START_CONFIRM_RADIUS_M = 60`＋`evaluateTrackPointWithStartConfirmation`＋reason 新增 `start-pending`／`start-jump`）；`app\(tabs)\map.tsx`（`pendingStartTrackPointRef`＋GPS 回呼決策改經 wrapper；`startRideInternal` 同步段與 `finalizeStopRide` 重置 pending）；`tests\track-point-quality.test.ts` 10 tests（+7）；`tests\ride-start-location-readiness.test.ts` 守衛同步；版號同步四處＋`package.json`。
- **R77 本輪性質：功能變更＋既有邏輯錯誤修正**（風向顯示改順風／逆風／左側風／右側風；附帶修正 `getRelativeWindInfo` 分類與 `getHeadwindMs` 物理語意相反）。程式面改動：`lib\weather-service.ts`、`components\weather-strip.tsx`（`routeHeadingDeg` prop）、`app\(tabs)\map.tsx`（`routeLookaheadHeading(gpxRoute.points, 0)`）、`app\(tabs)\navigate.tsx`（風向格改相對風向）；`tests\weather-wind-label.test.ts` 6 tests＋兩個守衛同步。
- `.tmp\build-apk-1.0.161.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r78-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.161.log`：`BUILD SUCCESSFUL in 5m 32s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.161-recheck.cmd`／`.tmp\build-1.0.161-recheck.log`：`BUILD SUCCESSFUL in 44s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,542,808 bytes、SHA-256[:16] `57120552b6012cbb`；專案備份 `.tmp\app-release-1.0.161-arm.apk`（`PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.161-10161-arm-release.apk`；**LINE Keep zip** `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.161-10161-release.zip`（24,379,021 bytes）。
- R77 產物（已被取代）：1.0.160／10160，APK 54,542,240 bytes、SHA-256[:16] `6ded101642e63e94`；建置 13m 21s、凍結複核三任務全 `UP-TO-DATE`。

## 前次建置交付（R76：1.0.159／10159，2026-10-11）

- **本輪性質：錯誤修正**（使用者要求「按下開始後，一開始有一段時間的空窗期沒有紀錄，請修正」）。
- 程式面改動：`app\(tabs)\map.tsx`（新增 `mapRideActiveRef`／`isNavigatingRef`／`gpxRouteRef`；watch 回呼改讀 ref；effect deps 移除 `mapRideActive`／`isNavigating`／`gpxRoute`；錨點重置移至 `startRideInternal` 同步段；`finalizeStopRide` 不再顯式拆 watch；復原路徑同步寫入 ref）；`tests\ride-start-location-readiness.test.ts` 6 tests（+3）；`tests\idle-auto-pause.test.ts` 守衛同步。
- `.tmp\build-apk-1.0.159.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r76-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.159.log`：`BUILD SUCCESSFUL in 5m 39s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.159-recheck.cmd`／`.tmp\build-1.0.159-recheck.log`：`BUILD SUCCESSFUL in 1m 3s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,541,716 bytes、SHA-256[:16] `4512257a1df9999f`；專案備份 `.tmp\app-release-1.0.159-arm.apk`（`PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.159-10159-arm-release.apk`；**LINE Keep zip** `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.159-10159-release.zip`（24,377,774 bytes）。
- 驗證：`aapt2 dump badging` → `versionCode=10159`／`versionName=1.0.159`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`；`.tmp\r76-delivery-check.cjs` → `DISTINCT_SHA=1`／`ZIP_PRESENT=1`。
- 驗證鏈：`tsc --noEmit` **0 錯**；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **212 passed (212)**、**1148 passed (1148)** ＝ **0 failed**；`expo export --platform web` → `WEB_EXIT=0`。
- 交付：`node scripts\copy-apk-to-worksheet.cjs 1.0.159 10159` → `COPY OK`；`node scripts\compress-apk-for-line-keep.cjs 1.0.159 10159` → `ZIP OK`（上傳 LINE Keep 由使用者手動完成）。
- 實機驗收仍由使用者安裝 APK 完成（§6.1：不得啟動模擬器）。

## 前次建置交付（R75：1.0.158／10158，2026-10-11）

- **本輪性質：錯誤修正**（使用者要求「靜置後調暗畫面，亮度恢復時將亮度控制交還給手機系統」）。
- 程式面改動：`lib\power-saving\smart-power-saving-system.ts`（`createDefaultBrightnessAdapter()` 改映射 `brightness.restoreSystemBrightnessAsync ?? brightness.useSystemBrightnessAsync`；`exitPowerSavingMode()` fallback 還原亮度後再重試交還系統）；`tests\power-saving-brightness-restore.test.ts` 13 tests（+2）。
- `.tmp\build-apk-1.0.158.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r75-launch-build.cmd`）。
- 建置 log `.tmp\build-1.0.158.log`：`BUILD SUCCESSFUL in 11m 50s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.158-recheck.cmd`／`.tmp\build-1.0.158-recheck.log`：`BUILD SUCCESSFUL in 2m 36s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,541,576 bytes、SHA-256[:16] `8b170d5bb74ed20b`；專案備份 `.tmp\app-release-1.0.158-arm.apk`（`PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.158-10158-arm-release.apk`；**LINE Keep zip** `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.158-10158-release.zip`（24,377,261 bytes）。
- 驗證：`aapt2 dump badging` → `versionCode=10158`／`versionName=1.0.158`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`；`.tmp\r75-delivery-check.cjs` → `DISTINCT_SHA=1`／`ZIP_PRESENT=1`；`.tmp\r75-bundle-check.cjs` → R75 標記 `FOUND(utf8)`。
- 驗證鏈：`tsc --noEmit` **0 錯**；改動檔 ESLint **0 errors**；全量 Vitest **212 passed (212)**、**1145 passed (1145)** ＝ **0 failed**；`expo export --platform web` → `WEB_EXIT=0`。
- 交付：`node scripts\copy-apk-to-worksheet.cjs 1.0.158 10158` → `COPY OK`；`node scripts\compress-apk-for-line-keep.cjs 1.0.158 10158` → `ZIP OK`（上傳 LINE Keep 由使用者手動完成）。
- 實機驗收仍由使用者安裝 APK 完成（§6.1：不得啟動模擬器）。

## 前次建置交付（R74：1.0.157／10157，2026-10-11）

- **本輪性質：錯誤修正 ＋ 交付流程新增**（①背景軌跡「切西瓜」修正 ②APK 壓縮交付 LINE Keep ＋ 新規則 §6.6）。
- 程式面改動：`lib\background-location.ts`（`IDLE_MONITOR_CONFIG.timeInterval` 60_000 → 15_000；新增 `flushBackgroundTrackCache()` ＋ `backgroundTrackCacheDirty`；任務回前景前強制落盤）；新增 `scripts\compress-apk-for-line-keep.cjs`；`.clinerules` §6.6；`package.json` `zip:line-keep`；`tests\background-tracking-continuity.test.ts` 7 tests（+2）＋ 同步 2 個既有守衛。
- `.tmp\build-apk-1.0.157.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r74-launch-build.cmd`），再輪詢 log。
- 建置 log `.tmp\build-1.0.157.log`：`BUILD SUCCESSFUL in 7m 4s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.157-recheck.cmd`／`.tmp\build-1.0.157-recheck.log`：`BUILD SUCCESSFUL in 1m 4s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,541,228 bytes、SHA-256[:16] `4aa5ebae09862050`；專案備份 `.tmp\app-release-1.0.157-arm.apk`（`PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.157-10157-arm-release.apk`；**LINE Keep zip** `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.157-10157-release.zip`（24,377,422 bytes）。
- 驗證：`aapt2 dump badging` → `versionCode=10157`／`versionName=1.0.157`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`；`.tmp\r74-delivery-check.cjs` → `DISTINCT_SHA=1`／`ZIP_PRESENT=1`；`.tmp\r74-bundle-check2.cjs` → R74 標記 `FOUND(utf16le)`。
- 驗證鏈：`tsc --noEmit` **0 錯**；改動檔 ESLint **0 errors**；全量 Vitest **212 passed (212)**、**1143 passed (1143)** ＝ **0 failed**；`expo export --platform web` → `WEB_EXIT=0`。
- 交付：`node scripts\copy-apk-to-worksheet.cjs 1.0.157 10157` → `COPY OK`；**§6.6 首次執行** `node scripts\compress-apk-for-line-keep.cjs 1.0.157 10157` → `ZIP OK`（上傳 LINE Keep 由使用者手動完成）。
- 實機驗收仍由使用者安裝 APK 完成（§6.1：不得啟動模擬器）。

## 前次建置交付（R69：1.0.153／10153，2026-10-10）

- **本輪性質：功能新增**（使用者要求「跑步的課表語音指導也有嗎？請幫我做」）。
- 現況：R68 的語音指南是**通用**的（跑步課表已會播報 5 種事件），但**配速目標的語音唸法有缺陷**：`formatPaceSecPerKm` 產生 `"5:38–5:58 /km"`，TTS 會唸成「五點三八」。
- 程式面改動：`lib\workout-builder.ts`（新增 `splitPaceSecPerKm`）；`components\workout-progress-panel.tsx`（新增 `describePaceForSpeech`；`step` 與 `cue` 事件改走語音格式）；13 個 `core-ui.*.json`（新增 `workouts.voicePaceTarget`／`voicePaceValue`／`voicePaceSpeedUp`／`voicePaceSlowDown`）；`tests\workout-builder.test.ts` 24 tests（+1）。
- `.tmp\build-apk-1.0.153.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。**`node_modules\.bin\vitest.cmd` 同樣需要這行**。
- 建置 log `.tmp\build-1.0.153.log`：`BUILD SUCCESSFUL in 5m 46s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.153-recheck.cmd`／`.tmp\build-1.0.153-recheck.log`：`BUILD SUCCESSFUL in 1m`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,537,032 bytes、SHA-256[:16] `b5b2f82b83ad4509`、mtime `2026-10-10T11:56:37.135Z`；專案備份 `.tmp\app-release-1.0.153-arm.apk`（`.tmp\r69-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.153-10153-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10153`／`versionName=1.0.153`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`；`.tmp\r69-delivery-check.cjs` → `DISTINCT_SHA=1`／`ADDED_OK=1`／`STILL_REMOVED_OK=1`／`KEPT_OK=1`。
- 驗證鏈：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **209 passed (209)**、**1107 passed (1107)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- 交付：`node scripts\copy-apk-to-worksheet.cjs 1.0.153 10153` → 先刪除舊版 1.0.152 APK，再複製 → `COPY OK`。
- 實機驗收仍由使用者安裝 APK 完成（§6.1：不得啟動模擬器）。

## 建置交付（R68：1.0.152／10152，2026-10-10）

- **本輪性質：功能新增**（使用者要求「訓練課表有語音指南嗎？幫我加入」）。
- 現況：R60 已有基本語音（僅步驟切換播報一次），本輪擴充為**完整語音指南**（5 種事件）。
- 程式面改動：新增 `lib\workout-voice-guide.ts`（`WORKOUT_COUNTDOWN_SEC`／`WORKOUT_CUE_MIN_DURATION_SEC`／`WORKOUT_CUE_COOLDOWN_SEC`／`WORKOUT_PACE_CUE_TOLERANCE_SEC_PER_KM`／`WORKOUT_PACE_MIN_SPEED_KMH`／`WorkoutVoiceGuideState`／`INITIAL_WORKOUT_VOICE_GUIDE_STATE`／`WorkoutVoiceEvent`／`resolveWorkoutVoiceEvents`／`speedKmhToPaceSecPerKm`／`resolveWorkoutPaceCue`）；`components\workout-progress-panel.tsx`（`voiceStateRef` ＋ 5 種事件組字）；13 個 `core-ui.*.json`（新增 `workouts.voiceStart`／`voiceCountdown`／`voiceComplete`）；`tests\workout-voice-guide.test.ts`（15 tests）。
- `.tmp\build-apk-1.0.152.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。**`node_modules\.bin\vitest.cmd` 同樣需要這行**。
- 建置 log `.tmp\build-1.0.152.log`：`BUILD SUCCESSFUL in 7m 9s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.152-recheck.cmd`／`.tmp\build-1.0.152-recheck.log`：`BUILD SUCCESSFUL in 1m 21s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,534,200 bytes、SHA-256[:16] `6797be733159f91b`、mtime `2026-10-10T10:48:28.651Z`；專案備份 `.tmp\app-release-1.0.152-arm.apk`（`.tmp\r68-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.152-10152-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10152`／`versionName=1.0.152`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`；`.tmp\r68-delivery-check.cjs` → `DISTINCT_SHA=1`／`ADDED_OK=1`／`STILL_REMOVED_OK=1`／`KEPT_OK=1`。
- 驗證鏈：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **209 passed (209)**、**1106 passed (1106)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- 交付：`node scripts\copy-apk-to-worksheet.cjs 1.0.152 10152` → 先刪除舊版 1.0.151 APK，再複製 → `COPY OK`。
- 實機驗收仍由使用者安裝 APK 完成（§6.1：不得啟動模擬器）。

## 建置交付（R67：1.0.151／10151，2026-10-10）

- **本輪性質：功能新增**（使用者要求「配速目標（min/km）：需新增 `targetType: "pace"` 與閾值配速設定」）。
- 設計決策：`targetValue` 為 **閾值配速的倍數**（1.0 = 閾值配速、1.25 = 比閾值慢 25%、0.92 = 比閾值快 8%）。**數字越大越慢**（與功率相反，但符合跑者直覺）。
- 程式面改動：`lib\workout-builder.ts`（`WorkoutTargetType` 新增 `"pace"`／`WORKOUT_PACE_MIN`／`WORKOUT_PACE_MAX`／`THRESHOLD_PACE_*`／`DEFAULT_THRESHOLD_PACE_SEC_PER_KM`／`resolveWorkoutTargetPaceSecPerKm`／`formatPaceSecPerKm`／`normalizeThresholdPaceSecPerKm`／`normalizeWorkoutTargetValue` pace 分支／`templateStep` pace 容差 0.03／`RUNNING_WORKOUT_TEMPLATES` 5 個改用 pace）；`lib\settings-context.tsx`（`thresholdPaceSecPerKm` 四處）；`app\(tabs)\settings.tsx`（閾值配速列 ＋ `saveEdit` 分支）；`app\workouts.tsx`（三段判斷）；`components\workout-progress-panel.tsx`（新 prop ＋ 配速顯示／語音）；`app\(tabs)\map.tsx`（傳入）；`components\ui\icon-symbol.tsx`（`"figure.run": "directions-run"`）；13 個 `core-ui.*.json`（改寫 `runningNote` ＋ 新增 4 鍵）；`tests\workout-builder.test.ts` 23 tests（+4）。
- `.tmp\build-apk-1.0.151.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。**`node_modules\.bin\vitest.cmd` 同樣需要這行**。
- 建置 log `.tmp\build-1.0.151.log`：`BUILD SUCCESSFUL in 2m 31s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.151-recheck.cmd`／`.tmp\build-1.0.151-recheck.log`：`BUILD SUCCESSFUL in 1m 30s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,529,708 bytes、SHA-256[:16] `07a6c566741d2a92`、mtime `2026-10-10T10:01:06.423Z`；專案備份 `.tmp\app-release-1.0.151-arm.apk`（`.tmp\r67-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.151-10151-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10151`／`versionName=1.0.151`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`；`.tmp\r67-delivery-check.cjs` → `DISTINCT_SHA=1`／`ADDED_OK=1`／`STILL_REMOVED_OK=1`／`KEPT_OK=1`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 驗證鏈：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **209 passed (209)**、**1091 passed (1091)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- 交付：`node scripts\copy-apk-to-worksheet.cjs 1.0.151 10151` → 先刪除舊版 1.0.150 APK，再複製 → `COPY OK`。
- 實機驗收仍由使用者安裝 APK 完成（§6.1：不得啟動模擬器）。

## 建置交付（R66：1.0.150／10150，2026-10-10）

- **本輪性質：功能新增**（使用者要求「加入跑步課表清單」）。
- 設計決策：跑步課表一律用 **RPE（自覺強度 1–10）** 為目標（多數跑者沒有功率計）。
- 程式面改動：`lib\workout-builder.ts`（`WorkoutSport`／`StructuredWorkout.sport`／`normalizeWorkoutSport`／`RUNNING_WORKOUT_TEMPLATES` 5 個／`ALL_WORKOUT_TEMPLATES`／`templateStep` 支援 `targetType`）；`app\workouts.tsx`（分兩組顯示、`renderTemplate`）；13 個 `core-ui.*.json` 各新增 `workouts` 3 鍵；`tests\workout-builder.test.ts` 19 tests（+4）。
- `.tmp\build-apk-1.0.150.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。**`node_modules\.bin\vitest.cmd` 同樣需要這行**。
- 建置 log `.tmp\build-1.0.150.log`：`BUILD SUCCESSFUL in 6m 2s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.150-recheck.cmd`／`.tmp\build-1.0.150-recheck.log`：`BUILD SUCCESSFUL in 1m`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,526,092 bytes、SHA-256[:16] `ed41efe11fa59cd0`、mtime `2026-10-10T05:18:49.401Z`；專案備份 `.tmp\app-release-1.0.150-arm.apk`（`.tmp\r66-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.150-10150-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10150`／`versionName=1.0.150`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.150 10150`：先刪除舊版 `bike_assistant-1.0.149-10149-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`.tmp\r55-pika-check.cjs` 直接解析 APK 內 ZIP 中央目錄取出 `.dex`，以 latin1 搜尋 → `LocationTaskServiceOptions$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 全 FOUND、`PIKA_GUARD_OK=1`。
- 一致性：`.tmp\r66-delivery-check.cjs` → 三份皆 `ed41efe11fa59cd0`、`DISTINCT_SHA=1`、`ADDED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`。
- 實機驗收仍由使用者安裝 APK 完成（§6.1：不得啟動模擬器）。

## 前次建置交付（R65：1.0.149／10149，2026-10-10）

- **本輪性質：版面調整**（使用者要求「課表載入後請在地圖上方顯示，讓用戶易於使用」）。
- 問題：R60 把 `WorkoutProgressPanel` 放在 `RideDashboardPanel` 的 `children` 內 → 只在展開底部面板時才看得到。
- 修正：`components\map-styles.ts` 新增 `workoutOverlayWrap`（`left: 16`、`right: 76` 避開右側工具列、`zIndex: 35`）；`map.tsx` 從 `RideDashboardPanel` children 移除並改放到 `PinAddressOverlay` 之後的浮動容器（`activeWorkout && !pinSelectMode`，`top: insets.top + 8`）；`workout-progress-panel.tsx` 的 `card` 加陰影（`elevation: 6` ＋ iOS `shadow*`）。
- `.tmp\build-apk-1.0.149.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。**`node_modules\.bin\vitest.cmd` 同樣需要這行**。
- 建置 log `.tmp\build-1.0.149.log`：`BUILD SUCCESSFUL in 6m`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.149-recheck.cmd`／`.tmp\build-1.0.149-recheck.log`：`BUILD SUCCESSFUL in 1m 7s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,521,272 bytes、SHA-256[:16] `d54001c431845997`、mtime `2026-10-10T04:27:46.778Z`；專案備份 `.tmp\app-release-1.0.149-arm.apk`（`.tmp\r65-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.149-10149-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10149`／`versionName=1.0.149`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.149 10149`：先刪除舊版 `bike_assistant-1.0.148-10148-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`.tmp\r55-pika-check.cjs` 直接解析 APK 內 ZIP 中央目錄取出 `.dex`，以 latin1 搜尋 → `LocationTaskServiceOptions$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 全 FOUND、`PIKA_GUARD_OK=1`。
- 一致性：`.tmp\r65-delivery-check.cjs` → 三份皆 `d54001c431845997`、`DISTINCT_SHA=1`、`KEPT_OK=1`、`STILL_REMOVED_OK=1`。
- **本輪踩到的坑**：版面調整輪沒有新增使用者可見字串時，**不可用元件名／樣式名／檔名當標記**（都會被 Metro／Hermes 壓縮掉）；要用「既有功能 i18n key 必須存在」＋「已移除字串必須消失」。
- 實機驗收仍由使用者安裝 APK 完成（§6.1：不得啟動模擬器）。

## 前次建置交付（R64：1.0.148／10148，2026-10-10）

- **本輪性質：功能移除**（使用者要求刪除「偵測到可能的事故」＝ R61 加入的摔車偵測）。
- 移除清單：刪除 `lib\incident-detection.ts`、`components\incident-alert-banner.tsx`、`tests\incident-detection.test.ts`、`tests\incident-detection-ui.test.ts`（備份 `.tmp\r64-removed-incident-detection\`）；還原 `map.tsx`（加速度計 100 ms 訂閱／`confirming` 節拍／`handleIncident*`／警示橫幅）、`settings-context.tsx`（2 欄位 × 3 處）、`settings.tsx`（「摔車偵測」區塊）、`map-styles.ts`（`incidentBannerWrap`）、13 個 `core-ui.*.json`（`incident` 8 鍵 ＋ `settingsDetail` 5 鍵）。
- **保留未動**：自動暫停的 500 ms 加速度計訂閱（`sportTrackingPolicy.autoPause.requiresStillness`）。
- `.tmp\build-apk-1.0.148.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。**`node_modules\.bin\vitest.cmd` 同樣需要這行**。
- 建置 log `.tmp\build-1.0.148.log`：`BUILD SUCCESSFUL in 6m 3s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.148-recheck.cmd`／`.tmp\build-1.0.148-recheck.log`：`BUILD SUCCESSFUL in 1m 1s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,521,000 bytes（比 1.0.147 少 17,724 bytes）、SHA-256[:16] `09d2d12d20c17334`、mtime `2026-10-10T03:27:19.379Z`；專案備份 `.tmp\app-release-1.0.148-arm.apk`（`.tmp\r64-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.148-10148-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10148`／`versionName=1.0.148`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.148 10148`：先刪除舊版 `bike_assistant-1.0.147-10147-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`.tmp\r55-pika-check.cjs` 直接解析 APK 內 ZIP 中央目錄取出 `.dex`，以 latin1 搜尋 → `LocationTaskServiceOptions$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 全 FOUND、`PIKA_GUARD_OK=1`。
- 一致性：`.tmp\r64-delivery-check.cjs` → 三份皆 `09d2d12d20c17334`、`DISTINCT_SHA=1`、`REMOVED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`。
- **本輪踩到的坑**：移除輪的 bundle 證據要用**已從語系檔移除的 i18n key**（`incident.confirmTitle` 等），不可用中文文案（i18n key 即使 UI 不再使用仍會被打包）。
- 實機驗收仍由使用者安裝 APK 完成（§6.1：不得啟動模擬器）。

## 前次建置交付（R63：1.0.147／10147，2026-10-09）

- **本輪性質：路線建立體驗 ＋ 移除最近搜尋**（①顯示地址／地標 ②命名並儲存路線 ③移除最近搜尋）。
- `.tmp\build-apk-1.0.147.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。**`node_modules\.bin\vitest.cmd` 同樣需要這行**（否則報 `'node' 不是內部或外部命令`）。
- 建置 log `.tmp\build-1.0.147.log`：`BUILD SUCCESSFUL in 6m 7s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.147-recheck.cmd`／`.tmp\build-1.0.147-recheck.log`：`BUILD SUCCESSFUL in 49s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,538,724 bytes、SHA-256[:16] `975a5a8da842a45c`、mtime `2026-10-09T18:05:38.305Z`；專案備份 `.tmp\app-release-1.0.147-arm.apk`（`.tmp\r63-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.147-10147-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10147`／`versionName=1.0.147`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.147 10147`：先刪除舊版 `bike_assistant-1.0.146-10146-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`.tmp\r55-pika-check.cjs` 直接解析 APK 內 ZIP 中央目錄取出 `.dex`，以 latin1 搜尋 → `LocationTaskServiceOptions$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 全 FOUND、`PIKA_GUARD_OK=1`。
- 一致性：`.tmp\r63-delivery-check.cjs` → 三份皆 `975a5a8da842a45c`、`DISTINCT_SHA=1`、`ADDED_OK=1`、`REMOVED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`。
- **本輪程式面改動**：
  - 需求 1：`lib\route-builder.ts` 的 `RouteWaypoint` 新增 `label: string`；`normalizeWaypointLabel`（trim、上限 80 字元）；`app\route-builder.tsx` 卡片標題改 `waypoint.label || t("routeBuilder.waypointLabel", { index })`。
  - 需求 2：新增 `lib\saved-routes.ts`（本機 AsyncStorage；`SavedRoute` 同時保存 `waypoints` 與 `gpx`）；`app\route-builder.tsx` 新增路線名稱輸入、「儲存路線」按鈕與「已儲存路線」清單（載入／導航／刪除）。
  - 需求 3：`components\pin-address-overlay.tsx` 移除 `recentSearches`；`app\(tabs)\map.tsx` 移除相關 state／effect／呼叫；`lib\address-search-history.ts` 移除三個函式與兩個常數。
  - i18n：13 個 `core-ui.*.json` 各新增 `routeBuilder` 11 鍵。
  - 新增測試：`tests\saved-routes.test.ts`（9）；`tests\route-builder.test.ts` 15 tests（+3）。
- **本輪踩到的坑**：①`vitest.cmd` 也需要補 PATH ②**i18n key 即使 UI 不再使用仍會被打包進 bundle**，移除輪要用只存在於被移除程式碼中的字串常數當證據。
- 實機驗收仍由使用者安裝 APK 完成（§6.1：不得啟動模擬器）。

## 前次建置交付（R62：1.0.146／10146，2026-10-09）

- **本輪性質：風險清理 ＋ 頁面顯示優化 ＋ 課表套用 ＋ 摔車偵測接線**（R58～R61 四輪合併交付）。
- `.tmp\build-apk-1.0.146.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.146.log`：`BUILD SUCCESSFUL in 6m 38s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.146-recheck.cmd`／`.tmp\build-1.0.146-recheck.log`：`BUILD SUCCESSFUL in 12m 22s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,527,892 bytes、SHA-256[:16] `6cc7edf5ed832386`、mtime `2026-10-09T20:52:46Z`；專案備份 `.tmp\app-release-1.0.146-arm.apk`（`.tmp\r62-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.146-10146-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10146`／`versionName=1.0.146`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.146 10146`：先刪除舊版 `bike_assistant-1.0.145-10145-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`.tmp\r55-pika-check.cjs` 直接解析 APK 內 ZIP 中央目錄取出 `.dex`，以 latin1 搜尋 → `LocationTaskServiceOptions$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 全 FOUND、`PIKA_GUARD_OK=1`。
- 一致性：`.tmp\r62-delivery-check.cjs` → 三份皆 `6cc7edf5ed832386`、`DISTINCT_SHA=1`、`ADDED_OK=1`、`KEPT_OK=1`、`STILL_REMOVED_OK=1`。
- **本輪程式面改動**：
  - R58：git 還原點（4 commit ＋ bundle）；`.tmp\r58-disk-cleanup.cjs` 釋出 187.9 MB；`.gitignore` 補 4 項；`map.tsx` 移除 12 處未使用 import；修正 3 處 `exhaustive-deps` 真 bug；**ESLint warnings 60 → 0**。
  - R59：`history.tsx` 整頁改為單一捲動容器（`FlatList` ＋ `ListHeaderComponent` ＋ `ListEmptyComponent`）；入口格 3 欄；搜尋欄上移；`navigate.tsx` 快速動作並排（RTL 改由「開始導航」按鈕 `flexDirection`）；`workouts.tsx` 新增「開始此課表」。
  - R60：新增 `lib\workout-session.ts`、`components\workout-progress-panel.tsx`；`resolveWorkoutPowerCue`（±10 W）；`speakWorkoutStep`（與導航語音分開）。
  - R61：啟用 `lib\incident-detection.ts`；新增 `components\incident-alert-banner.tsx`；設定新增 `incidentDetectionEnabled`／`emergencyContactPhone`；加速度計 100 ms 訂閱；`tel:112` 與 `sms:` 救援動作。
  - i18n：13 個 `core-ui.*.json` 各新增 `workouts` 9 鍵、`incident` 8 鍵、`settingsDetail` 5 鍵。
  - 新增測試：`workout-session`（8）、`workout-progress-panel`（10）、`incident-detection-ui`（7）＝ 25 tests。
- **本輪踩到的兩個坑**：①`lib\` 內不可用 `@/` alias import（`vitest.config.ts` 無 alias）②i18n 文字插入腳本必須補尾逗號。
- 實機驗收仍由使用者安裝 APK 完成（§6.1：不得啟動模擬器）。

## 前次建置交付（R57：1.0.145／10145，2026-10-09）

- **本輪性質：`map.tsx` 全面抽離（剩餘所有可抽離區塊）**（無新增使用者可見字串）。新增 7 個元件（`simplified-nav-overlay-live`／`ride-recovery-banner`／`weather-strip`／`ride-control-buttons`／`pin-address-overlay`／`poi-info-card`／`supply-alert-modal`）；`map.tsx` 6,513 → 6,069 行；`haversine` 改用既有 `lib/power-calc.ts` 的 `haversineDistance`；`windIntensityI18nKey` → `lib/weather-service.ts`。
- `.tmp\build-apk-1.0.145.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.145.log`：`BUILD SUCCESSFUL in 6m 25s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.145-recheck.cmd`／`.tmp\build-1.0.145-recheck.log`：`BUILD SUCCESSFUL in 1m 1s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,496,920 bytes、SHA-256[:16] `f8e7e1c3fc425f7f`、mtime `2026-10-09T07:41:49.274Z`；專案備份 `.tmp\app-release-1.0.145-arm.apk`（`.tmp\r57-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.145-10145-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10145`／`versionName=1.0.145`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.145 10145`：先刪除舊版 `bike_assistant-1.0.144-10144-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`.tmp\r55-pika-check.cjs` 直接解析 APK 內 ZIP 中央目錄取出 `.dex`，以 latin1 搜尋 → `LocationTaskServiceOptions$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 全 FOUND、`PIKA_GUARD_OK=1`。
- 一致性工具：`.tmp\r57-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；**重構輪專用**：`KEPT_OK=1` 代表既有功能 i18n key 全 FOUND、`STILL_REMOVED_OK=1` 代表 R46／R47 的 `hazard.*`／`rewards.*` 仍 ABSENT；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）。
- **本輪 `tsc --noEmit` 為 0 錯、`npx eslint .` 為 0 errors、全量 Vitest 0 failed（207 檔／1063 tests）**。

## 前次建置交付（R56：1.0.144／10144，2026-10-09）

- **本輪性質：效能重構（`map.tsx` 覆蓋層抽離）＋ 磁碟清理**（無新增使用者可見字串）。`components\sport-picker-modal.tsx`（94 行）、`components\pin-location-card.tsx`（170 行）、`components\touch-guard-overlay.tsx`（70 行）；`map.tsx` 7,071 → 6,779 行；`android\app\build\intermediates`（1,145.1 MB）刪除。
- `.tmp\build-apk-1.0.144.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.144.log`：`BUILD SUCCESSFUL in 6m 40s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.144-recheck.cmd`／`.tmp\build-1.0.144-recheck.log`：`BUILD SUCCESSFUL in 1m 1s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,492,656 bytes、SHA-256[:16] `166831d7efcf6417`、mtime `2026-10-09T05:47:36.493Z`；專案備份 `.tmp\app-release-1.0.144-arm.apk`（`.tmp\r56-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.144-10144-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10144`／`versionName=1.0.144`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.144 10144`：先刪除舊版 `bike_assistant-1.0.143-10143-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`.tmp\r55-pika-check.cjs` 直接解析 APK 內 ZIP 中央目錄取出 `.dex`，以 latin1 搜尋 → `LocationTaskServiceOptions$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 全 FOUND、`PIKA_GUARD_OK=1`。
- 一致性工具：`.tmp\r56-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；**重構輪專用**：`KEPT_OK=1` 代表既有功能 i18n key 全 FOUND、`STILL_REMOVED_OK=1` 代表 R46／R47 的 `hazard.*`／`rewards.*` 仍 ABSENT；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）。
- **本輪 `tsc --noEmit` 為 0 錯、`npx eslint .` 為 0 errors、全量 Vitest 0 failed（207 檔／1063 tests）**。
- ⚠️ **`intermediates` 清理**：本輪刪除 1,145.1 MB（`REMOVE OK`）；交付完成後再次清理，`android\app\build` 由 1,359.6 MB 降至 **214.5 MB**（`outputs` 193.1 MB 含原位 APK）。**注意**：`intermediates` 是 Gradle 建置快取，下次建置會自動重建。

## 前次建置交付（R55：1.0.143／10143，2026-10-09）

- **本輪性質：效能重構 ＋ 磁碟清理 ＋ 功能缺口**（無新增使用者可見字串）。`components\map-styles.ts`（869 行樣式表）、`components\map-toolbar.tsx`（175 行工具列，`React.memo`）；`map.tsx` 7,964 → 6,986 行；`settings.tsx` 補補給品類別選擇＋距離驗證；刪除孤兒元件 `components\custom-supply-item-modal.tsx`；`.tmp/` 清理約 2.7 GB。
- `.tmp\build-apk-1.0.143.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.143.log`：`BUILD SUCCESSFUL in 6m 26s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.143-recheck.cmd`／`.tmp\build-1.0.143-recheck.log`：`BUILD SUCCESSFUL in 1m 4s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,489,676 bytes、SHA-256[:16] `e36e46368a7df1c4`、mtime `2026-10-09T04:25:50.420Z`；專案備份 `.tmp\app-release-1.0.143-arm.apk`（`.tmp\r55-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.143-10143-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10143`／`versionName=1.0.143`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.143 10143`：先刪除舊版 `bike_assistant-1.0.142-10142-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證（R55 改用更可靠方式）**：`.tmp\r55-pika-check.cjs` 直接解析 APK 內 ZIP 中央目錄取出 `.dex`，以 latin1 搜尋 → `LocationTaskServiceOptions$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 全 FOUND、`PIKA_GUARD_OK=1`。
  > `apkanalyzer dex code --class ...$__Pika` 對含 `$` 的類名會回傳外層類別，不易判讀；直接解析 dex 字串更可靠。
- 一致性工具：`.tmp\r55-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；**重構輪專用**：`KEPT_OK=1` 代表既有功能 i18n key 全 FOUND、`STILL_REMOVED_OK=1` 代表 R46／R47 的 `hazard.*`／`rewards.*` 仍 ABSENT；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）。
- **本輪 `tsc --noEmit` 為 0 錯、`npx eslint .` 為 0 errors、全量 Vitest 0 failed（207 檔／1063 tests）**。

## 前次建置交付（R54：1.0.142／10142，2026-10-09）

- **本輪性質：技術債清理**（純清理，**無使用者可見變更**）。死碼移除 9 檔（`lib\heading-lock\heading-lock-system.ts`、`lib\map-interaction\map-interaction-manager.ts`、`lib\ride-recovery\app-startup-recovery.ts`、`lib\auto-pause-fsm.ts`、`lib\gpx-optimizer.ts`、`components\ui\collapsible.tsx`；備份 `.tmp\r54-removed-dead-files\`）；scripts 清理 16 檔（備份 `.tmp\r54-removed-scripts\`）；`tests\jest\` 20 檔扁平化遷移 vitest；`jest.config.cjs`／`tsconfig.jest.json` 刪除；基線失敗 4 檔全修；守衛斷言同步 6 處；空 catch 補強 23 處；根目錄 16 個 `.md` 移到 `docs\`；`eslint.config.mjs` 新增 ignore 與 `**/*.cjs` Node globals（全專案 0 errors）；`package.json` version `1.0.2` → `1.0.141`。
- `.tmp\build-apk-1.0.142.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.142.log`：`BUILD SUCCESSFUL in 9m 18s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.142-recheck.cmd`／`.tmp\build-1.0.142-recheck.log`：`BUILD SUCCESSFUL in 1m 14s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,486,616 bytes、SHA-256[:16] `dfa07ab7c02461f3`、mtime `2026-10-09T02:37:03.496Z`；專案備份 `.tmp\app-release-1.0.142-arm.apk`（`.tmp\r54-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.142-10142-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10142`／`versionName=1.0.142`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.142 10142`：先刪除舊版 `bike_assistant-1.0.141-10141-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 一致性：`.tmp\r54-delivery-check.cjs` → 三份皆 `dfa07ab7c02461f3`、`DISTINCT_SHA=1`、`KEPT_OK=1`、`STILL_REMOVED_OK=1`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- **測試流程變更（R54 起）**：`pnpm test` 即全量（含原 `tests/jest/` 的 20 檔）；`pnpm test:jest` 已移除；CI 只跑 `pnpm check`／`pnpm lint`／`pnpm test`。

## 前一輪建置交付（R53：1.0.141／10141，2026-10-09）

- **本輪性質：完成 B2 效能重構 ＋ 技術債清理**。新增 `components\ride-dashboard-panel.tsx`；修改 `app\(tabs)\map.tsx`（移除 `const live = useRideLiveReadings()`、6 個高頻衍生 memo、`<RideLiveReadings>` JSX、5 個子元件、19 個樣式、5 個無用 import；新增 `SimplifiedNavOverlayLive`）、`components\ride-live-readings.tsx`（`route` 不再逐點複製）、`lib\ride-context.tsx`（8 個空 catch 改 `reportRecoverableIssue`）；移除死檔 `Database.ts`／`RideScreen.tsx`／`LocationTaskManager.ts`／`RideMetrics.ts` 與散落檔 `fix-map.cjs`／`auto_patch.py`／`test_output.txt`／`test_output2.txt`（備份 `.tmp\r53-removed-dead-files\`）。
- `.tmp\build-apk-1.0.141.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.141.log`：`BUILD SUCCESSFUL in 17m 50s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.141-recheck.cmd`／`.tmp\build-1.0.141-recheck.log`：`BUILD SUCCESSFUL in 2m 3s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,487,236 bytes、SHA-256[:16] `12c8254298de5493`、mtime `2026-10-09T00:07:34.342Z`；專案備份 `.tmp\app-release-1.0.141-arm.apk`（`.tmp\r53-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.141-10141-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10141`／`versionName=1.0.141`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.141 10141`：先刪除舊版 `bike_assistant-1.0.140-10140-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 一致性（**重構輪專用三層檢查**）：`.tmp\r53-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `12c8254298de5493`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（儀表板 12 個 i18n key 全 FOUND）、**`STILL_REMOVED_OK=1`**（R46／R47 已移除字串仍 MISSING）、**`KEPT_OK=1`**（R48～R51 與其餘功能字串全 FOUND）；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 定案後複驗：`tsc --noEmit` **0 錯**（原固定 4 個既有錯誤隨死檔移除而消失）；改動檔 ESLint 0 errors 0 warnings；全量 Vitest 4 failed／183 passed (187)、4 failed／956 passed (960)（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## 前次建置交付（R52：1.0.140／10140，2026-10-08）

- **本輪性質：效能重構 ＋ 版面整理**（①處理 R41 遺留的 `map.tsx` B2 效能破口 ②紀錄頁面優化）。新增 `components\supply-progress-panel.tsx`；修改 `app\(tabs)\map.tsx`（移除約 190 行補給 JSX、12 個樣式、5 個 `live` 衍生純計算與 2 個無用 import）、`app\(tabs)\history.tsx`（五個入口改兩欄格狀＋`HISTORY_ENTRIES` 常數；卡片新增 `cardTitleRow`）與 3 個守衛測試檔。
- `.tmp\build-apk-1.0.140.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.140.log`：`BUILD SUCCESSFUL in 6m 2s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.140-recheck.cmd`／`.tmp\build-1.0.140-recheck.log`：`BUILD SUCCESSFUL in 48s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,485,748 bytes、SHA-256[:16] `9c260ec275ca498a`、mtime `2026-10-08T16:41:01.564Z`；專案備份 `.tmp\app-release-1.0.140-arm.apk`（`.tmp\r52-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.140-10140-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10140`／`versionName=1.0.140`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.140 10140`：先刪除舊版 `bike_assistant-1.0.139-10139-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 一致性（**重構輪專用四層檢查**）：`.tmp\r52-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `9c260ec275ca498a`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（本輪使用的 i18n key 全 FOUND）、**`REFACTOR_OK=1`**（被移除的舊硬編 `能量時間` 已 MISSING）、**`STILL_REMOVED_OK=1`**（R46／R47 已移除字串仍 MISSING）、**`KEPT_OK=1`**（R48～R51 與其餘功能字串全 FOUND）；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 定案後複驗：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors 0 warnings；全量 Vitest 4 failed／182 passed (186)、4 failed／950 passed (954)（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## 前次建置交付（R51：1.0.139／10139，2026-10-08）

- **本輪性質：功能新增**（分段 Segments ＋ 結構化課表；8 項功能清單最後兩項）。新增 `lib\segments.ts`、`lib\workout-builder.ts`、`app\segments.tsx`、`app\workouts.tsx` 與 2 個測試檔；修改 `lib\ride-context.tsx`（分段偵測寫入）、`app\_layout.tsx`、`app\(tabs)\history.tsx`、`components\ui\icon-symbol.tsx` 與 13 個 `core-ui.*.json`。
- `.tmp\build-apk-1.0.139.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.139.log`：`BUILD SUCCESSFUL in 6m 29s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.139-recheck.cmd`／`.tmp\build-1.0.139-recheck.log`：`BUILD SUCCESSFUL in 55s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,485,152 bytes、SHA-256[:16] `2fc2302f8e17e152`、mtime `2026-10-08T11:34:58.578Z`；專案備份 `.tmp\app-release-1.0.139-arm.apk`（`.tmp\r51-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.139-10139-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10139`／`versionName=1.0.139`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.139 10139`：先刪除舊版 `bike_assistant-1.0.138-10138-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 一致性（**新增輪專用三層檢查**）：`.tmp\r51-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `2fc2302f8e17e152`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（本輪新增字串全 FOUND）、**`STILL_REMOVED_OK=1`**（R46／R47 已移除字串仍 MISSING）、**`KEPT_OK=1`**（R48／R49／R50 與其餘功能字串全 FOUND）；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 定案後複驗：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors（`lib\ride-context.tsx` 的 6 個 `catch (_) {}` 警告已用 `git show HEAD:` 證實為既有）；全量 Vitest 4 failed／182 passed (186)、4 failed／950 passed (954)（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## 前次建置交付（R50：1.0.138／10138，2026-10-08）

- **本輪性質：功能新增**（路線建立（多點）＋ 離線地圖）。新增 `lib\route-builder.ts`、`app\route-builder.tsx` 與 2 個測試檔；擴充 `lib\route-service.ts`（多點路由與海拔）；修改 `app\_layout.tsx`、`app\(tabs)\navigate.tsx`、`components\leaflet-map.tsx`（IndexedDB 圖磚快取）與 13 個 `core-ui.*.json`。
- `.tmp\build-apk-1.0.138.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.138.log`：`BUILD SUCCESSFUL in 6m 21s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.138-recheck.cmd`／`.tmp\build-1.0.138-recheck.log`：`BUILD SUCCESSFUL in 1m 30s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,442,080 bytes、SHA-256[:16] `aa159c0a02fce3cd`、mtime `2026-10-08T10:39:19.206Z`；專案備份 `.tmp\app-release-1.0.138-arm.apk`（`.tmp\r50-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.138-10138-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10138`／`versionName=1.0.138`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.138 10138`：先刪除舊版 `bike_assistant-1.0.137-10137-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 一致性（**新增輪專用三層檢查**）：`.tmp\r50-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `aa159c0a02fce3cd`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（本輪新增字串全 FOUND）、**`STILL_REMOVED_OK=1`**（R46／R47 已移除字串仍 MISSING）、**`KEPT_OK=1`**（R48／R49 與其餘功能字串全 FOUND）；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 定案後複驗：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors 0 warnings；全量 Vitest 4 failed／180 passed (184)、4 failed／917 passed (921)（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## 前次建置交付（R49：1.0.137／10137，2026-10-08）

- **本輪性質：功能新增**（目標／挑戰／年度統計 ＋ 裝備追蹤／保養提醒）。新增 2 個純邏輯模組（`lib\ride-goals.ts`、`lib\gear-store.ts`）、2 個頁面（`app\goals.tsx`、`app\gear.tsx`）與 2 個測試檔；修改 `app\_layout.tsx`、`app\(tabs)\history.tsx`、`components\ui\icon-symbol.tsx` 與 13 個 `core-ui.*.json`。
- `.tmp\build-apk-1.0.137.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.137.log`：`BUILD SUCCESSFUL in 6m 33s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.137-recheck.cmd`／`.tmp\build-1.0.137-recheck.log`：`BUILD SUCCESSFUL in 57s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,397,400 bytes、SHA-256[:16] `7efda7129d45c1df`、mtime `2026-10-08T09:44:40.308Z`；專案備份 `.tmp\app-release-1.0.137-arm.apk`（`.tmp\r49-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.137-10137-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10137`／`versionName=1.0.137`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.137 10137`：先刪除舊版 `bike_assistant-1.0.136-10136-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 一致性（**新增輪專用三層檢查**）：`.tmp\r49-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `7efda7129d45c1df`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（本輪新增字串全 FOUND）、**`STILL_REMOVED_OK=1`**（R46／R47 已移除字串仍 MISSING）、**`KEPT_OK=1`**（R48 與其餘功能字串全 FOUND）；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 定案後複驗：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors 0 warnings；全量 Vitest 4 failed／178 passed (182)、4 failed／892 passed (896)（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## 前次建置交付（R48：1.0.136／10136，2026-10-08）

- **本輪性質：功能新增**（訓練分析頁：CTL／ATL／TSB 圖表 ＋ 跨活動功率曲線）。新增 3 個純邏輯模組（`lib\chart-scale.ts`、`lib\ride-history-index.ts`、`lib\power-curve.ts`）、3 個元件（`components\line-chart.tsx`、`components\training-load-chart.tsx`、`components\power-curve-chart.tsx`）、1 個頁面（`app\training-analysis.tsx`）與 3 個測試檔；修改 `app\_layout.tsx`、`app\(tabs)\history.tsx` 與 13 個 `core-ui.*.json`。
- `.tmp\build-apk-1.0.136.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.136.log`：`BUILD SUCCESSFUL in 12m 56s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.136-recheck.cmd`／`.tmp\build-1.0.136-recheck.log`：`BUILD SUCCESSFUL in 1m 30s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,353,992 bytes、SHA-256[:16] `0692453e1cff6db9`、mtime `2026-10-08T08:43:35.892Z`；專案備份 `.tmp\app-release-1.0.136-arm.apk`（`.tmp\r48-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.136-10136-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10136`／`versionName=1.0.136`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.136 10136`：先刪除舊版 `bike_assistant-1.0.135-10135-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 一致性（**新增輪專用三層檢查**）：`.tmp\r48-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `0692453e1cff6db9`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（本輪新增字串全 FOUND）、**`STILL_REMOVED_OK=1`**（R46／R47 已移除字串仍 MISSING）、**`KEPT_OK=1`**（應保留字串全 FOUND）；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 定案後複驗：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors 0 warnings；全量 Vitest 4 failed／176 passed (180)、4 failed／857 passed (861)（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## 前次建置交付（R47：1.0.135／10135，2026-10-08）

- **本輪性質：功能移除**（刪除「完賽獎勵」）。刪除 5 個檔案（`lib\ride-rewards-store.ts`、`app\ride-rewards.tsx`、`lib\climb-badges.ts` 與 2 個測試檔），備份於 `.tmp\r47-removed-ride-rewards\`；並還原 `app\(tabs)\map.tsx`、`lib\climb-pro.ts`（4 個獎勵輔助函式）、13 個 `core-ui.*.json`。
- `.tmp\build-apk-1.0.135.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.135.log`：`BUILD SUCCESSFUL in 6m 6s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.135-recheck.cmd`／`.tmp\build-1.0.135-recheck.log`：`BUILD SUCCESSFUL in 2m 26s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,311,100 bytes（比 1.0.134 少 21,612 bytes）、SHA-256[:16] `da3c4b424429e165`、mtime `2026-10-08T06:28:18.726Z`；專案備份 `.tmp\app-release-1.0.135-arm.apk`（`.tmp\r47-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.135-10135-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10135`／`versionName=1.0.135`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.135 10135`：先刪除舊版 `bike_assistant-1.0.134-10134-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 一致性（**移除輪專用三層檢查**）：`.tmp\r47-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `da3c4b424429e165`、`DISTINCT_SHA=1`、**`REMOVED_OK=1`**（本輪已移除字串全 MISSING）、**`STILL_REMOVED_OK=1`**（R46 已移除字串仍 MISSING）、**`KEPT_OK=1`**（應保留字串全 FOUND）；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 定案後複驗：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors 0 warnings；全量 Vitest 4 failed／173 passed (177)、4 failed／824 passed (828)（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## 前次建置交付（R46：1.0.134／10134，2026-10-08）

- **本輪性質：功能移除**（刪除「路況危險回報」）。刪除 6 個檔案（`lib\road-hazard.ts`、`lib\road-hazard-store.ts`、`components\road-hazard-alert-banner.tsx` 與 3 個測試檔），備份於 `.tmp\r46-removed-road-hazard\`；並還原 `lib\feedback-service.ts`、`app\(tabs)\map.tsx`、13 個 `core-ui.*.json`。
- `.tmp\build-apk-1.0.134.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.134.log`：`BUILD SUCCESSFUL in 11m 2s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.134-recheck.cmd`／`.tmp\build-1.0.134-recheck.log`：`BUILD SUCCESSFUL in 1m 55s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,332,712 bytes（比 1.0.133 少 17,508 bytes）、SHA-256[:16] `6e6a9b778e3d9362`、mtime `2026-10-08T05:28:27.898Z`；專案備份 `.tmp\app-release-1.0.134-arm.apk`（`.tmp\r46-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.134-10134-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10134`／`versionName=1.0.134`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.134 10134`：先刪除舊版 `bike_assistant-1.0.133-10133-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 一致性（**移除輪專用**）：`.tmp\r46-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `6e6a9b778e3d9362`、`DISTINCT_SHA=1`、**`REMOVED_OK=1`**（已移除字串全 MISSING）、**`KEPT_OK=1`**（應保留字串全 FOUND）；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 定案後複驗：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors 0 warnings；全量 Vitest 4 failed／175 passed (179)、4 failed／840 passed (844)（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## 前次建置交付（R45：1.0.133／10133，2026-10-08）

- `.tmp\build-apk-1.0.133.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.133.log`：`BUILD SUCCESSFUL in 7m 18s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.133-recheck.cmd`／`.tmp\build-1.0.133-recheck.log`：`BUILD SUCCESSFUL in 1m 4s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,350,220 bytes、SHA-256[:16] `5f7c0d729330081b`、mtime `2026-10-08T03:15:47.724Z`；專案備份 `.tmp\app-release-1.0.133-arm.apk`（`.tmp\r45-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.133-10133-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10133`／`versionName=1.0.133`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.133 10133`：先刪除舊版 `bike_assistant-1.0.132-10132-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 一致性：`.tmp\r45-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `5f7c0d729330081b`、`DISTINCT_SHA=1`、R45 標記 `hazard.reportTitle`／`hazard.voiceAlert`／`insight.routePowerLabel`／`insight.climbAheadLabel`／`rewards.climbRankingTitle`＝`FOUND(utf8)`、`回報路況`／`前方爬坡`＝`FOUND(utf16le)`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 定案後複驗：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors 0 warnings；全量 Vitest 4 failed／178 passed (182)、4 failed／860 passed (864)（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## 前次建置交付（R44：1.0.132／10132，2026-10-08）

- `.tmp\build-apk-1.0.132.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.132.log`：`BUILD SUCCESSFUL in 5m 38s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.132-recheck.cmd`／`.tmp\build-1.0.132-recheck.log`：`BUILD SUCCESSFUL in 47s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,302,376 bytes、SHA-256[:16] `14c872c4d74662cf`、mtime `2026-10-08T01:40:44.402Z`；專案備份 `.tmp\app-release-1.0.132-arm.apk`（`.tmp\r44-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.132-10132-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10132`／`versionName=1.0.132`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.132 10132`：先刪除舊版 `bike_assistant-1.0.131-10131-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 一致性：`.tmp\r44-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `14c872c4d74662cf`、`DISTINCT_SHA=1`、R44 標記 `insight.staminaLabel`／`powerGuideLabel`／`climbLabel`／`climbRemaining`＝`FOUND(utf8)`、`即時體力`／`建議功率`＝`FOUND(utf16le)`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 定案後複驗：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors；全量 Vitest 4 failed／172 passed (176)（既有基線 4 檔、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## 前次建置交付（R43：1.0.131／10131，2026-10-07）

- `.tmp\build-apk-1.0.131.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.131.log`：`BUILD SUCCESSFUL in 15m 36s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.131-recheck.cmd`／`.tmp\build-1.0.131-recheck.log`：`BUILD SUCCESSFUL in 2m 22s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,285,256 bytes、SHA-256[:16] `c2081aac4ce8cc98`、mtime `2026-10-07T15:28:30.774Z`；專案備份 `.tmp\app-release-1.0.131-arm.apk`（`.tmp\r43-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.131-10131-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10131`／`versionName=1.0.131`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.131 10131`：先刪除舊版 `bike_assistant-1.0.130-10130-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 一致性：`.tmp\r43-delivery-check2.cjs` → 原位／`.tmp` 備份／桌面三份皆 `c2081aac4ce8cc98`、`DISTINCT_SHA=1`、R43 標記 `energyCountdownReadout`／`waterCountdownReadout`／`energyLossSecondary`／`waterLossSecondary`／`userInteraction`＝`FOUND(utf8)`、`[Settings] 儲存本機設定失敗`／`[Feedback] 排程補給到期通知失敗`＝`FOUND(utf16le)`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 定案後複驗：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors；全量 Vitest 4 failed／164 passed (168)（既有基線 4 檔、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## 前次建置交付（R42：1.0.130／10130，2026-10-07）

- `.tmp\build-apk-1.0.130.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.130.log`：`BUILD SUCCESSFUL in 5m 39s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.130-recheck.cmd`／`.tmp\build-1.0.130-recheck.log`：`BUILD SUCCESSFUL in 54s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,278,620 bytes、SHA-256[:16] `2e42695b38fc072d`、mtime `2026-10-07T04:52:04.726Z`；專案備份 `.tmp\app-release-1.0.130-arm.apk`（`.tmp\r42-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.130-10130-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10130`／`versionName=1.0.130`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.130 10130`：先刪除舊版 `bike_assistant-1.0.129-10129-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 一致性：`.tmp\r42-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `2e42695b38fc072d`、`DISTINCT_SHA=1`、R42 標記 `dashboard.rainChance`／`routes.automaticFtpDefault`／`history.movingAvgSpeedUnit`＝`FOUND(utf8)`、`近 7 日 {{sport}} 統計`／`移動均速`＝`FOUND(utf16le)`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 定案後複驗：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors；目標 12 檔 43 tests passed；全量 Vitest 4 failed／161 passed (165)、4 failed／740 passed (744)（既有基線 4 檔、0 回歸）；`expo export --platform web` 成功。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## 前次建置交付（R41：1.0.129／10129，2026-10-07）

- `.tmp\build-apk-1.0.129.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.129.log`：`BUILD SUCCESSFUL in 5m 33s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.129-recheck.cmd`／`.tmp\build-1.0.129-recheck.log`：`BUILD SUCCESSFUL in 53s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,275,716 bytes、SHA-256[:16] `9747d68abfd39224`、mtime `2026-10-06T18:17:46.837Z`；專案備份 `.tmp\app-release-1.0.129-arm.apk`（`.tmp\r41-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.129-10129-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10129`／`versionName=1.0.129`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.129 10129`：先刪除舊版 `bike_assistant-1.0.128-10128-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 一致性：`.tmp\r41-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `9747d68abfd39224`、`DISTINCT_SHA=1`、R41 標記 `[RideContext] 儲存騎乘紀錄失敗`／`[BackgroundLocation] 停止背景狀態失敗`／`[Feedback] 顯示騎乘常駐通知失敗`／`[Settings] 讀取本機設定失敗` 全 `FOUND(utf16le)`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 定案後複驗：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors；4 個新測試檔 35 tests passed；全量 Vitest 4 failed／157 passed (161)、4 failed／722 passed (726)（既有基線 4 檔、0 回歸）；`expo export --platform web` 成功。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## 前次建置交付（R40：1.0.128／10128，2026-10-06）

- `.tmp\build-apk-1.0.128.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.128.log`：`BUILD SUCCESSFUL in 8m 44s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.128-recheck.cmd`／`.tmp\build-1.0.128-recheck.log`：`BUILD SUCCESSFUL in 1m 42s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,271,576 bytes、SHA-256[:16] `e32ddf71b54d448d`、mtime `2026-10-06T12:46:45.722Z`；專案備份 `.tmp\app-release-1.0.128-arm.apk`（`.tmp\r40-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.128-10128-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10128`／`versionName=1.0.128`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.128 10128`：先刪除舊版 `bike_assistant-1.0.127-10127-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 一致性：`.tmp\r40-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `e32ddf71d54d448d`、`DISTINCT_SHA=1`、R40 標記 `[BackgroundLocation] Tracking mode restore failed`／`[BackgroundLocation] Idle monitor attempt failed`／`[RouteService] Brouter HTTP error`／`bike-assistant-riding-status`／`ride_status` 全 `FOUND(utf8)`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 定案後複驗：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors／2 既有 warnings；目標 6 檔 42 tests passed；全量 Vitest 4 failed／153 passed (157)、4 failed／687 passed (691)（既有基線 4 檔、0 回歸）；`expo export --platform web` → `Exported: dist`（1752 modules）。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器；本機 `emulator-5554`／`127.0.0.1:16384` 判定為模擬器／雲手機，未使用）。

## 前次建置交付（R39：1.0.127／10127，2026-10-06）

- `.tmp\build-apk-1.0.127.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.127.log`：`BUILD SUCCESSFUL in 5m 35s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.127-recheck.cmd`／`.tmp\build-1.0.127-recheck.log`：`BUILD SUCCESSFUL in 54s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,269,416 bytes、SHA-256[:16] `b7da56c7d19f4853`、mtime `2026-10-06T07:25:55.594Z`；專案備份 `.tmp\app-release-1.0.127-arm.apk`（`.tmp\r39-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.127-10127-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10127`／`versionName=1.0.127`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.127 10127`：先刪除舊版 `bike_assistant-1.0.126-10126-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 一致性：`.tmp\r39-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `b7da56c7d19f4853`、`DISTINCT_SHA=1`、R39 標記 `bike-assistant-riding-status`／`ride_status`／`SUPPLY_REMINDER_WATER`＝`FOUND(utf8)`、`已補水`／`騎乘進行中`＝`FOUND(utf16le)`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 定案後複驗：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors／2 既有 warnings；目標 13 檔 62 tests passed；全量 Vitest 4 failed／152 passed (156)、4 failed／676 passed (680)（既有基線 4 檔、0 回歸）；`expo export --platform web` → `Exported: dist`（1752 modules）。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器；本機 `emulator-5554`／`127.0.0.1:16384` 經 `ro.product.cpu.abi=x86_64` 判定為模擬器／雲手機，未使用）。

## 前次建置交付（R38：1.0.126／10126，2026-10-06）

- `.tmp\build-apk-1.0.126.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.126.log`：`BUILD SUCCESSFUL in 6m 7s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.126-recheck.cmd`／`.tmp\build-1.0.126-recheck.log`：`BUILD SUCCESSFUL in 1m 13s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,268,144 bytes、SHA-256[:16] `f26963ab01e8a948`、mtime `2026-10-06T03:58:26.559Z`；專案備份 `.tmp\app-release-1.0.126-arm.apk`（`.tmp\r38-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.126-10126-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10126`／`versionName=1.0.126`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（雙 ABI 各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.126 10126`：先刪除舊版 `bike_assistant-1.0.125-10125-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **必做驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 一致性：`.tmp\r38-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `f26963ab01e8a948`、`DISTINCT_SHA=1`、R38 字串 `FOUND(utf16le)`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 定案後複驗：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors／9 既有 warnings；全量 Vitest 4 failed／150 passed (154)、4 failed／668 passed (672)（既有基線 4 檔、0 回歸）；`expo export --platform web` → `Exported: dist`（1752 modules）。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器；本機 `emulator-5554`／`127.0.0.1:16384` 經 `ro.product.cpu.abi=x86_64` 判定為模擬器／雲手機，未使用）。

## 前次建置交付（R37：1.0.125／10125，2026-10-05）

- `.tmp\build-apk-1.0.125.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`。本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，缺這行 Gradle 會以 `A problem occurred starting process 'command 'node''` 在 6 秒內失敗。
- 建置 log `.tmp\build-1.0.125.log`：`BUILD SUCCESSFUL in 7m 28s`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.125-recheck.cmd`／`.tmp\build-1.0.125-recheck.log`：`BUILD SUCCESSFUL in 49s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,266,796 bytes、SHA-256[:16] `9ebe689612af63ec`、mtime `2026-10-05T18:47:38Z`；專案備份 `.tmp\app-release-1.0.125-arm.apk`（`.tmp\r37-promote-apk.cjs` → `PROMOTE OK`）；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.125-10125-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10125`／`versionName=1.0.125`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（雙 ABI 各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.125 10125`：先刪除舊版 `bike_assistant-1.0.124-10124-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- **本輪新增的關鍵驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`（R8 曾移除 `INSTANCE` 導致 BG-4）。
- 定案後複驗：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors／2 既有 warnings；全量 Vitest 4 failed／149 passed (153)、4 failed／653 passed (657)（既有基線 4 檔、0 回歸）。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器；本機 `emulator-5554`／`127.0.0.1:16384` 經 `ro.product.cpu.abi=x86_64` 判定為模擬器／雲手機，未使用）。

## 前次建置交付（R35：1.0.123／10123，2026-10-04）

- `.tmp\build-apk-1.0.123.cmd` 於 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章環境變數，不執行 `expo prebuild`；**本輪原位輸出成功，未使用 relocate**。
- 建置 log `.tmp\build-1.0.123.log`：`BUILD SUCCESSFUL in 6m`、末行 `GRADLE_EXIT=0`。原始碼凍結後複核 `.tmp\build-apk-1.0.123-recheck.cmd`／`.tmp\build-1.0.123-recheck.log`：`BUILD SUCCESSFUL in 1m 30s`，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物。
- 產物：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,245,624 bytes、SHA-256[:16] `384bbdbe5af2f159`、mtime `2026-10-04T19:02:21.512Z`；專案備份 `.tmp\app-release-1.0.123-arm.apk`；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.123-10123-arm-release.apk`。
- 驗證：`aapt2 dump badging` → `versionCode=10123`／`versionName=1.0.123`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（雙 ABI 各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 交付腳本 `node scripts\copy-apk-to-worksheet.cjs 1.0.123 10123`：先刪除舊版 `bike_assistant-1.0.122-10122-arm-release.apk`，複製後 bytes／sha256 相同 → `COPY OK ✅`。
- 額外一致性檢查（本輪新增）：`.tmp\r35-delivery-check.cjs`（原位／`.tmp` 備份／桌面三份均 `384bbdbe5af2f159`／54,245,624 bytes、`DISTINCT_SHA=1`，bundle 內 `[BackgroundLocation] AppState read failed`、`Self-heal failed`、`Idle monitor attempt failed` 全 FOUND；`android\app\build-apk\...` 因清理而回報 `MISSING`，屬預期）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）、`.tmp\r35-clean-stale-relocate.cjs`（刪除落後的 relocate 備援 APK）＋`.tmp\r35b-clean-stale-relocate-dir.cjs`（移除整個 `android\app\build-apk`，其 `output-metadata.json` 為 1.0.118，`CLEAN OK`）。
- 定案後複驗（2026-10-04）：`npx vitest run tests\background-tracking-consent-gate.test.ts` → 1 file／8 tests passed；`npx tsc --noEmit` → 僅既有 4 錯；`npx eslint lib\background-location.ts tests\background-tracking-consent-gate.test.ts` → 0 errors／2 既有 warnings；交付檢查三份 sha256 相同 `DISTINCT_SHA=1`。
- 實機驗收待使用者安裝（`.clinerules` §6.1：不得啟動模擬器）。

## 最新建置交付（R31：1.0.120／10120，2026-10-04）

- `.tmp\build-apk-1.0.120.cmd` 執行 `android\gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；帶 4 個 `PLAY_UPLOAD_*`，不執行 `expo prebuild`。原位 APK `android\app\build\outputs\apk\release\app-release.apk`；鎖檔備援 `android\app\build-apk\outputs\apk\release\app-release.apk`；專案備份 `.tmp\app-release-1.0.120-arm.apk`；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.120-10120-arm-release.apk`。
- log `.tmp\build-1.0.120.log`：最後 source build 1m26s；原始碼凍結後複核 57 秒，bundle/package/assemble 全 `UP-TO-DATE`，`BUILD SUCCESSFUL`／`GRADLE_EXIT=0`。
- 產物 54,243,616 bytes、SHA-256 前 16 碼 `cbf5bf2f6cc5545a`，版號 1.0.120／10120，雙 ARM ABI、minSdk 24／targetSdk 36；ABI、badging、V2 signature 通過；bundle 的 `StartRideButton`／`InteractionManager`／`requestAnimationFrame` 標記 FOUND；複製腳本 `COPY OK`。實機驗收待使用者。

## 最新建置交付（R30：1.0.119／10119，2026-10-04）

- 腳本 `.tmp\build-apk-1.0.119.cmd`；log `.tmp\build-1.0.119.log`；最終包含所有 app source 修改的建置 1m19s（36 tasks executed），隨後定案複核 **50 秒**，`:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` 皆 `UP-TO-DATE`，`BUILD SUCCESSFUL`／`GRADLE_EXIT=0`。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；relocate 備援 `android\app\build-apk\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.119-arm.apk`；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.119-10119-arm-release.apk`。
- 產物：54,241,968 bytes、SHA-256 前 16 碼 `fed669ae74198e0c`；`versionName=1.0.119`／`versionCode=10119`；arm64-v8a＋armeabi-v7a、minSdk 24、targetSdk 36；ABI 驗證通過，V2 憑證 SHA-256 與既有上架金鑰相同。`node scripts\copy-apk-to-worksheet.cjs 1.0.119 10119` → `COPY OK`。
- 建置命令仍依第 2 節：在 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`，提供 4 個 `PLAY_UPLOAD_*`，不執行 `expo prebuild`；預設原位路徑遭鎖時才用 `-I ..\.tmp\relocate-app-build.gradle`。
- 實機驗收待使用者安裝；Agent 不啟動模擬器，也不宣稱已確認卡頓解決。

> 本檔是使用者指定路徑的**建置權威說明**（`.clinerules` §8 的展開版）。
> 權威順序：`.clinerules` §8 ＞ 本檔 ＞ `cline_docs/`（內容衝突時以 `cline_docs/` 為準）。
> 任何一輪改動定案，都要同步更新此檔（見 `.clinerules` §8.4）。

## 1. 產物路徑（APK）

| 角色 | 絕對路徑 |
| --- | --- |
| **原位（Gradle 預設輸出，交付來源）** | `C:\Users\YEE\Desktop\bike_assistant\android\app\build\outputs\apk\release\app-release.apk` |
| relocate 備援（桌面同步程序鎖檔時） | `C:\Users\YEE\Desktop\bike_assistant\android\app\build-apk\outputs\apk\release\app-release.apk` |
| 專案內備份（不上版控） | `C:\Users\YEE\Desktop\bike_assistant\.tmp\app-release-<versionName>-arm.apk` |
| 桌面交付（§6.5 唯一例外） | `C:\Users\YEE\Desktop\工作表\bike_assistant-<versionName>-<versionCode>-arm-release.apk` |
| 建置 log | `C:\Users\YEE\Desktop\bike_assistant\.tmp\build-<versionName>.log`（末行 `GRADLE_EXIT=0`） |
| 建置腳本（每版一支） | `C:\Users\YEE\Desktop\bike_assistant\.tmp\build-apk-<versionName>-relocated.cmd` |
| APK 驗證腳本（每版一支） | `C:\Users\YEE\Desktop\bike_assistant\.tmp\apk-verify-<versionName>.cmd` |

## 2. 建置方法（四步）

### 步驟 1：版號同步（三處程式 ＋ 兩檔測試）

| 檔案 | 要改的欄位 |
| --- | --- |
| `app.config.ts` | `version`、`android.versionCode`、`runtimeVersion`（並在版號註解加一行本輪摘要） |
| `android\app\build.gradle` | `versionCode`、`versionName` |
| `tests\expo-go-runtime-compat.test.ts` | `version`／`versionCode`／`runtimeVersion` 三處斷言 |
| `tests\android-device-compatibility-plugin.test.ts` | `versionCode` 斷言與註解 |

### 步驟 2：編譯（Gradle release）

在 `android\` 目錄執行（4 個簽章環境變數**缺一不可、值尾不得有空白**）：

```
cd /d C:\Users\YEE\Desktop\bike_assistant\android
set CI=true
set PLAY_UPLOAD_KEYSTORE_PATH=C:\Users\YEE\Desktop\bike_assistant\android\app\release.keystore
set PLAY_UPLOAD_KEYSTORE_PASSWORD=bikeassistant2024
set PLAY_UPLOAD_KEY_ALIAS=release-key
set PLAY_UPLOAD_KEY_PASSWORD=bikeassistant2024
call gradlew.bat -I ..\.tmp\relocate-app-build.gradle assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a
```

- 以 `.cmd` 包裝（避免 PowerShell 行為差異，§6.2）：`.tmp\build-apk-<versionName>-relocated.cmd`。
- `-I ..\.tmp\relocate-app-build.gradle`（init script）只把 `:app` 的 `buildDir` 導到 `android\app\build-apk\`，
  用於桌面上 Google Drive 同步程序鎖住輸出目錄時的備援；**正常情況可省略不加 `-I`**。
- **本專案平時不跑 `expo prebuild`**：`--clean` 會刪掉整個 `android\`（含 `local.properties`、
  `release.keystore`、注入的 signingConfigs）。若真的跑了，必須還原 `.tmp\*.bak` 並重跑
  `node scripts\android-release-signing.cjs`。
- 產物為 arm 雙 ABI（`armeabi-v7a` ＋ `arm64-v8a`），供 Android 手機實機安裝（**不得**用模擬器，§6.1）。

### 步驟 3：驗證（唯讀）

```
node scripts\verify-apk-abi.cjs .tmp\app-release-<versionName>-arm.apk --require-abi=arm64-v8a --quiet
"%LOCALAPPDATA%\Android\Sdk\build-tools\37.0.0\aapt2.exe" dump badging android\app\build\outputs\apk\release\app-release.apk
"%LOCALAPPDATA%\Android\Sdk\build-tools\37.0.0\apksigner.bat" verify --print-certs android\app\build\outputs\apk\release\app-release.apk
```

驗收標準：
- `aapt2 badging`：`versionCode`／`versionName` ＝ 本次版號；`native-code` 含 `arm64-v8a` 與 `armeabi-v7a`；
  `minSdk 24`／`targetSdk 36`；無 `android.permission.CAMERA`。
- `apksigner`：V2 憑證 `CN=BikeAssistant`，SHA-256
  `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`（與 1.0.107 起相同，可直接覆蓋安裝）。

### 步驟 4：交付（`.clinerules` §6.5）

```
node scripts\copy-apk-to-worksheet.cjs <versionName> <versionCode>
```

- 腳本會先刪除 `工作表` 內所有舊版 `bike_assistant-*-arm-release.apk`，再複製並比對 bytes／sha256。
- **必須看到 `COPY OK`**；`COPY MISMATCH` 需重試一次，仍失敗依 §6.3 上報。
- 實機驗收一律由使用者自行安裝 APK 完成（§6.1 不得啟動模擬器）。

## 3. SDK 與工具鏈位置

| 項目 | 路徑 |
| --- | --- |
| Android SDK | `C:\Users\YEE\AppData\Local\Android\Sdk`（`android\local.properties` 的 `sdk.dir`） |
| build-tools | `C:\Users\YEE\AppData\Local\Android\Sdk\build-tools\37.0.0`（`aapt2.exe`、`apksigner.bat`） |
| Gradle Wrapper | `android\gradlew.bat`（`--no-daemon`；`org.gradle.jvmargs=-Xmx2048m`） |
| 簽章 keystore | `android\app\release.keystore`（別名 `release-key`；`local.properties` 亦有 `release.*` 備援） |
| 產物／log 目錄 | 專案內 `.tmp\`（§6.4；不得寫到專案外，APK 交付例外見 §6.5） |

## 5. 最近一次建置實證（1.0.118／10118，2026-10-03）

| 項目 | 值 |
| --- | --- |
| 建置腳本 | `.tmp\build-apk-1.0.118-relocated.cmd`（含 `-I ..\.tmp\relocate-app-build.gradle`；另有同內容的 `-r2`／`-r3`／`-r4` 三支對應各輪重建） |
| 建置輪次 | r1 `.tmp\build-1.0.118.log`（19m 22s）→ r2 `.tmp\build-1.0.118-r2.log`（5m）→ r3 `.tmp\build-1.0.118-r3.log`（1m 42s，`:app:createBundleReleaseJsAndAssets` 與 `:app:packageRelease` 皆實際執行 → **目前這顆 APK 即 r3 產物**）→ r4 `.tmp\build-1.0.118-r4.log`（1m 23s，三個關鍵任務全部 `UP-TO-DATE`） |
| 產物 | 三處同檔：`android\app\build-apk\outputs\apk\release\app-release.apk`（Gradle 產出）→ `android\app\build\outputs\apk\release\app-release.apk`（原位，交付來源）＋ `.tmp\app-release-1.0.118-arm.apk`（備份） |
| bytes／sha256 | 54,240,772／`b9f7d1aada53c4c5…`（四處 `MATCH`，`PROMOTE OK`；mtime `2026-10-03T16:08:39Z`） |
| 驗證 | `.tmp\apk-verify-1.0.118.cmd` → `.tmp\apk-verify-1.0.118-final.out`：`PROMOTE OK`、ABI 通過（arm64-v8a／armeabi-v7a 各 26 個原生庫）、`versionCode 10118`／`versionName 1.0.118`、minSdk 24／targetSdk 36、`native-code 'arm64-v8a' 'armeabi-v7a'`、V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| 交付 | `工作表\bike_assistant-1.0.118-10118-arm-release.apk` → `COPY OK`（`.tmp\copy-worksheet-1.0.118-final.out`） |
| 注意 | 建置期間若同時執行 vitest／tsc，Gradle 會明顯變慢（r1 19m 22s vs 1.0.117 的 6m 12s）；建議建置時避免併跑其他重工作。 |

### 5.1 定案複核：用 Gradle 的 `UP-TO-DATE` 證明「交付 APK ＝ 現行原始碼」

改動定案後（原始碼不再變動）再跑一次同一支 `assembleRelease`，然後檢查三件事：

1. log 內 `:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` **全部 `UP-TO-DATE`**
   → Gradle 的輸入雜湊與上次成功建置完全相同 ⇒ 目前這顆 APK 就是**現行原始碼**的產物，無需重建、無需重新交付。
   （1.0.118 的實例：`.tmp\build-1.0.118-r4-relocated.cmd` → `1m 23s`、`GRADLE_EXIT=0`，三任務皆 `UP-TO-DATE`。）
2. `.tmp\r29-source-freshness.cjs` → `NEWER_THAN_APK=0`（沒有任何版控原始碼比 APK 新）。
3. `.tmp\r29-delivery-check.cjs` → 原位／relocated／`.tmp` 備份／桌面 `工作表` 四份 `sha256` 相同（`DISTINCT_SHA=1`），
   且解開 `assets/index.android.bundle` 後能查到本輪專屬字串（1.0.118：`deferRecenter`、`StartRide_Deferred_BackgroundTracking`）。

> 若第 1 點任一任務不是 `UP-TO-DATE`（或第 2／3 點不成立）→ 必須重新 `promote`／驗證／交付（§6.5）。
> `tests/` 不進入 App bundle，因此在建置**之後**才修改測試檔不會使已交付的 APK 失效。

## 6. 常見狀況

| 症狀 | 處理 |
| --- | --- |
| `Failed to clean up output files for task ':app:packageRelease'` | 桌面同步程序佔用輸出目錄 → 以 `.tmp\relocate-app-build.gradle` 建置（見步驟 2），完成後 `node .tmp\promote-apk-<ver>.cjs <versionName>` 推廣回原位。 |
| 原位 `app-release.apk` 消失（只剩 `output-metadata.json`） | 先 `node .tmp\restore-apk-to-default-dir.cjs <versionName>` 還原，再執行 §6.5 複製。 |
| 手機安裝後閃退 `couldn't find DSO to load` | APK ABI 選錯 → `node scripts\verify-apk-abi.cjs <apk> --require-abi=arm64-v8a` 檢查。 |
| 缺少 `PLAY_UPLOAD_*` | Gradle 會建出未簽章 APK → 依步驟 2 補齊 4 個環境變數（值尾不得有空白）。 |
