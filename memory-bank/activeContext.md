# activeContext（memory-bank 鏡像）

## 最新狀態（R69：1.0.153／10153 已建置交付，待使用者實機驗收）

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
