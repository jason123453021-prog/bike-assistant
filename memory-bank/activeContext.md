# activeContext（memory-bank 鏡像）

## 最新狀態（R111：1.0.189／10189——ETA 配速表全套＋團騎＋relay 已交付）

- **ETA 配速表（P0+P1+P2）**：`lib/eta-pacing.ts`（706 行純邏輯）＋`lib/eta-pacing-store.ts`＋`components/eta-pacing-banner.tsx`（memo 葉節點）＋`app/eta-plan.tsx`＋`speakEtaStatus`（獨立語音函式）；滾動修正五模式預設 suggest（不自動改手動目標）。
- **團騎＋relay**：`server/`（relay-core.mjs＋index.mjs＋README；WS 轉發＋唯讀追蹤頁 `/track/:code`）；客戶端 transport/hook/session-store＋`app/group-ride.tsx`＋地圖 `groupMembers` markers＋GPS publish；settings 新增 `groupRideRelayUrl`／`groupRideDisplayName`。
- **驗證全過**：tsc 0／ESLint 0/0／Vitest 245 檔 1409 tests 0 failed／web export OK／`VERIFY_ALL_OK=1`／pika ×3 OK／凍結複核 1m6s 六任務全 UP-TO-DATE。
- **產物（1.0.189／10189）**：paid APK 57,571,612（`0e78e4c9a281b694`）／AAB 51,861,396（`234a680da05b967c`）；free APK 57,571,616／AAB 51,861,400；subscription APK 57,571,632／AAB 51,861,474。
- **交付**：APK COPY OK ×3＋zip ZIP OK ×3＋AAB COPY OK ×3（舊 1.0.188 已清理）；§7.6 釋放 3,708.6 MB。
- **待實機驗收**：①配速表橫幅與滾動修正 ②團騎（需先部署 relay——LAN 或雲端，見 `server/README.md`）③既有功能回歸。
- **待辦**：語音對講 PTT、摔車偵測→全隊警報（待使用者確認）、離畫面箭頭、檢查點、俱樂部／活動發現。

## 最新狀態（R110：1.0.188／10188 技術債處理已交付）

- **settings.tsx 抽離**：`components/settings-controls.tsx`（6 子元件＋15 樣式）；settings.tsx 4,076 → 3,742 行；**修復 6 處 `colors: any` → `ThemeColorPalette`**。
- **根目錄**：`tsc_output.txt` 刪除；zip 搬移失敗（Google Drive 同步鎖定 EPERM）——保留並記錄。
- **死碼盤點**：`lib/background-auto-pause.ts` 刻意保留（非死碼）；守衛測試固化。
- **驗證全過**：tsc 0／ESLint 0／Vitest 239 檔 1328 tests 0 failed／web export OK／`VERIFY_ALL_OK=1`／pika ×3 OK／凍結複核 1m24s 全 UP-TO-DATE。
- **產物（1.0.188／10188）**：paid APK 57,481,732（`23ca035f38154796`）／AAB 51,821,707（`ea4246956c4bf6ab`）；free APK 57,481,736／AAB 51,821,709；subscription APK 57,481,752／AAB 51,821,784。
- **§7.6 優化**：釋放 3,702.0 MB。
- **待實機驗收**：設定頁各分類展開／列點擊／開關行為不變（純結構抽離）。

## 最新狀態（R109：1.0.187／10187 四項優化已交付——已被 R110 取代）

- **A 磁碟**：釋放約 6.4 GB。
- **C1 推力比延伸**：詳情頁「平均推力比」（`calculationProfile.riderWeightKg ?? settings.weight`）、訓練分析功率曲線 W/kg 欄、目標頁 FTP 推力比／能力等級卡。
- **C2 ClimbProModal**：≤400 m 自動彈出、同一座山只一次、越過起點自動關閉；`shouldAutoShowClimbModal` 純函式（`lib/climb-pro.ts`）。
- **B 抽離**：`lib/use-background-tracking-maintenance.ts`；GPS 處理器維持不抽離。
- **驗證全過**：tsc 0／ESLint 0／Vitest 238 檔 1323 tests 0 failed／web export OK／`VERIFY_ALL_OK=1`／pika ×3 OK／凍結複核 1m22s 全 UP-TO-DATE。
- **產物（1.0.187／10187）**：paid APK 57,480,476（`52bb84eae325c2ba`）／AAB 51,821,530（`ad83a3969d371b6d`）；free APK 57,480,476（`3fd7ff061f381fb3`）／AAB 51,821,527（`8f4bfbea63ac6d8c`）；subscription APK 57,480,492（`d7253c981b40c625`）／AAB 51,821,601（`5629ead360418cdf`）。
- **待實機驗收**：詳情頁推力比格／功率曲線 W/kg 欄／目標頁推力比卡／爬坡自動彈出／低電量降級行為不變。

## 最新狀態（R108：1.0.186／10186 推力比 W/kg 已交付——已被 R109 取代）

- **需求**：Garmin 式推力比（功率體重比 W/kg）——即時儀表欄位＋FTP W/kg＋能力等級。
- **實作**：`lib/power-to-weight.ts`（`calculatePowerToWeightWkg`／`resolveFtpWkg`／`resolvePowerToWeightLevel`／`formatPowerToWeightWkg`）；儀表板 `showPowerToWeight` 格（展開面板溢位位，`weightKg`＝`settings.weight`）；設定頁「App 估算」顯示「FTP 推力比：X.XX W/kg（等級）」；13 語系 `settingsDetail.ftpWkg`＋`levelUntrained`～`levelPro`。
- **等級量表**：未訓練 <2／初學 2–3／中階 3–4／進階 4–5／精英 5–6／職業級 ≥6（Garmin 式簡化）。
- **前 session 破損修復**：tsc 6 錯→0（詳 `cline_docs/progress.md` R108）；**`CLIMB_SENSITIVITY_THRESHOLDS` 修正為 all=8／medium=16／high=32**（原 1500/3500/8000 與分數尺度差 100 倍）。
- **驗證全過**：tsc 0／ESLint 0／Vitest 237 檔 1310 tests 0 failed／web export OK／`VERIFY_ALL_OK=1`／pika ×3 OK／凍結複核 1m1s 全 UP-TO-DATE。
- **產物（1.0.186／10186）**：paid APK 57,475,376（`7ebc0ff2b0641905`）／AAB 51,819,185（`b700d186587530ec`）；free APK 57,475,380（`81f38d393f6d21d2`）／AAB 51,819,181（`659414608f519050`）；subscription APK 57,475,396（`84ebd768ddac0699`）／AAB 51,819,258（`8a98ee62d4165c03`）。
- **交付**：桌面 9 檔（APK COPY OK ×3＋zip ZIP OK ×3＋AAB COPY OK ×3）。
- **待實機驗收**：儀表板推力比格／設定頁 FTP 推力比與等級／ClimbPro 偵測恢復／路線建立頁爬坡預覽。

## 最新狀態（R107：1.0.185／10185 正式 AdMob ID 已替換並交付——已被 R108 取代）

- **替換（三處同步）**：`lib/app-variant.ts`（App ID `ca-app-pub-8921484876808342~1723510666`＋橫幅 `/9246952471`／插頁 `/4915368956`／獎勵 `/8032486885`／原生 `/1280657530`）、`plugins/with-android-app-variants.cjs`（`ADMOB_TEST_APPLICATION_ID` 改名 `ADMOB_APPLICATION_ID`）、`android/app/src/main/AndroidManifest.xml`（APPLICATION_ID meta-data）。
- **守衛**：`tests/ads-placement.test.ts` +1（三處必須含正式 ID、不得殘留測試 ID `3940256099942544`）；`tests/with-android-app-variants-plugin.test.ts` 同步改名。
- **驗證全過**：tsc 0／ESLint 0／Vitest 236 檔 1298 tests 0 failed／web export OK／`VERIFY_ALL_OK=1`（含 `ADMOB_APP_ID=PROD OK` ×3）／pika ×3 FOUND／凍結複核 1m5s 全 UP-TO-DATE。
- **產物（1.0.185／10185）**：paid APK 57,457,952（`93079ebcd5810e34`）／AAB 51,809,233（`3e2911a4b00b60af`）；free APK 57,457,956（`92c60d2c6a93cc44`）／AAB 51,809,239（`e98ddc92f0f4ac61`）；subscription APK 57,457,972（`3fb5bac57e77dfe4`）／AAB 51,809,319（`ef745e75a626f932`）。
- **交付**：桌面 9 檔（APK／zip／AAB 各 ×3，全 COPY OK／ZIP OK；舊 1.0.184 已清理）。
- **⚠️ AdMob 投放提醒**：新單元需數小時～數天開始投放；**絕不可自己點擊廣告**。

## R106 狀態（1.0.184／10184 四種廣告格式——ID 已於 R107 換正式）

- **四種廣告格式（只有 free 變體請求／顯示）**：橫幅＝分頁頂部；插頁＝騎乘結束結算視窗關閉後（`lib/interstitial-ad.ts`，15 分冷卻，絕不在騎乘中）；獎勵影片＝設定頁「看影片→1 小時無廣告」（`components/rewarded-ad-card.tsx`）；原生＝歷史頁第三筆記錄前（`components/native-ad-card.tsx`，含「廣告」標示）。
- **無廣告獎勵**：`lib/ad-free-store.ts`（AsyncStorage＋訂閱；看片後 1 小時隱藏全部廣告、與現有獎勵疊加）。
- **閘門**：paid／subscription／web 零廣告請求（web stub ×4）。
- **驗證全過**：tsc 0／ESLint 0／Vitest 236 檔 1297 tests 0 failed／web export OK／`VERIFY_ALL_OK=1`／pika ×3 FOUND／凍結複核全 UP-TO-DATE。
- **產物（1.0.184／10184）**：paid APK 57,457,840（`66086b9ac64d85f6`）／AAB 51,809,612（`3166fa76cadc0408`）；free APK 57,457,840（`81376b94f083257e`）／AAB 51,809,626（`1b65656db2b77c69`）；subscription APK 57,457,860（`ed466e5ecb3d88da`）／AAB 51,809,702（`482bb60d4d051a1a`）。
- **交付**：桌面 9 檔（APK／zip／AAB 各 ×3，全 COPY OK／ZIP OK）。
- **⚠️ 正式廣告待辦**：四種格式仍為 Google 測試 ID——使用者提供 AdMob 正式 ID（App ID＋四單元 ID）後替換 `lib/app-variant.ts`＋manifest；新單元需數小時～數天投放；**絕不可自己點擊廣告**。

## R105 狀態（1.0.183／10183 三種付費模式變體已交付——paid／free／subscription）

- **變體**：`paid`（一次付費版＝原 standard 改名，`com.jason123453021.bikeassistant`，無廣告）／`free`（免費版＝原 ad 廣告版，`...bikeassistant.free`，**有廣告**）／`subscription`（訂閱版，`...bikeassistant.subscription`，無廣告）。
- **JS 判定**：`lib/app-variant.ts`（`resolveAppVariant`／`resolveIsFreeVariant`；取代 `lib/ad-config.ts`）；廣告只在 free 顯示；web stub 不打包 SDK。
- **驗證全過**：tsc 0／ESLint 0／Vitest 234 檔 1285 tests 0 failed／web export OK／`VERIFY_ALL_OK=1`／pika ×3 FOUND／凍結複核六任務全 UP-TO-DATE。
- **產物（1.0.183／10183）**：paid APK 57,443,204（`1e4fe41c1ecc9c15`）／AAB 51,801,788（`da420cf98151fd24`）；free APK 57,443,208（`d718d6411d50502a`）／AAB 51,801,792（`ab278fa1a5a4f82b`）；subscription APK 57,443,224（`07e0c29641bd300d`）／AAB 51,801,872（`c9fbfaa088a9e919`）。
- **交付**：桌面共 9 檔——APK ×3（COPY OK）＋zip ×3（ZIP OK）＋AAB ×3（COPY OK，新腳本 `copy-aab-to-worksheet.cjs`）。
- **規則**：`.clinerules` §9＝三變體工作流——每次功能修正：一份程式碼 → 六任務一次建置（3 APK＋3 AAB）→ 驗證 ×3 → 交付 ×3（APK／zip／AAB）。
- **⚠️ 坑**：AGP 的 AAB 輸出是 `bundle\<variant><BuildType>\`（如 `paidRelease`），與 APK 的 `apk\<variant>\release\` 不同。
- **⚠️ 帳務未整合**：paid 與 subscription 功能目前完全相同；Google Play Billing 需要時另立專輪。

## R104 狀態（1.0.182／10182 雙變體已交付——已被 R105 三變體取代）

- **架構**：Gradel product flavors——`standard`（`com.jason123453021.bikeassistant`／單車助手）＋`ad`（`...bikeassistant.ad`／單車助手（廣告版），可並存安裝、資料隔離）；`app_name` 由 flavor resValue 提供；config plugin `plugins/with-android-app-variants.cjs`。
- **廣告**：`react-native-google-mobile-ads@17.3.1`（AdMob 測試 ID 在 `lib/ad-config.ts`；申請帳號後替換＋同步 manifest）；**只有 ad 變體初始化**（`resolveIsAdVariant`）；web stub 不打包 SDK。
- **驗證全過**：tsc 0／ESLint 0／Vitest 234 檔 1284 tests 0 failed／web export OK／`VERIFY_ALL_OK=1`／pika 兩變體 FOUND／凍結複核全 UP-TO-DATE。
- **產物**：standard 57,442,712 bytes（`82823590cf784f39`）／ad 57,442,732 bytes（`9b6061b530614019`）；桌面 `bike_assistant-1.0.182-10182-arm-release.apk`＋`bike_assistant-ad-1.0.182-10182-arm-release.apk`（COPY OK ×2）＋zip ×2（ZIP OK ×2）。
- **規則**：`.clinerules` **§9 雙變體工作流**——每次功能修正：一份程式碼（廣告走 isAdVariant 閘門）→ `assembleStandardRelease assembleAdRelease` 一次建兩個 → 驗證兩個 → 交付兩個（COPY OK ×2／ZIP OK ×2）。
- **⚠️ 環境陷阱**：pnpm 12 重裝無視 `node-linker=hoisted` → `pnpm install --config.node-linker=hoisted`＋重跑 expo-location 補丁＋清 Gradle 快取（詳 `.clinerules` §8.68）。

## R103 狀態（1.0.181／10181 Play 上傳 AAB 已交付——10179、10180 皆被占用）

- **背景**：使用者上傳 R102 的 `bike_assistant-1.0.180-10180-release.aab` 時，Play 又回報「版本代碼 10180 已經使用過了」。
- **改動**：版號 bump 1.0.180／10180 → **1.0.181／10181**（`app.config.ts`×3、`package.json`、`build.gradle`×2、兩個版號測試）；**程式邏輯零改動**（與 R100 交付內容完全一致）。
- **驗證**：版號測試 6 passed；tsc 0 錯；ESLint 0 errors；`BUILD SUCCESSFUL in 5m 29s`／`GRADLE_EXIT=0`；`BuildConfig` → `VERSION_CODE = 10181`。
- **簽章**：`jar verified.`；SHA1 **`1C:8E:BA:07:B7:52:A9:01:88:10:77:A5:FD:EF:5F:6E:F6:B2:53:22`** ✓（Play 期望的原始憑證）。
- **交付**：**47,166,866 bytes**、SHA-256[:16] `aaee44ef9b666c1a`；桌面 **`C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.181-10181-release.aab`**（`COPY OK`）。
- **上傳**：上傳 **1.0.181-10181** 的 AAB（不要再傳 1.0.179／1.0.180）；⚠️ R99 上傳金鑰重設**核准前**上傳仍會被拒。
- **注意**：本機安裝用 APK 仍為 R100 的 1.0.179（內容與 1.0.181 完全一致，僅版號）。
- **提醒**：若 10181 仍回報「已使用」，請至 Play Console 版本庫確認已被占用的最高 versionCode 再回報。

## R102 狀態（1.0.180／10180 AAB——10180 亦被占用，已被 R103 取代）

- **背景**：使用者上傳 R101 的 `bike_assistant-1.0.179-10179-release.aab` 時，Play 回報「版本代碼 10179 已經使用過了」。
- **改動**：版號 bump 1.0.179／10179 → **1.0.180／10180**（`app.config.ts`×3、`package.json`、`build.gradle`×2、兩個版號測試）；**程式邏輯零改動**（與 R100 交付內容完全一致）。
- **驗證**：版號測試 6 passed；tsc 0 錯；ESLint 0 errors；`BUILD SUCCESSFUL in 12m 1s`／`GRADLE_EXIT=0`；`BuildConfig` → `VERSION_CODE = 10180`。
- **簽章**：`jar verified.`；SHA1 **`1C:8E:BA:07:B7:52:A9:01:88:10:77:A5:FD:EF:5F:6E:F6:B2:53:22`** ✓（Play 期望的原始憑證）。
- **交付**：**47,166,868 bytes**、SHA-256[:16] `a79d320d4dee6a5b`；桌面 **`C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.180-10180-release.aab`**（`COPY OK`）。
- **上傳**：上傳 **1.0.180-10180** 的 AAB（不要再傳 1.0.179-10179）；⚠️ R99 上傳金鑰重設**核准前**上傳仍會被拒。
- **注意**：本機安裝用 APK 仍為 R100 的 1.0.179（內容與 1.0.180 完全一致，僅版號）。

## R100 狀態（1.0.179 已交付——Strava 對齊＋鎖屏偵測＋移除建議功率＋順逆風修復）

- **卡路里對標 Strava**：下坡滑行（功率 0）不再誤落 MET 回退（`hasMeasuredPower: true` 時功率 0＝0 kcal，前景／背景兩端）；功率路徑移除熱環境因子（kcal ≈ kJ × 1.14）。
- **爬升**：結算摘要套用 DEM 修正（`finalizeStopRide` → `applyDemElevationCorrection`），與存檔一致；失敗退 GPS。
- **鎖屏中斷偵測**：騎乘中進背景 ≥5 分鐘（`BG_GAP_ALERT_MIN_MS`）且回前景合併 0 個背景點 → Alert「背景記錄中斷」＋處理方式（定位權限「永遠允許」／排除電池最佳化）；`drainBackgroundTrackPoints` 回傳合併點數。
- **建議功率顯示已移除**：面板 tick／state／JSX／`apparentTemperatureC` prop／`powerGuideEnabled`／13 語系鍵；保留 lib 純函式與「路線功率」前瞻顯示。
- **順逆風修復**：不論風速都更新 `relativeWindInfo`；風向格渲染條件 `weather || (isActive && relativeWindInfo)`。
- 驗證全過（tsc 0／ESLint 0／Vitest 232 檔 1274 tests／web export）；APK **54,606,420 bytes**、SHA-256[:16] `82cb7c06497c838e`；`COPY OK`＋`ZIP OK`。
- **Play 上傳（R99 待續）**：等 Google 核准上傳金鑰重設後，上傳本機 AAB——**最新產物為 R101 的 `bike_assistant-1.0.179-10179-release.aab`（47,166,866 bytes、SHA-256[:16] `d19b3f97d7e9bb86`、簽章 SHA1 `1C:8E:BA:...` ✓）**；核准前上傳仍會被拒。

## R99 狀態（上傳金鑰重設用 .pem 已產出交付——等 Google 核准後上傳本機 AAB）

- **產出（R99）**：本機 `release.keystore` 的公開憑證 `.pem` → `C:\Users\YEE\Desktop\工作表\bike-assistant-upload-key-cert.pem`（1,302 bytes、SHA-256[:16] `383e153d24815fd2`、SHA1 `1C:8E:BA:...` ✓）。
- **流程**：Play Console 重設上傳金鑰 → 上傳此 .pem → 等 Google 核准（數天）→ 核准後上傳本機 AAB（`bike_assistant-1.0.178-10178-release.aab`，47,164,641 bytes）即會被接受。
- **注意**：核准前上傳仍會被拒；重設只影響上傳金鑰，App Signing 金鑰不變——現有使用者更新不受影響。

## R98 狀態（二次被拒釐清——不用也不能改用 C2:CE:... 上傳金鑰；上傳工作表本機 AAB）

- **回答（R98）**：Play 錯誤明確要求 `1C:8E:BA:...`＝本機金鑰＝本機 AAB 簽章；`C2:CE:...` 私鑰不在本機（只存在 GitHub Secrets，無法讀回）；兩次被拒的都是 CI artifact（指紋 C2:CE:...）。
- **正解**：上傳 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.178-10178-release.aab`（大小必須 47,164,641 bytes）；若 Play 要求 App Signing 註冊，用本機 `release.keystore`（release-key／bikeassistant2024）跑 pepk 匯出，上傳金鑰也登記同一把。
- **待使用者確認**：簽署頁與上傳是否同一 App 條目；「應用程式簽署金鑰憑證」指紋。

## R97 狀態（Play 簽章不符診斷完成——上傳工作表本機 AAB 即可解決）

- **根因（R97）**：Play 期望 SHA1 `1C:8E:BA:...`＝本機 `release.keystore`（歷來交付 APK 同一把）；被拒檔案 SHA1 `C2:CE:...`＝GitHub Actions CI artifact（`google-play-aab.yml` 用 GitHub Secrets 的 `play-upload.jks` 簽的——不同金鑰）。
- **解法**：上傳 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.178-10178-release.aab`（本機金鑰簽署，指紋符合）；未來 CI 要產 AAB 需先把 `PLAY_UPLOAD_KEYSTORE_BASE64` Secret 換成本機 `release.keystore` 的 base64。
- **本機 AAB 驗證**：`keytool -printcert -jarfile` → SHA1 `1C:8E:BA:...` ✓；47,164,641 bytes、SHA-256[:16] `3c213b0a4e2d24d0`。

## R96 狀態（最後健檢通過＋Play 上傳 AAB 1.0.178／10178 已建置交付）

- **健檢（R96）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **231 passed (231)**、**1267 passed (1267)** ＝ **0 failed**；原始碼與已交付 APK 同源。
- **AAB（R96）**：`gradlew bundleRelease`（同 APK 簽章環境變數）→ `BUILD SUCCESSFUL in 1m`；`jarsigner -verify` 通過（`CN=BikeAssistant` 上傳金鑰）；**47,164,641 bytes**、SHA-256[:16] `3c213b0a4e2d24d0`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.178-10178-release.aab`（`COPY OK`，三份雜湊一致）。
- **Play 上傳**：Play Console → Create new release → 上傳 AAB（首次需完成 App Signing 設定）；Play 重新簽署並依裝置 ABI 分流。

## R95 狀態（1.0.178／10178 APK，前景自動暫停還原＋背景連續記錄）

- **改動（R95）**：以 `git show 2de2344`（R69）精確還原前景自動暫停——GPS 低速暫停／速度恢復、缺樣本看門狗、加速度計 500ms 靜止判定、登山建議提示、`resumedFromAutomaticPause` 統計閘門；**暫停／恢復一律加 `isAppForegroundRef` 前景閘門**（R92 根因防復發）；背景任務維持 R92 連續記錄；`drainBackgroundTrackPoints` 接軌邏輯保留；`idleAutoPauseEnabled` 開關還原、`idleAutoPauseSeconds` 不還原（idle_monitor 未還原）；idle_monitor 省電監測不還原。
- **驗證（R95）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **231 passed (231)**、**1267 passed (1267)** ＝ **0 failed**；web export `WEB_EXIT=0`。
- **交付（R95）**：1.0.178／10178，APK 54,601,652 bytes、SHA-256[:16] `2441cad7b0aa7a94`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`、**`RESTORED_OK=1`**（`shouldRunMissingSampleWatchdog` FOUND）、`KEPT_OK=1`／`STILL_REMOVED_OK=1`；桌面 `bike_assistant-1.0.178-10178-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.178-10178-release.zip`（24,406,293 bytes，`ZIP OK`）。
- **待實機驗收**：①前台靜止 ~10 秒自動暫停／移動自動恢復 ②背景騎乘紀錄與軌跡連續 ③自動暫停中切背景再騎 → 回前景自動接軌 ④設定開關可關閉前台自動暫停。

## R94 狀態（1.0.177／10177，已被 R95 取代）

- **改動（R94）**：①氣壓納入空氣密度——Open-Meteo `surface_pressure` → `pressurePa` → `calcAirDensity` 第三參數（夾 60000–108000 Pa；不傳＝101325 向後相容），前景／背景任務／導航頁全接線（修正高海拔高估空氣阻力功率）；②體感溫度熱應力——`resolveHeatStressPowerFactor`（30–40°C 線性衰減到 0.9）下修功率指導的配速基準與體力上限，`ride-insight-panel` 新增 `apparentTemperatureC` prop；順逆風／坡度確認已正確接線未動。
- **驗證（R94）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **230 passed (230)**、**1261 passed (1261)** ＝ **0 failed**；web export `WEB_EXIT=0`。
- **交付（R94）**：1.0.177／10177，APK 54,587,316 bytes、SHA-256[:16] `3242ea2989a00c6e`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`、**`ADDED_OK=1`**（`surface_pressure` FOUND）、`KEPT_OK=1`／`STILL_REMOVED_OK=1`；桌面 `bike_assistant-1.0.177-10177-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.177-10177-release.zip`（24,398,356 bytes，`ZIP OK`）。
- **待實機驗收**：①高海拔虛擬功率略降（氣壓修正）②炎熱天建議功率下修（最多 −10%）③涼爽天行為不變。

## R93 狀態（1.0.176／10176，已被 R94 取代）

- **改動（R93）**：`getRelativeWindInfo` 二分類（`headwindKmh >= 0` → 逆風／`< 0` → 順風，移除左／右側風）；`getAbsoluteWindLabel` 移除方位（只顯示風速）；移除 `getCompassLabel`／`COMPASS_LABELS`／`windIntensityI18nKey`；`weather-strip` 移除風強文字（顏色著色保留）；`navigate` 風向格 fallback 改風速；`map-styles` 移除 `weatherIntensity` 樣式；3 個守衛測試同步。
- **驗證（R93）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **229 passed (229)**、**1255 passed (1255)** ＝ **0 failed**；web export `WEB_EXIT=0`。
- **交付（R93）**：1.0.176／10176，APK 54,586,424 bytes、SHA-256[:16] `e6c078c7be0144bc`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`、**`REMOVED_OK=1`**（`左側風`／`右側風` 已從 bundle 消失）、`KEPT_OK=1`／`STILL_REMOVED_OK=1`；桌面 `bike_assistant-1.0.176-10176-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.176-10176-release.zip`（24,398,545 bytes，`ZIP OK`）。
- **待實機驗收**：①風向只顯示順風／逆風 ②無風強文字 ③無路線時只顯示風速 ④導航頁無「° 方位」。

## R92 狀態（1.0.175／10175，已被 R93 取代）

- **改動（R92）**：前景（`map.tsx`）與背景（`background-location.ts`）的自動暫停狀態機全數移除——騎乘計時不因靜止自動暫停、背景期間時間永遠累積（修正「背景執行時中斷紀錄與軌跡」）；`idleAutoPauseEnabled`／`idleAutoPauseSeconds` 設定移除；手動暫停／繼續保留；漂移閘門（`hasReliableMovement`／`shouldZeroLiveRideReadings`）保留；9 檔守衛測試改寫為「自動暫停不得再出現」。
- **驗證（R92）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **229 passed (229)**、**1256 passed (1256)** ＝ **0 failed**；web export `Exported: dist`。
- **交付（R92）**：1.0.175／10175，APK 54,587,448 bytes、SHA-256[:16] `619de56c8e5d54fd`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`；**`REMOVED_OK=1`**（App 層自動暫停字串已從 bundle 消失）、`KEPT_OK=1`／`STILL_REMOVED_OK=1`；桌面 `bike_assistant-1.0.175-10175-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.175-10175-release.zip`（24,399,206 bytes，`ZIP OK`）。
- **待實機驗收**：①靜止不再自動暫停計時 ②背景騎乘紀錄與軌跡連續不中斷 ③手動暫停／繼續正常 ④設定頁無「閒置自動暫停」開關 ⑤靜止時速度／功率仍歸零。

## R91 狀態（1.0.174 已交付）

- **改動（R91）**：`map.tsx` 釘選「路線建立」→ `router.push("/navigate")`（只跳轉；`RouteBuilderModal`＋全部 routeBuilder state/handlers/imports 移除）；`navigate.tsx` 快速動作區加回「路線建立」→ `/route-builder` 主要功能頁（R50/R63 既有，補 `KeyboardAvoidingView`＋`keyboardShouldPersistTaps`）；`leaflet-map.tsx` 移除 `routeWaypoints` prop／effect／WebView case；刪除 `route-builder-modal.tsx`（備份 `.tmp/r91-removed-route-builder-modal/`）；r87 測試需求 12 重寫、r90 測試改指 route-builder 頁。
- **驗證（R91）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **229 passed (229)**、**1256 passed (1256)** ＝ **0 failed**；web export `Exported: dist`。
- **交付（R91）**：1.0.174／10174，APK 54,604,472 bytes、SHA-256[:16] `505a29609ed8a1f1`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`；**`REMOVED_OK=1`**（`setRouteWaypoints`／`route-waypoint-marker` 已消失）、`KEPT_OK=1`／`STILL_REMOVED_OK=1`；桌面 `bike_assistant-1.0.174-10174-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.174-10174-release.zip`（24,407,797 bytes，`ZIP OK`）。
- **待實機驗收**：釘選「路線建立」跳轉路線頁；路線頁「路線建立」→ 完整功能頁；功能頁輸入不被鍵盤遮蓋。

## R90 狀態（1.0.173 已交付）

- **根因與修法（R90）**：RN 透明 Modal（底部抽屜）在 Android 15/16（targetSdk 36 邊緣到邊）下，鍵盤彈出時 Dialog 視窗不會自動調整 → 輸入法蓋住整個彈出畫面。修法：`route-builder-modal.tsx` 與 `app/workouts.tsx` 編輯器 Modal 都在 Modal 內包 `<KeyboardAvoidingView behavior="padding">`；route-builder ScrollView 補 `keyboardShouldPersistTaps="handled"`。新增 `tests/r90-keyboard-modal-resilience.test.ts`（2 tests）。
- **驗證（R90）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **229 passed (229)**、**1255 passed (1255)** ＝ **0 failed**（+1 檔／+2 tests）；web export `Exported: dist`。
- **交付（R90）**：1.0.173／10173，APK 54,615,992 bytes、SHA-256[:16] `6bb759345850f575`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`；`KEPT_OK=1`／`STILL_REMOVED_OK=1`；桌面 `bike_assistant-1.0.173-10173-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.173-10173-release.zip`（24,411,806 bytes，`ZIP OK`）。
- **待實機驗收**：路線建立與自訂課表編輯器點輸入框時，整個抽屜上移到鍵盤上方、按鈕可直接點擊。

## R89 狀態（1.0.172 已交付）

- **九項功能（R89）**：①偏離 ≥30s＋>80m → 詢問後自動重新規劃（`replaceExisting: true` 直接替換圖層）②即時分段計時（`lib/live-segment-tracker.ts`＋`components/live-segment-banner.tsx` 葉節點；領先/落後 PR）③DEM 海拔修正（`lib/elevation-correction.ts`；`saveRecord` 套用、失敗退 GPS、`elevationSource` 標記）④跑步 rTSS（`calculateRunningTSS`；running 覆寫 tss／IF）⑤自訂課表（`lib/custom-workouts.ts`＋編輯器 Modal）⑥降雨臨近語音（minutely_15、≤45 分、15 分冷卻）⑦汗率校正（既有、驗證記錄）⑧抵達提示（連續 3 筆在 30m 內 → 語音＋結束詢問）⑨課表中途調整（`offsetSec`：跳到下一步／延長 5 分）。
- **驗證（R89）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **228 passed (228)**、**1253 passed (1253)** ＝ **0 failed**（+7 檔／+40 tests）；web export `Exported: dist`。
- **交付（R89）**：1.0.172／10172，APK 54,615,856 bytes、SHA-256[:16] `ae4f1d21868d3635`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`；`ADDED_OK=1`／`STILL_REMOVED_OK=1`／`KEPT_OK=1`；桌面 `bike_assistant-1.0.172-10172-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.172-10172-release.zip`（24,411,783 bytes，`ZIP OK`）。
- **待實機驗收**：偏離重新規劃詢問與替換、即時分段橫幅、結算爬升與 Strava 差距縮小、跑步 TSS、自訂課表 CRUD、降雨語音、抵達詢問、課表跳過／延長。

## R88 狀態（1.0.171 已交付）

- **磁碟優化（R88）**：`.tmp/r88-disk-cleanup.cjs` 釋放 **2,031.7 MB**（Gradle intermediates 1,145.6 MB＋舊 APK 備份 17 檔 884.3 MB＋舊 log/cmd 115 檔；保留 1.0.170 全部產物）。
- **熟悉度加權（R88）**：新增 `lib/route-familiarity.ts`（`buildFamiliarCells`：最近 20 筆、~27m 網格、每 4 點抽 1；`routeFamiliarityRatio`；`FAMILIARITY_SWITCH_RATIO = 0.15`）；`route-service.ts` 的 `selectBikeRouteCandidate` 新增可選 `familiarCells`——門檻內且 `durationRatio >= 1` 時，一般道路熟悉度顯著較高（≥0.15）改走之；「更快繞路」與門檻外行為完全不變；`map.tsx` 以 useMemo 建立並傳入兩個規劃入口。
- **範圍決策（R88）**：`[...state.route, point]` 熱路徑複製不做（React reducer 不可變性本質）；`map.tsx`／`settings.tsx`／`background-location.ts` 結構抽離與 WebView 訊息合併列為後續輪次。
- **驗證（R88）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **221 passed (221)**、**1213 passed (1213)** ＝ **0 failed**；web export `WEB_EXIT=0`。
- **交付（R88）**：1.0.171／10171，APK 54,571,452 bytes、SHA-256[:16] `83a3bb7e6d14e69b`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`；`KEPT_OK=1`（10 個既有標記全 FOUND——純邏輯優化無新字串，落地證據＝守衛測試＋凍結複核）；桌面 `bike_assistant-1.0.171-10171-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.171-10171-release.zip`（24,390,540 bytes，`ZIP OK`）。

## R87 狀態（1.0.170 已交付，待實機驗收）

- **需求 12（R87）**：路線建立掛勾釘選——`navigate.tsx` 移除入口；`PinAddressOverlay` 新增 `onOpenRouteBuilder`；新增 `components/route-builder-modal.tsx`（底部抽屜，地圖仍可見）；`leaflet-map.tsx` 新增 `routeWaypoints` prop（編號黃點 marker 顯示每個途經點）；`map.tsx` 建立路線結果重用 `pinRouteInfo`＋`pinnedLocation`，導航重用 `handlePinStartNavigation`。
- **需求 13（R87）**：對標 Strava「不無謂繞路」——`CYCLEWAY_MAX_DETOUR_RATIO` 1.3→1.15；`isMaterialDetour` ＝「距離比 >1.15 且 durationRatio ≥ 1（沒有換到更快）」——繞路必須有時間效益；熱門度（Brouter 無自訂權重）列為後續待辦。
- **需求 14（R87）**：`speakTurnAlert`／`speakOffRouteAlert`（獨立函式）；`findNextRouteTurn` ≤50m 語音（per-turn 去重）、≤100m `wakeUp()`＋zoom 18、過彎恢復 `DEFAULT_FOLLOW_ZOOM`；偏離語音＋彈窗（「本次騎乘暫停偏離提醒」`offRouteAlertSuppressedRef`）＋30s 冷卻＋新騎乘重置；13 語系 `nav` 區塊 6 鍵。
- **驗證（R87）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **220 passed (220)**、**1207 passed (1207)** ＝ **0 failed**；web export `WEB_EXIT=0`。
- **交付（R87）**：1.0.170／10170，APK 54,566,256 bytes、SHA-256[:16] `cdcf00f079fe0c11`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`；**`ADDED_OK=1`**（`setRouteWaypoints`／`nav.offRouteSuppress`／`nav.turnRight`／`本次騎乘暫停偏離提醒`）、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；桌面 `bike_assistant-1.0.170-10170-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.170-10170-release.zip`（24,389,213 bytes，`ZIP OK`）。

## R86 狀態（1.0.169 已交付，待實機驗收）

- **需求（R86）**：①體感溫度（已完成於 1.0.168——bundle 標記 `dashboard.feelsLike`／`體感`／`apparent_temperature` 全 FOUND）②釘選導航：搜尋彈窗放畫面上方（不要中間）、顯示釘選後會出現的黃點、按下計算路線後出現沿途軌跡。
- **實作（R86）**：`components/leaflet-map.tsx` 新增 `pinnedDestination` prop＋`setPinnedDestination` 訊息（黃點 `#FFD60A`，與中心圖釘同款）與 `pinRoutePolyline` prop＋`setPinRoutePolyline` 訊息（紅 `#FF3B30` weight 5，effect 內轉 `[lat, lon]`）；`map.tsx` 傳 `pinnedDestination={showPinCard ? pinnedLocation : null}`、`pinRoutePolyline` useMemo、`handlePinCalculateRoute` 成功後 `fitToCoordinates`（edgePadding 避開上下 overlay）、`handlePinStartNavigation` 清 `pinRouteInfo`、`handleResolvePinAddress` 的兩個 `Alert.alert` 改 `setPinAddressNotice`（搜尋流程全程在上方）。
- **教訓（R86）**：LeafletMap 的 `LatLng` 型別是 `{latitude, longitude}`（RN 慣例），WebView 端需要 `[lat, lon]`——新 prop 的 effect 必須自行轉換。
- **驗證（R86）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **219 passed (219)**、**1196 passed (1196)** ＝ **0 failed**；web export `WEB_EXIT=0`。
- **交付（R86）**：1.0.169／10169，APK 54,549,032 bytes、SHA-256[:16] `033b6137bcbe2569`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`；**`ADDED_OK=1`**（`setPinnedDestination`／`setPinRoutePolyline` FOUND）、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；桌面 `bike_assistant-1.0.169-10169-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.169-10169-release.zip`（24,381,932 bytes，`ZIP OK`）。

## R85 狀態（1.0.168 已交付，待實機驗收）

- **需求（R85）**：同一條路，結算時本 App 的歷史數據與 Strava 差異過大（移動時間 00:55、均速 7823.7 km/h、平均功率 26,672W）；偵測與紀錄邏輯對標 Strava。
- **根因（R85）**：鎖屏後前景 watch 被 OS 節流成數分鐘一筆 → `resolveStatisticsIntervalSec` 的 30 秒上限把長區間整段歸零 → 三個時間累積器（前景 reducer／背景任務／recovery session）全部塌縮成 55 秒，而距離／爬升／卡路里／功率作功照常累積 → 帳本脫鉤；`buildStoredActivityStatistics` 再以塌縮移動時間當功率分母 → 26,672W。
- **實作（R85）**：`lib/activity-statistics.ts` 新增 `resolveMovingGapIntervalSec`（長區間由位移速度判定：≥25 m、2–110 km/h → 計入，cap 1800 s；對標 Strava「區間是否計時由移動速度判定」）；前景 `map.tsx`／背景 `background-location.ts`／`ride-session-recovery.ts` 三處接線；`ride-record-normalizer.ts` 的 `calculateRouteMovingTime`／`deriveEstimatedPowerHistory` 放寬＋`declaredMovingTimeCollapsed` 歷史修復路徑＋`averageSpeedKmh` 夾 120；`ride-detail-helpers.ts` 功率分母改「機械功 ÷ 紀錄平均功率」反推。
- **教訓（R85）**：**「時間帳」與「里程帳」必須由同一條資料鏈累積**——任何「以取樣間隔長短決定是否丟棄」的閘門，都會在 OS 節流下把時間餓死而里程照算；顯示端不得以移動時間當功率分母。
- **驗證（R85）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **218 passed (218)**、**1191 passed (1191)** ＝ **0 failed**；web export `WEB_EXIT=0`。
- **交付（R85）**：1.0.168／10168，APK 54,545,868 bytes、SHA-256[:16] `04a5573b87106fce`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`；`STILL_REMOVED_OK=1`、`KEPT_OK=1`（純邏輯修正無新字串——落地證據＝守衛測試＋凍結複核）；桌面 `bike_assistant-1.0.168-10168-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.168-10168-release.zip`（24,381,167 bytes，`ZIP OK`）。

## R84 狀態（1.0.167／10167 已交付，待實機驗收）

- **需求（R84）**：自動偵測熱門山路，並於地圖上方顯示跟 GARMIN 一樣的坡度與山路剩餘爬升與距離。
- **實作（R84）**：偵測完全重用 `lib\\climb-pro.ts`（R44 起，無需匯入路線）；新增 `components\\climb-pro-banner.tsx`（memo 葉節點，自行訂閱 `useRideLiveReadings()`，剖面累積 20 m 取樣／200 m 重偵測／3000 點上限）；進行中爬坡＝分級徽章＋剩餘距離＋剩餘坡度＋剩餘爬升（新鍵 `insight.climbRemainingAscent`）＋進度條；前方爬坡＝預告；`map.tsx` 在課表浮動卡片後渲染（課表作用中 `topOffset = insets.top + 8 + 96` 讓位）。
- **教訓（R84）**：插入式 i18n 腳本寫回前必須驗證既有鍵仍在（首版 regex 誤刪 `climbRemaining`，靠 `tests\\ride-insight-i18n.test.ts` 守衛抓到）。
- **驗證（R84）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **216 passed (216)**、**1172 passed (1172)** ＝ **0 failed**；web export `WEB_EXIT=0`。
- **交付（R84）**：1.0.167／10167，APK 54,543,464 bytes、SHA-256[:16] `589372eb7bd8dbb0`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`；`ADDED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；桌面 `bike_assistant-1.0.167-10167-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.167-10167-release.zip`（24,378,796 bytes，`ZIP OK`）。

## R83 狀態（1.0.166／10166 已建置交付）

- **需求（R83）**：及時體力功能請刪除。
- **移除（R83）**：刪除 `lib\stamina-model.ts`＋`tests\stamina-model.test.ts`（備份 `.tmp\r83-removed-stamina\`）；`sustainablePowerForDurationW`＋`estimateWPrimeJ` 搬入 `lib\power-guide.ts`（功率指導/路線功率規劃的數學基礎）；`ride-insight-panel.tsx` 移除體力顯示/狀態機/每秒推進；`settings-context.tsx` 移除 `staminaEnabled`；13 個 i18n 移除 `insight.staminaLabel`/`staminaRemaining`。
- **保留（R83）**：功率指導、路線功率規劃、ClimbPro、適應性訓練、`criticalPowerW`/`wPrimeJ` 設定。
- **驗證（R83）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **215 passed (215)**、**1167 passed (1167)** ＝ **0 failed**；web export `WEB_EXIT=0`。
- **交付（R83）**：1.0.166／10166，APK 54,539,732 bytes、SHA-256[:16] `a98bf83bf7f7dca5`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`；`REMOVED_OK=1`（即時體力標記全 ABSENT）、`KEPT_OK=1`；桌面 `bike_assistant-1.0.166-10166-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.166-10166-release.zip`（24,376,686 bytes，`ZIP OK`）。

## R82 狀態（1.0.165／10165 已建置交付）

- **需求（R82）**：風向與坡度會影響瓦數，瓦數會影響能量流失與水分流失，請盤點所有因素計算模型，帶入補水補給邏輯。
- **盤點（R82）**：風向→逆風分量、坡度＋逆風→瓦數、瓦數→能量／水分流失、背景每樣本計畫、輪邊界重算——皆已正確接線；發現前景三缺口：GPS 樣本 `supplyPlanInput` 漏帶 `gradePct`（補水負荷坡度權重永遠 0）、fallback 硬編 `environmentLoad: 0, weatherAvailable: false`、確認補水過渡計畫硬編 `environmentLoad: 0`。
- **修法（R82）**：`RideState` 新增 `currentEnvironmentLoad`（`SWEAT_UPDATE` 帶 `environmentLoad` 夾制 [0,1] 存入）；GPS 樣本 `supplyPlanInput` 加 `gradePct: grade`（主修）；fallback 改用實際天氣／坡度／環境負荷；確認補水過渡計畫改用 `state.currentEnvironmentLoad`。
- **測試（R82）**：新增 `tests\supply-factor-wiring.test.ts` 5 tests。
- **驗證（R82）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **216 passed (216)**、**1175 passed (1175)** ＝ **0 failed**；web export `WEB_EXIT=0`。
- **交付（R82）**：1.0.165／10165，APK 54,543,340 bytes、SHA-256[:16] `3c7b616ac6e81565`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`；桌面 `bike_assistant-1.0.165-10165-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.165-10165-release.zip`（24,379,891 bytes，`ZIP OK`）。

## R81 狀態（1.0.164／10164 已建置交付）

- **需求（R81）**：手勢縮放不被還原——保持使用者縮放，只有指北／車頭朝前按鈕才回預設大小。
- **根因（R81）**：GPS 跟隨鏡頭命令每次都帶 `zoom: 17`——使用者捏合縮放後，下一個通過節流的 GPS 樣本就把縮放動畫回 17；Leaflet 端 `animateCamera` 不帶 zoom 時本來就保持目前縮放。
- **修法（R81）**：GPS 跟隨命令移除 `zoom: 17`（只置中）；`recenterForLocationMode` 新增 `resetZoom` 選項（`DEFAULT_FOLLOW_ZOOM = 17`）；`cycleLocationCameraMode`（指北／車頭朝前按鈕）唯一帶 `{ resetZoom: true }`；自動回置／騎乘開始對準／導航開始都保持縮放。
- **測試（R81）**：新增 `tests\map-zoom-preservation.test.ts` 4 tests；同步 `map-heading-stability-ui` 斷言。
- **驗證（R81）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **215 passed (215)**、**1170 passed (1170)** ＝ **0 failed**；web export `WEB_EXIT=0`。
- **交付（R81）**：1.0.164／10164，APK 54,543,100 bytes、SHA-256[:16] `4995773019dc9d7f`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`；桌面 `bike_assistant-1.0.164-10164-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.164-10164-release.zip`（24,379,110 bytes，`ZIP OK`）。

## R80 狀態（1.0.163／10163 已建置交付）

- **需求（R80）**：儀表板的各項實時顯示的數值精度請再更準確一點：速度、距離、目前坡度、功率與總爬升。
- **修法（R80）**：顯示精度——速度 1→2 位小數、距離 2→3 位小數（1 m 解析度）、坡度 1→2 位小數、功率整數→1 位小數、總爬升整數→1 位小數；**上游去預捨入**——`map.tsx` 坡度捨入 0.1→0.01（功率計算 gradePct 受惠）、功率捨入整數→1 位小數（同時修正解鎖後背景浮點功率顯示一長串小數的既有瑕疵）。
- **同步範圍（R80）**：`ride-dashboard-panel.tsx`、`lib/sport-metrics.ts` `buildSportDashboardMetrics`、`simplified-nav-overlay.tsx`。
- **測試（R80）**：新增 `tests\dashboard-precision.test.ts` 5 tests；同步 `weather-refresh-policy` 功率顯示斷言。
- **驗證（R80）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **214 passed (214)**、**1166 passed (1166)** ＝ **0 failed**；web export `WEB_EXIT=0`。
- **交付（R80）**：1.0.163／10163，APK 54,542,940 bytes、SHA-256[:16] `991f604bb93dea94`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`；桌面 `bike_assistant-1.0.163-10163-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.163-10163-release.zip`（24,379,565 bytes，`ZIP OK`）。

## R79 狀態（1.0.162／10162 已建置交付）

- **需求（R79）**：APP 於鎖定螢幕時，軌跡會有斷點的情況，請改善。
- **根因（R79）**：①主因——鎖屏後前景 `watchPositionAsync` 被 Android 節流成稀疏交付（數分鐘一筆），寫入後每筆間隔 ≥75 秒被品質閘門強制分段＝孤立點斷點，且讓補抓的密集背景點因 stale-timestamp 去重被整批丟棄；②次因——解鎖首筆前景樣本與 `drainBackgroundTrackPoints()` 競態，以鎖屏前錨點判定而強制分段。
- **修法（R79）**：`map.tsx` 新增 `foregroundTrailHoldRef`——前景 GPS 回呼在「騎乘中＋已同意背景追蹤＋（App 在背景或補抓未完成）」只更新看門狗基準、不寫入軌跡（背景期間紀錄由背景任務擁有）；AppState 進背景設 true、drain `finally` 清 false、開始／結束騎乘重置。
- **測試（R79）**：新增 `tests\foreground-trail-background-gate.test.ts` 4 tests。
- **驗證（R79）**：`tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **213 passed (213)**、**1161 passed (1161)** ＝ **0 failed**；web export `WEB_EXIT=0`。
- **交付（R79）**：1.0.162／10162，APK 54,543,004 bytes、SHA-256[:16] `ef4dadda3cf21778`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`；桌面 `bike_assistant-1.0.162-10162-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.162-10162-release.zip`（24,379,096 bytes，`ZIP OK`）。

## R78 狀態（1.0.161／10161 已建置交付）

- **需求（R78）**：一開始的導航路徑會切西瓜（經澄清＝開始騎乘後，軌跡開頭是一條直線穿過建物/河川）。
- **根因（R78）**：冷啟動 GPS 第一個定位常為「精度合格（≤30m）但位置錯誤」的跳點；`evaluateTrackPoint(null, 首點)` 只檢查精度就接受 → 跳點成為軌跡起點 → 與下一個正確定位以合理速度（≤110km/h）直線連接＝切西瓜；75 秒分段門檻擋不住（間隔僅 3–15 秒）。
- **修法（R78）**：`lib\track-point-quality.ts` 新增 `TRACK_START_CONFIRM_RADIUS_M = 60` 與 `evaluateTrackPointWithStartConfirmation`（首個可信樣本暫存為候選、下一樣本在 60m 內才確認、跳點取代候選、duplicate 視為確認）；`map.tsx` 新增 `pendingStartTrackPointRef` 並在 GPS 回呼改經 wrapper（錨點 null 時進入確認模式）；`startRideInternal` 同步段與 `finalizeStopRide` 重置 pending。
- **需求（R77）**：風向改成順風／逆風／左側風／右側風顯示（地圖頁未騎乘以路線行進方向為基準＋導航頁也改相對風向）。**附帶修正**：`getRelativeWindInfo` 分類與 `getHeadwindMs` 物理語意相反（轉 180°），本輪反轉修正。
- **測試**：R78 `track-point-quality` 10 tests（+7）＋`ride-start-location-readiness` 守衛同步；R77 `weather-wind-label` 6 tests＋兩個守衛同步。
- **驗證**：R78 `tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **212 passed (212)**、**1157 passed (1157)** ＝ **0 failed**；web export `WEB_EXIT=0`。
- **交付（R78）**：1.0.161／10161，APK 54,542,808 bytes、SHA-256[:16] `57120552b6012cbb`；凍結複核 44s 三任務全 `UP-TO-DATE`；桌面 `bike_assistant-1.0.161-10161-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.161-10161-release.zip`（24,379,021 bytes，`ZIP OK`）。
- **交付（R77）**：1.0.160／10160，APK 54,542,240 bytes、SHA-256[:16] `6ded101642e63e94`；已被 1.0.161 交付取代。

## R76 狀態（1.0.159／10159 已建置交付）

- **需求**：按下開始後，一開始有一段時間的空窗期沒有紀錄。
- **根因**：GPS watch effect 的依賴陣列含 `mapRideActive`／`isNavigating`／`gpxRoute` → 按下開始（與 GPX 導航延遲 `setIsNavigating(true)`）都會拆除已暖機的 watch 再重建；新 watch 首筆回呼前完全沒有紀錄（暖 GPS 3–10 秒、冷啟動更久）。錨點重置又在延遲初始化，watch 存活後有競態。
- **修法**：新增 `mapRideActiveRef`／`isNavigatingRef`／`gpxRouteRef`（render 鏡像＋開始／結束同步寫入），watch 回呼改讀 ref；deps 移除三個觸發源；錨點重置移至 `startRideInternal` 同步段；`finalizeStopRide` 不再顯式拆 watch。
- **測試**：`tests\ride-start-location-readiness.test.ts` 6 tests（+3）；同步 `tests\idle-auto-pause.test.ts` 守衛。
- **驗證**：`tsc --noEmit` **0 錯**；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **212 passed (212)**、**1148 passed (1148)** ＝ **0 failed**；`expo export --platform web` → `WEB_EXIT=0`。
- **交付**：1.0.159／10159，APK 54,541,716 bytes、SHA-256[:16] `4512257a1df9999f`；桌面 `bike_assistant-1.0.159-10159-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.159-10159-release.zip`（24,377,774 bytes，`ZIP OK`）。

## R75 狀態（1.0.158／10158 已建置交付）

- **需求**：靜置後調暗畫面，亮度恢復時將亮度控制交還給手機系統。
- **根因**：expo-brightness **v57.0.1 已將 `useSystemBrightnessAsync` 改名為 `restoreSystemBrightnessAsync`**；`createDefaultBrightnessAdapter()` 仍映射舊名 → 拿到 **undefined** → `exitPowerSavingMode()` 呼叫即拋 TypeError → 落入 fallback `setBrightnessAsync(restoreTarget)` → 視窗覆寫殘留，系統亮度滑桿與自動亮度失效（R73 的「交還系統」從未真正執行過）。
- **修法**：轉接器改映射 `brightness.restoreSystemBrightnessAsync ?? brightness.useSystemBrightnessAsync`；fallback 還原亮度後再重試一次交還系統（Android only）。
- **測試**：`tests\power-saving-brightness-restore.test.ts` 13 tests（+2）。
- **驗證**：`tsc --noEmit` **0 錯**；改動檔 ESLint **0 errors**；全量 Vitest **212 passed (212)**、**1145 passed (1145)** ＝ **0 failed**；`expo export --platform web` → `WEB_EXIT=0`。
- **交付**：1.0.158／10158，APK 54,541,576 bytes、SHA-256[:16] `8b170d5bb74ed20b`；桌面 `bike_assistant-1.0.158-10158-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.158-10158-release.zip`（24,377,261 bytes，`ZIP OK`）。

## R74 狀態（1.0.157／10157 已建置交付）

- **需求**：①建置檔壓縮後傳到 LINE Keep 筆記，加入規則 ②App 背景執行時要持續紀錄軌跡；背景紀錄返回前台軌跡都是「切西瓜」。
- **根因 1（主因）**：`lib\background-location.ts` 的 `IDLE_MONITOR_CONFIG` 為 **60 秒／18 公尺**（前景省電監測是 15 秒）。自動暫停後 App 進背景，背景任務偵測到重新移動時依 R40 契約只能標記 `trackingMode = "full"`（背景不得 stop/start 前景服務），**原生取樣率維持 60 秒直到回到前景** → 背景軌跡點間距 330–500 公尺；且 60 秒 < `TRACK_RESUME_GAP_MS`（75 秒），品質閘門不分段 → 直線連接＝切西瓜。
- **根因 2（次因）**：背景軌跡快取每 5 秒才寫入 AsyncStorage；回到前景後任務直接 return，記憶體快取最後 ≤5–10 秒的點永遠不落盤。
- **修法**：`IDLE_MONITOR_CONFIG.timeInterval` 60_000 → **15_000**（與前景一致）；新增 `flushBackgroundTrackCache()`（dirty 旗標追蹤），任務在前景提前 return 前強制落盤。
- **LINE Keep**：新增 `scripts\compress-apk-for-line-keep.cjs`（Windows 內建 `tar.exe -a -cf` 產 zip）＋ `.clinerules` **§6.6** ＋ `package.json` `zip:line-keep`。**LINE Keep 無公開 API，上傳由使用者手動完成**（zip 放「工作表」）。
- **測試**：`tests\background-tracking-continuity.test.ts` 7 tests（+2）；同步 2 個既有守衛（`background-ride-resilience`、`background-trail-continuity`）。
- **驗證**：`tsc --noEmit` **0 錯**；改動檔 ESLint **0 errors**；全量 Vitest **212 passed (212)**、**1143 passed (1143)** ＝ **0 failed**；`expo export --platform web` → `WEB_EXIT=0`。
- **交付**：1.0.157／10157，APK 54,541,228 bytes、SHA-256[:16] `4aa5ebae09862050`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.157-10157-arm-release.apk`（`COPY OK`）；**LINE Keep zip** `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.157-10157-release.zip`（24,377,422 bytes，`ZIP OK`）。

## R69 狀態（1.0.153／10153 已建置交付）

- **需求**：跑步的課表語音指導。
- **現況**：R68 的語音指南是**通用**的（跑步課表已會播報 5 種事件），但**配速目標的語音唸法有缺陷**。
- **問題**：`formatPaceSecPerKm` 產生 `"5:38–5:58 /km"`，**TTS 會唸成「五點三八」**。
- **修正**：`lib\workout-builder.ts` 新增 `splitPaceSecPerKm(secPerKm)` → `{ minutes, seconds } | null`；語音改以 i18n 組「每公里 5 分 38 秒 到 5 分 58 秒」。
- **畫面 vs 語音**：畫面顯示仍用 `formatPaceSecPerKm`；只有語音走 `splitPaceSecPerKm`。
- **新增 i18n（4 鍵）**：`workouts.voicePaceValue`／`voicePaceTarget`／`voicePaceSpeedUp`／`voicePaceSlowDown`。
- **畫面**：`components\workout-progress-panel.tsx` 新增 `describePaceForSpeech`（`useCallback`）；`step` 與 `cue` 事件分別改走語音格式。
- **測試**：`tests\workout-builder.test.ts` 24 tests（+1）。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **209 passed (209)**、**1107 passed (1107)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **交付**：1.0.153／10153，APK 54,537,032 bytes、SHA-256[:16] `b5b2f82b83ad4509`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.153-10153-arm-release.apk`（`COPY OK`）。

## R68 狀態（1.0.152／10152 已建置交付，待使用者實機驗收）

- **需求**：訓練課表語音指南。
- **現況**：R60 已有基本語音（僅步驟切換播報一次），本輪擴充為完整語音指南。
- **新增模組**：`lib\workout-voice-guide.ts`（純邏輯）。
- **五種事件**：`start`（一次）／`step`（每步驟一次）／`countdown`（剩 10 秒，每步驟一次）／`cue`（偏離持續 20 秒，冷卻 60 秒）／`complete`（一次）。
- **常數**：`WORKOUT_COUNTDOWN_SEC = 10`／`WORKOUT_CUE_MIN_DURATION_SEC = 20`／`WORKOUT_CUE_COOLDOWN_SEC = 60`／`WORKOUT_PACE_CUE_TOLERANCE_SEC_PER_KM = 15`／`WORKOUT_PACE_MIN_SPEED_KMH = 1`。
- **純函式**：`resolveWorkoutVoiceEvents(input)` → `{ events, state }`（不修改傳入 state）；`speedKmhToPaceSecPerKm`；`resolveWorkoutPaceCue`。
- **提示優先序**：功率優先，其次配速。
- **畫面**：`components\workout-progress-panel.tsx` 改用 `voiceStateRef`；`cue` 計算一次，畫面與語音共用。
- **靜音行為**：`ttsEnabled` false 時仍推進狀態，只是不播報。
- **i18n**：13 個 `core-ui.*.json` 新增 `workouts.voiceStart`／`voiceCountdown`／`voiceComplete`。
- **測試**：`tests\workout-voice-guide.test.ts`（15 tests）。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **209 passed (209)**、**1106 passed (1106)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **交付**：1.0.152／10152，APK 54,534,200 bytes、SHA-256[:16] `6797be733159f91b`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.152-10152-arm-release.apk`（`COPY OK`）。

## R67 狀態（1.0.151／10151 已建置交付，待使用者實機驗收）

- **需求**：配速目標（min/km）＋閾值配速設定。
- **設計決策**：`targetValue` 為 **閾值配速的倍數**（1.0 = 閾值配速、1.25 = 比閾值慢 25%、0.92 = 比閾值快 8%）。**數字越大越慢**（與功率相反，但符合跑者直覺）。
- **型別**：`WorkoutTargetType` 新增 `"pace"`；`TARGET_TYPES` 加入 `"pace"`。
- **常數**：`WORKOUT_PACE_MIN = 0.85`／`WORKOUT_PACE_MAX = 1.4`；`THRESHOLD_PACE_MIN_SEC_PER_KM = 150`／`THRESHOLD_PACE_MAX_SEC_PER_KM = 600`／`DEFAULT_THRESHOLD_PACE_SEC_PER_KM = 300`。
- **新增函式**：`resolveWorkoutTargetPaceSecPerKm`／`formatPaceSecPerKm`／`normalizeThresholdPaceSecPerKm`；`normalizeWorkoutTargetValue` 新增 pace 分支。
- **跑步課表**：`RUNNING_WORKOUT_TEMPLATES` 5 個全部改用 `targetType: "pace"`（Easy Run 1.25／Long Run 1.2／Tempo Run 1.25→1.02→1.3／Intervals 1.25→5×(0.92+1.35)→1.3／Hill Repeats 1.25→6×(0.95+1.35)→1.3）；`templateStep` 對 pace 設 `targetTolerance: 0.03`。
- **設定**：`lib\settings-context.tsx` 新增 `thresholdPaceSecPerKm: number`（四處）；設定頁新增「閾值配速」列（以分/公里輸入，`saveEdit` 的 `thresholdPaceSecPerKm` 分支 `× 60` 夾 150–600）。
- **UI**：`app\workouts.tsx` 步驟目標三段判斷（功率 → 配速 → RPE）；`components\workout-progress-panel.tsx` 新增 `thresholdPaceSecPerKm` prop（顯示與語音皆支援配速）；`app\(tabs)\map.tsx` 傳入；`components\ui\icon-symbol.tsx` 新增 `"figure.run": "directions-run"` 映射。
- **i18n**：13 個 `core-ui.*.json` 改寫 `workouts.runningNote` 值（帶 `{{pace}}`）＋新增 `workouts.targetPace`、`settingsDetail.thresholdPace`／`minutesPerKm`／`thresholdPaceHint`。
- **測試**：`tests\workout-builder.test.ts` 23 tests（+4）。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **209 passed (209)**、**1091 passed (1091)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **交付**：1.0.151／10151，APK 54,529,708 bytes、SHA-256[:16] `07a6c566741d2a92`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.151-10151-arm-release.apk`（`COPY OK`）。

## R66 狀態（1.0.150／10150 已建置交付，待使用者實機驗收）

- **需求**：加入跑步課表清單。
- **設計決策**：跑步課表一律用 **RPE（自覺強度 1–10）** 為目標（多數跑者沒有功率計）。
- **型別**：`lib\workout-builder.ts` 新增 `WorkoutSport = "cycling" | "running"`；`StructuredWorkout` 新增 `sport`；`normalizeWorkoutSport` 對未知值回 `"cycling"`（向後相容舊資料）。
- **新增課表（5 個）**：`RUNNING_WORKOUT_TEMPLATES` —— Easy Run（30 分 RPE 3）／Long Run（90 分 RPE 4）／Tempo Run（10 分 RPE 3 → 20 分 RPE 6 → 10 分 RPE 2）／Intervals（15 分 → 5×(3 分 RPE 8 + 2 分 RPE 2) → 10 分）／Hill Repeats（15 分 → 6×(2 分 RPE 8 + 2 分 RPE 2) → 10 分）。
- **合併清單**：`ALL_WORKOUT_TEMPLATES`（自行車 5 ＋ 跑步 5）。
- **RPE 容差**：`templateStep` 對 `targetType === "rpe"` 設 `targetTolerance: 0`。
- **UI**：`app\workouts.tsx` 分兩組顯示（「自行車課表」／「跑步課表」）；課表卡片抽成 `renderTemplate`（`useCallback`）。
- **i18n**：13 個 `core-ui.*.json` 各新增 `workouts` 3 鍵（`sportCycling`／`sportRunning`／`runningNote`）。
- **測試**：`tests\workout-builder.test.ts` 19 tests（+4）。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **209 passed (209)**、**1087 passed (1087)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **建置交付**：`.tmp\build-apk-1.0.150.cmd`（`BUILD SUCCESSFUL in 6m 2s`／`GRADLE_EXIT=0`）；凍結複核三任務全 `UP-TO-DATE`；APK **54,526,092 bytes**／`ed41efe11fa59cd0`；`COPY OK`；`PIKA_GUARD_OK=1`；`DISTINCT_SHA=1`／`ADDED_OK=1`／`STILL_REMOVED_OK=1`／`KEPT_OK=1`。

## R65 狀態（1.0.149／10149；課表進度改為地圖上方浮動顯示）

- **需求**：課表載入後在**地圖上方**顯示，讓用戶易於使用。
- **問題**：R60 把 `WorkoutProgressPanel` 放在 `RideDashboardPanel` 的 `children` 內 → 只在展開底部面板時才看得到。
- **修正**：
  - `components\map-styles.ts` 新增 `workoutOverlayWrap`（`position: absolute`、`left: 16`、`right: 76` 避開右側工具列、`zIndex: 35`）。
  - `app\(tabs)\map.tsx`：從 `RideDashboardPanel` children **移除** `WorkoutProgressPanel`；在 `PinAddressOverlay` 之後加入浮動容器（`activeWorkout && !pinSelectMode`，`top: insets.top + 8`）。
  - `components\workout-progress-panel.tsx`：`card` 加陰影（`elevation: 6` ＋ iOS `shadow*`）。
  - ⚠️ **不要再把它放回 `RideDashboardPanel` 的 children**。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **209 passed (209)**、**1083 passed (1083)** ＝ **0 failed**（+1 test）；`expo export --platform web` → `Exported: dist`。
- **建置交付**：`.tmp\build-apk-1.0.149.cmd`（`BUILD SUCCESSFUL in 6m`／`GRADLE_EXIT=0`）；凍結複核三任務全 `UP-TO-DATE`；APK **54,521,272 bytes**／`d54001c431845997`；`COPY OK`；`PIKA_GUARD_OK=1`；`DISTINCT_SHA=1`／`KEPT_OK=1`／`STILL_REMOVED_OK=1`。

## R64 狀態（1.0.148／10148；移除摔車偵測功能）

- **需求**：刪除「偵測到可能的事故」功能（R61 加入的摔車偵測）——已**完整移除**（UI ＋ 邏輯 ＋ 設定 ＋ i18n ＋ 測試）。
- **刪除檔案（4 個）**：`lib\incident-detection.ts`、`components\incident-alert-banner.tsx`、`tests\incident-detection.test.ts`、`tests\incident-detection-ui.test.ts`；備份於 `.tmp\r64-removed-incident-detection\`。
- **還原修改**：`app\(tabs)\map.tsx`（import／state／加速度計 100 ms 訂閱／`confirming` 節拍／`handleIncident*`／`alert` 震動／警示橫幅）；`lib\settings-context.tsx`（`incidentDetectionEnabled`／`emergencyContactPhone` 三處）；`app\(tabs)\settings.tsx`（「摔車偵測」區塊）；`components\map-styles.ts`（`incidentBannerWrap`）；13 個 `core-ui.*.json`（`incident` 8 鍵 ＋ `settingsDetail` 5 鍵，頂層鍵 15 → 14）。
- **⚠️ 保留未動**：自動暫停的 **500 ms** 加速度計訂閱（`sportTrackingPolicy.autoPause.requiresStillness`）——獨立功能。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **209 passed (209)**、**1082 passed (1082)** ＝ **0 failed**（−2 檔／−16 tests 正是移除的測試檔）；`expo export --platform web` → `Exported: dist`。
- **建置交付**：`.tmp\build-apk-1.0.148.cmd`（`BUILD SUCCESSFUL in 6m 3s`／`GRADLE_EXIT=0`）；凍結複核三任務全 `UP-TO-DATE`；APK **54,521,000 bytes**（比 1.0.147 少 17,724 bytes）／`09d2d12d20c17334`；`COPY OK`；`PIKA_GUARD_OK=1`；`DISTINCT_SHA=1`／`REMOVED_OK=1`／`STILL_REMOVED_OK=1`／`KEPT_OK=1`。

## R63 狀態（1.0.147／10147；路線建立顯示地址／地標、可命名儲存路線、移除最近搜尋）

- **需求 1（顯示地址／地標）**：`RouteWaypoint` 新增 `label: string`（`lib\route-builder.ts`）；`normalizeWaypointLabel`（trim、上限 80 字元）；UI 以 `waypoint.label || t("routeBuilder.waypointLabel", { index })` 顯示，**不再固定顯示「第 N 點」**。地址搜尋以查詢字串為 `label`、「加入目前位置」以「目前位置」為 `label`。
- **需求 2（命名並儲存路線）**：新增 `lib\saved-routes.ts`（`SAVED_ROUTES_STORAGE_KEY = "@bike_saved_routes"`，**本機 AsyncStorage**）；`SavedRoute` 同時保存 `waypoints`（供編輯）與 `gpx`（供離線直接導航）；`SAVED_ROUTE_MAX_COUNT = 30`、`SAVED_ROUTE_NAME_MAX_LENGTH = 60`。`app\route-builder.tsx` 新增路線名稱輸入、「儲存路線」按鈕與「已儲存路線」清單（載入／導航／刪除）；同名儲存視為更新（`findSavedRouteByName` 忽略大小寫與前後空白）。
- **需求 3（移除最近搜尋）**：`components\pin-address-overlay.tsx` 移除 `recentSearches` prop 與區塊（保留 `candidates`）；`app\(tabs)\map.tsx` 移除 state／effect／呼叫／prop；`lib\address-search-history.ts` 移除 `loadRecentAddressSearches`／`saveRecentAddressSearches`／`mergeRecentAddressSearches`／`MAX_RECENT_ADDRESS_SEARCHES`／`RECENT_ADDRESS_SEARCHES_KEY`（只保留型別與 `formatNavigationDataFreshness`）。
- **i18n**：13 個 `core-ui.*.json` 各新增 `routeBuilder` 11 鍵。
- **新增測試**：`tests\saved-routes.test.ts`（9）；`tests\route-builder.test.ts` 15 tests（+3）；更新 `tests\address-navigation-enhancements.test.ts`（改為斷言**不得**出現最近搜尋）與 `tests\address-search-history.test.ts`（精簡為 1 test）。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **211 passed (211)**、**1098 passed (1098)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **建置交付**：`.tmp\build-apk-1.0.147.cmd`（`BUILD SUCCESSFUL in 6m 7s`／`GRADLE_EXIT=0`）；凍結複核三任務全 `UP-TO-DATE`；APK **54,538,724 bytes**／`975a5a8da842a45c`；`COPY OK`；`PIKA_GUARD_OK=1`；`DISTINCT_SHA=1`／`ADDED_OK=1`／`REMOVED_OK=1`／`STILL_REMOVED_OK=1`／`KEPT_OK=1`。
- **本輪踩到的坑**：①`node_modules\.bin\vitest.cmd` 也需要 `set "PATH=C:\nvm4w\nodejs;%PATH%"`（否則報 `'node' 不是內部或外部命令`）②**i18n key 即使 UI 不再使用仍會被打包進 bundle**，移除輪不能用中文文案當證據，要用只存在於被移除程式碼中的字串常數。

## R58～R61 狀態（1.0.146／10146；ESLint warnings 60 → 0、測試全綠 210 檔／1088 tests）

- **R58（風險與清理）**：git 還原點（4 commit ＋ `.tmp\bike_assistant-r58-backup.bundle`）；`.tmp\r58-disk-cleanup.cjs` 釋出 **187.9 MB**；`.gitignore` 補 `.expo-export-*/`／`reports/`／`build/`／`pnpm-lock.yaml`；`map.tsx` 移除 12 處未使用 import；修正 3 處 `exhaustive-deps` 真 bug（`handlePinStartNavigation`／`handleRecoveryResume`／`handleRecoveryDiscard`）；**全專案 ESLint warnings 60 → 0**。
- **R59（頁面顯示優化）**：`app\(tabs)\history.tsx` 整頁改為**單一捲動容器**（`FlatList` ＋ `ListHeaderComponent` ＋ `ListEmptyComponent`），修復「統計面板展開時被 tab bar 遮住且無法捲動」；`emptyState` 由 `flex:1` 改 `paddingVertical:48`；入口格 5 格由 2 欄改 **3 欄**；搜尋欄與運動篩選**上移**；`navigate.tsx` 的「路線建立」＋「匯入 GPX」合併為並排「快速動作」區（RTL 鏡像改由「開始導航」按鈕 `flexDirection` 負責）；`workouts.tsx` 新增「開始此課表」按鈕。
- **R60（課表套用 ＋ ZWIFT 式提示）**：新增 `lib\workout-session.ts`、`components\workout-progress-panel.tsx`（`React.memo` 葉節點，自行訂閱 `useRideLiveReadings()`，無 `setInterval`）；`lib\workout-builder.ts` 新增 `resolveWorkoutPowerCue` ＋ `WORKOUT_POWER_TOLERANCE_W = 10`；`lib\feedback-service.ts` 新增 `speakWorkoutStep`（**刻意與 `speakNavigationGuidance` 分開**）；`map.tsx` 載入課表工作階段並渲染面板、`finalizeStopRide` 清除工作階段。
- **R61（摔車偵測接線）**：啟用 R44 遺留死碼 `lib\incident-detection.ts`；新增 `components\incident-alert-banner.tsx`（`React.memo` 純呈現、無計時器、`accessibilityRole="alert"`）；`lib\settings-context.tsx` 新增 `incidentDetectionEnabled`（舊資料預設開啟）與 `emergencyContactPhone`（僅存本機，trim 上限 32 字元）；`map.tsx` 加速度計 **100 ms** 訂閱餵入 `updateIncidentDetector`（與自動暫停的 500 ms 分開）、`confirming` 階段每秒節拍、救援動作 `Linking.openURL("tel:112")` 與 `sms:<phone>?body=...`（iOS 用 `&`）、`alert` 階段震動；`settings.tsx` 新增「摔車偵測」區塊；`components\map-styles.ts` 新增 `incidentBannerWrap`。
- **i18n**：13 個 `lib\i18n\locales\core-ui.*.json` 各新增 `workouts` 9 鍵、`incident` 8 鍵、`settingsDetail` 5 鍵。
- **新增測試**：`tests\workout-session.test.ts`（8）、`tests\workout-progress-panel.test.ts`（10）、`tests\incident-detection-ui.test.ts`（7）＝ 25 tests；更新 `tests\i18n-rtl-layout-resilience.test.ts`。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **210 passed (210)**、**1088 passed (1088)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **建置交付**：`.tmp\build-apk-1.0.146.cmd`（`BUILD SUCCESSFUL in 6m 38s`／`GRADLE_EXIT=0`）；凍結複核三任務全 `UP-TO-DATE`；APK **54,527,892 bytes**／`6cc7edf5ed832386`；`COPY OK`；`PIKA_GUARD_OK=1`；`DISTINCT_SHA=1`／`ADDED_OK=1`／`KEPT_OK=1`／`STILL_REMOVED_OK=1`。
- **本輪踩到的兩個坑**：①`lib\` 內不可用 `@/` alias import（`vitest.config.ts` 無 alias，只有 `import type` 會被抹除而不報錯）②i18n 文字插入腳本必須補尾逗號（原鍵為該物件最後一鍵時 `comma` 為空）。
- **未實作（需後端或原生模組）**：BLE 感測器（需 `expo prebuild`）、團騎即時位置與車對車訊息（需 relay 伺服器）、Google Play Console 上傳／送審（需使用者本人帳號）。

## R57 狀態（1.0.145／10145；`map.tsx` 全面抽離（減少 444 行）、測試全綠 207 檔／1063 tests）

- 主題：**`map.tsx` 全面抽離（剩餘所有可抽離區塊）**（無新增使用者可見字串；App 行為與 1.0.144 一致）。
- **純函式搬移**：`haversine` → 改用**既有** `lib/power-calc.ts` 的 `haversineDistance`（7 處呼叫；**勿重複定義**）；`windIntensityI18nKey` → `lib/weather-service.ts`。
- **新增元件（7 個，皆 `React.memo` 純呈現）**：
  | 元件 | 行數 | 負責區塊 |
  | --- | --- | --- |
  | `components\simplified-nav-overlay-live.tsx` | 28 | 精簡導航覆蓋層即時讀數葉節點 |
  | `components\ride-recovery-banner.tsx` | 58 | 崩潰恢復橫幅 |
  | `components\weather-strip.tsx` | 89 | 天氣列 |
  | `components\ride-control-buttons.tsx` | 121 | 控制按鈕 ＋ 展開提示 |
  | `components\pin-address-overlay.tsx` | 114 | 釘選地址搜尋覆蓋層 |
  | `components\poi-info-card.tsx` | 145 | POI 資訊卡 |
  | `components\supply-alert-modal.tsx` | 181 | 補給提醒 Modal 容器（含 props 計算） |
- **畫面層新增回呼**：`handleRecoveryResume`／`handleRecoveryDiscard`／`handlePoiPinDestination`。
- **`map.tsx` 6,513 → 6,069 行**（減少 444 行）。
- **測試同步（14 個測試檔）**：改讀新檔。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors**（60 warnings）；全量 Vitest **207 passed (207)**、**1063 passed (1063)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **1.0.145 Release**：`.tmp\build-apk-1.0.145.cmd` → `BUILD SUCCESSFUL in 6m 25s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.145-recheck.cmd` → `BUILD SUCCESSFUL in 1m 1s`，三任務全 `UP-TO-DATE`。
- **APK**：**54,496,920 bytes**、SHA-256[:16] `f8e7e1c3fc425f7f`、mtime `2026-10-09T07:41:49.274Z`；備份 `.tmp\app-release-1.0.145-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.145-10145-arm-release.apk`（舊 1.0.144 已刪、`COPY OK`）。
- **BG-4 防護**：`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- **交付一致性**：`.tmp\r57-delivery-check.cjs` → 三份皆 `f8e7e1c3fc425f7f`、`DISTINCT_SHA=1`、`KEPT_OK=1`、`STILL_REMOVED_OK=1`。
- **待使用者實機驗收**：①崩潰恢復橫幅 ②天氣列 ③控制按鈕 ④釘選地址搜尋 ⑤POI 資訊卡 ⑥補給提醒 Modal ⑦精簡導航覆蓋層 —— 行為皆應與 1.0.144 一致。

## 前次狀態（R56：1.0.144／10144 已建置交付，待使用者實機驗收；`map.tsx` 覆蓋層抽離＋`intermediates` 清理完成、測試全綠 207 檔／1063 tests）

- 主題：**效能重構（`map.tsx` 覆蓋層抽離）＋ 磁碟清理**（無新增使用者可見字串；App 行為與 1.0.143 一致）。
- **調查結論**：`map.tsx` 真正的 `<Modal>` 只有 1 個（運動選擇器，94 行）；連同釘選地點卡片（170 行）、觸控鎖遮罩（70 行）合計 **334 行**。
- **磁碟清理**：`android\app\build\intermediates`（**1,145.1 MB**）刪除（`.tmp\r56-clean-intermediates.cjs` → `REMOVE OK`）。**注意**：刪除後下次建置需重建（本次 6m 40s）。
- **效能（`map.tsx` 7,071 → 6,779 行，減少 292 行）**：
  - `components\sport-picker-modal.tsx`（新增，`React.memo`，8 props；94 行 → 11 行呼叫）。
  - `components\pin-location-card.tsx`（新增，`React.memo`，11 props；170 行 → 14 行呼叫）。
  - `components\touch-guard-overlay.tsx`（新增，`React.memo`，14 props；70 行 → 17 行呼叫）。
  - `map.tsx` 新增回呼：`handlePinClose`／`handlePinCalculateRoute`／`handlePinStartNavigation`／`handleTouchGuardUserInteraction`。
- **測試同步（7 個測試檔）**：`address-navigation-enhancements`、`overlay-permission-removal`、`power-saving-brightness-restore`、`ride-control-data-alignment`、`sport-picker-ui`、`touch-guard-cancel-ui`、`touch-guard-press-event` 改讀新元件（28 tests 通過）。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors**（46 warnings）；全量 Vitest **207 passed (207)**、**1063 passed (1063)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **1.0.144 Release**：`.tmp\build-apk-1.0.144.cmd` → `BUILD SUCCESSFUL in 6m 40s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.144-recheck.cmd` → `BUILD SUCCESSFUL in 1m 1s`，三任務全 `UP-TO-DATE`。
- **APK**：**54,492,656 bytes**、SHA-256[:16] `166831d7efcf6417`、mtime `2026-10-09T05:47:36.493Z`；備份 `.tmp\app-release-1.0.144-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.144-10144-arm-release.apk`（舊 1.0.143 已刪、`COPY OK`）。
- **BG-4 防護**：`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- **交付一致性**：`.tmp\r56-delivery-check.cjs` → 三份皆 `166831d7efcf6417`、`DISTINCT_SHA=1`、`KEPT_OK=1`、`STILL_REMOVED_OK=1`。
- **待使用者實機驗收**：①運動選擇器行為一致 ②釘選地點卡片（計算路線／開始導航／重新整理圖磚）行為一致 ③觸控鎖遮罩（長按解鎖、進度環、成功提示）行為一致。

## 前次狀態（R55：1.0.143／10143 已建置交付，待使用者實機驗收；效能重構＋磁碟清理＋功能缺口完成、測試全綠 207 檔／1063 tests）

- 主題：**效能重構 ＋ 磁碟清理 ＋ 功能缺口**（無新增使用者可見字串；App 行為除「補給品類別選擇」外與 1.0.142 一致）。
- **磁碟清理（約 2.7 GB）**：`.tmp\legacy-snapshots\`（697 MB）、歷史 APK 備份（1,870 MB，保留 1.0.142）、`.aab`／`pnpm-audit-production.json`／`apk-check-118/`／舊 `.log`／`.txt`（180 MB）；工具 `.tmp\r55-disk-cleanup.cjs`、`.tmp\r55-disk-cleanup2.cjs`；交付後執行 `gradlew clean`。
- **功能缺口**：`app\(tabs)\settings.tsx` 補「類別（energy／water）選擇」UI（`forms.supplyItem.reminderCategory`／`reminderCategoryHint`）＋ 距離觸發驗證（`supplyDistanceError`、`supplyTouched.distance`、`typeof triggerValue !== "number"` 型別窄化）；**刪除孤兒元件** `components\custom-supply-item-modal.tsx`（備份 `.tmp\r55-removed-orphan\`）。
- **效能重構（`map.tsx` 7,964 → 6,986 行）**：
  - `components\map-styles.ts`（新增，869 行樣式表，`export const styles`，自行取得 `SCREEN_W`）。
  - `components\map-toolbar.tsx`（新增，175 行右側工具列，`React.memo`，19 props）；互動邏輯留在畫面層（`handleToolbarPinPress`／`handleToolbarTouchGuardPressIn`／`handleToolbarClearNavigationLayers`）。
  - **GPS 處理器（969 行）評估後不執行**（20+ ref/state，抽離對執行效能無幫助）。
- **測試同步（14 個測試檔）**：5 個改檢查 `settings.tsx`（孤兒元件刪除）＋ 9 個新增 `mapStylesSource`／`mapToolbarSource` 讀取（styles／工具列抽離）。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors**（40 warnings）；全量 Vitest **207 passed (207)**、**1063 passed (1063)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **1.0.143 Release**：`.tmp\build-apk-1.0.143.cmd` → `BUILD SUCCESSFUL in 6m 26s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.143-recheck.cmd` → `BUILD SUCCESSFUL in 1m 4s`，三任務全 `UP-TO-DATE`。
- **APK**：**54,489,676 bytes**、SHA-256[:16] `e36e46368a7df1c4`、mtime `2026-10-09T04:25:50.420Z`；備份 `.tmp\app-release-1.0.143-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.143-10143-arm-release.apk`（舊 1.0.142 已刪、`COPY OK`）。
- **BG-4 防護**：`.tmp\r55-pika-check.cjs`（直接解析 APK 內 dex）→ `PIKA_GUARD_OK=1`（`$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 全 FOUND）。
- **交付一致性**：`.tmp\r55-delivery-check.cjs` → 三份皆 `e36e46368a7df1c4`、`DISTINCT_SHA=1`、`KEPT_OK=1`、`STILL_REMOVED_OK=1`。
- **待使用者實機驗收**：①設定頁新增自訂補給品時可選「能量／補水」類別 ②距離觸發為 0 時顯示錯誤 ③右側工具列外觀與行為與 1.0.142 一致。

## 前次狀態（R54：1.0.142／10142 已建置交付，待使用者實機驗收；技術債清理完成、測試全綠 207 檔／1063 tests）

- 主題：**技術債清理**（純清理，**無使用者可見變更**，App 行為與 1.0.141 一致）。
- **死碼移除（9 檔，產品與測試皆 0 引用）**：`lib\heading-lock\heading-lock-system.ts`、`lib\map-interaction\map-interaction-manager.ts`、`lib\ride-recovery\app-startup-recovery.ts`（**位於子目錄**）、`lib\auto-pause-fsm.ts`、`lib\gpx-optimizer.ts`、`components\ui\collapsible.tsx`；空目錄 `lib\heading-lock\`、`lib\map-interaction\` 一併移除；備份 `.tmp\r54-removed-dead-files\`。
- **孤兒元件處置**：`components\custom-supply-item-modal.tsx` **保留 + 加註解 + 記錄待辦**。調查發現 `app\(tabs)\settings.tsx` 的補給品表單**缺少「類別（energy／water）選擇」**，直接刪除會造成功能缺口（既有問題）。
- **scripts 清理（16 檔）**：8 個 `.ps1` 診斷腳本、6 個一次性 `.js` 修補腳本、`find-in-file.mjs`、`build-apk-1.0.124.cmd`；備份 `.tmp\r54-removed-scripts\`。
- **測試流程統一（jest → vitest）**：`tests\jest\` **20 檔扁平化遷移**到 `tests\`（路徑深度修正、`jest.`→`vi.`、補 vitest import）；`jest.config.cjs`／`tsconfig.jest.json` 刪除；`package.json` 移除 `test:jest`；CI 移除 `pnpm test:jest`；`vitest.config.ts` 移除 `tests/jest/**` 排除。
- **基線失敗全修（4 檔 → 0 failed）**：3 檔 CRLF 正規化（`readability-contrast-ui`／`settings-reset-ui`／`app-health-guardrails`）＋ 1 檔時區依賴（`activity-replay-and-local-markers` 改用 `Date.parse("1970-01-01T00:00:10")`）。
- **守衛斷言同步（6 處落後）**：`i18n-rtl-layout-resilience` ×2、`settings-i18n-deep-audit` ×1、`poi-layers-i18n-and-ui` ×1、`i18n-notification-refresh-detail` ×3、`i18n-dashboard-settings-route-coverage` ×3。
- **空 catch 補強（23 處加註解）**：`map.tsx` 8、`leaflet-map.tsx` 2、`ride-summary-modal.tsx` 1、`background-location.ts` 1、`feedback-service.ts` 11。
- **文件整理**：根目錄 16 個 `.md` 移到 `docs\`（保留 `todo.md`）。
- **ESLint 設定強化**：`eslint.config.mjs` 新增 ignore（`.tmp/**`、`android/**`、`docs/**`、`.expo-export-web/**`、`.expo/**`）與 `**/*.cjs` 的 Node globals → **全專案 0 errors**（原 5851 errors）。
- **版號修正**：`package.json` version `1.0.2` → `1.0.141`。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors**；全量 Vitest **207 passed (207)**、**1063 passed (1063)** ＝**0 failed**；`expo export --platform web` → `Exported: dist`。
- **建置**：`.tmp\build-apk-1.0.142.cmd` → `BUILD SUCCESSFUL in 9m 18s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.142-recheck.cmd` → `BUILD SUCCESSFUL in 1m 14s`，三任務全 `UP-TO-DATE`。
- **APK**：54,486,616 bytes、SHA-256[:16] `dfa07ab7c02461f3`、mtime `2026-10-09T02:37:03.496Z`；備份 `.tmp\app-release-1.0.142-arm.apk`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.142-10142-arm-release.apk`（`COPY OK`）。
- **交付一致性**：`.tmp\r54-delivery-check.cjs` → 三份皆 `dfa07ab7c02461f3`、`DISTINCT_SHA=1`、`KEPT_OK=1`、`STILL_REMOVED_OK=1`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- **下一輪待辦**：效能（`map.tsx` 仍約 8,000 行，可再抽工具列／Modal／GPS 處理器）、磁碟（`.tmp/` 歷史 log 與備份可清理）、功能缺口（`settings.tsx` 補類別選擇後刪除孤兒元件）。

## 前一輪狀態（R53：1.0.141／10141 已建置交付，待使用者實機驗收；B2 效能重構完成、tsc 0 錯）

- 主題：**完成 B2 效能重構 ＋ 技術債清理**。
- **新增元件**：`components\ride-dashboard-panel.tsx`（收縮六格／展開溢位格／摘要列的 memo 葉節點，**自行訂閱 `useRideLiveReadings()`**，內部推導 `avgSpeed`／`sportSpeedKmh`／`sportVam`／`sportGapPace`／`sportDashboardMetrics`／`expandedPanelData`；`DashMetric`／`MemoizedDashMetric`／`DashboardSummaryMetric`／`BigMetric`／`bigMetricStyles` 一併移入；以 `children` 插槽保留原本視覺順序）。
- **修改**：`app\(tabs)\map.tsx`（移除 `const live = useRideLiveReadings()`、6 個高頻衍生 memo、`<RideLiveReadings>` render-prop JSX、5 個子元件、19 個樣式、5 個無用 import；新增 `SimplifiedNavOverlayLive` 葉節點；GPS 處理器就地計算 `sportVam`）、`components\ride-live-readings.tsx`（`route` 不再逐點複製）、`lib\ride-context.tsx`（8 個空 catch 改 `reportRecoverableIssue`）。
- **技術債清理**：移除死檔 `Database.ts`／`RideScreen.tsx`／`LocationTaskManager.ts`／`RideMetrics.ts` 與散落檔 `fix-map.cjs`／`auto_patch.py`／`test_output.txt`／`test_output2.txt`（備份 `.tmp\r53-removed-dead-files\`）；`DashMetric` 的 `state: any` 改為 `DashboardMetricState`。
- **B2 狀態：完成**。`MapScreen` 已完全不再呼叫 `useRideLiveReadings()`；高頻讀數只由 `RideDashboardPanel`／`SupplyProgressPanel`／`SimplifiedNavOverlayLive`／`RideInsightPanel` 四個葉節點訂閱。
- **測試**：新增 `tests\ride-dashboard-panel.test.ts`（6 tests）；更新 `tests\professional-meter-safety-performance.test.ts`、`tests\weather-refresh-policy.test.ts`。
- **驗證**：`tsc --noEmit` **0 錯**；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **4 failed／183 passed (187)**、**4 failed／956 passed (960)**（既有基線 4 檔／4 tests、**0 回歸**）；`expo export --platform web` → `BUILD_EXIT=0`。
- **建置**：`.tmp\build-apk-1.0.141.cmd` → `BUILD SUCCESSFUL in 17m 50s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.141-recheck.cmd` → `BUILD SUCCESSFUL in 2m 3s`，三任務全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,487,236 bytes、SHA-256[:16] `12c8254298de5493`、mtime `2026-10-09T00:07:34.342Z`；備份 `.tmp\app-release-1.0.141-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.141-10141-arm-release.apk`（舊 1.0.140 已刪、`COPY OK`）。
- **一致性**：`.tmp\r53-delivery-check.cjs` → 三份皆 `12c8254298de5493`、`DISTINCT_SHA=1`、`ADDED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；`NEWER_THAN_APK=0`。
- **待實機驗收**：①騎乘中儀表板六格數值正常更新 ②展開面板的溢位格／摘要列／補給進度條／騎乘洞察順序與外觀不變 ③非自行車運動的運動儀表格正常 ④精簡導航模式的均速欄位正常 ⑤整體滑順度。

## 前一輪（R52：1.0.140／10140 已建置交付，待使用者實機驗收）

- 主題：**B2 效能重構 ＋ 紀錄頁面整理**（①處理 R41 遺留的 `map.tsx` B2 效能破口 ②紀錄頁面優化）。
- **新增元件**：`components\supply-progress-panel.tsx`（卡路里／自訂補給品／水分三條進度條的 memo 葉節點，**自行訂閱 `useRideLiveReadings()`**，內部計算全部 `live` 衍生值與 `waterBarColor`）。
- **修改**：`app\(tabs)\map.tsx`（移除約 190 行補給 JSX、12 個樣式、5 個 `live` 衍生純計算與 2 個無用 import，改為 `<SupplyProgressPanel … />`；手動能量間隔標籤由硬編 `"能量時間"` 改走 `t("dashboard.energyCountdown")`）、`app\(tabs)\history.tsx`（五個入口改兩欄格狀 `entryGrid`／`entryTile`／`entryTileLabel`＋`HISTORY_ENTRIES` 常數；卡片新增 `cardTitleRow`）。
- **測試更新**：`tests\supply-loss-readout.test.ts`、`tests\supply-loss-dashboard-ui.test.ts`、`tests\ride-runtime-performance.test.ts` 改檢查新元件，並新增「必須是 memo 葉節點、不得有 `setInterval(`」斷言。
- **驗證**：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **4 failed／182 passed (186)**、**4 failed／950 passed (954)**（既有基線 4 檔／4 tests、**0 回歸**）；`expo export --platform web` → `BUILD_EXIT=0`。
- **建置**：`.tmp\build-apk-1.0.140.cmd` → `BUILD SUCCESSFUL in 6m 2s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.140-recheck.cmd` → `BUILD SUCCESSFUL in 48s`，三任務全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,485,748 bytes、SHA-256[:16] `9c260ec275ca498a`、mtime `2026-10-08T16:41:01.564Z`；備份 `.tmp\app-release-1.0.140-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.140-10140-arm-release.apk`（舊 1.0.139 已刪、`COPY OK`）。
- **一致性**：`.tmp\r52-delivery-check.cjs` → 三份皆 `9c260ec275ca498a`、`DISTINCT_SHA=1`、`ADDED_OK=1`、`REFACTOR_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；`NEWER_THAN_APK=0`。
- **未完成（誠實記錄）**：`MapScreen` 仍保留 `useRideLiveReadings()`（`avgSpeed`／`currentGrade`／`sportDashboardMetrics`／`expandedPanelData` 同時被儀表板格線與 `SimplifiedNavOverlay` 使用），需再抽 2 個葉節點（約 440 行）才能完全移除。
- **待實機驗收**：①騎乘中展開面板，三條進度條數值與顏色正確、確認按鈕可用 ②手動模式下能量／補水間隔文字正確 ③紀錄頁五個入口為兩欄格狀、可點擊進入 ④紀錄卡片名稱與運動徽章同列、不擠壓 ⑤13 語系文字正確。

## 前一輪（R51：1.0.139／10139 已建置交付，待使用者實機驗收；8 項功能清單全部完成）

- 主題：**分段 Segments ＋ 結構化課表**（使用者核准的 8 項功能清單第 7、8 項，最後兩項）。
- **新增純邏輯模組**：`lib\segments.ts`（分段模型、半徑 15–200 m、最短 200 m、正向通過偵測、PR 比對、時間解析／格式化、AsyncStorage）、`lib\workout-builder.ts`（步驟模型、%FTP／RPE 目標、步數上限 40、進度推進、5 個內建範本）。
- **新增頁面**：`app\segments.tsx`、`app\workouts.tsx`。
- **核心整合**：`lib\ride-context.tsx` 的 `saveRecord` 新增分段偵測（`loadRideSegments()` → `buildRideSegmentAchievements()` → 寫入 `RideRecord.segmentAchievements`）。**分段清單為空或無通過時維持 `undefined`**；讀取失敗只回報。這是 `segmentAchievements` 死欄位**首次啟用**。
- **修改**：`app\_layout.tsx`（註冊 `segments`／`workouts`）、`app\(tabs)\history.tsx`（兩個入口按鈕）、`components\ui\icon-symbol.tsx`（`flag.checkered`→`flag`、`list.bullet.rectangle`→`list-alt`）。
- **i18n**：13 個 `core-ui.*.json` 各新增 `segments`（26 鍵）與 `workouts`（16 鍵）；頂層鍵 12 → 14。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors**（`lib\ride-context.tsx` 的 6 個 `catch (_) {}` 警告已用 `git show HEAD:` 證實為既有）；全量 Vitest **4 failed／182 passed (186)**、**4 failed／950 passed (954)**＝既有基線 4 檔／4 tests、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\build-apk-1.0.139.cmd` → `BUILD SUCCESSFUL in 6m 29s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.139-recheck.cmd` → `BUILD SUCCESSFUL in 55s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,485,152 bytes**、SHA-256[:16] `2fc2302f8e17e152`、mtime `2026-10-08T11:34:58.578Z`；備份 `.tmp\app-release-1.0.139-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.139-10139-arm-release.apk`（舊 1.0.138 已刪、`COPY OK`）。
- 一致性（新增輪專用）：`.tmp\r51-delivery-check.cjs` → 三份皆 `2fc2302f8e17e152`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**、**`STILL_REMOVED_OK=1`**、**`KEPT_OK=1`**；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 待使用者實機驗收：①歷史頁出現「分段」「結構化課表」兩個入口 ②分段頁可用目前位置標記起終點並建立分段 ③完成一趟經過該分段的騎乘後，活動詳情出現分段成績與 PR ④課表頁顯示 5 個範本與依 FTP 換算的步驟目標功率 ⑤13 語系文字正確。
- **8 項功能清單狀態：全部完成**（R48 訓練負荷／功率曲線、R49 目標／裝備、R50 路線建立／離線地圖、R51 分段／課表）。
- **後端決策（2026-10-07）**：使用者選擇**暫不導入後端，維持本機版**；團騎的「車對車訊息」與「隊友即時位置」維持未實作，只保留 `lib\group-ride.ts` 資料層。免費方案調查結果見 `cline_docs\group-ride-backend-options.md`。
- **效能遺留**：`map.tsx` 第 390 行 `useRideLiveReadings()` 仍在 render body 使用（R41 遺留的效能破口 B2），尚未處理。
- **未實作（需後端或原生模組）**：BLE 感測器（心率／踏頻／功率計，需 `expo prebuild`）、團騎即時位置與車對車訊息（需 relay 伺服器）。

## 前次狀態（R50：1.0.138／10138 已建置交付，待使用者實機驗收）

- 主題：**路線建立（多點）＋ 離線地圖**（使用者核准的 8 項功能清單第 5、6 項）。
- **新增純邏輯模組**：`lib\route-builder.ts`（途經點模型、上限 10 點、20 m 去重、排序／刪除、Haversine 段距、`buildGpxRouteFromResult`）。
- **擴充 `lib\route-service.ts`**：`RouteResult.elevations`、`hasUsableRouteWaypoints`、`buildBrouterLonLats`／`buildOsrmCoordinates`、`fetchBrouterRouteOnceVia`／`fetchBrouterRouteVia`／`fetchOsrmRouteVia`、`fetchBikeRouteViaWaypoints`（**Brouter 單次 `lonlats` 多點請求**）。
- **新增頁面**：`app\route-builder.tsx`（途經點清單＋上移／下移／移除、地址搜尋、加入目前位置、建立路線、結果統計、儲存並前往導航）。
- **離線地圖**：`components\leaflet-map.tsx` 新增 WebView 內 **IndexedDB 被動圖磚快取**（`CachedTileLayer` 覆寫 `createTile`）、上限 3000 張、淘汰最舊 25%、`clearTileCache` 訊息通道；**不做批量預下載**。
- **修改**：`app\_layout.tsx`（註冊 `route-builder`）、`app\(tabs)\navigate.tsx`（「路線建立」入口按鈕）。
- **複用既有資產**：`lib\gpx-context.tsx` 的 `setSharedRoute`、`lib\gpx-parser.ts` 的 `GpxRoute`／`GpxPoint`、`lib\geo-distance.ts` 的 `clampHaversineTerm`。
- **i18n**：13 個 `core-ui.*.json` 各新增 `routeBuilder`（26 鍵）；頂層鍵 11 → 12。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **4 failed／180 passed (184)**、**4 failed／917 passed (921)**＝既有基線 4 檔／4 tests、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\build-apk-1.0.138.cmd` → `BUILD SUCCESSFUL in 6m 21s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.138-recheck.cmd` → `BUILD SUCCESSFUL in 1m 30s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,442,080 bytes**、SHA-256[:16] `aa159c0a02fce3cd`、mtime `2026-10-08T10:39:19.206Z`；備份 `.tmp\app-release-1.0.138-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.138-10138-arm-release.apk`（舊 1.0.137 已刪、`COPY OK`）。
- 一致性（新增輪專用）：`.tmp\r50-delivery-check.cjs` → 三份皆 `aa159c0a02fce3cd`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**、**`STILL_REMOVED_OK=1`**、**`KEPT_OK=1`**；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 待使用者實機驗收：①路線分析頁出現「路線建立」入口 ②可加入 2–10 個途經點、上移下移移除 ③建立路線後顯示距離／時間／轉彎數 ④「儲存並前往導航」後地圖頁顯示該路線 ⑤圖磚第二次瀏覽明顯較快 ⑥13 語系文字正確。
- **下一輪候選（尚餘 2 項）**：⑦ 分段 Segments ⑧ 結構化課表 → **R51**。
- **後端決策（2026-10-07）**：使用者選擇**暫不導入後端，維持本機版**；團騎的「車對車訊息」與「隊友即時位置」維持未實作，只保留 `lib\group-ride.ts` 資料層。免費方案調查結果見 `cline_docs\group-ride-backend-options.md`。
- **效能遺留**：`map.tsx` 第 390 行 `useRideLiveReadings()` 仍在 render body 使用（R41 遺留的效能破口 B2），尚未處理。

## 前次狀態（R49：1.0.137／10137 已建置交付，待使用者實機驗收）

- 主題：**目標／挑戰／年度統計 ＋ 裝備追蹤／保養提醒**（使用者核准的 8 項功能清單第 3、4 項）。
- **新增純邏輯模組**：`lib\ride-goals.ts`（目標模型、本機時區週期範圍、進度計算、9 個本機挑戰預設、AsyncStorage）、`lib\gear-store.ts`（裝備模型、名稱比對累計里程、保養判定、AsyncStorage）。
- **新增頁面**：`app\goals.tsx`（年度統計四卡＋目標進度條＋新增目標＋挑戰預設）、`app\gear.tsx`（裝備清單＋保養進度＋新增裝備）。
- **修改**：`app\_layout.tsx`（註冊 `goals`／`gear`）、`app\(tabs)\history.tsx`（兩個入口按鈕）、`components\ui\icon-symbol.tsx`（`target`→`track-changes`、`wrench.and.screwdriver.fill`→`build`）。
- **複用既有資產**：`lib\activity-stats.ts` 的 `calculateYearlyStats`／`formatStatDistanceKm`／`resolveRecordMovingTimeSec`、`lib\power-calc.ts` 的 `formatDuration`。**既有 `RideRecord.equipment` 自由文字不需遷移**。
- **i18n**：13 個 `core-ui.*.json` 各新增 `goals`（32 鍵）與 `gear`（27 鍵）；頂層鍵 9 → 11。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **4 failed／178 passed (182)**、**4 failed／892 passed (896)**＝既有基線 4 檔／4 tests、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\build-apk-1.0.137.cmd` → `BUILD SUCCESSFUL in 6m 33s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.137-recheck.cmd` → `BUILD SUCCESSFUL in 57s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,397,400 bytes**、SHA-256[:16] `7efda7129d45c1df`、mtime `2026-10-08T09:44:40.308Z`；備份 `.tmp\app-release-1.0.137-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.137-10137-arm-release.apk`（舊 1.0.136 已刪、`COPY OK`）。
- 一致性（新增輪專用）：`.tmp\r49-delivery-check.cjs` → 三份皆 `7efda7129d45c1df`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**、**`STILL_REMOVED_OK=1`**、**`KEPT_OK=1`**；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 待使用者實機驗收：①歷史頁出現「目標與挑戰」「裝備與保養」兩個入口 ②目標頁顯示年度統計與進度條，可新增／刪除目標與一鍵加入挑戰 ③裝備頁可新增裝備、顯示累計里程與保養進度、可標記已保養 ④13 語系文字正確。
- **下一輪候選（尚餘 4 項）**：⑤ 路線建立（多點）⑥ 離線地圖 ⑦ 分段 Segments ⑧ 結構化課表。建議順序：R50（⑤⑥）→ R51（⑦⑧）。
- **後端決策（2026-10-07）**：使用者選擇**暫不導入後端，維持本機版**；團騎的「車對車訊息」與「隊友即時位置」維持未實作，只保留 `lib\group-ride.ts` 資料層。免費方案調查結果見 `cline_docs\group-ride-backend-options.md`。
- **效能遺留**：`map.tsx` 第 390 行 `useRideLiveReadings()` 仍在 render body 使用（R41 遺留的效能破口 B2），尚未處理。

## 前次狀態（R48：1.0.136／10136 已建置交付，待使用者實機驗收）

- 主題：**訓練分析頁 — CTL／ATL／TSB 圖表 ＋ 跨活動功率曲線**（使用者核准的 8 項功能清單第 1、2 項）。
- **新增純邏輯模組**：`lib\chart-scale.ts`（圖表座標正規化）、`lib\ride-history-index.ts`（逐日聚合，日期鍵為本機時區當日 00:00）、`lib\power-curve.ts`（跨活動 mean-maximal power curve，時距 1s–60min）。
- **新增元件**：`components\line-chart.tsx`（通用多序列折線圖，`react-native-svg`，`React.memo` 葉節點）、`components\training-load-chart.tsx`（CTL 藍／ATL 橘／TSB 綠＋圖例＋0 基準虛線）、`components\power-curve-chart.tsx`（各時距最佳功率直方圖）。
- **新增頁面**：`app\training-analysis.tsx`（訓練負荷三卡＋狀態徽章＋今日建議＋折線圖；功率曲線圖＋逐時距表格含來源日期）。
- **修改**：`app\_layout.tsx`（註冊 `training-analysis` Stack.Screen）、`app\(tabs)\history.tsx`（標題列下方新增「訓練分析」入口按鈕，圖示 `chart.bar.fill`）。
- **複用既有資產**：`lib\training-load.ts`（`calculateTrainingLoad`／`recommendAdaptiveTraining`，原本 0 UI 消費者）、`lib\activity-stats.ts` 的 `resolveRecordMovingTimeSec`、`lib\numeric-aggregate.ts` 的 `maxOf`／`minOf`。
- **i18n**：13 個 `lib\i18n\locales\core-ui.*.json` 各新增 `training` 區塊（28 鍵；頂層鍵 8 → 9）。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **4 failed／176 passed (180)**、**4 failed／857 passed (861)**＝既有基線 4 檔／4 tests、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\build-apk-1.0.136.cmd` → `BUILD SUCCESSFUL in 12m 56s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.136-recheck.cmd` → `BUILD SUCCESSFUL in 1m 30s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,353,992 bytes**、SHA-256[:16] `0692453e1cff6db9`、mtime `2026-10-08T08:43:35.892Z`；備份 `.tmp\app-release-1.0.136-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.136-10136-arm-release.apk`（舊 1.0.135 已刪、`COPY OK`）。
- 一致性（新增輪專用）：`.tmp\r48-delivery-check.cjs` → 三份皆 `0692453e1cff6db9`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**、**`STILL_REMOVED_OK=1`**、**`KEPT_OK=1`**；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 待使用者實機驗收：①歷史頁出現「訓練分析」入口 ②CTL／ATL／TSB 三線圖與今日建議正確 ③功率曲線顯示各時距最佳瓦數與來源日期 ④無資料時顯示「資料不足」⑤13 語系文字正確。
- **下一輪候選（尚餘 6 項）**：③ 目標／挑戰／年度統計 ④ 裝備追蹤／保養提醒 ⑤ 路線建立（多點）⑥ 離線地圖 ⑦ 分段 Segments ⑧ 結構化課表。建議順序：R49（③④）→ R50（⑤⑥）→ R51（⑦⑧）。
- **後端決策（2026-10-07）**：使用者選擇**暫不導入後端，維持本機版**；團騎的「車對車訊息」與「隊友即時位置」維持未實作，只保留 `lib\group-ride.ts` 資料層。免費方案調查結果見 `cline_docs\group-ride-backend-options.md`。
- **效能遺留**：`map.tsx` 第 390 行 `useRideLiveReadings()` 仍在 render body 使用（R41 遺留的效能破口 B2），尚未處理。

## 前次狀態（R47：1.0.135／10135 已建置交付，待使用者實機驗收）

- 主題：**移除「完賽獎勵」功能**（使用者要求）。
- **刪除 5 個檔案**：`lib\ride-rewards-store.ts`、`app\ride-rewards.tsx`、`tests\ride-rewards-store.test.ts`、`lib\climb-badges.ts`（徽章與爬坡排行純邏輯，已無消費者）、`tests\climb-badges.test.ts`；備份於 `.tmp\r47-removed-ride-rewards\`（不上版控、不進 App）。
- **還原修改**：`app\(tabs)\map.tsx`（移除 `router` import、3 組 imports、騎乘結束獎勵寫入區塊、工具列「完賽獎勵」按鈕）、`lib\climb-pro.ts`（移除 `ClimbRoutePoint`／`buildClimbProfileFromRoute`／`resolveClimbDurationSec`／`CLIMB_CATEGORY_RANK`／`resolveHardestClimbCategory` 與 `haversineDistance` import；**`resolveUpcomingClimbInfo` 保留**）、13 個 `core-ui.*.json`（移除 `rewards` 區塊，頂層鍵 9 → 8）。
- **保留未動**：`lib\incident-detection.ts`（摔車偵測）、`lib\group-ride.ts`（團騎資料層）、`lib\climb-profile-chart.ts`／`lib\route-power-plan.ts`（R45 其餘功能）、`lib\climb-pro.ts` 的 ClimbPro 本體。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **4 failed／173 passed (177)**、**4 failed／824 passed (828)**＝既有基線 4 檔／4 tests、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\build-apk-1.0.135.cmd` → `BUILD SUCCESSFUL in 6m 6s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.135-recheck.cmd` → `BUILD SUCCESSFUL in 2m 26s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,311,100 bytes**（比 1.0.134 少 21,612 bytes）、SHA-256[:16] `da3c4b424429e165`、mtime `2026-10-08T06:28:18.726Z`；備份 `.tmp\app-release-1.0.135-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.135-10135-arm-release.apk`（舊 1.0.134 已刪、`COPY OK`）。
- 一致性（移除輪專用，三層）：`.tmp\r47-delivery-check.cjs` → 三份皆 `da3c4b424429e165`、`DISTINCT_SHA=1`、**`REMOVED_OK=1`**、**`STILL_REMOVED_OK=1`**、**`KEPT_OK=1`**；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- **⚠️ 改 `map.tsx` 必看的兩個守衛測試**：①`tests\deprecated-ui-style-migration.test.ts` 禁止 JSX `pointerEvents=`（一律寫在 style 物件）②`tests\map-heading-stability-ui.test.ts` 禁止 `map.tsx` 出現 `speakNavigationGuidance`（新語音要另開函式）。
- **後端決策（2026-10-07）**：使用者選擇**暫不導入後端，維持本機版**；團騎的「車對車訊息」與「隊友即時位置」維持未實作，只保留 `lib\group-ride.ts` 資料層（`GroupRideTransport` 介面已就緒）。免費方案調查結果與導入注意事項見 `cline_docs\group-ride-backend-options.md`。
- 待使用者實機驗收：①工具列**不再**出現「🏅 完賽獎勵」按鈕 ②完成騎乘後不會再寫入徽章或爬坡排行 ③其餘功能（爬坡剖面圖、前方爬坡、路線功率）照常運作。

## 前次狀態（R46：1.0.134／10134 已建置交付，待使用者實機驗收）

- 主題：**移除「路況危險回報」功能**（使用者要求）。
- **刪除 6 個檔案**：`lib\road-hazard.ts`、`lib\road-hazard-store.ts`、`components\road-hazard-alert-banner.tsx`、`tests\road-hazard.test.ts`、`tests\road-hazard-alert.test.ts`、`tests\road-hazard-store.test.ts`；備份於 `.tmp\r46-removed-road-hazard\`（不上版控、不進 App）。
- **還原修改**：`lib\feedback-service.ts`（移除 `speakHazardAlert`）、`app\(tabs)\map.tsx`（移除 imports／state／`loadRoadHazards` effect／`submitHazardReport`／`openHazardReport`／`checkRoadHazardProximity`／GPS 取樣呼叫／工具列回報按鈕／警示橫幅／回報 Modal／4 個 `hazard*` 樣式）、13 個 `core-ui.*.json`（移除 `hazard` 區塊，頂層鍵 10 → 9）。
- **保留未動**：`lib\incident-detection.ts`（摔車偵測，獨立功能）、`lib\climb-badges.ts`、`lib\group-ride.ts`、`lib\climb-profile-chart.ts`／`lib\route-power-plan.ts`／`lib\ride-rewards-store.ts`。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **4 failed／175 passed (179)**、**4 failed／840 passed (844)**＝既有基線 4 檔／4 tests、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\build-apk-1.0.134.cmd` → `BUILD SUCCESSFUL in 11m 2s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.134-recheck.cmd` → `BUILD SUCCESSFUL in 1m 55s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,332,712 bytes**（比 1.0.133 少 17,508 bytes）、SHA-256[:16] `6e6a9b778e3d9362`、mtime `2026-10-08T05:28:27.898Z`；備份 `.tmp\app-release-1.0.134-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.134-10134-arm-release.apk`（舊 1.0.133 已刪、`COPY OK`）。
- 一致性（移除輪專用）：`.tmp\r46-delivery-check.cjs` → 三份皆 `6e6a9b778e3d9362`、`DISTINCT_SHA=1`、**`REMOVED_OK=1`**、**`KEPT_OK=1`**；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- **⚠️ 改 `map.tsx` 必看的兩個守衛測試**：①`tests\deprecated-ui-style-migration.test.ts` 禁止 JSX `pointerEvents=`（一律寫在 style 物件）②`tests\map-heading-stability-ui.test.ts` 禁止 `map.tsx` 出現 `speakNavigationGuidance`（新語音要另開函式）。
- **後端決策（2026-10-07）**：使用者選擇**暫不導入後端，維持本機版**；團騎的「車對車訊息」與「隊友即時位置」維持未實作，只保留 `lib\group-ride.ts` 資料層（`GroupRideTransport` 介面已就緒）。免費方案調查結果與導入注意事項見 `cline_docs\group-ride-backend-options.md`。
- 待使用者實機驗收：①工具列**不再**出現「回報路況」按鈕 ②騎乘中不會再出現路況警示橫幅或語音 ③其餘功能（爬坡剖面圖、前方爬坡、路線功率、完賽獎勵）照常運作。

## 前次狀態（R45：1.0.133／10133 已建置交付，待使用者實機驗收）

- 主題：**社群與團騎（路況危險回報＋語音／畫面警示、爬坡排行榜、完賽獎勵徽章、團騎資料層）＋ 頂級訓練與導航（動態 Power Guide 路線功率指引、無須匯入路線的 ClimbPro＋坡度剖面圖）**。
- **可行性分析（先做，避免做出假功能）**：✅ 本機完整＝路況回報（含語音／畫面警示）、爬坡排行榜（個人 PB）、完賽獎勵徽章、動態 Power Guide、無須匯入路線的 ClimbPro；❌ 需後端＝**車對車訊息發送**與**隊友即時位置**（只交付 `lib\\group-ride.ts` 資料層 ＋ `GroupRideTransport` 介面 ＋ 純邏輯，**不假造連線**）。
- **新增純邏輯模組（5 個）**：
  - `lib\\road-hazard-store.ts`：險情本機儲存（`loadRoadHazards`／`saveRoadHazards`／`addRoadHazardToStore`／`clearRoadHazards`）。
  - `lib\\climb-profile-chart.ts`：`buildClimbChartData`（降採樣 48 點、正規化 x／y、`currentX`）。
  - `lib\\route-power-plan.ts`：`estimateTargetSpeedMs` ＋ `buildRoutePowerPlan`（前瞻 3 km／每 500 m 一段／最多 12 段，每段呼叫 `resolvePowerGuide`）。
  - `lib\\ride-rewards-store.ts`：徽章與爬坡排行持久化（`recordRideRewards`）。
  - `lib\\group-ride.ts`：團騎資料模型 ＋ `GroupRideTransport` 介面 ＋ 純邏輯（合併／去重／過期／排序）。
- **既有模組擴充**：`lib\\road-hazard.ts`（`resolveHazardAlert` 300 m 提前警示 ＋ 10 分播報冷卻）、`lib\\climb-pro.ts`（`resolveUpcomingClimbInfo`／`buildClimbProfileFromRoute`／`resolveClimbDurationSec`／`resolveHardestClimbCategory`）、`lib\\feedback-service.ts`（`speakHazardAlert`）。
- **UI**：新增 `components\\road-hazard-alert-banner.tsx`、`components\\climb-profile-chart.tsx`（純 View，不新增繪圖依賴）、`app\\ride-rewards.tsx`；`components\\ride-insight-panel.tsx` 加剖面圖／前方爬坡／路線功率；`app\\(tabs)\\map.tsx` 加「回報路況」（騎乘中）與「完賽獎勵」（非騎乘）按鈕、回報 Modal、`checkRoadHazardProximity`、警示橫幅、騎乘結束寫入徽章與爬坡成績。
- **i18n**：13 個 `core-ui.*.json` 各補 `hazard.*`（11）、`insight.climbAheadLabel`／`climbAhead`／`routePowerLabel`／`routePowerAhead`（4）、`rewards.*`（12）。
- 測試：新增 6 檔 43 tests。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **4 failed／178 passed (182)**、**4 failed／860 passed (864)**＝既有基線 4 檔／4 tests、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\\build-apk-1.0.133.cmd` → `BUILD SUCCESSFUL in 7m 18s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\\build-apk-1.0.133-recheck.cmd` → `BUILD SUCCESSFUL in 1m 4s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\\app\\build\\outputs\\apk\\release\\app-release.apk`＝**54,350,220 bytes**、SHA-256[:16] `5f7c0d729330081b`、mtime `2026-10-08T03:15:47.724Z`；備份 `.tmp\\app-release-1.0.133-arm.apk`（`PROMOTE OK`）；桌面 `C:\\Users\\YEE\\Desktop\\工作表\\bike_assistant-1.0.133-10133-arm-release.apk`（舊 1.0.132 已刪、`COPY OK`）。
- 一致性：`.tmp\\r45-delivery-check.cjs` → 三份皆 `5f7c0d729330081b`、`DISTINCT_SHA=1`、R45 標記 7 個全 `FOUND`；`.tmp\\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- **⚠️ 改 `map.tsx` 必看的兩個守衛測試**：①`tests\\deprecated-ui-style-migration.test.ts` 禁止 JSX `pointerEvents=`（一律寫在 style 物件）②`tests\\map-heading-stability-ui.test.ts` 禁止 `map.tsx` 出現 `speakNavigationGuidance`（新語音要另開函式）。
- 待使用者實機驗收：①騎乘中按「回報路況」可選 5 種險情並看到成功提示 ②再次騎經該點 300 m 內出現警示橫幅並播報語音（同一筆 10 分鐘內不重複）③爬坡中面板出現坡度剖面圖與目前位置標記 ④未在爬坡時顯示「前方爬坡 X km 後 · Y%」⑤「路線功率」顯示前方分段建議瓦數 ⑥非騎乘時可進入「完賽獎勵」看到徽章牆與爬坡排行 ⑦完成一趟騎乘後徽章／排行會累積。
- **後端決策（2026-10-07）**：使用者選擇**暫不導入後端，維持本機版**；團騎的「車對車訊息」與「隊友即時位置」維持未實作，只保留 `lib\\group-ride.ts` 資料層（`GroupRideTransport` 介面已就緒，未來接後端只需實作該介面）。免費方案調查結果與導入注意事項見 `cline_docs\\group-ride-backend-options.md`。

## 前次狀態（R44：1.0.132／10132 已建置交付，待使用者實機驗收）

- 主題：**核心騎乘洞察（即時體力／功率指導／ClimbPro／適應性訓練）＋ 安全與徽章（事故偵測／路況回報／爬坡排行徽章）**。
- **可行性分析（先做，避免做出假功能）**：✅ 本機完整＝體力／功率指導／ClimbPro／補給（R43 已有）／適應性訓練；⚠️ 本機部分＝事故偵測（發訊需 SMS／後端）、路況回報（社群共享需後端）、爬坡排行徽章（跨使用者需後端）；❌ 需後端＝**群聊與位置共享**、**LiveTrack**（已在 `lib\\road-hazard.ts`／`lib\\climb-badges.ts` 檔頭明確標示，資料結構可直接序列化上傳）。
- **新增純邏輯模組（8 個）**：
  - `lib\\stamina-model.ts`：W′bal（CP／W′、Skiba 2012 指數恢復、`estimateWPrimeJ`、`staminaDistanceToDepletionM`、`sustainablePowerForDurationW`）。
  - `lib\\power-guide.ts`：`resolvePowerGuide`（配速基準 × 坡度物理需求 × 體力上限）。
  - `lib\\climb-pro.ts`：`buildClimbProfile`／`detectClimbs`／`resolveClimbCategory`／`resolveActiveClimb`／`resolveNextClimb`。
  - `lib\\training-load.ts`：`calculateTrainingLoad`（CTL 42／ATL 7）／`resolveTrainingStatus`／`recommendAdaptiveTraining`。
  - `lib\\incident-detection.ts`：摔車狀態機 `idle → impact → confirming → alert` ＋ `buildIncidentMessage`。
  - `lib\\road-hazard.ts`：路況險情本機模型（TTL 30 天、上限 200 筆、半徑提醒）。
  - `lib\\climb-badges.ts`：7 種徽章 ＋ `buildClimbRanking`。
- **UI**：新增 `components\\ride-insight-panel.tsx`（葉節點，獨立訂閱 `useRideLiveReadings()` ＋ 1 秒節拍，避免 8,800 行的 `map.tsx` 每秒重繪）；`app\\(tabs)\\map.tsx` 新增 `headwindMsRef` 並在展開面板渲染。
- **設定**：`lib\\settings-context.tsx` 新增 `criticalPowerW`／`wPrimeJ` 與 `staminaEnabled`／`powerGuideEnabled`／`climbProEnabled`／`adaptiveTrainingEnabled`（舊資料預設開啟）。
- **i18n**：13 個 `core-ui.*.json` 各補 `insight.*` 7 個字串。
- 測試：新增 8 檔 58 tests。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors**；全量 Vitest **4 failed／172 passed (176)**＝既有基線 4 檔、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\\build-apk-1.0.132.cmd` → `BUILD SUCCESSFUL in 5m 38s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\\build-apk-1.0.132-recheck.cmd` → `BUILD SUCCESSFUL in 47s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\\app\\build\\outputs\\apk\\release\\app-release.apk`＝**54,302,376 bytes**、SHA-256[:16] `14c872c4d74662cf`、mtime `2026-10-08T01:40:44.402Z`；備份 `.tmp\\app-release-1.0.132-arm.apk`（`PROMOTE OK`）；桌面 `C:\\Users\\YEE\\Desktop\\工作表\\bike_assistant-1.0.132-10132-arm-release.apk`（舊 1.0.131 已刪、`COPY OK`）。
- 一致性：`.tmp\\r44-delivery-check.cjs` → 三份皆 `14c872c4d74662cf`、`DISTINCT_SHA=1`、R44 標記 6 個全 `FOUND`；`.tmp\\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 待使用者實機驗收：①展開面板可見「即時體力 %」與體力條，且隨功率升降 ②「建議功率」隨坡度與風變化 ③進入爬坡時顯示分級與剩餘距離／坡度 ④設定頁可調整 CP／W′ 與四個功能開關。

## 前次狀態（R43：1.0.131／10131 已建置交付，待使用者實機驗收）

- 主題：**自動調暗觸控還原 ＋ 補給／補水絕對時間倒數制 ＋ 設定頁邏輯優化**（使用者三項需求）。
- **任務 A 根因（3 處）**：①`onUserInteraction()` 只掛在 `map.tsx` 根 `View.onTouchStart`，**觸控鎖全螢幕遮罩**與**工具列按鈕**都沒觸發 ②**Leaflet WebView 吃掉觸控**（地圖佔畫面絕大部分，WebView 內觸控不冒泡到 RN 根 View）③`wakeUp()` 在 `rideSessionActive === false` 時直接 return → 停止騎乘後殘留調暗。
- **任務 A 修法**：`lib\\power-saving\\smart-power-saving-system.ts` 抽出 `BrightnessAdapter` 介面＋`createForTesting()`；`wakeUp()` 改為**一律** `exitPowerSavingMode()` 再 `resetInactivityTimer()`。`components\\leaflet-map.tsx` 新增 `onUserInteraction` prop，HTML 端 `document` 的 `touchstart`／`mousedown`／`wheel`（500ms 節流）postMessage `userInteraction`，容器 `View` 加 `onTouchStart`。`map.tsx` 新增 `handleMapUserInteraction`，觸控鎖遮罩與工具列按鈕 `onPressIn` 補呼叫。
- **任務 B**：新增純函式模組 `lib\\supply-countdown-round.ts`（`createSupplyCountdownRound`／`restartSupplyCountdownRound`／`supplyCountdownRemainingSec`／`isSupplyCountdownDue`／`supplyCountdownDurationSec`／`seedSupplyCountdownRoundFromBackground`；長度夾 5–90 分）。`lib\\smart-supply-plan.ts` `deriveCountdowns` 納入 `roundEffort` 與暫停補償。**倒數以 `Date.now()` 絕對時間計時，暫停不停止**；`map.tsx` 每秒檢查改 `isSupplyCountdownDue`，GPS 樣本 `createSupplyCountdownRound`，確認後 `restartSupplyCountdownRound`（只重設該類別）。背景改以 `smartCalorieCountdownDueAtMs`／`smartWaterCountdownDueAtMs` 判定；`lib\\feedback-service.ts` 新增 `scheduleSmartSupplyDueNotification`（`SchedulableTriggerInputTypes.DATE`）確保背景靜止也能準時提醒。13 個 `core-ui.*.json` 各補 4 個 `dashboard.*` 倒數字串。
- **任務 C**：`lib\\settings-context.tsx` 新增 `settingsRef`、`flushSettingsPersistence`／`scheduleSettingsPersistence`（**400ms 去抖**，進背景與卸載強制 flush）、`applySettings`；更新函式改 `useCallback`；Provider value 改 `useMemo`。`app\\(tabs)\\settings.tsx` 三個推導值改 `useMemo`；兩個數字輸入改「本地草稿 + `onEndEditing`／`onBlur` 提交」；兩個滑桿改「`onValueChange` 只更新草稿、`onSlidingComplete` 才提交」。
- 測試：新增 `tests\\power-saving-brightness-restore.test.ts`（6）、`tests\\supply-countdown-round.test.ts`（8）、`tests\\settings-update-throttle.test.ts`（5）＝ 19 tests；改寫／更新 15 個既有測試檔。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors**；全量 Vitest **4 failed／164 passed (168)**＝既有基線 4 檔、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\\build-apk-1.0.131.cmd` → `BUILD SUCCESSFUL in 15m 36s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\\build-apk-1.0.131-recheck.cmd` → `BUILD SUCCESSFUL in 2m 22s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`。
- APK：原位 `android\\app\\build\\outputs\\apk\\release\\app-release.apk`＝**54,285,256 bytes**、SHA-256[:16] `c2081aac4ce8cc98`、mtime `2026-10-07T15:28:30.774Z`；備份 `.tmp\\app-release-1.0.131-arm.apk`（`PROMOTE OK`）；桌面 `C:\\Users\\YEE\\Desktop\\工作表\\bike_assistant-1.0.131-10131-arm-release.apk`（舊 1.0.130 已刪、`COPY OK`）。
- 一致性：`.tmp\\r43-delivery-check2.cjs` → 三份皆 `c2081aac4ce8cc98`、`DISTINCT_SHA=1`、R43 標記 7 個全 `FOUND`；`.tmp\\r34-freshness.cjs` → `NEWER_THAN_APK=0`。pika `INSTANCE`／`__pika$IntrospectionData` 均存在。
- 待使用者實機驗收：①自動調暗後觸控地圖／觸控鎖遮罩／工具列按鈕，亮度立即恢復；停止騎乘後不再殘留調暗 ②智慧補給／補水儀表顯示倒數，歸零才彈窗，暫停時倒數仍前進，按下「已補給／已補水」後才重算下一輪 ③背景／鎖屏時倒數歸零仍能收到通知 ④設定頁拖曳滑桿與輸入數字時不再卡頓，離開頁面後設定仍保留。

## 前次狀態（R42：1.0.130／10130 已建置交付，待使用者實機驗收）

- 主題：**顯示數據一致性與體驗優化**（使用者貼出導航頁／路線分析頁／騎乘記錄頁三張截圖問「這裡面顯示的所有功能數據還有優化的空間嗎?」，拍板全部 4 階段）。
- **4 項「顯示與計算不一致」根因**：
  1. `app\\(tabs)\\map.tsx` `updateWeather` 用 `calcAirDensity(w.temperature)`（漏濕度），`resolveInitialWeather` 卻用 `calcAirDensity(temp, humidity)` → 第一次 10 分鐘更新後空氣密度悄悄退回 60% 濕度，而 `airDensityRef.current` 直接餵給功率計算。
  2. `app\\(tabs)\\navigate.tsx` 卡片顯示 `routeWeather`（current）溫濕度，空氣密度卻用 `routeTempC = forecastEnvironment.temperature`（forecast 4 點 × 2 小時平均）且忽略濕度。
  3. `app\\(tabs)\\history.tsx` 週/月統計距離 `toFixed(1)` → 40 m 顯示成「0.0 km」。
  4. `app\\(tabs)\\history.tsx` 卡片時間 chip 是 elapsed（`item.duration`），footer 均速是 moving 基準（`avgSpeed`）→ 0.04 km ÷ 160 s = 0.9 km/h 卻顯示 3.4 km/h。
- **另發現**：`headingRef` 預設 `0`（正北），未騎乘時仍以「北」算相對風向 → 風向 78° 被誤判成「左側風」。
- **修法**：1.1 補 `w.humidity`；1.2 顯示用空氣密度改 `calcAirDensity(routeWeather?.temperature ?? routeTempC, routeWeather?.humidity ?? forecastEnvironment.humidity)`（`routeEstimate` 仍用 forecast 平均）；1.3 新增 `formatStatDistanceKm`（<1 km → 公尺）；1.4 新增 `getAbsoluteWindLabel`／`getCompassLabel`／`getWindIntensity`，未騎乘顯示絕對風向；2.1 `history.weekStats` 改「近 7 日」；2.2 空氣密度 `toFixed(3)`（**不動** `routes.airDensity` 模板）；2.3 FTP 標示來源；2.4 風向加方位；2.5 無需改字串（1.2 已修正根因）；3.1 卡片時間改 `resolveRecordMovingTimeSec(item)`＋「移動均速」；3.2 `calculateStats` 的 `averageSpeed`／`averagePace` 改以移動時間為分母；4.1 加降雨機率；4.2 加風強文字（微風／和風／強風，**刻意避開「中風」**）；4.3 `WEATHER_INTERVAL` 10 分 → 5 分＋`WEATHER_MOVE_TRIGGER_M = 3_000` 移動觸發；4.4 未開始功率顯示 `--`。
- **新增純函式**：`lib\\weather-service.ts` 的 `getWindIntensity`／`getCompassLabel`／`getAbsoluteWindLabel`；`lib\\activity-stats.ts` 的 `resolveRecordMovingTimeSec`／`formatStatDistanceKm`。
- 測試：新增 `tests\\weather-wind-label.test.ts`（4）、`tests\\air-density-consistency.test.ts`（7）、`tests\\history-stat-distance-format.test.ts`（3）、`tests\\weather-refresh-policy.test.ts`（3）＝ 17 tests；更新 `tests\\multi-sport-stats.test.ts`（+1）。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors**；目標 12 檔 **43 passed**；全量 Vitest **4 failed／161 passed (165)、4 failed／740 passed (744)**＝既有基線 4 檔、**0 回歸**；`expo export --platform web` 成功。
- 建置：`.tmp\\build-apk-1.0.130.cmd` → `BUILD SUCCESSFUL in 5m 39s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\\build-apk-1.0.130-recheck.cmd` → `BUILD SUCCESSFUL in 54s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`。
- APK：原位 `android\\app\\build\\outputs\\apk\\release\\app-release.apk`＝**54,278,620 bytes**、SHA-256[:16] `2e42695b38fc072d`、mtime `2026-10-07T04:52:04.726Z`；備份 `.tmp\\app-release-1.0.130-arm.apk`（`PROMOTE OK`）；桌面 `C:\\Users\\YEE\\Desktop\\工作表\\bike_assistant-1.0.130-10130-arm-release.apk`（舊 1.0.129 已刪、`COPY OK`）。
- 一致性：`.tmp\\r42-delivery-check.cjs` → 三份皆 `2e42695b38fc072d`、`DISTINCT_SHA=1`、R42 標記 5 個全 `FOUND`；`.tmp\\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 待使用者實機驗收：①未開始騎乘時天氣列顯示「東風 20 km/h 和風」而非「左側風」②路線頁空氣密度與顯示的溫濕度一致（3 位小數）③FTP 標示「（預設值）」④騎乘記錄卡片時間與均速基準一致（移動時間＋移動均速）⑤本週統計 40 m 顯示「40 m」而非「0.0 km」⑥未開始時功率顯示 `--`。

## 前次狀態（R41：1.0.129／10129 已建置交付，待使用者實機驗收）

- 主題：**非破壞性深度優化與邊緣錯誤（Edge Case）預防**（四維度：數據與演算法精準度／React 效能與無效渲染／記憶體洩漏與防呆／邊緣錯誤預防）。
- **範圍決策（使用者拍板）**：只做零風險項；**B2（`app\\(tabs)\\map.tsx` 第 390 行 `const live = useRideLiveReadings()` 讓 8,708 行整頁隨每個 GPS 取樣／每秒 TICK 重繪）留待下一輪單獨評估**。
- **新增純模組**：`lib\\numeric-aggregate.ts`（`maxOf`／`minOf`／`maxOfOr`／`minOfOr`；單次迴圈、空陣列回 `undefined`、略過非有限值）、`lib\\geo-distance.ts`（`clampHaversineTerm` 夾在 [0,1]）。
- **A1 展開運算子 RangeError**：實測 Node 22／V8 在 20 萬元素時 `Math.max(...arr)` 拋 `RangeError`（12 萬仍可通過）。替換 12 處 → `ride-record-normalizer.ts`、`gpx-export.ts`、`ride-share-card-svg.ts`、`ride-context.tsx`（getRouteStats 改單次迴圈）、`activity-stats.ts`（4 處）、`auto-personal-metrics.ts`、`ftp-recommendation.ts`、`personal-bests.ts`。
- **A2 Haversine 浮點 NaN**：修 10 處 → `power-calc.ts`、`track-point-quality.ts`、`ride-splits.ts`、`activity-analysis-data.ts`、`cog-navigation.ts`、`ride-record-normalizer.ts`、`elevation-bands.ts`、`fit-export.ts`、`gpx-optimizer.ts`、`route-service.ts`；`background-location.ts` 的 `bgHaversine` 依「背景任務自足」原則改內聯夾制。
- **A3 空氣密度除以零**：`power-calc.ts` `calcAirDensity` 與 `gpx-parser.ts` `airDensity` 先夾溫度 −60～60 °C（濕度 0～100 %）。
- **A4／A5**：`decimateRoute` 的 `result.includes` 改 `Set` 的 `included.has`（O(n²) → O(n)）；`recentRouteForVam` 依賴由 `[state.route.length]` 改 `[state.route]`。
- **B1／B3**：`RideContext.Provider` value 改 `useMemo<RideContextValue>`；`components\\leaflet-map.tsx` 的 `handleMessage` 以 `useCallback` 包住（9 個依賴）。
- **C1～C4**：`app\\(tabs)\\map.tsx` 新增 `screenMountedRef`／`backgroundTrackingRetryTimerRef`；BG-4 的 8 秒重試改存 ref 並在卸載清除；天氣 interval 前後檢查 `screenMountedRef`；卸載 cleanup 補上防誤觸鎖 4 個計時器與 `supplyItemsTrackerRef` 內每個 tracker 的 `dismissTimeoutId`／`repeatIntervalId`（**只清計時器，不動補給狀態與背景提醒開關**）。
- **C5／C6**：`lib\\feedback-service.ts` 4 處、`lib\\background-location.ts` 8 處由 `catch {}` 改為 `reportRecoverableIssue`（**只在 `__DEV__` 輸出，release 為 no-op**）。
- **D1～D3**：`settings-context.tsx` 補 `.catch`；`sport-metrics.ts` 以 `safeElapsedSec` 防 `NaN:NaN`；`ride-context.tsx` 新增 `parseStoredRecords` 並讓 `saveRecord`／`updateRecordName`／`updateRideActivity` 全走它，`saveRecord` 的 AsyncStorage 讀寫包 try/catch 並回報。
- 測試：新增 `tests\\numeric-aggregate.test.ts`（9）、`tests\\geo-distance-edge.test.ts`（8）、`tests\\ride-context-aggregate.test.ts`（10）、`tests\\map-timer-cleanup.test.ts`（8）＝ 35 tests；更新 `tests\\moving-time-gps-integrity.test.ts`（`decimateRoute` 去重契約同步）。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors**；4 個新測試檔 **35 passed**；全量 Vitest **4 failed／157 passed (161)、4 failed／722 passed (726)**＝既有基線 4 檔、**0 回歸**；`expo export --platform web` 成功。
- 建置：`.tmp\\build-apk-1.0.129.cmd` → `BUILD SUCCESSFUL in 5m 33s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\\build-apk-1.0.129-recheck.cmd` → `BUILD SUCCESSFUL in 53s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`。
- APK：原位 `android\\app\\build\\outputs\\apk\\release\\app-release.apk`＝**54,275,716 bytes**、SHA-256[:16] `9747d68abfd39224`、mtime `2026-10-06T18:17:46.837Z`；備份 `.tmp\\app-release-1.0.129-arm.apk`（`PROMOTE OK`）；桌面 `C:\\Users\\YEE\\Desktop\\工作表\\bike_assistant-1.0.129-10129-arm-release.apk`（舊 1.0.128 已刪、`COPY OK`）。
- 一致性：`.tmp\\r41-delivery-check.cjs` → 三份皆 `9747d68abfd39224`、`DISTINCT_SHA=1`、R41 標記 4 個全 `FOUND(utf16le)`；`.tmp\\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 待使用者實機驗收：①一般騎乘紀錄／統計／補給提醒與 1.0.128 行為一致 ②長騎乘（>2 小時）儲存與 GPX／FIT 匯出正常 ③分享卡產生正常 ④離開地圖頁再回來不殘留計時器（無重複震動／音效）。

## 前次狀態（R40：1.0.128／10128 已建置交付，待使用者實機驗收）

- 主題：**①按下開始後 APP 必須持續運作（前台／後台）到按下結束騎乘 ②「內湖→新莊」路線為何走台北橋而非華江橋**。
- **需求 1 根因**：`lib\background-location.ts` 背景任務在 `idle_monitor` 偵測到重新移動時先 `Location.stopLocationUpdatesAsync()` 再 `Location.startLocationUpdatesAsync(..., foregroundService)`；expo-location 原生 `LocationModule.kt` 在 `!AppForegroundedSingleton.isForegrounded && options.foregroundService != null` 直接拋 `ForegroundServiceStartNotAllowedException` → 任務已 stop 且無法重建 → 背景追蹤永久消失（直到回前景 90 秒自我修復）。
- **需求 1 修法**：背景任務只標記 `state.trackingMode = "full"` 並持久化，本筆樣本直接以 full 模式記錄（`resumedFromIdleMonitor` → `segmentStart` 另起分段）；恢復判定改用 `shouldResumeFromIdleMonitor`；`app\(tabs)\map.tsx` AppState handler 補 `void setBackgroundLocationTrackingMode(gpsAccuracy, "full")` 重建任務；`setBackgroundLocationTrackingMode()` 失敗時以 `previousMode`／`previousAccuracy` 重建（`Tracking mode restore failed`）；`app\_layout.tsx` 頂層匯入確認無需修改。
- **需求 2 根因**：`lib\route-service.ts` 的 `fetchBrouterRoute()` 對任何 HTTP 錯誤（含 403 限流）直接回傳 null 且不重試 → 靜默退回 OSRM（一般道路）；且每次規劃多打一次 fastbike 號誌探針。
- **需求 2 修法**：`fetchBrouterRouteOnce` 回傳 `{ route, retryable }`＋`BROUTER_MAX_ATTEMPTS = 2`／`BROUTER_RETRY_DELAY_MS = 700` 退避重試；新增純函式 `shouldProbeRoadSignals()`，探針改為需要時才抓。
- **實測**：內湖區公所→新莊區公所 trekking 17.69 km／52 min／過華江橋、OSRM 15.23 km／69 min／過台北橋；內湖站→新莊區公所 trekking 19.20 km／56 min／過台北橋、OSRM 17.84 km／77 min／過台北橋；大直→新莊區公所 trekking 14.67 km／44 min／過台北橋、OSRM 13.46 km／59 min／過台北橋。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors／2 既有 warnings；目標 6 檔 42 tests passed；全量 Vitest 4 failed／153 passed (157)、4 failed／687 passed (691)（既有基線 4 檔、0 回歸）；`expo export --platform web` → `Exported: dist`（1752 modules）。
- 建置：`.tmp\build-apk-1.0.128.cmd` → `BUILD SUCCESSFUL in 8m 44s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.128-recheck.cmd` → `BUILD SUCCESSFUL in 1m 42s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,271,576 bytes、SHA-256[:16] `e32ddf71b54d448d`、mtime `2026-10-06T12:46:45.722Z`；備份 `.tmp\app-release-1.0.128-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.128-10128-arm-release.apk`（舊 1.0.127 已刪、`COPY OK`）。
- 一致性：`.tmp\r40-delivery-check.cjs` → 三份皆 `e32ddf71d54d448d`、`DISTINCT_SHA=1`、R40 標記全 `FOUND(utf8)`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 待使用者實機驗收：①按開始後鎖屏／切到其他 App 仍持續記錄（含自動暫停後再起步）②回前景後距離／時間正確接續③結束騎乘後常駐通知消失④Brouter 限流時仍取得自行車道優先路線。

## 前次狀態（R39：1.0.127／10127 已建置交付，待使用者實機驗收）

- 主題：**①刪除 BG-4 提示視窗 ②騎乘期間不可滑掉的常駐通知 ③背景可直接從通知欄完成補給／補水**。
- **需求 1**：`app\(tabs)\map.tsx` 移除 `backgroundTrackingNotice`（state／5 秒輪詢 effect／提示條 JSX／styles／`isBackgroundLocationTaskActive` import）；`start-error`（BG-4）只保留 8 秒靜默 `ensureBackgroundLocationTracking`；BG-3 仍保留「前往系統設定」Alert。
- **需求 2**：`lib\feedback-service.ts` `showRidingNotification()` 改為 `sticky: true`（原生 `setOngoing(true)`，不可滑掉）＋`autoDismiss: false`＋`identifier: RIDING_NOTIFICATION_ID`＋`trigger: { channelId: "ride_status" }`；新增 `ride_status` 頻道（`AndroidImportance.LOW`、無聲）。`map.tsx` 開始時 `void showRidingNotification()`、`finalizeStopRide()` `await cancelRidingNotification()`、放棄崩潰恢復時亦取消。
  - 根因：expo-location `LocationTaskService.buildServiceNotification()` **沒有** `setOngoing(true)` → Android 14+ 前景服務通知可被滑掉。
  - 頻道只能由 trigger 指定（`ArgumentsNotificationContentBuilder` 不讀 `content.channelId`）。
- **需求 3**：`lib\supply-notification-action-model.ts` 新增 `SUPPLY_WATER_NOTIFICATION_CATEGORY`＋純函式 `resolveSupplyNotificationCategory`；`lib\supply-notification-actions.ts` 註冊能量／補水兩個 category，snooze／confirm 皆 `options: { opensAppToForeground: false }`；`onOpen` 只在 `action.action === "open"` 觸發。前景／snooze／背景任務 3 處皆改用該函式。
- **i18n**：`notifications.confirmWater`／`ridingTitle`／`ridingBody` → `LOCALIZED_TERMS` 13 語系 ＋ `zh-TW.json`／`en-US.json`。
- 測試：新增 `tests\ride-status-notification.test.ts`（4）、`tests\supply-notification-background-confirm.test.ts`（4）；更新 `tests\background-tracking-start-diagnostics.test.ts`、`tests\background-confirm-direct-action.test.ts`。目標 13 檔 **62 passed**；全量 Vitest **4 failed／152 passed (156)、4 failed／676 passed (680)**＝既有基線、0 回歸；`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors／2 既有 warnings；`expo export --platform web` → `Exported: dist`（1752 modules）。
- Release：`.tmp\build-apk-1.0.127.cmd`（**需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`**）→ `BUILD SUCCESSFUL in 5m 35s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.127-recheck.cmd` → `BUILD SUCCESSFUL in 54s`，三關鍵任務全 `UP-TO-DATE`。
- APK 原位 `android\app\build\outputs\apk\release\app-release.apk`（**54,269,416 bytes**、SHA-256[:16] `b7da56c7d19f4853`、mtime `2026-10-06T07:25:55.594Z`）；備份 `.tmp\app-release-1.0.127-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.127-10127-arm-release.apk`（舊 1.0.126 已刪、`COPY OK`）。雙 ARM ABI、minSdk 24／targetSdk 36、V2 憑證 `51766319…` 通過；pika `INSTANCE`／`__pika$IntrospectionData` 均存在。
- 交付一致性：`.tmp\r39-delivery-check.cjs` → 三份 `b7da56c7d19f4853`、`DISTINCT_SHA=1`、R39 標記全 `FOUND`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 待實機驗收（由使用者安裝 APK）：①BG-4 情境不再出現任何提示視窗 ②按下開始後通知欄出現不可滑掉的常駐通知、結束騎乘後消失 ③App 在背景時可從通知欄按「已補給／已補水」完成本輪補給且不被強制切換到前景。
- ⚠️ 環境注意：本機 `adb devices` 上的 `emulator-5554` 與 `127.0.0.1:16384` 經 `ro.product.cpu.abi=x86_64` 判定為模擬器／雲手機，依 §6.1 **不得使用**；本輪全程未使用。

## 前次狀態（R38：1.0.126／10126 已建置交付，待使用者實機驗收）

- 主題：**模型計算層 BUG 修正與效能優化**（不影響核心功能運作）。
- **B1**：`lib\ride-record-normalizer.ts` 的 `Math.max(source.maxPower, ...normalizedPowerHistory, 0)` 改為單次迴圈求峰值。展開運算子在 20 萬點即拋 `RangeError`（本機 Node 實測 100,000 OK／200,000 RangeError），長騎乘或 1 Hz 匯入檔會使整筆紀錄正規化失敗。
- **B2**：`lib\ftp-recommendation.ts` 的 `bestTwentyMinutePower` 改用 `record.movingTime ?? record.duration - record.totalPausedSec` 推估取樣間距；原本用含暫停的總時長會高估間距、低估視窗長度而使 FTP 高估。
- **B3**：`lib\tss-calc.ts` 的 `calculatePeriodStats` 在 `ifValues` 為空時 `averageIntensity` 與 `intensityDistribution` 會產生 `NaN`；已加 `total > 0` 防護。
- **B4**：`lib\model-update-service.ts` 的 `lastCheckAt` 改為「取得伺服器回應後」才寫入；原本在 fetch 前寫入，一次離線／逾時就讓模型更新停滯 7 天。
- **B5**：同檔兩處空 `catch {}` 改為 `reportRecoverableIssue("[ModelUpdate] …", error)`。
- **B6**：`lib\supply-calibration.ts` 的 `heightCm: 175` 硬編碼改為可選 `riderHeightCm`（預設 `DEFAULT_CALIBRATION_RIDER_HEIGHT_CM = 175`）。
- **B7**：`lib\power-calc.ts` 的 `estimateMETFromSpeed` 坡度加成由 `gradePct / 100 * 0.3`（10% 坡僅 +3%）改為 `gradePct * 0.03`（每 1% 坡 +3%、上限 +50%）。
- **B8（實作中發現）**：`lib\model-update-contract.ts` 的 `VERSION_PATTERN` 不接受內建版本 `2026.08.24-r3`，使 `isModelVersionNewer` 永遠回 false → **遠端模型更新從未生效**。已改為 `^(\d{4})\.(\d{2})\.(\d{2})(?:\.(\d+))?(?:-r(\d+))?$` 並以 `parseModelVersion` 比較 [年,月,日,序號,修訂號]。
- **O1**：`calculatePower` 以 `sinθ = t/√(1+t²)`、`cosθ = 1/√(1+t²)` 取代 `Math.atan` + `Math.cos` + `Math.sin`（數學等價）。**O2**：`lib\route-time-estimator.ts` 二分搜尋 22 → 14 次。**O3**：同檔 `averageHeadwindMs` 分母改用實際計入段距離。
- **O4**：`calculateNormalizedPowerFromHistory` 移除 `filter` 複製，改單次迴圈。**O5**：`lib\track-point-quality.ts` 的 `trackPointDistanceM` 對 ≤1 km 走等距圓柱近似（誤差 < 0.1%），`filterTrackPointBatch` 對已排序批次不再複製排序。**O6／O7**：`formatSweatRate` 移除重複分支、`smoothSpeedKmh` JSDoc 對齊 8 秒。
- **P2 標註**：`lib\auto-pause-fsm.ts`、`lib\activity-estimation-calibration.ts`、`lib\tss-calc.ts`（3 函式）、`lib\supply-loss-round.ts`（2 欄位）加 `@internal`，保留不刪除。
- 測試：新增 `tests\model-calculation-hardening.test.ts`（15 tests）。驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors**／9 既有 warnings；全量 Vitest **4 failed／150 passed (154)、4 failed／668 passed (672)**＝既有基線 4 檔、0 回歸；`expo export --platform web` → `Exported: dist`（1752 modules）。
- Release：`.tmp\build-apk-1.0.126.cmd`（**需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`**）→ `BUILD SUCCESSFUL in 6m 7s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.126-recheck.cmd` → `BUILD SUCCESSFUL in 1m 13s`，三關鍵任務全 `UP-TO-DATE`。
- APK 原位 `android\app\build\outputs\apk\release\app-release.apk`（**54,268,144 bytes**、SHA-256[:16] `f26963ab01e8a948`）；備份 `.tmp\app-release-1.0.126-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.126-10126-arm-release.apk`（舊 1.0.125 已刪、`COPY OK`）。雙 ARM ABI、minSdk 24／targetSdk 36、V2 憑證 `51766319…` 通過；pika `INSTANCE`／`__pika$IntrospectionData` 均存在。
- 交付一致性：`.tmp\r38-delivery-check.cjs` → 三份 `f26963ab01e8a948`、`DISTINCT_SHA=1`、R38 字串 `FOUND(utf16le)`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 待實機驗收（由使用者安裝 APK）：①騎乘紀錄／匯入檔的功率與卡路里顯示正常②FTP 建議值不再偏高③補給／補水提醒節奏正常④模型更新不再停滯。
- ⚠️ 環境注意：本機 `adb devices` 上的 `emulator-5554` 與 `127.0.0.1:16384` 經 `ro.product.cpu.abi=x86_64` 判定為模擬器／雲手機，依 §6.1 **不得使用**；本輪全程未使用。

## 前次狀態（R37：1.0.125／10125 已建置交付，待使用者實機驗收）

- **BG-4 定案（推翻 R35／R36 的 BAL 假設）**：logcat 顯示 `foreground: granted`、`background: granted`、`AppState: active`，仍 100% 失敗於 `The 2nd argument cannot be cast to type class expo.modules.location.records.LocationTaskOptions ... Caused by: java.lang.NullPointerException`。真因是 release 版 R8 把只經反射載入的 `expo.modules.location.records.LocationTaskServiceOptions$__Pika.INSTANCE` 當成未使用而移除（見舊 `usage.txt`），pika 內省資料在執行期為 null → `RecordTypeConverter` 退回 `ReflectionRecordConversionStrategy` → `property.javaField!!` 拋 NPE。`r36-full.log` 的 `W ExpoModulesCore: Introspectable data is missing for class ...LocationTaskServiceOptions` 為直接證據。
- R37 修正：①`android\app\proguard-rules.pro` 新增 `-keep class **$__Pika { *; }`／`-keepclassmembers class **$__Pika { *; }`／`-keep class expo.modules.location.records.** { *; }`／`-keep class kotlin.Metadata { *; }`＋`-keepattributes`（**決定性**）②`scripts\patch-expo-location-records.cjs`＋`package.json` `postinstall` 為 `LocationTaskOptions` 補上游遺漏的 `@OptimizedRecord`（防禦性；本專案 expo-location 以 `node_modules\expo-location\local-maven-repo\...\expo.modules.location-57.0.20.aar` 預編譯 AAR 參與建置，Gradle 任務清單無 `:expo-location:`）③`lib\background-location.ts` 失敗時輸出 `nativeStackAndroid`、退避 `[400, 1_200, 3_000]`、新增 `isBackgroundLocationTaskActive()` ④`app\(tabs)\map.tsx` BG-4 改非阻斷提示條＋8 秒自我修復＋每 5 秒檢查恢復後自動清除。
- 觸控鎖：`nextTouchGuardRelockDelayMs()`（`lib\live-ride-readings.ts`）＋`touchGuardLastInteractionAtRef`／`noteTouchGuardInteraction()`（`map.tsx`）→ 解鎖後操作中不計時，閒置逾時才重鎖。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors／2 既有 warnings；全量 Vitest **4 failed／149 passed (153)、4 failed／653 passed (657)**＝既有基線 4 檔、0 回歸。
- Release：`.tmp\build-apk-1.0.125.cmd`（**需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`**）→ `BUILD SUCCESSFUL in 7m 28s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.125-recheck.cmd` → 49 秒、三關鍵任務 `UP-TO-DATE`。APK 原位 `android\app\build\outputs\apk\release\app-release.apk`（54,266,796 bytes、SHA-256[:16] `9ebe689612af63ec`）；備份 `.tmp\app-release-1.0.125-arm.apk`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.125-10125-arm-release.apk`（舊 1.0.124 已刪、`COPY OK`）。
- **dex 關鍵驗證**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → 含 `INSTANCE` 與 `__pika$IntrospectionData`（舊版 `INSTANCE` 被 R8 移除）。
- 待使用者實機驗收：①不再出現 BG-4 阻斷視窗②背景定位通知持續③鎖定螢幕後軌跡連續④觸控鎖解鎖後操作中不重鎖、閒置約 3 秒才重鎖。Agent 未啟動模擬器（`emulator-5554`／`127.0.0.1:16384` 經 `ro.product.cpu.abi=x86_64` 判定為模擬器／雲手機，未使用）。

## 前次狀態（R35：1.0.123／10123 已建置交付，待使用者實機驗收）

- 實機 logcat 複核（`.tmp\r32-moto-logcat.txt`，Moto G85 5G／API 36，17,254 行）：`REQUEST_PERMISSIONS = 86`、`BAL_BLOCK = 3`、`GrantPermissionsActivity = 1968`；23:30:59～23:31:01 兩秒內 15＋ 次 `REQUEST_PERMISSIONS`（`BAL_ALLOW_VISIBLE_WINDOW`、`result code=0`），23:31:12.847 `ActivityTaskManager: Background activity launch blocked! ... callingUidHasVisibleActivity: false ... (BAL_BLOCK) result code=102`。結論：R31（按鈕隔離）與 R33（single-flight／self-heal 不彈權限）有效，但仍有一條非手勢路徑啟動前景服務，被 Android 14＋ BAL 拆 Task。
- R35 修正 `lib\background-location.ts`：新增 `canStartForegroundService()`（`AppState.currentState === "active"`；讀取失敗回報 `[BackgroundLocation] AppState read failed` 且不阻斷）；`ensureBackgroundLocationTracking()` 先過同意閘門與前景檢查，並固定以 `allowPermissionRequest = false` 進 single-flight；`setBackgroundLocationTrackingMode()` 只讀權限狀態，缺權限直接回報失敗（不再自行彈權限視窗）。
- 新增守衛測試 `tests\background-tracking-consent-gate.test.ts`（8 tests）。目標測試 12 檔／86 passed；`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 輸出；`expo export --platform web` 成功（1752 modules）；全量 Vitest 4 failed／147 passed (151)、4 failed／635 passed (639)（既有基線 4 檔、0 回歸）。
- Release（1.0.123／10123）：`.tmp\build-apk-1.0.123.cmd` → `BUILD SUCCESSFUL in 6m`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.123-recheck.cmd` → 59 秒、`createBundleReleaseJsAndAssets`／`packageRelease`／`assembleRelease` 全 `UP-TO-DATE`。APK 原位 `android\app\build\outputs\apk\release\app-release.apk`（54,245,624 bytes、SHA-256[:16] `384bbdbe5af2f159`、mtime `2026-10-04T19:02:21.512Z`）；備份 `.tmp\app-release-1.0.123-arm.apk`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.123-10123-arm-release.apk`（舊 1.0.122 APK 已刪、`COPY OK`）。ABI／badging（versionCode 10123、targetSdk 36、雙 ARM）／V2 簽章（`51766319…`）通過；`r35-delivery-check` 三份副本 `DISTINCT_SHA=1`；`r34-freshness` 得 `NEWER_THAN_APK=0`。
- 附帶清理：刪除落後的 relocate 備援 APK（`android\app\build-apk\...`＝1.0.118），避免原位被同步程序搬走時誤交付。
- 待使用者實機驗收：①按開始先有 busy 回饋②切背景／回前景、GPS 精度切換、低電量降級不得再閃權限視窗或閃退③背景定位通知持續④重現時提供 `BAL_BLOCK`／`REQUEST_PERMISSIONS`／`BackgroundLocation` logcat 片段。Agent 未啟動模擬器。

## 最新狀態（R31：1.0.120／10120 已建置交付，待使用者實機驗收）

- 使用者確認 1.0.119 還是卡。原因線索：R30 busy 狀態雖在葉節點，press handler 卻在同一 call stack 立刻呼叫 `onStart()` → `Location.hasServicesEnabledAsync()`／permission Native API；busy UI 還沒 React commit/paint 就可能被 Native bridge 呼叫拖住。R30 root `useTransition` 亦會額外引發大型 MapScreen render。
- R31 加入 `components/start-ride-button.tsx`（`React.memo`），busy state/ref 留在葉節點；press handler 只鎖定與 set busy；React effect 在 busy commit 後排入 `InteractionManager.runAfterInteractions`，再等 `requestAnimationFrame` 才呼叫 `onStart`。MapScreen 移除 `isStarting`／`useTransition` state；START 相關狀態單一 batch，父層 `startingRideRef` 保留。
- 目標測試 5 files／37 passed，修改檔 ESLint 通過；Expo Web export 成功；全量 Vitest 4 個既有基線失敗／146 passed、4 failed／626 passed；TSC 4 個既有錯誤。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.120-arm.apk`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.120-10120-arm-release.apk`。版本 1.0.120／10120，54,243,616 bytes、sha256[:16] `cbf5bf2f6cc5545a`；雙 ARM ABI、minSdk 24／targetSdk 36、V2 signer valid；bundle marker `StartRideButton`／`InteractionManager`／`requestAnimationFrame` FOUND；桌面 `COPY OK`。
- Build `.tmp\build-apk-1.0.120.cmd`、log `.tmp\build-1.0.120.log`；最後 app build 1m26s，source freeze 後複核 57s、Gradle bundle/package/assemble 全 `UP-TO-DATE`、`BUILD SUCCESSFUL`／`GRADLE_EXIT=0`。在 android 目錄跑 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`，帶 4 個 `PLAY_UPLOAD_*`、不跑 prebuild；原位鎖檔才 relocate。
- 實機待使用者：按下 Start 應先看到 busy feedback，畫面仍能互動，之後才顯示定位權限流程；驗證 GPS／鏡頭／背景追蹤／停止。如仍卡，提供機型、Android 版與 `StartRide_*` logcat，下一輪用原生 trace，不再盲目延長 JS 延遲。

## 最新狀態（2026-10-04，R30 → 1.0.119／10119，已建置交付、待實機驗收）

- 使用者實測 1.0.118 在按「開始騎乘」後仍立即卡頓；R29 的探針沒有量 React commit，舊根因不可視為已證實。
- R30：`app/(tabs)/map.tsx` 開始狀態透過 `useTransition` 排程；`StartRide_ReactCommit` 在 active React commit 完成時止表；繁重初始化與所有位置快取 Native API（含原本不等待的 `getLastKnownPositionAsync`）只在 active commit 後再送 `InteractionManager.runAfterInteractions`。此為 R29 遺漏、尚未延遲的 Native 呼叫。停止時取消 pending 初始化，入口及 await 邊界比對 ride sequence。相同空 liveTrail／grade／補給 alerts 重設保留原引用，防止 no-op rerender。
- 驗證：目標 5 檔 37 tests passed；改動檔 ESLint 通過；Web export 成功（1751 modules）；Vitest 全量 4 個已知基線檔失敗／146 檔通過、4 tests failed／626 passed；TSC 僅既有 4 錯誤；全 repo ESLint 被 `.expo-export-web` 生成 bundle 的既有錯誤污染。細節見 `memory-bank/progress.md`。
- Release：`.tmp\build-apk-1.0.119.cmd`；原位 `android\app\build\outputs\apk\release\app-release.apk`；relocate 備援 `android\app\build-apk\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.119-arm.apk`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.119-10119-arm-release.apk`。
- 最終 app source rebuild：`.tmp\build-1.0.119.log` 1m19s（36 tasks executed），最後凍結複核 50 秒，bundle/package/assemble 三關鍵任務皆 `UP-TO-DATE`，`BUILD SUCCESSFUL`／`GRADLE_EXIT=0`。最終 APK 54,241,968 bytes，SHA-256 前 16 碼 `fed669ae74198e0c`，arm64-v8a＋armeabi-v7a、minSdk 24／targetSdk 36；ABI/badging/V2 簽章檢查通過；桌面複製 `COPY OK`。
- 建置方法：在 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`，提供 4 個 `PLAY_UPLOAD_*` 簽章變數，不跑 `expo prebuild`；原位受鎖才加 relocate init script。複製 `node scripts\copy-apk-to-worksheet.cjs 1.0.119 10119`。
- 實機驗收待使用者：檢查按鈕開始瞬間順暢、GPS/地圖/背景紀錄/停止正常；從 logcat 查看 `StartRide_ReactCommit` 及 `StartRide_*`。Agent 未使用模擬器，不能宣稱實機已修復。

> ⚠️ 本檔是**使用者指定路徑的鏡像**。依 `.clinerules` §1.2，本專案的權威記憶庫是
> `cline_docs/`（`plan.md`、`progress.md`、`activeContext.md`、`systemPatterns.md`）；
> 本檔只同步「最新狀態」，內容若與 `cline_docs/activeContext.md` 不同，以該檔為準。
> 每次有重大異動請同時更新兩處。

## 目前狀態（2026-10-03，R29 → 1.0.118／10118；**已建置並交付，待使用者實機驗收**）

- 交付物：原位 `android\app\build\outputs\apk\release\app-release.apk`（54,240,772 bytes、sha256 前 16 碼
  `b9f7d1aada53c4c5`、mtime `2026-10-03T16:08:39Z`、minSdk 24／targetSdk 36、arm64-v8a＋armeabi-v7a、
  V2 憑證同 1.0.107～1.0.117）；備份 `.tmp\app-release-1.0.118-arm.apk`；桌面
  `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.118-10118-arm-release.apk`（`COPY OK`，四份副本 `DISTINCT_SHA=1`）。
- 建置實證（四輪，同一支 `.tmp\build-apk-1.0.118-relocated.cmd` 內容）：
  r1 `.tmp\build-1.0.118.log` `BUILD SUCCESSFUL in 19m 22s`／`GRADLE_EXIT=0`；
  r2 `.tmp\build-1.0.118-r2.log` `5m`；r3 `.tmp\build-1.0.118-r3.log` `1m 42s`（`:app:createBundleReleaseJsAndAssets`
  與 `:app:packageRelease` 皆實際執行 → **目前這顆 APK 即 r3 產物**）；
  r4 `.tmp\build-1.0.118-r4.log` `1m 23s`（`createBundleReleaseJsAndAssets`／`packageRelease`／`assembleRelease`
  全部 `UP-TO-DATE` → **交付 APK ＝ 現行原始碼產物**，無需重建或重新交付）。
- 一致性證據：`.tmp\r29-delivery-check.cjs` → 四份副本同為 `b9f7d1aada53c4c5`／54,240,772 bytes，且
  `assets/index.android.bundle` 內 `deferRecenter`／`StartRide_Deferred_BackgroundTracking` 皆 `FOUND`；
  `.tmp\r29-source-freshness.cjs` → `NEWER_THAN_APK=0`。
  驗證摘要 `.tmp\apk-verify-1.0.118-final.out`（`PROMOTE OK`、ABI 通過、badging、簽章）；交付紀錄
  `.tmp\copy-worksheet-1.0.118-final.out`。
- 驗證：`tsc --noEmit` 僅既有 4 錯誤（`.tmp\tsc-1.0.118.log`）；改動檔 `eslint` `ESLINT_EXIT=0`
  （`.tmp\r29-lint-final2.log`）；目標測試 3 檔 **32 passed**（`.tmp\r29-targeted-final2.log`）；
  全專案 **4 failed／146 passed (150)、4 failed／624 passed (628)**＝既有 4 檔、0 回歸（`.tmp\vitest-1.0.118-full4.log`）；
  `expo export --platform web` → `Exported: dist`（1751 modules，`.tmp\web-export-1.0.118.log`）。
- 收尾修正：`tests/map-heading-stability-ui.test.ts` 第 3 個測試原本斷言立即段的
  `locationCameraModeRef.current = "heading-up";`／`setLocationCameraMode("heading-up");`，R29 把立即段改走
  `selectLocationCameraMode("heading-up", { deferRecenter: true })` 後該字面已不存在 → 誤報 1 failed；已改為
  斷言 R29 新契約，重跑全綠（測試檔不進 App bundle，故不影響已交付的 APK）。

- 需求原話：「按下開始騎乘時會嚴重卡頓…請使用隔離排查法與非同步優化，找出真正阻塞 UI 執行緒
  的步驟」＋「輸出建置的路徑與方法，加到 `.clinerules` 與 `memory-bank/` 全部文件」。
- 結論（R29）：R28 已把繁重初始化包進 `InteractionManager.runAfterInteractions`，但仍有 3 個缺口：
  ①立即段仍做多餘的全頁 State 更新（延遲區塊內重複呼叫 `setMapRideActive(true)`／
  `selectLocationCameraMode("heading-up")`／`setTouchGuardEnabled(false)` → 二次全頁重繪）；
  ②鏡頭對準與 expo-location 首次定位回傳的 `animateCamera` 在**同一幀**互搶（互相 cancel）；
  ③完全沒有可量測節點 → 無法定位瓶頸。
- R29 修正（全部在 `app/(tabs)/map.tsx`）：
  1. 立即段只保留最輕量 State 更新（`dispatch({type:"START"})`、`setMapRideActive(true)`、
     設定 `locationCameraModeRef.current`＋`setLocationCameraMode`、觸控鎖、排程鏡頭延遲）；
     背景狀態／背景定位（TaskManager＋WakeLock）／位置與天氣預取等繁重工作維持延遲執行，
     並移除延遲區塊內的重複呼叫。
  2. 新增 `RIDE_START_CAMERA_DELAY_MS = 500` 與 `scheduleRideStartCameraRecenter()`：
     按 Start 後 500ms 才 `recenterForLocationMode("heading-up")`，避開首次定位的鏡頭指令；
     `finalizeStopRide()` 與卸載 Cleanup effect 皆會清除 `rideStartCameraTimerRef`。
  3. 8 組效能探針（`console.time/timeEnd`）：`StartRide_Permission`、`StartRide_Immediate`、
     `StartRide_Deferred_Total`、`_Sync`、`_Location`、`_Weather`、`_BackgroundState`、
     `_BackgroundTracking` → 實機可由 logcat 直接看出哪段 > 100ms。
- 測試：`tests/ride-runtime-performance.test.ts` 新增 3 個 R29 守衛（該檔共 22 tests）；
  版本斷言測試同步至 1.0.118／10118（`tests/expo-go-runtime-compat.test.ts`、
  `tests/android-device-compatibility-plugin.test.ts`）；目標測試 28 passed。
- 已修正的既有落差：`tests/expo-go-runtime-compat.test.ts` 與
  `tests/android-device-compatibility-plugin.test.ts` 先前仍斷言 1.0.116，與 `app.config.ts`
  的 1.0.117 不一致（R26 漏改）→ 本輪一併對齊到 1.0.118。
- 待使用者實機驗收：安裝 1.0.118 → 按「開始騎乘」→ ①按鈕立即回應（無明顯凍結）
  ②鏡頭不與地圖定位互搶 ③logcat 可見 `StartRide_*` 各節點耗時 ④騎乘記錄／背景定位照常 ⑤結束騎乘正常。

## 本機建置路徑與方法（權威版：`.clinerules` §8；展開版：`memory-bank/build-and-release.md`）

- 產物：`android\app\build\outputs\apk\release\app-release.apk`（原位；relocate 備援
  `android\app\build-apk\outputs\apk\release\app-release.apk`）；備份 `.tmp\app-release-<ver>-arm.apk`；
  桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-<ver>-<code>-arm-release.apk`。
- 指令：`android\gradlew.bat assembleRelease --no-daemon --console=plain
  -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`，搭配 `.tmp\build-apk-<ver>-relocated.cmd` 包裝；
  4 個 `PLAY_UPLOAD_*` 簽章環境變數缺一不可；log 於 `.tmp\build-<ver>.log`（末行 `GRADLE_EXIT=0`）；
  **平時不跑** `expo prebuild`（`--clean` 會刪掉 `android\` 的 keystore 與 signingConfigs）。
- 驗證：`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a`、`aapt2 dump badging`、
  `apksigner verify --print-certs`（V2 SHA-256 固定
  `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`，`CN=BikeAssistant`）。
- 交付：`node scripts\copy-apk-to-worksheet.cjs 1.0.118 10118` → 需看到 `COPY OK`。

## 若仍卡（下一輪候選）

- **崩潰恢復快照增量化**：`JSON.stringify` 整條軌跡（O(點數)），目前僅靠
  `resolveRecoverySnapshotFlushDelayMs`（3s 起、每 750 點 +3s、上限 15s）＋備份 key 每 60s 節流。
- **P0 量測阻礙（未解）**：`app/(tabs)/map.web.tsx` 只有 47 行佔位，web 匯出覆蓋不到騎乘熱路徑
  → R29 已先以 `console.time` 探針在實機可觀測，若要影格級數據仍需 App 內效能 HUD。
- 8,492 行的 `map.tsx` 每個 GPS 取樣仍會整體重繪一次（`React.memo` 破口清單見
  `cline_docs/systemPatterns.md` 第 12 條）。

## 工作時必守的三件事（詳見 `.clinerules`）

1. §6.1 不得啟動任何模擬器／模擬器驗證；實機驗收一律交由使用者安裝 APK。
2. §6.2 不得用 PowerShell 寫檔；檔案新增／修改一律用 `editor`，指令走 `cmd /c` 或 `.tmp/*.cmd`。
3. §6.5／§8 每次 release 建置後必須 `node scripts/copy-apk-to-worksheet.cjs <version> <code>`
   複製到桌面「工作表」（腳本會先刪除該資料夾內舊版 `bike_assistant-*-arm-release.apk`），要看到 `COPY OK`；
   並把「建置的路徑與方法」同步寫入 `.clinerules` §8 與 `memory-bank/` 全部文件。
