# systemPatterns（memory-bank 鏡像）

## R111 契約（1.0.189：ETA 配速表＋團騎＋relay）

- **ETA 配速表**：純邏輯在 `lib/eta-pacing.ts`（時間一律「當日分鐘數 0–1439」；`resolveEtaStatus` 的 diffMin 正＝落後、負＝超前；滾動修正五模式**預設 suggest**——不自動改手動目標；`applyEtaCorrection` 的修正紀錄 `stopId` 記錄**實際被平移的第一個點**，鎖定點不動）；持久化 `lib/eta-pacing-store.ts`（`@bike_eta_plans`＋作用中 id）；橫幅 `components/eta-pacing-banner.tsx` 是 memo 葉節點（自行訂閱 `useRideLiveReadings()`＋自行載入作用中計畫，map.tsx 只渲染）；語音走 `speakEtaStatus`（**獨立函式**，`map-heading-stability-ui` 守衛禁止 map.tsx 出現 `speakNavigationGuidance`）；編輯頁 `app/eta-plan.tsx`（路由 `/eta-plan`，navigate.tsx 快速動作入口）。
- **團騎 relay**：伺服器在 `server/`（`relay-core.mjs` 純邏輯＋`index.mjs` node:http＋ws；**只轉發不存檔**；`GET /track/:code` 唯讀追蹤頁）；客戶端 `lib/group-ride-transport-ws.ts`（RN 內建 WebSocket，socket 工廠注入可測）＋`lib/use-group-ride-session.ts`（連線 hook）＋`lib/group-ride-session-store.ts`（工作階段持久化）；**畫面不得直接 `new WebSocket`**；未設定 relay URL 時團騎頁顯示「未連線」，**不得以假資料模擬隊友**。
- **團騎地圖 markers**：`leaflet-map.tsx` 的 `groupMembers` prop＋`setGroupMembers` 訊息（RN LatLng 慣例 → WebView 端 `[lat, lon]`，新 prop 的 effect 自行轉換）；`map.tsx` 以 `groupRidePublishRef`（render 鏡像）在 GPS 取樣時 publish（**座標取 `loc.coords.latitude/longitude`**）；markers 排除自己、離線（>60 秒）灰點。
- **團騎資料模型**：`GroupRideMember.role`（leader/mid/sweep/support，未知回 mid）與 `GroupRideMessage.kind`（text/sos）為**必填**（向後相容由 normalize 補預設）——改介面時 `tests/group-ride.test.ts` 的 helper 要同步。
- **i18n 插入**：一律 JSON.parse → 加鍵 → stringify（保留 CRLF）→ **寫回前後都驗證既有頂層鍵**（工具 `.tmp/r111-add-eta-i18n.cjs`／`r111-add-groupride-i18n.cjs` 慣例）。
- **未實作（需後端或原生模組）**：語音對講 PTT（WebRTC）、摔車偵測→全隊警報（R64 已移除，待使用者確認）、衛星通訊、俱樂部／活動發現（帳號系統）、離畫面指向箭頭；**relay 部署由使用者執行**（`server/README.md`）。

## R110 契約（1.0.188 技術債處理）

- **設定列元件位於 `components/settings-controls.tsx`**（SectionHeader／SettingsCategory／Divider／NumberRow／TextRow／ToggleRow＋`settingsControlStyles`）；`colors` 型別一律 `ThemeColorPalette`（**嚴禁 `colors: any`**——R110 修復 6 處）；settings.tsx 主樣式保留 `row`／`rowCopy`／`rowLabel`／`rowHint`（與新檔同值副本，避免 45 處呼叫端改 import）。
- **`lib/background-auto-pause.ts` 為刻意保留（非死碼）**：map.tsx 使用 `normalizeAutoPauseSpeedKmh`／`resolveAutoPauseResumeThresholdKmh`；`advanceBackgroundAutoPause` 僅存於 3 個規格對齊測試（背景任務本身已不呼叫——R92 契約）。守衛：`tests/r110-tech-debt.test.ts`。
- **根目錄不得有散落暫存檔**（`tsc_output.txt` 類）；使用者文件放 `references/`。

## §7.6 完成後優化＋技術債處理契約（使用者明示 2026-10-29）

- **每輪交付完成後必須自動執行一次優化＋技術債處理**（`.clinerules` §7.6）。
- **磁碟**：`node scripts/cleanup-build-artifacts.cjs --keep=<當輪檔案>`（`pnpm cleanup`）——intermediates＋.tmp 白名單制；前提：當輪產物已交付；`outputs` 不清。
- **技術債分級處置**：型別債（隱式 any 清零）／死碼債（App＋測試皆無引用才可刪；刻意保留者以守衛測試固化）／結構債（低耦合可抽離、高耦合記錄待辦）／依賴債；低風險當輪修復、高風險記錄待辦；每輪報告列出「技術債清單現況」。
- **程式碼／效能／範圍紀律**：詳 `.clinerules` §7.6（ESLint 0/0、死碼用 search_codebase 判定、memo 葉節點契約、不得引入行為變更）。

## R109 契約（1.0.187 優化輪）

- **推力比顯示一律走 `lib/power-to-weight.ts`**：詳情頁（`CoreActivitySummaryGrid` 的 `riderWeightKg` prop，優先 `calculationProfile.riderWeightKg`）、訓練分析 W/kg 欄、目標頁 FTP 推力比卡——不得自行寫除法。
- **FTP W/kg 不加入 `ride-goals` 的期間累積模型**（當前靜態值 ≠ 期間累積）；目標頁以年度統計卡呈現。
- **ClimbProModal 契約**：`shouldAutoShowClimbModal`（`lib/climb-pro.ts`，`CLIMB_MODAL_TRIGGER_M = 400`）——同一座山（以起點距離識別）只自動彈出一次；越過起點自動關閉；元件為 memo 葉節點、重用 ClimbProBanner 同節奏的剖面累積。
- **背景追蹤維護效果位於 `lib/use-background-tracking-maintenance.ts`**（精度切換／90 秒自我修復／電量降級）；`map.tsx` 只保留 Hook 接線與「回到前景」補啟動；相關守衛測試（self-heal／continuity／consent-gate）斷言讀新檔。
- **GPS 處理器維持不抽離**（20+ ref/state，風險／效益比極差——既有契約不變）。

## R108 契約（1.0.186 推力比 W/kg）

- **推力比計算一律走 `lib/power-to-weight.ts` 純函式**（體重夾 20–250 kg、功率 0–3000 W、無效回 `null`）；UI 不得自行寫除法。守衛：`tests/power-to-weight.test.ts`。
- **能力等級量表（FTP W/kg）**：未訓練 <2／初學 2–3／中階 3–4／進階 4–5／精英 5–6／職業級 ≥6；i18n `settingsDetail.ftpWkg`＋`levelUntrained`～`levelPro`（13 語系）。
- **新增儀表板欄位必須同步五處**：`navigation-dashboard-defaults.ts`（型別＋排序）、`settings-context`（NormalModeFields／SimplifiedModeFields＋預設值）、`ride-dashboard-panel` 的 `DashMetric` switch case、設定頁 `FIELD_LABELS`／`SIMP_FIELD_LABELS`、`simplified-nav-overlay` 的 `DEFAULT_FIELDS`——漏任何一處＝空白格或 tsc 錯。
- **兩個同名 hook 不可混用**：`@/lib/ride-context` 的 `useRideLiveReadings()` 欄位是 `currentPower`／`currentSpeed`／`currentAltitude`；`@/components/ride-live-readings` 才是 `power`／`speed`／`altitude`。
- **物件字面量賦值給含聯集型別欄位的介面必須加上下文型別**（`const next: AppSettings = {...}`），否則字面量拓寬為 string（TS2345）。
- **`CLIMB_SENSITIVITY_THRESHOLDS`＝all 8／medium 16／high 32**（與 `CLIMB_CATEGORY_SCORES` 同為 km×% 尺度；1500/3500/8000 是錯的）。
- **`gradle.properties` heap＝4096m**（AAB bundletool 在 2048m OOM）；建置中斷後 free／subscription APK 可能殘留舊版，交付前必須 badging 驗證三變體版號。

## R107 契約（1.0.185／10185 正式 AdMob ID）

- **正式 AdMob ID 三處同步**：`lib\app-variant.ts`（App ID＋四單元 ID）＝`plugins\with-android-app-variants.cjs`（`ADMOB_APPLICATION_ID`）＝`android\app\src\main\AndroidManifest.xml`（APPLICATION_ID meta-data）——任一處改 ID 都必須三處一起改。
- **發佈商 ID**：`ca-app-pub-8921484876808342`（App ID `~1723510666`；橫幅 `/9246952471`、插頁 `/4915368956`、獎勵 `/8032486885`、原生 `/1280657530`）。
- **守衛**：`ads-placement` 的 R107 test——三處必須含正式 ID 且**不得殘留** Google 測試 ID（`ca-app-pub-3940256099942544`）；交付驗證以 `aapt2 dump xmltree` 檢查 APK manifest（`ADMOB_APP_ID=PROD OK`）。
- **投放**：新 AdMob 單元需數小時～數天才開始投放；絕不可自己點擊廣告。

## R106 契約（1.0.184／10184 四種廣告格式）

- **四種廣告只有 free 變體請求／顯示**：橫幅（分頁頂部）／插頁（**騎乘結束結算視窗關閉後**，`lib\interstitial-ad.ts`，15 分冷卻，絕不在騎乘中）／獎勵影片（設定頁 opt-in「看影片→1 小時無廣告」）／原生（歷史頁第三筆記錄前，含「廣告」標示）。
- **無廣告獎勵**：`lib\ad-free-store.ts`——`EARNED_REWARD` 才授予；1 小時內隱藏全部廣告（疊加）；橫幅／插頁經 `subscribeAdFree` 即時反應。
- **廣告 ID 一律在 `lib\app-variant.ts`**（四個單元 ID＋App ID）；元件不得硬編 `ca-app-pub-`。
- **web stub ×4**：`ad-banner.web.tsx`／`native-ad-card.web.tsx`／`rewarded-ad-card.web.tsx`／`lib\interstitial-ad.web.ts`——web bundle 不得引用廣告 SDK。
- **原生廣告非 free 變體傳 `adUnitId: null`**（v17 契約：hook idle、零請求）。
- 守衛：`ads-placement`（插入位置／冷卻／獎勵揭露／13 語系 ads 鍵）／`ad-free-store`（純函式）／`app-variant-gating`。

## R105 契約（1.0.183／10183 三種付費模式變體）

- **三變體**：`paid`（一次付費版＝原 standard，基底套件 `com.jason123453021.bikeassistant`，無廣告）／`free`（免費版＝原 ad，`.free` 後綴，**有廣告**）／`subscription`（訂閱版，`.subscription` 後綴，無廣告）；flavors 在 `android\app\build.gradle`；`app_name` 由 flavor resValue 提供；原生設定由 `plugins\with-android-app-variants.cjs` 注入（prebuild 安全）。
- **變體判定**：`lib\app-variant.ts` 的 `resolveAppVariant`（`.free`／`.subscription` 後綴；未知一律 paid）；**只有 free 可初始化 AdMob／渲染 BannerAd**（`resolveIsFreeVariant`）；web 用 `ad-banner.web.tsx` stub。守衛：`app-variant-gating`／`with-android-app-variants-plugin`。
- **一起修一起打包**：一份程式碼 → 六任務一次建置（`assemblePaidRelease assembleFreeRelease assembleSubscriptionRelease bundlePaidRelease bundleFreeRelease bundleSubscriptionRelease`）→ 三 APK＋三 AAB 都驗證 → 都交付（APK COPY OK ×3／ZIP OK ×3／AAB COPY OK ×3）；凍結複核六任務全 UP-TO-DATE。
- **⚠️ AAB 輸出路徑**：`outputs\bundle\<variant><BuildType>\`（如 `paidRelease`）——與 APK 的 `apk\<variant>\release\` 不同；交付腳本 `copy-aab-to-worksheet.cjs` 已按此實作。
- **帳務未整合**：paid 與 subscription 功能目前完全相同；Google Play Billing 需要時另立專輪。

## R104 契約（1.0.182／10182 雙變體——已被 R105 取代）

- **雙變體**：`standard`（`com.jason123453021.bikeassistant`）與 `ad`（`...bikeassistant.ad`）；flavors 在 `android\app\build.gradle`；`app_name` 由 flavor resValue 提供（strings.xml 不得定義）；原生設定由 `plugins\with-android-app-variants.cjs` 注入（prebuild 安全）。
- **廣告閘門**：只有 ad 變體（`resolveIsAdVariant`＝applicationId `.ad` 後綴）可初始化 AdMob／渲染 BannerAd；standard 與 web 渲染 null；廣告 ID 一律在 `lib\ad-config.ts`；web 用 `ad-banner.web.tsx` stub。守衛：`ad-variant-gating`／`with-android-app-variants-plugin`。
- **一起修一起打包**：一份程式碼 → `assembleStandardRelease assembleAdRelease` → 兩個 APK 都驗證（badging／apksigner／ABI／pika）→ 兩個都交付（COPY OK ×2／ZIP OK ×2）；凍結複核兩變體任務全 UP-TO-DATE。
- **環境**：pnpm 12 重裝後必須 `pnpm install --config.node-linker=hoisted`＋重跑 expo-location 補丁＋清 Gradle 快取（`android\build`／`android\.gradle`／`android\app\build`）。

## R103 契約（1.0.181／10181）

- **Play versionCode 一經上傳嘗試即被永久占用**（10179、10180 連續兩次實證）：上傳被拒後，下一次交付必須先 bump versionCode 再建置；若再發生，先至 Play Console 版本庫查已被占用的最高代碼。版號同步五處（`app.config.ts` version／versionCode／runtimeVersion、`package.json`、`build.gradle`）＋兩個版號測試。
- **Play 上傳一律使用本機建置 AAB**（`release.keystore`，SHA1 `1C:8E:BA:...`）；AAB 版號落地證據＝`BuildConfig.java` 的 `VERSION_CODE`／`VERSION_NAME`。

## R95 契約（1.0.178）

- **前景自動暫停僅前台生效**：暫停／恢復以 `isAppForegroundRef` 閘門；看門狗經 `shouldRunMissingSampleWatchdog`（內建前景閘門）。背景期間前景 GPS 樣本不得觸發。
- **背景任務永遠不自動暫停**：`statisticsIntervalSec = rawStatisticsIntervalSec`；不得呼叫 `advanceBackgroundAutoPause`。
- **背景→前景接軌**：automatic 暫停＋背景有移動 → 先 RESUME（手動暫停不得自動恢復）。
- **自動恢復的樣本進統計**：閘門 `status !== "active" && !resumedFromAutomaticPause`。
- **idle_monitor 不還原**：不得引用 `IDLE_MONITOR_*`／`idleAutoPauseSeconds`；`idleAutoPauseEnabled` 是前景自動暫停總開關。
- **還原舊碼方法**：git 只到 R69（2de2344）；先 `git show 2de2344:<file>` 確認舊區塊形狀再逐塊比對。

## R94 契約（1.0.177）

- **空氣密度必須帶實際氣壓**：`calcAirDensity(tempC, humidityPct, pressurePa)`——前景／背景任務／導航頁都傳 Open-Meteo `surface_pressure`；不傳＝101325（向後相容）。守衛：`power-environment-hardening`／`air-density-consistency`。
- **體感溫度只影響功率指導**：`resolveHeatStressPowerFactor`（30–40°C → 0.9）下修建議功率的配速基準與體力上限；虛擬功率物理模型用實際溫度＋濕度＋氣壓，不得用體感溫度。
- **順逆風／坡度每 GPS 樣本即時帶入 `calculatePower`**（前景與背景兩條路徑），不得回歸。

## R93 契約（1.0.176）

- **風向顯示只有順風／逆風**：`getRelativeWindInfo` label 只有「逆風 X km/h」（`headwindKmh >= 0`）與「順風 X km/h」（`< 0`）；不得再定義 `getCompassLabel`／`COMPASS_LABELS`／`windIntensityI18nKey`；`weather-strip` 不得引用風強 i18n；`navigate` 不得引用 `getCompassLabel`（無路線 fallback 顯示風速）。守衛：`weather-wind-label`／`weather-refresh-policy`／`air-density-consistency` 三測試檔。
- **`dashboard.wind*` i18n 鍵保留**：語系檔全量 import，鍵在 bundle 內屬預期；移除證據＝`左側風`／`右側風` ABSENT＋原始碼守衛。

## R92 契約（1.0.175）

- **騎乘計時不得因靜止自動暫停**：前景與背景的自動暫停狀態機已全數移除——`map.tsx` 不得出現 `PAUSE` with `source: "automatic"`／`shouldRunMissingSampleWatchdog`／`resumedFromAutomaticPause`／`AUTO_PAUSE_RESUME_THRESHOLD`／`autoPauseEnabledForSport`；`background-location.ts` 不得呼叫 `advanceBackgroundAutoPause`。暫停一律由使用者手動操作（守衛：9 個測試檔的 R92 斷言）。
- **背景任務時間永遠累積**：`statisticsIntervalSec = rawStatisticsIntervalSec`；`hasReliableMovement` 漂移閘門保留（`isStationary` 過濾）。
- **lib 純函式保留**：`advanceBackgroundAutoPause` 等連同單元測試保留（未被 App 呼叫）——bundle 內出現其字串屬預期，移除證據是原始碼守衛測試。
- **設定不得殘留**：`idleAutoPauseEnabled`／`idleAutoPauseSeconds` 已移除。

## R91 契約（1.0.174）

- **釘選的「路線建立」只負責跳轉**：`map.tsx` 的 `handleOpenRouteBuilder` 一律 `router.push("/navigate")`——不得在地圖頁重建路線建立 UI（`RouteBuilderModal` 已刪除，備份 `.tmp/r91-removed-route-builder-modal/`）。
- **路線建立的主要功能在 `/route-builder` 頁**：入口在 `navigate.tsx` 快速動作區（與匯入 GPX 並排）；功能頁必須具備途經點管理／地址搜尋／建立／儲存／導航，且包 `KeyboardAvoidingView`＋`keyboardShouldPersistTaps="handled"`（守衛：`tests/r87-pin-route-builder-navigation.test.ts` 的 R91 區塊）。
- **`leaflet-map` 不得殘留 routeWaypoints**：`routeWaypoints` prop／`setRouteWaypoints` 訊息／`route-waypoint-marker` 已隨 modal 移除。

## R90 契約（1.0.173）

- **含 TextInput 的底部抽屜 Modal 必須包 `KeyboardAvoidingView`（`behavior="padding"`，包在 `<Modal>` 內、backdrop 之外）**：Android 15/16（targetSdk 36 邊緣到邊）下 RN 透明 Modal 的 Dialog 視窗不會因鍵盤自動調整——沒有它輸入法會蓋住整個抽屜（守衛：`tests/r90-keyboard-modal-resilience.test.ts`）。
- **抽屜內 ScrollView 必須 `keyboardShouldPersistTaps="handled"`**：鍵盤開啟時按鈕第一下直接生效。

## R89 契約（1.0.172）

- **偏離重新規劃一律先詢問**：`OFF_ROUTE_REROUTE_TRIGGER_MS = 30_000`＋`OFF_ROUTE_REROUTE_DISPLACEMENT_M = 80`；每次偏離只問一次（`reroutePromptShownRef`）；確認後 `handleRerouteFromOffRoute` → `startPinnedNavigationRoute(..., { replaceExisting: true })` 直接替換導航圖層；回到路線／新騎乘／新路線都必須重置偏離與抵達 refs（守衛：`tests/r89-navigation-enhancements.test.ts`）。
- **GPS 回呼不得直接閉包晚期 callback**：`handleRerouteFromOffRouteRef`／`finalizeStopRideRef`／`checkRainProximityRef` render 鏡像（watch effect 與 `updateWeather` 的依賴都不含這些 callback）。
- **即時分段只負責顯示**：`live-segment-banner.tsx` 必須 memo 葉節點＋`useRideLiveReadings()`＋無 setInterval＋`pointerEvents: "none"`；正式成績仍由結算 `buildRideSegmentAchievements` 寫入。
- **DEM 海拔修正失敗必須退回 GPS**：`elevation-correction.ts` 失敗回 null；`saveRecord` 以 `record.elevationSource = "dem"` 標記；不得讓儲存騎乘失敗。
- **跑步訓練負荷走 rTSS**：running 紀錄以 `calculateRunningTSS` 覆寫 tss／IF；閾值配速經 `RideCalculationProfile.thresholdPaceSecPerKm` 傳入；非法輸入（含 NaN）回 0。
- **自訂課表儲存前必經 `normalizeStructuredWorkouts`**；跑步不開放 %FTP 目標。
- **降雨／抵達語音走獨立函式**（`speakRainAlert`／`speakArrivalAlert`；`map.tsx` 不得出現 `speakNavigationGuidance`）；降雨 ≤45 分＋15 分冷卻；抵達連續 3 筆在 30m 內。
- **課表時間軸位移**：`ActiveWorkoutSession.offsetSec`（跳過＝+remaining、延長＝−300、下限 −24h）；進度與語音以 `live.elapsed + offsetSec` 計算。
- **i18n audit 允許符號清單有限**：`↑`／`↓` 會被擋——排序按鈕走 `workouts.moveUp`／`moveDown`。

## R88 契約（1.0.171）

- **歷史軌跡熟悉度（需求 13「車友熱門度」的本機等效）**：`lib/route-familiarity.ts` 的 `buildFamiliarCells`（最近 20 筆、~27m 網格 `FAMILIARITY_CELL_SCALE = 3_700`、每 4 點抽 1）＋`routeFamiliarityRatio`；`route-service.ts` 的 `selectBikeRouteCandidate` 以可選 `familiarCells` 參數比較熟悉度——**只在「兩候選都在繞路門檻內且 `durationRatio >= 1`」時**，一般道路熟悉度差距 ≥`FAMILIARITY_SWITCH_RATIO`（0.15）才改選之。**熟悉度不得覆蓋時間效益**（自行車道更快時不介入，R87 語意優先）；門檻外行為完全不變；不傳 cells 時與舊版完全一致（守衛：`tests/route-familiarity.test.ts`）。
- **`[...state.route, point]` 的每取樣複製不可改為 mutable**：這是 React reducer 不可變性的本質（新陣列參考觸發重繪），R23（軌跡分塊）與 R41（B2 葉節點）依賴此契約——O(n) 淺複製為微秒級，改 push 屬高風險低收益。
- **結構抽離待辦**：`map.tsx`（6,877 行）GPS 處理器、`settings.tsx`（4,085 行）表單、`background-location.ts`（2,191 行）統計累積——每項需專輪＋完整回歸（R70 教訓）。

## R87 契約（1.0.170）

- **路線建立掛勾在釘選流程**：入口在 `PinAddressOverlay` 的 `onOpenRouteBuilder` 按鈕（不在 `navigate.tsx`）；`components/route-builder-modal.tsx` 是**底部抽屜**（transparent Modal，上半部仍顯示地圖）——途經點以 `leaflet-map` 的 `routeWaypoints` prop（`setRouteWaypoints` 訊息）顯示為**編號黃點 marker**；建立路線結果**重用** `pinRouteInfo`（軌跡）＋`pinnedLocation`（終點黃點），導航重用 `handlePinStartNavigation`——不得另建平行的顯示機制（守衛：`tests/r87-pin-route-builder-navigation.test.ts`）。
- **路徑規劃的 Strava 對標**：`CYCLEWAY_MAX_DETOUR_RATIO = 1.15`；`isMaterialDetour` ＝「距離比 >1.15 **且 durationRatio ≥ 1**」——**繞路必須有時間效益**，更快就值得繞（內湖→新莊案例：繞 16% 快 28% → 維持自行車道）。改動門檻必須同步 `shouldProbeRoadSignals` 與 `tests/route-service.test.ts`／`tests/route-cycleway-signals.test.ts`。
- **導航語音一律走獨立函式**：`speakTurnAlert`（岔路）／`speakOffRouteAlert`（偏離）——`map.tsx` 不得出現 `speakNavigationGuidance`（R45 契約不變）；轉彎偵測重用 `cog-navigation` 的 `findNextRouteTurn`／`shouldWakeForUpcomingTurn`／`TURN_SPEAK_DISTANCE_M`。
- **轉彎喚醒放大**：≤100m `wakeUp()`＋鏡頭 zoom 18（`turnZoomBoostActiveRef` 防重複）；過彎（前方 250m 無岔路）恢復 `DEFAULT_FOLLOW_ZOOM`；語音 ≤50m 且 `lastSpokenTurnIndexRef` per-turn 去重。
- **偏離提醒**：`offRouteAlertSuppressedRef`（「本次騎乘暫停」僅對該次騎乘有效，`startRideInternal` 同步段重置）＋`OFF_ROUTE_ALERT_COOLDOWN_MS = 30_000` 冷卻；i18n 鍵 `nav.*`（13 語系）。

## R86 契約（1.0.169）

- **釘選目的地黃點與預覽軌跡走獨立 props**：`components/leaflet-map.tsx` 的 `pinnedDestination`（黃點 `#FFD60A`，與釘選模式中心圖釘同款）與 `pinRoutePolyline`（紅 `#FF3B30` weight 5）——**不得重用 `centerPinLocation`**（那是「地圖中心跟隨」的圖釘，drag 時回報 `mapCenterChanged`，語意不同）。`map.tsx` 以 `pinnedDestination={showPinCard ? pinnedLocation : null}` 綁定生命週期；導航正式開始必須清 `pinRouteInfo` 讓位給正式導航圖層（守衛：`tests/pin-navigation-preview.test.ts`）。
- **釘選地址搜尋流程不得出現 `Alert.alert`**：提示一律走 `setPinAddressNotice`（顯示於上方的 `PinAddressOverlay` 內，`accessibilityLiveRegion`）；`PinAddressOverlay` 固定 `top: insetsTop + 10`。
- **LeafletMap 的 `LatLng` 型別是 `{latitude, longitude}`**（RN 慣例），WebView 端需要 `[lat, lon]` 陣列——新增 polyline 類 prop 的 effect 必須自行轉換（`toLeafletSegments` 只給 gpxPolyline 用）。
- **WebView 訊息字串常數（如 `setPinnedDestination`）可作為交付落地標記**（utf8、不被壓縮）——優於元件名／樣式名（R52 教訓的例外解法）。

## R85 契約（1.0.168）

- **移動時間的 Strava 對標語意：區間是否計時由「位移速度」判定，不由取樣間隔長短判定**。`lib/activity-statistics.ts` 的 `resolveMovingGapIntervalSec` 處理長區間（>30 秒）：位移 ≥25 m 且均速 2–110 km/h → 計入（cap 1800 s）；靜止漂移／低速逗留／速度暴衝一律不計。前景 `map.tsx`、背景 `background-location.ts`、`ride-session-recovery.ts` 三個時間累積器都必須走這條判定（守衛：`tests/strava-moving-time-alignment.test.ts`）。
- **「時間帳」與「里程帳」必須由同一條資料鏈累積**：任何「以取樣間隔長短決定是否丟棄時間」的閘門，都會在 OS 節流（鎖屏／Doze）下把時間餓死而里程照算 → 結算均速／平均功率暴衝（R85 實害：7 小時騎乘移動時間只剩 55 秒、均速 7823.7 km/h、平均功率 26,672W）。
- **顯示端不得以移動時間當功率分母**：`lib/ride-detail-helpers.ts` 的 `buildStoredActivityStatistics` 功率取樣時間以「機械功 ÷ 紀錄平均功率」反推（恆等保證顯示＝`record.avgPower`）；機械功（`totalWorkKj`）與移動時間可能來自不同覆蓋。
- **normalizer 的塌縮修復**：`declaredMovingTimeCollapsed`（`routeMovingTime >= declaredMovingTime × 2` 且軌跡覆蓋合理 → 採用軌跡重建）——歷史爛紀錄在載入時自動修復顯示；`averageSpeedKmh` 一律夾 `MAX_ROUTE_SPEED_KMH`（120）。

## R84 契約（1.0.167）

- **ClimbPro 爬坡橫幅浮動在「地圖上方」**（`components\\climb-pro-banner.tsx`，自帶 absolute 樣式：`left: 16`、`right: 76`、`zIndex: 36`）：`React.memo` 葉節點、自行訂閱 `useRideLiveReadings()`、不得自帶 `setInterval`；偵測必須重用 `lib\\climb-pro.ts` 純函式與 `RideInsightPanel` 的取樣常數（20 m／200 m／3000 點），**不得重複實作偵測演算法**。`map.tsx` 在課表浮動卡片之後渲染；課表作用中時 `topOffset = insets.top + 8 + 96` 讓位。i18n 鍵：`insight.climbRemainingAscent`（守衛：`tests\\climb-pro-banner.test.ts`）。
- **插入式 i18n 腳本的硬性規則**：以 regex 在既有鍵後插入新鍵時，**寫回前必須驗證既有鍵仍在**（R84 首版把 `climbRemaining` 誤刪，靠 `tests\\ride-insight-i18n.test.ts` 守衛抓到）。

## R83 契約（1.0.166）

- **即時體力（W′bal 顯示）已移除**：`lib\stamina-model.ts` 已刪除；`sustainablePowerForDurationW`／`estimateWPrimeJ` 位於 `lib\power-guide.ts`（功率指導與路線功率規劃的數學基礎，語意與原實作一致）。`ride-insight-panel.tsx` 只剩功率指導／路線功率／ClimbPro；`staminaEnabled` 設定已移除；i18n 不得殘留 `insight.staminaLabel`/`staminaRemaining`（守衛：`tests\ride-insight-i18n.test.ts`、`tests\power-guide.test.ts`）。

## R82 契約（1.0.165）

- **補水補給計畫的每個輸入組裝點都必須帶齊所有因素**：`SupplyPlanInput` 的 `gradePct`（補水負荷坡度權重 0.12 與單次建議量都讀它）、`environmentLoad`、`sweatRatePerHour`、`intensityFactor`（瓦數/FTP，已含風向與坡度）、溫濕度與天氣代碼。前景 GPS 樣本的 `supplyPlanInput`（`app\(tabs)\map.tsx`，同時是 `lastSupplyPlanInputRef` 快照來源）**必須帶 `gradePct: grade`**；背景任務每樣本的 `createSupplyPlan` 已完整。環境熱負荷必須存入 `RideState.currentEnvironmentLoad`（`SWEAT_UPDATE` 帶 `environmentLoad`，夾制 [0,1]），fallback 與確認補水過渡計畫不得硬編 0（守衛：`tests\supply-factor-wiring.test.ts`）。

## R81 契約（1.0.164）

- **跟隨鏡頭命令不得帶 zoom**：`app\(tabs)\map.tsx` 的 GPS 跟隨置中（每個通過節流的取樣）只下 `center`——使用者以手勢縮放後，跟隨必須保持其縮放（Leaflet 端 `msg.zoom || map.getZoom()`）。**唯一允許重設縮放的入口是指北／車頭朝前按鈕**：`cycleLocationCameraMode` → `selectLocationCameraMode(..., { resetZoom: true })` → `recenterForLocationMode(mode, { resetZoom: true })` → `zoom: DEFAULT_FOLLOW_ZOOM`（17）。自動回置（`scheduleAutoRecenter`）、騎乘開始對準（`scheduleRideStartCameraRecenter`）與導航開始都不得重設縮放（守衛：`tests\map-zoom-preservation.test.ts`）。

## R80 契約（1.0.163）

- **儀表板顯示精度：速度 2 位小數、距離 3 位小數（1 m 解析度）、目前坡度 2 位小數、功率 1 位小數、總爬升 1 位小數**；`ride-dashboard-panel`、`buildSportDashboardMetrics`（`lib/sport-metrics.ts`）與 `simplified-nav-overlay` 三處必須同步，不得各自為政（守衛：`tests\dashboard-precision.test.ts`）。
- **顯示端加小數前必須先確認上游沒有預先捨入**：`map.tsx` 的坡度必須保留 2 位小數（`Math.round(smoothed * 100) / 100`）、功率必須保留 1 位小數（`Math.round(avg * 10) / 10`）——上游捨入會讓顯示小數變成假精度，且功率計算（`gradePct`）與 GAP 配速也會損失精度。

## R79 契約（1.0.162）

- **背景期間的軌跡紀錄由背景任務擁有，前景 GPS 回呼不得寫入**：鎖屏／切換 App 時前景 `watchPositionAsync` 會被 Android 節流成稀疏交付（數分鐘一筆）；若前景 handler 照常寫入，每筆間隔 ≥75 秒會被品質閘門強制 `segmentStart`＝孤立點斷點，且回前景補抓時密集背景點會因 stale-timestamp 去重被整批丟棄。`app\(tabs)\map.tsx` 的前景 GPS 回呼必須以 `foregroundTrailHoldRef` 閘門（騎乘中＋已同意背景追蹤＋（App 在背景或補抓未完成）→ 只更新看門狗基準、不寫入軌跡）；閘門在 AppState 進背景設 true、`drainBackgroundTrackPoints` 的 `finally` 清除、開始／結束騎乘重置。未同意背景追蹤時不得擋（前景 watch 是唯一紀錄來源）（守衛：`tests\foreground-trail-background-gate.test.ts`）。

## R78 契約（1.0.161）

- **軌跡起點必須經「下一個樣本確認」**：冷啟動 GPS 的第一個定位常是「精度合格（≤30m）但位置錯誤」的跳點；直接採用會讓軌跡開頭出現穿越建物／河川的直線（切西瓜）。`app\(tabs)\map.tsx` 的 GPS 回呼在 `lastAcceptedTrackPointRef.current === null` 時必須走 `lib\track-point-quality.ts` 的 `evaluateTrackPointWithStartConfirmation`（`TRACK_START_CONFIRM_RADIUS_M = 60`：首個可信樣本暫存為候選、下一樣本在半徑內才確認、跳點取代候選、duplicate 視為確認、時間戳回退暫不確認）；`pendingStartTrackPointRef` 的重置必須在 `startRideInternal` 同步段與 `finalizeStopRide`（守衛：`tests\track-point-quality.test.ts`、`tests\ride-start-location-readiness.test.ts`）。
- **相對風向分類必須與 `getHeadwindMs` 同物理語意**：Open-Meteo 的 `wind_direction` 是風的「來向」；angleDiff=0（風從正前方來）＝逆風（`headwindKmh` 為正）、180°＝順風、90°＝右側風、270°＝左側風。`getRelativeWindInfo` 的 label／icon 不得與此相反（R77 修正的既有錯誤：整個分類曾轉 180°）。未騎乘時相對風向以「導航路線起點行進方向」（`routeLookaheadHeading(points, 0)`）為基準；沒有路線退回 `getAbsoluteWindLabel`（守衛：`tests\weather-wind-label.test.ts`、`tests\weather-refresh-policy.test.ts`、`tests\air-density-consistency.test.ts`）。

## R76 契約（1.0.159）

- **前景 GPS watch 不得因騎乘開始／結束／導航狀態變更而拆除重建**：`app\(tabs)\map.tsx` 的 `Location.watchPositionAsync` effect 依賴陣列只含「取樣選項」相關值（`rideLocationTrackingMode`／`settings`／`followUser`／`applyBearingForLocationMode`）；`mapRideActive`／`isNavigating`／`gpxRoute` 一律以 `mapRideActiveRef`／`isNavigatingRef`／`gpxRouteRef` 在回呼內讀取（render 鏡像＋開始／結束呼叫端同步寫入）。拆除重建會讓新 watch 首筆回呼前完全沒有紀錄（暖 GPS 3–10 秒）＝「開始後空窗期」（守衛：`tests\ride-start-location-readiness.test.ts`）。
- **騎乘開始的錨點重置必須在同步段**：`lastLocationRef`／`lastAcceptedTrackPointRef`／`lastBgSyncTsRef` 的重置在 `dispatch({ type: "START" })` 之前完成；延遲初始化不得再重置（watch 沿用後第一筆樣本可能早於延遲區塊抵達，晚到的重置會覆寫已開始的錨點）。
- **`finalizeStopRide` 不拆前景 watch**：結束騎乘後地圖仍需要目前位置；watch 生命週期統一由 GPS 訂閱 effect 管理（僅取樣選項變更時重建）。
- **教訓**：「開始流程會翻轉的 state」放進副作用 effect 的依賴陣列前，必須先確認該副作用是否真的需要因它重建 —— 若只是回呼邏輯分支，改用 ref 讀取即可，否則每次翻轉都是一次資源拆除重建（定位空窗）。

## R75 契約（1.0.158）

- **亮度恢復必須把控制權交還系統**：`exitPowerSavingMode()` 在 Android 撤銷 activity 亮度覆寫（`BRIGHTNESS_OVERRIDE_NONE`），讓系統亮度滑桿與自動亮度重新生效；fallback `setBrightnessAsync(restoreTarget)` 只是「先讓畫面亮回來」，之後仍要再嘗試一次交還系統。
- **expo-brightness v57 的正確 API 名是 `restoreSystemBrightnessAsync`**（`useSystemBrightnessAsync` 已改名不存在）；`createDefaultBrightnessAdapter()` 必須映射 `brightness.restoreSystemBrightnessAsync ?? brightness.useSystemBrightnessAsync`（守衛：`tests\power-saving-brightness-restore.test.ts`）。
- **教訓：動態 `require` 第三方套件不得假設 API 名稱跨版本穩定** —— 映射到不存在的函式會拿到 `undefined`，呼叫即拋 TypeError 並靜默落入 fallback，讓「看似有做」的路徑從未執行；升級套件後必須核對 `node_modules\<套件>\build\*.d.ts` 的實際匯出。

## R74 契約（1.0.157）

- **背景任務的省電監測取樣不得比前景更疏**：`lib\background-location.ts` 的 `IDLE_MONITOR_CONFIG.timeInterval` 必須 ≤ 前景 `IDLE_MONITOR_SAMPLE_INTERVAL_MS`（15 秒）。根因：背景無法 stop/start 前景服務（R40），恢復移動後取樣率無法提升；取樣過疏（原 60 秒）會讓背景軌跡點間距達數百公尺，且間距 < `TRACK_RESUME_GAP_MS`（75 秒）時品質閘門不分段 → 直線連接＝「切西瓜」（守衛：`tests\background-tracking-continuity.test.ts`）。
- **背景任務回到前景前必須 flush 軌跡快取**：`appendBackgroundTrackBatch` 以 5 秒週期合併寫入 AsyncStorage；任務在 `executionInfo.appState === "active"` 提前 return 前必須 `await flushBackgroundTrackCache()`（dirty 旗標 `backgroundTrackCacheDirty` 追蹤），否則記憶體快取尾端（≤5–10 秒）的點永遠遺失 —— 前景補抓（`BACKGROUND_TRAIL_CATCH_UP_DELAYS_MS`）只讀 AsyncStorage。
- **APK 壓縮交付（§6.6）**：每次 §6.5 `COPY OK` 後必須執行 `node scripts\compress-apk-for-line-keep.cjs <versionName> <versionCode>`（Windows 內建 `tar.exe -a -cf` 產 zip；嚴禁 PowerShell `Compress-Archive`），輸出 `bike_assistant-<version>-<code>-release.zip` 到「工作表」，先清舊 zip，驗證 `ZIP OK`。**LINE Keep 無公開 API，上傳由使用者手動完成**。
- **bundle 中文標記檢查必須用純 Node 腳本**：`.cmd` 批次檔以系統代碼頁解析中文會亂碼，導致 `MISSING` 誤判（本輪 `.tmp\r74-bundle-check.cmd` 踩到）；一律寫成 `.cjs` 直接 `readFileSync`。

## R69 契約（1.0.153）

- **跑步（配速）語音專用文字**：**TTS 對 `"5:38"` 會唸成「五點三八」**，因此語音**不可**直接用 `formatPaceSecPerKm`。
- 必須用 `splitPaceSecPerKm(secPerKm)` → `{ minutes, seconds } | null`，再以 i18n 組「5 分 38 秒」。
- `workouts.voicePaceValue`（`{{minutes}} 分 {{seconds}} 秒`）＋ `workouts.voicePaceTarget`（`每公里 {{min}} 到 {{max}}`）。
- 配速目標的偏離提示用 `workouts.voicePaceSpeedUp`／`voicePaceSlowDown`；功率目標仍用 `workouts.cueSpeedUp`／`cueSlowDown`。
- **畫面顯示仍用 `formatPaceSecPerKm`**（視覺上「5:38」很清楚），只有語音走 `splitPaceSecPerKm`。

## R68 契約（1.0.152）

- **課表語音指南純邏輯在 `lib\workout-voice-guide.ts`**；畫面只負責把事件轉成語音。
- **五種事件**：`start`（一次）／`step`（每步驟一次）／`countdown`（剩 `WORKOUT_COUNTDOWN_SEC` = 10 秒，每步驟一次）／`cue`（偏離持續 `WORKOUT_CUE_MIN_DURATION_SEC` = 20 秒，同方向冷卻 `WORKOUT_CUE_COOLDOWN_SEC` = 60 秒）／`complete`（一次）。
- **`resolveWorkoutVoiceEvents(input)` 是純函式**：回傳 `{ events, state }`，**不修改傳入的 `state`**。
- **配速提示**：`speedKmhToPaceSecPerKm`（< 1 km/h 回 `null`）＋ `resolveWorkoutPaceCue`；容差 15 秒/公里；**配速數值越大越慢**。
- **提示優先序**：功率優先，其次配速。
- **語音一律走 `speakWorkoutStep`**（不可用 `speakNavigationGuidance`）。
- **`ttsEnabled` false 時仍推進狀態**（避免開啟語音後補播舊事件）。

## R67 契約（1.0.151）

- **三種目標類型**（`WorkoutTargetType`）：
  | 類型 | `targetValue` 語意 | 範圍 | 容差 | 需要設定 |
  | --- | --- | --- | --- | --- |
  | `power` | %FTP | 0.4–1.5 | ±5% | FTP |
  | `rpe` | 自覺強度 | 1–10 | 0 | 無 |
  | `pace` | **閾值配速倍數** | 0.85–1.4 | ±3% | 閾值配速 |
- **配速倍數方向**：1.0 = 閾值配速；**1.25 = 比閾值慢 25%**（輕鬆跑）；**0.92 = 比閾值快 8%**（間歇）。數字越大越慢。
- `resolveWorkoutTargetPaceSecPerKm(step, thresholdPaceSecPerKm)` → `{ min, max }`（秒/公里；`min` 較快、`max` 較慢）；非配速目標或閾值非法回 `null`。
- `formatPaceSecPerKm(secPerKm)` → `"5:30"`；非法值回 `"--:--"`。
- `normalizeThresholdPaceSecPerKm` 夾在 150（2:30）–600（10:00）；預設 300（5:00）。
- **設定欄位**：`settings.thresholdPaceSecPerKm`；設定頁以「**分/公里**」輸入（`openEdit` 的 `thresholdPaceSecPerKm` 分支會 `× 60` 換算為秒並夾制）。
- **配速／RPE 目標沒有即時提示**（`targetPowerW` 為 `null` → `unknown` → 顯示「依體感調整」）。

## R66 契約（1.0.150）

- **課表分自行車與跑步兩組**（`lib\workout-builder.ts`）：
  - `StructuredWorkout.sport: WorkoutSport`（`"cycling" | "running"`）；`normalizeWorkoutSport` 對未知值回 `"cycling"`（**向後相容舊資料**）。
  - `WORKOUT_TEMPLATES`（自行車 5 個，`targetType: "power"`，%FTP）／`RUNNING_WORKOUT_TEMPLATES`（跑步 5 個，`targetType: "pace"`，R67 起）／`ALL_WORKOUT_TEMPLATES`（兩組合併）。
  - `app\workouts.tsx` 以 `WORKOUT_TEMPLATES.map(renderTemplate)` ＋ `RUNNING_WORKOUT_TEMPLATES.map(renderTemplate)` 分組顯示（`renderTemplate` 為 `useCallback`）。

## R65 契約（1.0.149）

- **課表進度浮動在「地圖上方」**（`styles.workoutOverlayWrap`，`components\map-styles.ts`）：
  - `position: absolute`、`left: 16`、`right: 76`（**避開右側工具列**，與 `pinAddressOverlay` 同寬）、`top: insets.top + 8`、`zIndex: 35`（高於 `toolBar` 的 30、低於 `pinAddressOverlay` 的 40）。
  - 顯示條件：`activeWorkout && !pinSelectMode`（**釘選模式時讓位**）。
  - ⚠️ **不要再把它放回 `RideDashboardPanel` 的 children**：那會讓它只在展開底部面板時才看得到（使用者回報不易使用）。
  - 浮動卡片需要陰影（`elevation: 6` ＋ iOS `shadow*`），否則會與地圖底圖混淆。
- **版面調整輪的 bundle 證據**：沒有新增使用者可見字串時，**不可用元件名／樣式名／檔名當標記**（都會被 Metro／Hermes 壓縮掉）；應以「既有功能 i18n key 必須存在」＋「已移除字串必須消失」作為落地證據。

## R64 契約（1.0.148）

- **摔車偵測已完整移除**（R61 加入、R64 移除）：`lib\incident-detection.ts`、`components\incident-alert-banner.tsx`、`tests\incident-detection*.test.ts` 已刪除；`map.tsx` 的加速度計 100 ms 訂閱／`confirming` 節拍／`handleIncident*`／警示橫幅已移除；`settings-context.tsx` 的 `incidentDetectionEnabled`／`emergencyContactPhone` 已移除；`settings.tsx` 的「摔車偵測」區塊已移除；`map-styles.ts` 的 `incidentBannerWrap` 已移除；13 個語系檔的 `incident` 區塊與 `settingsDetail` 5 鍵已移除。
- **⚠️ 自動暫停的 500 ms 加速度計訂閱仍保留**（`sportTrackingPolicy.autoPause.requiresStillness`）——獨立功能，勿一併移除。
- **移除輪的 bundle 證據**：i18n key 即使 UI 不再使用**仍會被打包**（語系檔全量 import），不可用中文文案當移除證據；要用**只存在於被移除程式碼中的字串常數**或**已從語系檔移除的 i18n key**（本輪用 `incident.confirmTitle`／`settingsDetail.incidentDetection` 等）。
- **`node_modules\.bin\vitest.cmd` 也需要 `set "PATH=C:\nvm4w\nodejs;%PATH%"`**（否則報 `'node' 不是內部或外部命令`）。

## R63 契約（1.0.147）

- **途經點名稱**：`RouteWaypoint.label: string`（`lib\route-builder.ts`）；`normalizeWaypointLabel`（trim、上限 `ROUTE_WAYPOINT_LABEL_MAX_LENGTH = 80`）。UI 顯示規則：`waypoint.label || t("routeBuilder.waypointLabel", { index })`（空字串才退回「第 N 點」）。地址搜尋以查詢字串為 `label`、「加入目前位置」以 `t("routeBuilder.currentLocationLabel")` 為 `label`。
- **已儲存路線**：`lib\saved-routes.ts`（`SAVED_ROUTES_STORAGE_KEY = "@bike_saved_routes"`，本機 AsyncStorage）；`SavedRoute` 同時保存 `waypoints`（供編輯）與 `gpx`（供離線直接導航）；`createSavedRoute` 對空名稱／不可用幾何回 `null`；`normalizeSavedRoutes` 套用 `SAVED_ROUTE_MAX_COUNT = 30`；`upsertSavedRoute` 依 `id`（新增置頂、更新保留 `createdAtMs`）；`findSavedRouteByName` 忽略大小寫與前後空白 → 同名儲存視為更新。
- **地址搜尋覆蓋層**：`components\pin-address-overlay.tsx` **不再有「最近搜尋」清單**（保留 `candidates`）；`lib\address-search-history.ts` 只保留 `RecentAddressSearch` 型別與 `formatNavigationDataFreshness`（後者仍被 `components\pin-location-card.tsx` 使用）。
- **移除輪的 bundle 證據**：i18n key 即使 UI 不再使用**仍會被打包**（語系檔全量 import），不可用中文文案當移除證據；要用**只存在於被移除程式碼中的字串常數**（本輪為 `@bike_assistant/recent_address_searches`）。
- **`node_modules\.bin\vitest.cmd` 也需要 `set "PATH=C:\nvm4w\nodejs;%PATH%"`**（否則報 `'node' 不是內部或外部命令`）。

## R60／R61 契約（1.0.146）

- **課表執行**：`lib\workout-session.ts`（`WORKOUT_SESSION_STORAGE_KEY = "@bike_active_workout"`；`loadActiveWorkout()` 對壞資料回 `null` 不拋錯）；`components\workout-progress-panel.tsx` 是葉節點（`React.memo`、自行訂閱 `useRideLiveReadings()`、無 `setInterval`）；功率提示純函式 `resolveWorkoutPowerCue` ＋ `WORKOUT_POWER_TOLERANCE_W = 10`（低於下限−10 W → `speed-up`；高於上限＋10 W → `slow-down`；區間內 → `on-target` 靜默）。
- **課表語音必須用 `speakWorkoutStep`**，**不可用 `speakNavigationGuidance`**（`tests\map-heading-stability-ui.test.ts` 守衛 `map.tsx` 不得出現導航轉向語音）。
- **`lib\` 內一律用相對路徑 import**（`./release-safe-log`），**不可用 `@/`**：`vitest.config.ts` 沒有 alias 設定，只有 `import type` 會被型別抹除而不報錯。
- **摔車偵測**：純邏輯在 `lib\incident-detection.ts`（`idle → impact → confirming → alert`，零 I/O）；加速度計訂閱**必須與自動暫停分開**（自動暫停 500 ms、摔車偵測 **100 ms**，撞擊尖峰 < 100 ms）；`confirming` 階段需每秒節拍；救援動作走 `Linking`（`tel:112` 與 `sms:<phone>?body=...`，iOS 用 `&`）；`components\incident-alert-banner.tsx` 是純呈現（`React.memo`、無計時器、`accessibilityRole="alert"`）；設定欄位 `incidentDetectionEnabled`（舊資料預設開啟）與 `emergencyContactPhone`（僅存本機，trim 上限 32 字元）；樣式 `styles.incidentBannerWrap` 在 `components\map-styles.ts`（`zIndex: 210`）。
- **紀錄頁版面**：`app\(tabs)\history.tsx` 是**單一捲動容器**（`FlatList` ＋ `ListHeaderComponent` ＋ `ListEmptyComponent`）；**不要把 header 內容移回 FlatList 之外**（會重現「統計面板被 tab bar 遮住且無法捲動」）；`emptyState` 必須用 `paddingVertical`（不可用 `flex:1`）；入口格 3 欄（`flexBasis:"31%"`）；搜尋欄在入口格之前。
- **`navigate.tsx` 快速動作區**（`quickActions`／`quickAction`，`minHeight:112`）合併「路線建立」與「匯入 GPX」；RTL 鏡像由「開始導航」按鈕 `flexDirection: isRTL ? "row-reverse" : "row"` 負責（`tests\i18n-rtl-layout-resilience.test.ts` 已同步）。
- **未實作（需後端或原生模組）**：BLE 感測器（需 `expo prebuild`）、團騎即時位置與車對車訊息（需 relay 伺服器）、Google Play Console 上傳／送審（需使用者本人帳號）。

## R55／R56／R57 `map.tsx` 抽離契約（1.0.143～1.0.145）

- **樣式表已抽離到 `components\map-styles.ts`**（`export const styles`，880 行，自行取得 `SCREEN_W`，不依賴主題 `colors`）。新增 `map.tsx` 樣式請寫在該檔。
- **已抽離的呈現元件**（皆為 `React.memo` 純呈現，副作用留在畫面層）：
  | 元件 | 負責區塊 | 畫面層回呼 |
  | --- | --- | --- |
  | `components\map-toolbar.tsx` | 右側工具列 | `handleToolbarPinPress`／`handleToolbarTouchGuardPressIn`／`handleToolbarClearNavigationLayers` |
  | `components\sport-picker-modal.tsx` | 運動選擇器 Modal | `handleSelectSportType` |
  | `components\pin-location-card.tsx` | 釘選地點卡片 | `handlePinClose`／`handlePinCalculateRoute`／`handlePinStartNavigation` |
  | `components\touch-guard-overlay.tsx` | 觸控鎖遮罩 | `handleTouchGuardUserInteraction`／`beginTouchGuardHoldProgress`／`resetTouchGuardHoldProgress`／`completeTouchGuardUnlock` |
  | `components\simplified-nav-overlay-live.tsx` | 精簡導航即時讀數葉節點 | —（自行訂閱 `useRideLiveReadings`） |
  | `components\ride-recovery-banner.tsx` | 崩潰恢復橫幅 | `handleRecoveryResume`／`handleRecoveryDiscard` |
  | `components\weather-strip.tsx` | 天氣列 | —（自行計算風強） |
  | `components\ride-control-buttons.tsx` | 控制按鈕 ＋ 展開提示 | `handleStart`／`handlePause`／`handleResume`／`handleStop`／`togglePanel` |
  | `components\pin-address-overlay.tsx` | 釘選地址搜尋覆蓋層 | `handleResolvePinAddress`／`selectPinAddressDestination` |
  | `components\poi-info-card.tsx` | POI 資訊卡 | `handlePoiPinDestination` |
  | `components\supply-alert-modal.tsx` | 補給提醒 Modal 容器 | `handleConfirmCustomSupply`／`handleConfirmIntervalSupply`／`handleSnoozeSupply` 等 |
- **新增這些區塊的功能時**：狀態與副作用留在 `map.tsx`，只把呈現與回呼傳入。
- **GPS 處理器（約 969 行）刻意不抽離**（20+ ref/state，抽離對執行效能無幫助）。
- **`haversineDistance` 已存在於 `lib\power-calc.ts`**（含 `clampHaversineTerm` 防護）：**勿重複定義**。
- **`windIntensityI18nKey` 在 `lib\weather-service.ts`**。
- **測試注意**：檢查 `map.tsx` 樣式／已抽離區塊的守衛測試需改讀對應新檔（R55 同步 9 檔、R56 同步 7 檔、R57 同步 14 檔）。
- **`map.tsx` 目前約 6,069 行**（R55 前為 7,964 行）。

## R54 測試流程與 lint 設定契約（1.0.142）

- **測試框架單一化**：全專案只用 vitest。`tests/jest/` 已於 R54 扁平化遷移到 `tests/`（20 檔），`jest.config.cjs`／`tsconfig.jest.json` 已刪除，`package.json` 的 `test:jest` 已移除。
- **`pnpm test` 即全量**（`vitest run --pool=forks --maxWorkers=1 --minWorkers=1`）；`test:automated` 亦指向 `pnpm test`。CI（`android-apk.yml`／`android-e2e.yml`）只跑 `pnpm check`／`pnpm lint`／`pnpm test`。
- **新增測試檔一律放 `tests/`（扁平）**，命名 `<module>.test.ts`；**必須明確 import vitest API**（`import { describe, it, expect } from "vitest"`），不可依賴全域。
- **測試檔讀取原始碼時必須做 CRLF 正規化**：`.replace(/\r\n/g, "\n")`（本機為 Windows CRLF，`toContain` 多行字串會失敗）。
- **測試檔不得依賴執行環境時區**：EXIF 等無時區時間請用 `Date.parse("1970-01-01T00:00:10")` 之類的同一基準，勿用固定 epoch 毫秒。
- **`eslint.config.mjs` 的 ignore 清單**：`dist/*`、`.tmp/**`、`android/**`、`docs/**`、`.expo-export-web/**`、`.expo/**`；另為 `**/*.cjs` 設定 `globals.node`（`__dirname` 等）。**新增產物目錄時要同步加入 ignore**，否則 `npx eslint .` 會被產物檔灌爆。
- **`scripts/` 只保留實際使用的工具**（`copy-apk-to-worksheet.cjs`、`verify-apk-abi.cjs`、`android-release-signing.cjs`、`patch-expo-location-records.cjs`、`static-server.cjs` 等）；一次性修補腳本與 `.ps1` 診斷腳本一律放 `.tmp/`（不上版控）。
- **`lib/` 子目錄**：R54 移除 `lib/heading-lock/`、`lib/map-interaction/`（死碼）；現存子目錄為 `lib/i18n/`、`lib/power-saving/`、`lib/ride-recovery/`、`lib/_core/`。
- **`components/custom-supply-item-modal.tsx` 目前未被產品引用**（保留原因見檔頭註解）；`app/(tabs)/settings.tsx` 的補給品表單**缺少類別（energy／water）選擇**，補上後即可刪除該元件。

## R52／R53 高頻讀數葉節點與紀錄頁版面契約（1.0.140／1.0.141）

- **`useRideLiveReadings()` 只可在葉節點呼叫**（來源固定 `@/lib/ride-context`，回傳原始 context 值）。在 `MapScreen` 頂層呼叫會讓 8,500 行主畫面每秒重繪。
- **`MapScreen` 已完全不再呼叫 `useRideLiveReadings()`（R53 完成）**。高頻讀數只由四個葉節點訂閱：`components\ride-dashboard-panel.tsx`（儀表板六格／溢位格／摘要列）、`components\supply-progress-panel.tsx`（補給進度條）、`SimplifiedNavOverlayLive`（`map.tsx` 內，精簡導航均速）、`components\ride-insight-panel.tsx`（騎乘洞察）。
- **`RideDashboardPanel` 以 `children` 插槽保留視覺順序**：溢位格 → 摘要列 → 補給進度 → 騎乘洞察。
- **葉節點必須是 `memo(...)` 且不得自帶 `setInterval(`**（守衛測試會檢查）。
- **儀表格的資料形狀用 `DashboardMetricState`**，不得再用 `state: any`；被解引用的欄位都要有安全預設值。
- **`@/components/ride-live-readings` 的 `useRideLiveReadings` 自 R53 起不再逐點複製 `route`**（改為直接沿用 `LocationPoint[]`）。
- **紀錄頁入口走模組常數 `HISTORY_ENTRIES`**，版面為兩欄格狀（`entryGrid`／`entryTile`／`entryTileLabel`，`minHeight: 44`、`flexBasis: "47%"`），**不得改回滿版列**。
- **`recordCard` 的 `padding: 14`／`borderRadius: 14`／`borderWidth: 1` 不可變動**（`tests\readability-contrast-ui.test.ts` 有字串斷言）。
- **`tests\ride-dashboard-panel.test.ts` 以切片斷言 `MapScreen` 本體**，因為主畫面之外仍有刻意保留的葉節點會呼叫 `useRideLiveReadings()`。

## R51 分段與課表契約（1.0.139）

- **分段完全本機**（AsyncStorage `@bike_ride_segments`）；**沒有伺服器、沒有公開排行榜、不與他人比較**。
- **判定半徑夾在 15–200 m**（預設 40）；**起終點直線距離至少 200 m**，否則 `createRideSegment` 回 `null`。
- **只有正向通過才判定**；時間差非有限、非遞增或超過 6 小時一律視為未完成。
- **`RideRecord.segmentAchievements` 由 `lib\ride-context.tsx` 的 `saveRecord` 寫入**（`loadRideSegments()` → `buildRideSegmentAchievements()`）；**分段清單為空或無通過時維持 `undefined`**；讀取失敗只回報，不得讓「儲存騎乘」整體失敗。
- **PR 比對走 `buildSegmentBestTimes`**；時間格式固定 `mm:ss`／`h:mm:ss`。
- **課表目標值語意**：`power` = %FTP（夾 0.4–1.5）、`rpe` = 1–10；實際瓦數一律由 `resolveWorkoutTargetPowerW(step, ftpW)` 換算。
- **步驟時長夾在 30 秒–3 小時、步數上限 40**；`resolveWorkoutStepProgress` 是唯一的進度入口。
- **`WORKOUT_TEMPLATES` 是內建本機範本**，不是任何第三方課表資料庫的複製品。
- **新增輪的交付一致性檢查要驗證「本輪新增 PRESENT」＋「前幾輪已移除仍 ABSENT」＋「應保留 PRESENT」**（見 `.tmp\r51-delivery-check.cjs` 的 `ADDED_OK`／`STILL_REMOVED_OK`／`KEPT_OK`）。

## R50 多點路線與離線地圖契約（1.0.138）

- **Brouter 原生支援多點**：`lonlats=lon1,lat1|lon2,lat2|…`（`buildBrouterLonLats`）；OSRM 以 `;` 串接（`buildOsrmCoordinates`）。**不得逐段串接多次請求**（會放大公開端點限流風險）。
- **`fetchBikeRouteViaWaypoints(waypoints, preferCycleway)` 是唯一的多點入口**：少於 2 點直接回 `null`（不發請求）；候選選擇規則與兩點版本共用 `selectBikeRouteCandidate`。
- **端點吸附檢查一律走 `hasUsableRouteWaypoints`**。
- **`RouteResult.elevations` 只有 Brouter 提供**；`buildGpxRouteFromResult` 在缺少海拔時**不偽造**爬升統計。
- **途經點上限 10、相鄰點距離 < 20 m 視為重複**；`appendRouteWaypoint` 在超限或過近時回傳原內容（不變更輸入陣列）。
- **離線地圖只做被動快取**（`components\leaflet-map.tsx` 的 `CachedTileLayer` → IndexedDB `bike-assistant-tiles`／`tiles`）；**嚴禁批量預下載**（違反 OSM 圖磚使用政策）。
- **容量上限 `TILE_CACHE_MAX_ENTRIES = 3000`**，超過時淘汰最舊 25%；IndexedDB 不可用時安全回退直接連網。
- **`createTile` 的 `done` 只能被呼叫一次**（`finished` 旗標）；blob URL 在 `onload` 後釋放。
- **清空快取走訊息通道**：`{ type: 'clearTileCache' }`。
- **新增輪的交付一致性檢查要驗證「本輪新增 PRESENT」＋「前幾輪已移除仍 ABSENT」＋「應保留 PRESENT」**（見 `.tmp\r50-delivery-check.cjs` 的 `ADDED_OK`／`STILL_REMOVED_OK`／`KEPT_OK`）。

## R49 目標與裝備契約（1.0.137）

- **目標週期一律以本機時區計算**（`lib\ride-goals.ts` 的 `resolveGoalPeriodRange`：week = 本週一 00:00 → 下週一；month = 本月 1 日 → 下月 1 日；year = 本年 1/1 → 次年 1/1）；不得改用 UTC 日界。
- **目標值單位固定**：distance = km、duration = 小時、elevation = m、count = 次。`resolveGoalMetricValue` 是唯一換算入口；新增指標時必須同步 `GOAL_TARGET_LIMITS`、`goalMetricUnit`、`METRIC_I18N_KEY`。
- **目標完全本機**（AsyncStorage `@bike_ride_goals`），**不連網、不與他人比較**；`GOAL_PRESETS` 只是本機里程碑。
- **裝備與紀錄靠名稱比對**（`lib\gear-store.ts` 的 `gearMatchKey`：trim ＋ 壓縮空白 ＋ 轉小寫 比對 `RideRecord.equipment`）；**既有自由文字紀錄不需遷移**，改名會斷開關聯（刻意）。
- **累計里程 = `initialDistanceM` ＋ 歸屬紀錄距離**；保養基準 = `lastMaintenanceDistanceM`；保養間隔 0 = 關閉提醒，非 0 夾在 100–20000 km。
- **`components\ui\icon-symbol.tsx` 的 `MAPPING` 是封閉集合**：使用新圖示名稱前必須先加入映射，否則 TypeScript 會報錯。
- **新增輪的交付一致性檢查要驗證「本輪新增 PRESENT」＋「前幾輪已移除仍 ABSENT」＋「應保留 PRESENT」**（見 `.tmp\r49-delivery-check.cjs` 的 `ADDED_OK`／`STILL_REMOVED_OK`／`KEPT_OK`）。

## R48 圖表與訓練分析契約（1.0.136）

- **座標計算一律走 `lib\chart-scale.ts`**：`resolveChartScale`（空序列回 `fallback`、平坦序列以 ±10% 展開、`includeZero` 納入 0）、`normalizeChartValue`／`normalizeChartSeries`（夾在 [0,1]，非有限值回 `null` 代表斷點）、`buildChartPoints`（反轉 y 軸）、`buildChartPath`（`null` 處另起 `M`）、`buildGridRatios`、`chartValueAtRatio`。元件不得自行寫座標數學。
- **`components\line-chart.tsx` 是唯一的通用折線圖**（`react-native-svg`＋`onLayout` 取寬＋`React.memo` 葉節點）；`components\power-curve-chart.tsx` 沿用「純 View 直方圖」模式（與 `components\climb-profile-chart.tsx` 一致），不新增繪圖依賴。
- **`lib\chart-scale.ts` 的聚合必須用 `lib\numeric-aggregate.ts`**：`tests\numeric-aggregate.test.ts` 掃描整個 `lib\`，禁止 `Math.max(...values)`／`Math.min(...values)`。
- **逐日聚合的日期鍵一律是「本機時區當日 00:00」**（`lib\ride-history-index.ts` 的 `startOfLocalDayMs`），與 `lib\local-activity-insights.ts` 的連續騎乘天數算法一致；不得改用 UTC 日界。
- **移動時間一律走 `lib\activity-stats.ts` 的 `resolveRecordMovingTimeSec`**：`lib\ride-history-index.ts` 與 `lib\power-curve.ts` 都 import 它，不得各自重寫。
- **功率曲線與 `lib\local-activity-insights.ts` 的 `calculateBestPowerEfforts` 共用同一套滑動窗口法**：取樣間隔由「移動時間 ÷ 取樣數」推得，窗口超過可用點數時**該時距不產生結果**（不偽造資料）。預設時距常數為 `POWER_CURVE_DURATIONS_SEC`。
- **訓練分析頁 i18n 命名空間為 `training.*`**（13 個 `core-ui.*.json`）；`STATUS_I18N_KEY`／`WORKOUT_I18N_KEY` 在 `app\training-analysis.tsx`，新增 `TrainingStatus`／`AdaptiveWorkoutType` 成員時必須同步補鍵。
- **新增輪的交付一致性檢查要驗證「本輪新增 PRESENT」＋「前幾輪已移除仍 ABSENT」＋「應保留 PRESENT」**（見 `.tmp\r48-delivery-check.cjs` 的 `ADDED_OK`／`STILL_REMOVED_OK`／`KEPT_OK`）。

## R47 移除紀錄（1.0.135）

- **「完賽獎勵」功能已於 R47 完整移除**（使用者要求）。刪除 `lib\ride-rewards-store.ts`、`app\ride-rewards.tsx`、`lib\climb-badges.ts`（徽章與爬坡排行的純邏輯，移除後已無消費者）與 2 個對應測試檔；`map.tsx` 的獎勵入口與騎乘結束寫入、13 個語系的 `rewards.*` 字串全部移除。
- **`lib\climb-pro.ts` 的 4 個獎勵輔助函式一併移除**：`ClimbRoutePoint`／`buildClimbProfileFromRoute`／`resolveClimbDurationSec`／`CLIMB_CATEGORY_RANK`／`resolveHardestClimbCategory`（R45 專為獎勵功能新增，無其他消費者），連帶移除 `haversineDistance` import。**`resolveUpcomingClimbInfo` 保留**（ClimbPro 面板仍在用）。
- **`lib\incident-detection.ts`（摔車偵測）與 `lib\group-ride.ts`（團騎資料層）是獨立功能，未受影響。**
- 移除輪的交付一致性檢查要**同時驗證「本輪已移除 ABSENT」＋「前幾輪已移除仍 ABSENT」＋「應保留 PRESENT」**（見 `.tmp\r47-delivery-check.cjs` 的 `REMOVED_OK`／`STILL_REMOVED_OK`／`KEPT_OK`）。
- 語系檔為 **CRLF**；以 regex 移除區塊時必須用 `\r?\n`，否則不會命中。

## R46 移除紀錄（1.0.134）

- **「路況危險回報」功能已於 R46 完整移除**（使用者要求）。刪除 `lib\road-hazard.ts`、`lib\road-hazard-store.ts`、`components\road-hazard-alert-banner.tsx` 與 3 個對應測試檔；`map.tsx` 的回報按鈕／警示橫幅／回報 Modal／`checkRoadHazardProximity` 與 13 個語系的 `hazard.*` 字串全部移除。
- **`lib\incident-detection.ts`（摔車偵測）是獨立功能，未受影響**，請勿與已移除的路況回報混淆。
- 移除輪的交付一致性檢查要**同時驗證「已移除字串 ABSENT」與「應保留字串 PRESENT」**（見 `.tmp\r46-delivery-check.cjs` 的 `REMOVED_OK`／`KEPT_OK`），不能只看 sha256 相同。
- 語系檔為 **CRLF**；以 regex 移除區塊時必須用 `\r?\n`，否則不會命中。

## R45 社群與團騎／頂級訓練與導航契約（1.0.133）

- **⚠️ `map.tsx` 兩個硬性守衛（改動前必讀）**：
  1. `tests\deprecated-ui-style-migration.test.ts` 禁止 JSX `pointerEvents=` → 一律寫在 **style 物件**（`pointerEvents: "none"`）。
  2. `tests\map-heading-stability-ui.test.ts` 禁止 `map.tsx` 出現 `speakNavigationGuidance` → 任何新的語音播報都要在 `lib\feedback-service.ts` 另開函式。
- **剖面圖契約**：`lib\climb-profile-chart.ts` 的 `buildClimbChartData` 只取該爬坡段、降採樣至 `CLIMB_CHART_MAX_POINTS = 48`（**必含終點**）、正規化 x／y 至 0–1；剖面 <2 點或長度 0 回 `null`。UI 端 `components\climb-profile-chart.tsx` 為**純 View 直方圖，不得新增繪圖依賴**。守衛：`tests\climb-profile-chart.test.ts`。
- **路線功率指引契約**：`lib\route-power-plan.ts` 的 `buildRoutePowerPlan` 前瞻 `ROUTE_POWER_HORIZON_M = 3 km`、每 `ROUTE_POWER_SEGMENT_M = 500 m` 一段、最多 `ROUTE_POWER_MAX_SEGMENTS = 12`；**每段必須呼叫 `resolvePowerGuide`**，不得另寫一套坡度／體力／風的算法（避免兩套結果不一致）。`estimateTargetSpeedMs` 為規劃用參考速度（平路 25 km/h、每 1% 上坡 −1.2、下坡 +1.5、夾 8–45 km/h）。守衛：`tests\route-power-plan.test.ts`。
- **團騎契約（重要）**：`lib\group-ride.ts` 只提供資料模型 ＋ `GroupRideTransport` 介面 ＋ 純邏輯；**車對車訊息與隊友即時位置需要後端 relay，本專案未實作**（2026-10-07 使用者決策：暫不導入後端，維持本機版；免費方案調查與導入注意事項見 `cline_docs\group-ride-backend-options.md`）。`mergeGroupRideMembers` 同 id 取較新、移除超過 `GROUP_RIDE_MEMBER_STALE_MS = 60 s` 的成員、**依 id 排序**（避免 UI 閃爍）；`appendGroupRideMessage` 以 id 去重、依時間排序、上限 `GROUP_RIDE_MAX_MESSAGES = 200`。**不得**以假資料模擬隊友或訊息。守衛：`tests\group-ride.test.ts`。
- **i18n**：`insight.climbAheadLabel`／`climbAhead`／`routePowerLabel`／`routePowerAhead` 必須存在於**全部 13 個** `core-ui.*.json`（`tests\ride-insight-i18n.test.ts` 會逐一檢查插值變數）。

## R44 核心騎乘洞察／安全與徽章契約（1.0.132）

- **所有騎乘洞察計算一律在 `lib/` 純函式模組**：`stamina-model.ts`（W′bal）、`power-guide.ts`（建議功率）、`climb-pro.ts`（爬坡偵測）、`training-load.ts`（CTL／ATL／TSB）。UI 只負責呈現與呼叫（`.clinerules` §4.1）。
- **高頻更新必須下沉到葉節點**：`components\ride-insight-panel.tsx` 獨立訂閱 `useRideLiveReadings()` 並自帶 1 秒節拍；**不得**把每秒 state 放進 `map.tsx`（8,800 行主頁面）。爬坡剖面每 20 m 取樣、每 200 m 重新偵測（`CLIMB_PROFILE_SAMPLE_M`／`CLIMB_DETECT_INTERVAL_M`），剖面最多保留 3,000 點。
- **W′bal 契約**：功率 > CP 時以 `(P − CP)` 線性消耗；功率 ≤ CP 時用 Skiba 2012 `τ = 546·e^(−0.01(CP−P)) + 316` 指數恢復且不得超過 W′；單次更新時間差夾 0–600 s（`STAMINA_MAX_STEP_SEC`），避免 App 被系統凍結後一次扣光。W′ 未設定時由 `estimateWPrimeJ(FTP)` 估算（FTP × 100，夾 10–30 kJ）。守衛：`tests\stamina-model.test.ts`。
- **功率指導契約**：`resolvePowerGuide` 的決策順序固定為「配速基準 → 坡度物理需求 → 體力上限」；上坡（≥2%）建議值不得低於坡度需求、下坡（≤−2%）可低於需求（滑行）、平路採配速基準。所有輸入容忍非有限值（不得產生 NaN）。守衛：`tests\power-guide.test.ts`。
- **ClimbPro 契約**：偵測窗 100 m、開啟門檻 3%、結束門檻 1% 且需持續 150 m、最短 500 m 且最少 30 m 爬升；分級分數 = 長度 km × 平均坡度 %（HC ≥80／1 ≥64／2 ≥48／3 ≥32／4 ≥16）。**同一組函式同時適用於匯入路線與即時騎乘軌跡**（不需事先匯入 GPX）。守衛：`tests\climb-pro.test.ts`。
- **適應性訓練契約**：CTL 42 日、ATL 7 日 EWMA，缺日以 TSS 0 補（衰減連續）；TSB = CTL − ATL。建議課表依狀態（overreaching→rest／fatigued→recovery／detraining→endurance／neutral→tempo／fresh→threshold），並受每週 TSS 增幅上限 `TRAINING_MAX_WEEKLY_RAMP = 1.08` 限制（前一週無資料時不設限）。守衛：`tests\training-load.test.ts`。
- **事故偵測契約**：狀態機 `idle → impact → confirming → alert`；3 G 門檻、撞擊後靜止 5 s 進 confirming、30 s 確認視窗逾時才 alert；**速度恢復 ≥8 km/h 視為誤判**回到 idle。`buildIncidentMessage` 座標缺值時必須輸出「位置未知」，**不得**出現 `NaN`。守衛：`tests\incident-detection.test.ts`。
- **本機 vs 後端的界線（重要）**：**群聊與位置共享、LiveTrack 需要後端服務，本專案未實作**。任何新增的「社群」功能都必須先確認是否有後端，**不得**以假資料模擬。（原 `lib\road-hazard.ts` 已於 R46 移除、`lib\climb-badges.ts` 已於 R47 移除。）
- **i18n**：`insight.*` 7 個字串必須存在於**全部 13 個** `core-ui.*.json`（`tests\ride-insight-i18n.test.ts` 會逐一檢查插值變數）。

## R43 自動調暗／補給倒數／設定持久化契約（1.0.131）

- **自動調暗的觸控來源必須涵蓋三處**：①`map.tsx` 根 `View.onTouchStart` ②**觸控鎖全螢幕遮罩**（`styles.touchGuard` 的 `Pressable.onPressIn`）③**Leaflet WebView**（`components\leaflet-map.tsx` 的 `onUserInteraction` prop；HTML 端以 `document` 的 `touchstart`／`mousedown`／`wheel` 500ms 節流 postMessage `{ type: 'userInteraction' }`）。`SmartPowerSavingManager.wakeUp()` **不得**因 `rideSessionActive === false` 而提前 return（停止騎乘後仍須還原亮度）。亮度 API 一律經 `BrightnessAdapter`（`createForTesting()` 供單元測試注入假實作）。守衛：`tests\power-saving-brightness-restore.test.ts`。
- **補給／補水一律以絕對時間倒數判定**：本輪狀態為 `lib\supply-countdown-round.ts` 的 `SupplyCountdownRound`（`calorieDurationSec`／`waterDurationSec`／`calorieDueAtMs`／`waterDueAtMs`／起算點）。**倒數以 `Date.now()` 計時，暫停不停止**；到期判定一律 `isSupplyCountdownDue(round, kind, nowMs)`，**不得**再以累計流失量門檻觸發。確認補給／補水只重設該類別（`restartSupplyCountdownRound`），另一類別的到期點不得被覆蓋。倒數長度一律由 `lib\smart-supply-plan.ts` 的 `deriveCountdowns` 科學推導（氣候區間、強度、汗率、時長、坡度、環境負荷、體重、FTP、暫停補償、上一輪 `roundEffort`），並夾在 5–90 分鐘。守衛：`tests\supply-countdown-round.test.ts`、`tests\supply-loss-readout.test.ts`、`tests\supply-reminder-due-gate.test.ts`。
- **背景可靠性靠系統排程，不靠背景定位任務**：背景定位任務受 `distanceInterval` 限制，靜止時不觸發；因此 `syncSupplyCountdownRound` 在倒數變更時必須呼叫 `lib\feedback-service.ts` 的 `scheduleSmartSupplyDueNotification(type, dueAtMs)`（`SchedulableTriggerInputTypes.DATE`，先取消同類別再排）。背景任務本身仍以 `smartCalorieCountdownDueAtMs`／`smartWaterCountdownDueAtMs` 判定（`isSmartSupplyCountdownReached`）。守衛：`tests\supply-loss-dashboard-ui.test.ts`。
- **背景狀態的「本輪」欄位**：`smartCalorieCountdownDurationSec`／`smartWaterCountdownDurationSec`／`smartCalorieCountdownDueAtMs`／`smartWaterCountdownDueAtMs`（＋`smartCalorieRoundStartedElapsedSec`／`smartWaterRoundStartedElapsedSec`／`smartRoundEffortAccumulator`）。這些欄位在 `lib\background-supply-state-guard.ts` 的 `preserveLatestSupplyReminderMutation` 中必須由**最新已持久化快照**勝出，否則下一輪會沿用舊倒數。`smartCalorieLossKcal`／`smartWaterLossMl` 僅供顯示。
- **設定持久化一律去抖**：`lib\settings-context.tsx` 的 `SETTINGS_PERSIST_DEBOUNCE_MS = 400`；`updateSettings` 等更新函式只 `applySettings(next)`（同步更新 `settingsRef`＋state＋排程持久化），**不得**在每個 tick 直接 `AsyncStorage.setItem`。App 進背景（`AppState` 以 `require("react-native")` 取得，避免單元測試解析 RN Flow 語法）與 Provider 卸載時必須 `flushSettingsPersistence()`。`resetAllSettings` 是破壞性操作，必須**立即**落地並丟棄待處理變更。更新函式一律 `useCallback` 且讀 `settingsRef.current`（不得讀閉包 `settings`）；Provider value 一律 `useMemo`。守衛：`tests\settings-update-throttle.test.ts`。
- **設定頁的輸入與滑桿一律「提交式」**：數字輸入用本地草稿 + `onEndEditing`／`onBlur` 提交；滑桿用 `onValueChange` 只更新草稿、`onSlidingComplete` 才提交。推導值（`autoPersonalMetrics`／`effectiveCarbohydrateHourlyLimitG`／`smartCarbohydrateHourlySuggestionG`）一律 `useMemo`。
- **i18n 倒數字串**：`dashboard.energyCountdownReadout`／`waterCountdownReadout`／`energyLossSecondary`／`waterLossSecondary` 已補齊 **13 個** `core-ui.*.json`（`tests\supply-loss-readout.test.ts` 會逐一檢查）。

## R42 顯示數據一致性契約（1.0.130）

- **空氣密度顯示與計算必須同源**：`app\(tabs)\map.tsx` 的 `updateWeather` 必須用 `calcAirDensity(w.temperature, w.humidity)`（**不得**只傳溫度）；`app\(tabs)\navigate.tsx` 的顯示用 `routeAirDensity` 必須用 `routeWeather`（current）的溫濕度，`routeEstimate` 才用 `forecastEnvironment`（forecast 4 點 × 2 小時平均）。守衛：`tests\air-density-consistency.test.ts`。
- **未騎乘不得顯示相對風向**：`headingRef` 預設 `0`（正北），未騎乘時沒有真實航向；`map.tsx` 天氣列必須 `isActive && relativeWindInfo ? relativeWindInfo.label : getAbsoluteWindLabel(weather.windDirection, weather.windSpeed)`。相對風向的方位文字一律走 `lib\weather-service.ts` 的 `getCompassLabel`（8 方位），風強分級一律走 `getWindIntensity`（<10 弱、<25 中、其餘強）。守衛：`tests\weather-wind-label.test.ts`。
- **統計距離格式**：週／月統計距離一律走 `lib\activity-stats.ts` 的 `formatStatDistanceKm`（未滿 1 km 顯示公尺，避免 40 m 被 `toFixed(1)` 變成「0.0 km」）。守衛：`tests\history-stat-distance-format.test.ts`。
- **均速／配速一律以移動時間為分母**：單筆 `avgSpeed`（`lib\activity-statistics.ts`）與週／月統計（`lib\activity-stats.ts` 的 `calculateStats`）都必須用移動時間；`totalTime` 仍為 elapsed 加總（僅供「總時間」顯示）。移動時間一律走 `resolveRecordMovingTimeSec`（`movingTime` 優先，缺少時 `duration - totalPausedSec`）。`app\(tabs)\history.tsx` 卡片時間 chip 顯示移動時間、均速標籤用 `history.movingAvgSpeedUnit`（「移動均速」）。守衛：`tests\history-stat-distance-format.test.ts`、`tests\multi-sport-stats.test.ts`。
- **天氣更新策略**：`WEATHER_INTERVAL = 5 * 60 * 1000`；另以 `WEATHER_MOVE_TRIGGER_M = 3_000`＋`lastWeatherFetchRef` 在 GPS 取樣時判斷「距上次成功取得天氣移動 ≥3 km」即提前更新（`updateWeather` 成功時必須寫入 `lastWeatherFetchRef.current`）。守衛：`tests\weather-refresh-policy.test.ts`。
- **未開始騎乘時功率顯示 `--`**：`map.tsx` `DashMetric` 的 `showPower` 為 `isActive ? \`${s.currentPower}\` : "--"`（避免綠色 `0 W` 被誤讀為有效讀數）。
- **i18n 新增 key 的範圍**：只需加 `lib\i18n\locales\zh-TW.json` 與 `en-US.json`（`i18n.ts` 的 `fallbackLng: ["zh-TW","en-US"]` 會覆蓋其餘 11 個語系；`weekStats` 即為此慣例）。**不得**改動 `routes.airDensity` 的模板字串（`tests\jest\i18n-dashboard-settings-route-coverage.test.ts` 硬斷言 en-US 值為 `Weather-linked air density (26°C)`）。
- **風強文字用詞**：`dashboard.windLight`／`windModerate`／`windStrong` ＝ 微風／和風／強風。**刻意避開「中風」**（中文為疾病名）。

## R41 數值聚合／球面距離／卸載清理／靜默失敗契約（1.0.129）

- **禁止 `Math.max(...arr)`／`Math.min(...arr)`**：實測 Node 22／V8 在 20 萬元素時拋 `RangeError`。一律改用 `lib\numeric-aggregate.ts` 的 `maxOf`／`minOf`（回 `number | undefined`）或 `maxOfOr`／`minOfOr`（帶回退值）；空陣列或全非有限值回 `undefined`（**不是** ±Infinity）。守衛：`tests\numeric-aggregate.test.ts`（去除註解後掃描整個 `lib\`）。
- **Haversine 中間項必須夾制**：`Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))` 的 `a` 浮點誤差可能略大於 1 → `NaN`。一律先過 `lib\geo-distance.ts` 的 `clampHaversineTerm`。**例外**：`lib\background-location.ts` 的 `bgHaversine` 依「背景任務自足」原則不 import，改內聯 `Number.isFinite(a) ? Math.min(1, Math.max(0, a)) : 0`。守衛：`tests\geo-distance-edge.test.ts`（`Math.sqrt(1 - X)` 的 X 只能是 `term`／`clamped`）。
- **空氣密度公式必須先夾溫度**：`power-calc.ts` `calcAirDensity`（Magnus 分母 `237.3 + tempC`）與 `gpx-parser.ts` `airDensity`（`273.15 + tempC`）先夾 −60～60 °C（濕度 0～100 %），非有限值回 20 °C／60 %。
- **`app\(tabs)\map.tsx` 卸載 cleanup 必須涵蓋**：`locationSubRef`、`weatherTimerRef`、`backgroundTrackingRetryTimerRef`、`autoRecenterTimerRef`、`rideStartCameraTimerRef`、防誤觸鎖 4 個計時器、`supplyItemsTrackerRef` 內每個 tracker 的 `dismissTimeoutId`／`repeatIntervalId`、`clearBackgroundTrailCatchUp()`。`screenMountedRef` 是唯一的「已卸載」旗標。**卸載時只清計時器，不得呼叫 `clearAllActiveSupplyReminders()`**（它會關掉背景補給提醒）。守衛：`tests\map-timer-cleanup.test.ts`。
- **會造成功能靜默失效的 `catch {}` 必須改走 `reportRecoverableIssue`**：`feedback-service.ts` 4 處、`background-location.ts` 8 處。`reportRecoverableIssue` 只在 `__DEV__` 輸出（release no-op），高頻路徑（震動、TTS）維持靜默是刻意的。
- **`lib\ride-context.tsx` 的紀錄讀取一律走 `parseStoredRecords`**（非 JSON／非陣列回空清單）；`saveRecord` 的 AsyncStorage 讀寫包 try/catch，儲存失敗只回報，不得讓「儲存騎乘」整體失敗。`settings-context.tsx` 的設定讀取必須有 `.catch`。
- **`RideContext.Provider` 的 value 必須是 `useMemo` 的穩定物件**；`leaflet-map.tsx` 的 `handleMessage` 必須是 `useCallback`。
- **下一輪待辦（B2）**：`app\(tabs)\map.tsx` 直接 `useRideLiveReadings()` 並在 render body 使用 `live.*`（約 5646–6475 行），使高頻 context 拆分失效；需把只用 `live.*` 的儀表區塊抽成 memo 葉節點。

## R40 背景追蹤連續性與路線選擇契約（1.0.128）

- **背景任務不得在背景 stop／start 前景服務任務**：`lib\background-location.ts` 的 `TaskManager.defineTask` 本體內禁止出現 `Location.stopLocationUpdatesAsync(`／`Location.startLocationUpdatesAsync(`。expo-location 原生 `LocationModule.kt` 在 `!AppForegroundedSingleton.isForegrounded && options.foregroundService != null` 會拋 `ForegroundServiceStartNotAllowedException`；先 stop 再 start 會讓任務永久消失（守衛：`tests\background-tracking-continuity.test.ts`）。
- **`idle_monitor` 恢復移動時只標記模式**：設 `state.trackingMode = "full"` 並持久化，本筆樣本直接以 full 模式記錄（`resumedFromIdleMonitor` → `const segmentStart = acceptedSegmentStart || resumedFromIdleMonitor;`）；門檻一律走 `shouldResumeFromIdleMonitor(speedKmh, movementM)`。
- **回到前景必須以 full 選項重建任務**：`app\(tabs)\map.tsx` AppState handler 在 `bgState?.trackingMode === "full"` 且前景為 `idle_monitor` 時，除 `RESUME` 外呼叫 `setBackgroundLocationTrackingMode(gpsAccuracy, "full")`。
- **模式切換失敗不得留下已停止的任務**：`setBackgroundLocationTrackingMode()` 失敗時以 `previousMode`／`previousAccuracy` 重建並回寫 `BG_STATE_KEY`（log 標記 `Tracking mode restore failed`）。
- **Brouter 暫時性失敗必須退避重試**：`fetchBrouterRouteOnce` 回傳 `{ route, retryable }`；`fetchBrouterRoute` 以 `BROUTER_MAX_ATTEMPTS = 2`／`BROUTER_RETRY_DELAY_MS = 700` 重試一次。403 限流會讓自行車道優先靜默失效並退回 OSRM（一般道路）。
- **號誌探針只在會影響決策時才抓**：`shouldProbeRoadSignals(cyclewayRoute, roadRoute)`（距離比 > 1.3，或距離比 > 1.1 且時間比 > 1.2）；改動 `selectBikeRouteCandidate` 門檻時必須同步此函式。
- **路線偏好仍是自行車道優先**：`preferCycleway = true`；實測「內湖→新莊」自行車道候選 17.7～20 km（部分端點過華江橋）、一般道路候選 15.2～17.8 km（過台北橋），距離比 1.02～1.16 未達 1.3 門檻。

## R39 通知與提示契約（1.0.127）

- **BG-4（`start-error`）不得顯示任何提示視窗**：`app\(tabs)\map.tsx` 只保留 8 秒後的靜默 `ensureBackgroundLocationTracking`；BG-3（真的缺少系統權限）才顯示「前往系統設定」Alert。新增背景定位失敗處理時，**不得**再引入提示條／Alert（使用者明確要求刪除）。
- **騎乘常駐通知**：`lib\feedback-service.ts` 的 `showRidingNotification()` 必須使用 `sticky: true`（原生 `Notification.Builder.setOngoing(true)`，使用者無法滑掉）＋`autoDismiss: false`＋固定 `identifier: RIDING_NOTIFICATION_ID`（`bike-assistant-riding-status`），並在 `finalizeStopRide()` 以 `cancelRidingNotification()` 移除。**expo-location 的前景服務通知沒有 `setOngoing(true)`**（`LocationTaskService.buildServiceNotification()`），Android 14+ 可被滑掉，因此不可只依賴它。
- **Android 通知頻道只能由 trigger 指定**：`ArgumentsNotificationContentBuilder` 不讀 `content.channelId`；必須寫 `trigger: { channelId: "<channelId>" }`（JS 端 `parseTrigger` → `{ type: "channel" }` → 原生 `ChannelAwareTrigger`）。`content.channelId` 只會被忽略（既有 `showSupplyNotification` 仍沿用舊寫法，屬既有行為）。
- **補給通知 category 依 kind 選擇**：`lib\supply-notification-action-model.ts` 的純函式 `resolveSupplyNotificationCategory(kind)`（water／custom-water／interval-water-* → `SUPPLY_WATER_NOTIFICATION_CATEGORY`，其餘 → `SUPPLY_NOTIFICATION_CATEGORY`）。前景、snooze 與背景任務都必須走這個函式，不可硬寫 category。
- **背景可直接完成補給／補水**：`configureSupplyNotificationActions()` 註冊的兩個 category，其 snooze／confirm 按鈕都必須帶 `options: { opensAppToForeground: false }`（原生 `ExpoNotificationCategoriesModule` 的 `Options.opensAppToForeground` 預設 true）。設 false 後 `ExpoHandlingDelegate.handleNotificationResponse` 不會呼叫 `openAppToForeground`，改由 JS listener 執行 `onConfirm`（`acknowledgeBackgroundSupplyReminder`／`acknowledgeBackgroundSupplyInterval`）並佇列動作；`onOpen` 只在 `action.action === "open"`（點通知本體）時觸發。
- **通知文案一律走 `exportTranslation`**：新增通知字串時，`lib\i18n\export-localization.ts` 的 `LOCALIZED_TERMS` 必須補齊 13 語系（`zh-TW`／`en-US` 例外，走 `lib\i18n\locales\*.json`），否則 i18next 會回傳 key 本身。

## R38 模型計算層契約（1.0.126）

- **禁止對大型陣列使用展開運算子**：`Math.max(...arr)`／`Math.min(...arr)` 在 20 萬點即拋 `RangeError`（本機 Node 實測 100,000 OK／200,000 失敗；Hermes 上限更低）。功率序列、軌跡、歷史紀錄一律用單次迴圈或 `reduce` 求極值。
- **功率序列的取樣間距一律以「移動時間」推估**：`powerHistory` 只涵蓋移動中的樣本，`record.duration` 含暫停。任何以 `duration / samples.length` 推導視窗長度的地方（如 `lib\ftp-recommendation.ts` 的 20 分鐘視窗）都必須改用 `movingTime ?? duration - totalPausedSec`。
- **統計函式不得回傳 `NaN`**：任何「除以樣本數」或「除以總數」的地方都要先判斷分母 > 0（例：`lib\tss-calc.ts` 的 `calculatePeriodStats` 在 `ifValues` 為空時回 0）。
- **模型版本格式**：`YYYY.MM.DD`，可選 `.N` 序號與 `-rN` 修訂號（內建為 `2026.08.24-r3`）。比較一律走 `lib\model-update-contract.ts` 的 `isModelVersionNewer`（內部 `parseModelVersion` 轉成 [年,月,日,序號,修訂號]）。**新增版本字串時務必確認 `VERSION_PATTERN` 能吃下**，否則 `isModelVersionNewer` 會靜默回 false（R38 前的實際狀況：遠端模型更新從未生效）。
- **模型更新的節流只記「成功取得回應」**：`lib\model-update-service.ts` 的 `lastCheckAt` 必須在 `response.ok` 之後才寫入，否則一次離線／逾時會讓更新停滯 7 天。所有可恢復錯誤一律 `reportRecoverableIssue("[ModelUpdate] …", error)`，禁止空 `catch {}`。
- **個人化校正必須與主模型共用同一組輸入**：`lib\supply-calibration.ts` 的汗率校正基準身高必須來自個人檔案（`riderHeightCm`，預設 `DEFAULT_CALIBRATION_RIDER_HEIGHT_CM = 175`），不可硬編碼。
- **MET 坡度加成**：`lib\power-calc.ts` 的 `estimateMETFromSpeed` 為「每 1% 坡度 +3%、上限 +50%」（`1 + Math.min(0.5, gradePct * 0.03)`，僅 `gradePct > 2` 生效）。
- **功率公式的三角函式等價改寫**：`calculatePower` 以 `sinθ = t/√(1+t²)`、`cosθ = 1/√(1+t²)`（`t = grade/100`）取代 `Math.atan` + `Math.cos` + `Math.sin`；改動時必須以 `tests\model-calculation-hardening.test.ts` 的參數網格與舊實作逐點比對。
- **軌跡距離**：`lib\track-point-quality.ts` 的 `trackPointDistanceM` 對 ≤1 km 走等距圓柱近似（相對誤差 < 0.1%），超過才回退 Haversine；`filterTrackPointBatch` 對已排序批次直接沿用原陣列（不得改動呼叫端陣列）。
- **交付一致性檢查的編碼陷阱**：Hermes 把含非 ASCII 的字串存成 **UTF-16**，用 `bundle.toString("utf8").includes(marker)` 檢查中文標記會誤判 `MISSING`；必須同時比對 `Buffer.from(marker, "utf8")` 與 `Buffer.from(marker, "utf16le")`（見 `.tmp\r38-delivery-check.cjs`）。
- **死碼處理原則**：`lib\auto-pause-fsm.ts`（`AutoPauseFSM`）、`lib\activity-estimation-calibration.ts`、`lib\tss-calc.ts` 的 `calculatePeriodStats`／`calculateAdaptiveFTP`／`getRecoveryRecommendation`、`lib\supply-loss-round.ts` 的 `calorieStartedAtMs`／`waterStartedAtMs` 目前皆無呼叫端，已標 `@internal` 保留（依第 3 條「門面移除、底層保留」），**不得直接刪除**。

## R37 expo Record 內省資料契約（1.0.125）

- **`@OptimizedRecord` 產生的 `$__Pika` 類別只透過反射載入**，R8 會把 `$__Pika.INSTANCE` 當成未使用而移除（舊 `usage.txt` 可證），使 `RecordTypeConverter` 退回 `ReflectionRecordConversionStrategy`，其 `property.javaField!!` 對 `@OptimizedRecord` 類別取不到 JVM backing field → `NullPointerException`（實例：`Location.startLocationUpdatesAsync()` 100% 失敗＝BG-4）。
- `android\app\proguard-rules.pro` **必須**保留 `-keep class **$__Pika { *; }`、`-keepclassmembers class **$__Pika { *; }`、`-keep class expo.modules.location.records.** { *; }`、`-keep class kotlin.Metadata { *; }` 與 `-keepattributes RuntimeVisibleAnnotations,AnnotationDefault,InnerClasses,Signature,EnclosingMethod`。
- 交付前必驗：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 需含 `INSTANCE` 與 `__pika$IntrospectionData`。
- 上游缺陷：`expo-location` 的 `LocationTaskOptions` 是該檔唯一沒有 `@OptimizedRecord` 的 record；`scripts\patch-expo-location-records.cjs`（`postinstall` 掛鉤）會冪等補上。**注意**：本專案的 expo-location 以 `node_modules\expo-location\local-maven-repo\...\expo.modules.location-57.0.20.aar` 預編譯 AAR 參與建置（Gradle 任務清單無 `:expo-location:`），故此修補僅在「由原始碼編譯」的組態生效。
- 背景定位失敗的可診斷性：`lib\background-location.ts` 會把 `nativeStackAndroid` 寫入 logcat（用 `console.log`，因 `tests\release-safe-log.test.ts` 禁止 `console.error`）；BG-4 改為非阻斷提示條＋自我修復，不再彈阻斷 Alert。

## R35 背景定位啟動契約（1.0.123，Android 14＋ BAL）

- 不可在任何非手勢時機啟動前景服務（`startLocationUpdatesAsync({ foregroundService })`）；Android 14＋ 會以 `BAL_BLOCK` 封鎖並可能拆除 Task（實機 logcat 見 `REQUEST_PERMISSIONS ×86`／`BAL_BLOCK ×3`）。
- `lib\background-location.ts` 是唯一守衛處：`canStartForegroundService()`（`AppState.currentState === "active"`，讀取失敗不阻斷）＋ `backgroundLocationConsentAccepted` 同意閘門。任何新增的背景啟動入口都必須先過這兩道。
- 路徑分層：手勢路徑（Start 按鈕）可請求權限；自我修復 `ensureBackgroundLocationTracking()` 禁止彈權限且共用 single-flight；`setBackgroundLocationTrackingMode()` 僅讀權限，缺權限回報失敗交由 UI。
- 守衛測試：`tests\background-tracking-consent-gate.test.ts`（8 tests）。

## R31 最新啟動回饋契約（1.0.120）

- `MapScreen` 是大型根元件，不得在其中加入 Start 按鈕專用 `isStarting`／transition pending state；否則一次按鍵回饋就會讓整個 map JSX 再跑 render。
- `components/start-ride-button.tsx` 用 `React.memo`，busy state/ref 在 leaf 元件內；onPress 只 set busy。必須等 React commit busy UI，之後 `InteractionManager.runAfterInteractions` 再跨 `requestAnimationFrame` 才呼叫 `onStart`，避免同一 press call stack 立即呼叫 `Location.hasServicesEnabledAsync`／permission Native API。
- effect cleanup 取消尚未執行的 InteractionManager task／animation frame；busy ref 防同一 frame 重入；父層 `startingRideRef` 保留第二層保護。MapScreen START／mapRideActive／定位追蹤與相機模式等必要狀態一次 batch，不使用 root `useTransition` pending render。
- R31 Release：`.tmp\build-apk-1.0.120.cmd`／`.tmp\build-1.0.120.log`；原位 `android\app\build\outputs\apk\release\app-release.apk`，fallback relocate `android\app\build-apk\outputs\apk\release\app-release.apk`，備份 `.tmp\app-release-1.0.120-arm.apk`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.120-10120-arm-release.apk`。57 秒定案複核，三關鍵 tasks UP-TO-DATE；54,243,616 bytes／sha[:16] `cbf5bf2f6cc5545a`；雙 ABI、V2 signer 通過、`COPY OK`。實機結果待使用者。

## R30 最新修正：騎乘啟動畫面提交與建置方式（2026-10-04）

- 1.0.118 實機回報仍在 Start 後立即卡，證明 R29 尚未驗證 React commit 成本；不可把過往推論當成實機根因。
- `map.tsx` 用 `useTransition` 排程 START、`mapRideActive`、相機模式與觸控鎖；忙碌狀態需合併 `isStarting` 與 transition pending。`StartRide_ReactCommit` 由 React active commit effect 止表，量測不是 setter 時長。
- 非同步啟動初始化只在 active commit 後的 effect 內進入 `InteractionManager.runAfterInteractions`；**所有** `Location.getLastKnownPositionAsync()`（包括不 await 的快取預取）都必須放在 callback 內，transition 前不得啟動 Native API。task 可取消，開始 sequence 在執行入口與 await 邊界校驗，結束騎乘清掉待執行 callback。
- 啟動重設 live trail／坡度／alert 等空值時，若已為空或零必須回傳既有引用；對 refs 同步歸零，避免 no-op state 仍產生 subtree rerender。守衛在 `tests/ride-runtime-performance.test.ts`。
- **Release 建置（R30 最新）：** `.tmp\build-apk-1.0.119.cmd` 在 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`，提供 4 個 `PLAY_UPLOAD_*`、不跑 `expo prebuild`；原位輸出 `android\app\build\outputs\apk\release\app-release.apk`，鎖檔時才用 relocate `android\app\build-apk\outputs\apk\release\app-release.apk`。備份 `.tmp\app-release-1.0.119-arm.apk`；桌面複製 `node scripts\copy-apk-to-worksheet.cjs 1.0.119 10119`，要求 `COPY OK`。最後 app build 1m19s，定案複核 `.tmp\build-1.0.119.log` 50s、三任務 `UP-TO-DATE`、`GRADLE_EXIT=0`；最終 SHA 前 16 碼 `fed669ae74198e0c`；實機仍待使用者驗收。

> ⚠️ 本檔是**使用者指定路徑的鏡像**。權威記憶庫為 `cline_docs/`（本專案以
> `cline_docs/systemPatterns.md` 為準），本檔同步最新架構與建置規範。

## 1. 技術骨幹

- Expo / React Native（`app.config.ts`、`metro.config.js`）＋ expo-router 扁平路由
  （`app/_layout.tsx` 根佈局含 `ExternalGpxReceiver`；`app/(tabs)/` 分頁群組）。
- 地圖：`react-native-webview` 內嵌 Leaflet（`components/leaflet-map.tsx`），與 JS 端以
  postMessage 通訊（`updatePosition`／`updateTrail`／`setBearing`／`mapRotateEnd` …）。
- 定位：`expo-location` 前景 + `expo-task-manager` 背景任務；狀態管理以 `useReducer` 為主。
- 設定：`lib/settings-context.tsx` 的 `DEFAULT_SETTINGS` 是**唯一門檻來源**（畫面不得硬編常數）。
- 測試：vitest（`vitest.config.ts`，排除 `tests/jest/**`），測試檔在 `tests/` 扁平結構，
  命名 `<module>.test.ts`。

## 2. 騎乘熱路徑（`app/(tabs)/map.tsx`，約 8,500 行）

- GPS 回呼必須保持「零 await／零 I/O」，純顯示更新以 `startTransition` 包覆（R23）。
- 活躍軌跡改固定 200 點分塊（`TRAIL_CHUNK_SIZE`），單次追加成本有上界（R23）。
- 按「開始騎乘」（R29）：
  - 立即段只做最輕量 State 更新：`dispatch({type:"START"})`、`setMapRideActive(true)`、
    `selectLocationCameraMode("heading-up", { deferRecenter: true })`（**只切模式、不下鏡頭命令**）、
    觸控鎖、`scheduleRideStartCameraRecenter()`。
  - `selectLocationCameraMode(nextMode, options?)` 的 `options.deferRecenter` 是 R29 新增的可選參數：
    省略時行為與舊版完全相同（切模式＋立即 `recenterForLocationMode`），
    帶 `true` 時只切模式，鏡頭交由 `scheduleRideStartCameraRecenter()` 在 500ms 後對準。
  - 繁重工作一律包在 `InteractionManager.runAfterInteractions`：背景狀態、背景定位
    （TaskManager＋WakeLock）、位置／天氣預取、快照準備；**不可**在延遲區塊重複呼叫立即段已做的 setter。
  - 鏡頭對準延遲 `RIDE_START_CAMERA_DELAY_MS = 500`（`scheduleRideStartCameraRecenter`），
    避免與 expo-location 首次定位的 `animateCamera` 同幀互搶；計時器存於
    `rideStartCameraTimerRef`，於 `finalizeStopRide()` 與卸載 Cleanup effect 清除。
  - 效能探針：`console.time/timeEnd` 標籤 `StartRide_Permission`、`StartRide_Immediate`、
    `StartRide_Deferred_Total`、`_Sync`、`_Location`、`_Weather`、`_BackgroundState`、
    `_BackgroundTracking`（每輪騎乘各一次），實機可於 logcat 觀測。
- 地圖方向：只用最近 GPS COG 與 GPX 前視航向（`calculateCourseOverGround`／
  `resolveNavigationCog`／`stabilizeCogHeading`），**禁用硬體羅盤**；三模式
  heading-up／free-heading／north-up 切換走 `selectLocationCameraMode`。
- 錯誤回報：可恢復問題一律 `reportRecoverableIssue("[Module] …", e)`（`lib/release-safe-log.ts`），
  禁止靜默 catch。

## 3. 本機建置路徑與方法（權威版：`.clinerules` §8；展開版：`memory-bank/build-and-release.md`）

- 產物：
  - 原位（交付來源）：`android\app\build\outputs\apk\release\app-release.apk`
  - relocate 備援：`android\app\build-apk\outputs\apk\release\app-release.apk`
  - 備份：`.tmp\app-release-<versionName>-arm.apk`
  - 桌面交付（§6.5 唯一例外）：`C:\Users\YEE\Desktop\工作表\bike_assistant-<versionName>-<versionCode>-arm-release.apk`
- 建置：`android\gradlew.bat -I ..\.tmp\relocate-app-build.gradle assembleRelease --no-daemon
  --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`（4 個 `PLAY_UPLOAD_*` 簽章環境變數
  缺一不可；log `.tmp\build-<ver>.log`；**不跑** `expo prebuild`）。
- 驗證：`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a`、`aapt2 dump badging`、
  `apksigner verify --print-certs`（V2 SHA-256 固定
  `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`）。
- 交付：`node scripts\copy-apk-to-worksheet.cjs <versionName> <versionCode>` → `COPY OK`。
- **定案複核（R29 新增，原始碼凍結後）**：再跑一次同一支 `assembleRelease`；若
  `:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` **全部 `UP-TO-DATE`**
  ⇒ 交付 APK ＝現行原始碼產物（免重建、免重新交付）；任一任務非 `UP-TO-DATE` 就必須重新 promote／驗證／交付。
  輔助證據：`.tmp\r29-delivery-check.cjs`（四份副本 sha256 相同＋bundle 含本輪專屬字串）、
  `.tmp\r29-source-freshness.cjs`（`NEWER_THAN_APK=0`）。`tests\` 不進 App bundle，建置後才改測試檔不影響交付物。
  展開說明見 `memory-bank/build-and-release.md` §5.1。
- 實機驗收一律由使用者安裝 APK 完成（§6.1 不得啟動模擬器）。

## 4. 硬性限制（`.clinerules` §6）

1. 不得啟動模擬器／Emulator；不得用模擬器做 UI 驗收。
2. 不得用 PowerShell 寫檔；檔案異動一律用 `editor`，指令以 `cmd /c` 或 `.tmp/*.cmd` 包裝。
3. 新增檔案一律放專案內（`cline_docs/`、`scripts/`、`.tmp/`、`tests/`），唯一例外是 APK 交付複製。
