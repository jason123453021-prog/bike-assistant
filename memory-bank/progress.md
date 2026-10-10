# progress（memory-bank 鏡像）

## 最新完成輪次（R69：1.0.153／10153，2026-10-10，待實機驗收）

- **需求**：跑步的課表語音指導。
- **現況**：R68 的語音指南是**通用**的（跑步課表已會播報 5 種事件），但**配速目標的語音唸法有缺陷**。
- **問題**：`formatPaceSecPerKm` 產生 `"5:38–5:58 /km"`，**TTS 會唸成「五點三八」**。
- **修正**：`lib\workout-builder.ts` 新增 `splitPaceSecPerKm`；語音改以 i18n 組「每公里 5 分 38 秒 到 5 分 58 秒」。
- **新增 i18n（4 鍵）**：`workouts.voicePaceValue`／`voicePaceTarget`／`voicePaceSpeedUp`／`voicePaceSlowDown`。
- **畫面**：`components\workout-progress-panel.tsx` 新增 `describePaceForSpeech`；`step` 與 `cue` 事件分別改走語音格式。
- **測試**：`tests\workout-builder.test.ts` 24 tests（+1）。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **209 passed (209)**、**1107 passed (1107)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **交付**：1.0.153／10153，APK 54,537,032 bytes、SHA-256[:16] `b5b2f82b83ad4509`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.153-10153-arm-release.apk`（`COPY OK`）。

## R68 完成輪次（1.0.152／10152，2026-10-10，待實機驗收）

- **需求**：訓練課表語音指南。
- **現況**：R60 已有基本語音（僅步驟切換播報一次），本輪擴充為完整語音指南。
- **新增模組**：`lib\workout-voice-guide.ts`（純邏輯）。
- **五種事件**：`start`／`step`／`countdown`（剩 10 秒）／`cue`（偏離持續 20 秒，冷卻 60 秒）／`complete`。
- **純函式**：`resolveWorkoutVoiceEvents`（不修改傳入 state）；`speedKmhToPaceSecPerKm`；`resolveWorkoutPaceCue`。
- **畫面**：`components\workout-progress-panel.tsx` 改用 `voiceStateRef`；`cue` 計算一次，畫面與語音共用。
- **i18n**：13 個 `core-ui.*.json` 新增 `workouts.voiceStart`／`voiceCountdown`／`voiceComplete`。
- **測試**：`tests\workout-voice-guide.test.ts`（15 tests）。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **209 passed (209)**、**1106 passed (1106)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **交付**：1.0.152／10152，APK 54,534,200 bytes、SHA-256[:16] `6797be733159f91b`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.152-10152-arm-release.apk`（`COPY OK`）。

## R67 完成輪次（1.0.151／10151，2026-10-10，待實機驗收）

- **需求**：配速目標（min/km）＋閾值配速設定。
- **設計決策**：`targetValue` 為 **閾值配速的倍數**（1.0 = 閾值配速、1.25 = 比閾值慢 25%、0.92 = 比閾值快 8%）。**數字越大越慢**。
- **型別**：`WorkoutTargetType` 新增 `"pace"`；`TARGET_TYPES` 加入 `"pace"`。
- **常數**：`WORKOUT_PACE_MIN = 0.85`／`WORKOUT_PACE_MAX = 1.4`；`THRESHOLD_PACE_MIN_SEC_PER_KM = 150`／`THRESHOLD_PACE_MAX_SEC_PER_KM = 600`／`DEFAULT_THRESHOLD_PACE_SEC_PER_KM = 300`。
- **新增函式**：`resolveWorkoutTargetPaceSecPerKm`／`formatPaceSecPerKm`／`normalizeThresholdPaceSecPerKm`；`normalizeWorkoutTargetValue` 新增 pace 分支。
- **跑步課表**：`RUNNING_WORKOUT_TEMPLATES` 5 個全部改用 `targetType: "pace"`；`templateStep` 對 pace 設 `targetTolerance: 0.03`。
- **設定**：`lib\settings-context.tsx` 新增 `thresholdPaceSecPerKm: number`（四處）；設定頁新增「閾值配速」列（以分/公里輸入）。
- **UI**：`app\workouts.tsx` 步驟目標三段判斷（功率 → 配速 → RPE）；`components\workout-progress-panel.tsx` 新增 `thresholdPaceSecPerKm` prop；`components\ui\icon-symbol.tsx` 新增 `"figure.run": "directions-run"` 映射。
- **i18n**：13 個 `core-ui.*.json` 改寫 `workouts.runningNote` 值 ＋ 新增 `workouts.targetPace`、`settingsDetail.thresholdPace`／`minutesPerKm`／`thresholdPaceHint`。
- **測試**：`tests\workout-builder.test.ts` 23 tests（+4）。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **209 passed (209)**、**1091 passed (1091)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **交付**：1.0.151／10151，APK 54,529,708 bytes、SHA-256[:16] `07a6c566741d2a92`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.151-10151-arm-release.apk`（`COPY OK`）。

## R66 完成輪次（1.0.150／10150，2026-10-10，待實機驗收）

- **需求**：加入跑步課表清單。
- **設計決策**：跑步課表一律用 **RPE（自覺強度 1–10）** 為目標（多數跑者沒有功率計）。
- **型別**：`WorkoutSport = "cycling" | "running"`；`StructuredWorkout.sport`；`normalizeWorkoutSport` 未知值回 `"cycling"`。
- **新增課表（5 個）**：`RUNNING_WORKOUT_TEMPLATES`（Easy Run／Long Run／Tempo Run／Intervals／Hill Repeats）；`ALL_WORKOUT_TEMPLATES` 為兩組合併。
- **UI**：`app\workouts.tsx` 分兩組顯示；課表卡片抽成 `renderTemplate`（`useCallback`）。
- **i18n**：13 個 `core-ui.*.json` 各新增 `workouts` 3 鍵。
- **測試**：`tests\workout-builder.test.ts` 19 tests（+4）。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **209 passed (209)**、**1087 passed (1087)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **建置交付**：`.tmp\build-apk-1.0.150.cmd`（`BUILD SUCCESSFUL in 6m 2s`／`GRADLE_EXIT=0`）；凍結複核三任務全 `UP-TO-DATE`；APK **54,526,092 bytes**／`ed41efe11fa59cd0`；`COPY OK`；`PIKA_GUARD_OK=1`；`DISTINCT_SHA=1`／`ADDED_OK=1`／`STILL_REMOVED_OK=1`／`KEPT_OK=1`。

## 前次完成輪次（R65：1.0.149／10149，2026-10-10）

- **需求**：課表載入後在**地圖上方**顯示，讓用戶易於使用。
- **問題**：R60 把 `WorkoutProgressPanel` 放在 `RideDashboardPanel` 的 `children` 內 → 只在展開底部面板時才看得到。
- **修正**：`components\map-styles.ts` 新增 `workoutOverlayWrap`（`left: 16`、`right: 76` 避開右側工具列、`zIndex: 35`）；`map.tsx` 從 `RideDashboardPanel` children 移除並改放到 `PinAddressOverlay` 之後的浮動容器（`activeWorkout && !pinSelectMode`）；`workout-progress-panel.tsx` 的 `card` 加陰影（`elevation: 6`）。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **209 passed (209)**、**1083 passed (1083)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **建置交付**：`.tmp\build-apk-1.0.149.cmd`（`BUILD SUCCESSFUL in 6m`／`GRADLE_EXIT=0`）；凍結複核三任務全 `UP-TO-DATE`；APK **54,521,272 bytes**／`d54001c431845997`；`COPY OK`；`PIKA_GUARD_OK=1`；`DISTINCT_SHA=1`／`KEPT_OK=1`／`STILL_REMOVED_OK=1`。

## 前次完成輪次（R64：1.0.148／10148，2026-10-10）

- **需求**：刪除「偵測到可能的事故」功能（R61 加入的摔車偵測）——已完整移除。
- **刪除檔案（4 個）**：`lib\incident-detection.ts`、`components\incident-alert-banner.tsx`、`tests\incident-detection.test.ts`、`tests\incident-detection-ui.test.ts`；備份 `.tmp\r64-removed-incident-detection\`。
- **還原修改**：`map.tsx`（import／state／加速度計 100 ms 訂閱／`confirming` 節拍／`handleIncident*`／`alert` 震動／警示橫幅）；`settings-context.tsx`（2 欄位 × 3 處）；`settings.tsx`（「摔車偵測」區塊）；`map-styles.ts`（`incidentBannerWrap`）；13 個 `core-ui.*.json`（`incident` 8 鍵 ＋ `settingsDetail` 5 鍵）。
- **保留未動**：自動暫停的 500 ms 加速度計訂閱。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **209 passed (209)**、**1082 passed (1082)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **建置交付**：`.tmp\build-apk-1.0.148.cmd`（`BUILD SUCCESSFUL in 6m 3s`／`GRADLE_EXIT=0`）；凍結複核三任務全 `UP-TO-DATE`；APK **54,521,000 bytes**／`09d2d12d20c17334`；`COPY OK`；`PIKA_GUARD_OK=1`；`DISTINCT_SHA=1`／`REMOVED_OK=1`／`STILL_REMOVED_OK=1`／`KEPT_OK=1`。

## 前次完成輪次（R63：1.0.147／10147，2026-10-09）

- **需求 1（顯示地址／地標）**：`RouteWaypoint` 新增 `label`；UI 改 `waypoint.label || t("routeBuilder.waypointLabel", { index })`，不再固定顯示「第 N 點」。
- **需求 2（命名並儲存路線）**：新增 `lib\saved-routes.ts`（本機 AsyncStorage）；`app\route-builder.tsx` 新增路線名稱輸入、「儲存路線」按鈕與「已儲存路線」清單（載入／導航／刪除）；同名儲存視為更新。
- **需求 3（移除最近搜尋）**：`components\pin-address-overlay.tsx` 移除 `recentSearches`；`map.tsx` 移除相關 state／effect／呼叫；`lib\address-search-history.ts` 移除三個函式與兩個常數（只保留型別與 `formatNavigationDataFreshness`）。
- **i18n**：13 個 `core-ui.*.json` 各新增 `routeBuilder` 11 鍵。
- **新增測試**：`saved-routes`（9）；`route-builder` 15 tests（+3）；更新 `address-navigation-enhancements`（改為斷言不得出現最近搜尋）與 `address-search-history`（精簡為 1 test）。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **211 passed (211)**、**1098 passed (1098)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **建置交付**：`.tmp\build-apk-1.0.147.cmd`（`BUILD SUCCESSFUL in 6m 7s`／`GRADLE_EXIT=0`）；凍結複核三任務全 `UP-TO-DATE`；APK **54,538,724 bytes**／`975a5a8da842a45c`；`COPY OK`；`PIKA_GUARD_OK=1`；`DISTINCT_SHA=1`／`ADDED_OK=1`／`REMOVED_OK=1`／`STILL_REMOVED_OK=1`／`KEPT_OK=1`。

## 前次完成輪次（R58～R61：1.0.146／10146，2026-10-09）

- **R58（風險與清理）**：git 還原點（4 commit ＋ `.tmp\bike_assistant-r58-backup.bundle`）；`.tmp\r58-disk-cleanup.cjs` 釋出 **187.9 MB**；`.gitignore` 補 `.expo-export-*/`／`reports/`／`build/`／`pnpm-lock.yaml`；`map.tsx` 移除 12 處未使用 import；修正 3 處 `exhaustive-deps` 真 bug；**全專案 ESLint warnings 60 → 0**。
- **R59（頁面顯示優化）**：`history.tsx` 整頁改為**單一捲動容器**（修復統計面板被 tab bar 遮住且無法捲動）；入口格 5 格改 **3 欄**；搜尋欄上移；`navigate.tsx` 快速動作並排；`workouts.tsx` 新增「開始此課表」。
- **R60（課表套用 ＋ ZWIFT 式提示）**：新增 `lib\workout-session.ts`、`components\workout-progress-panel.tsx`；`resolveWorkoutPowerCue`（±10 W 容差）；`speakWorkoutStep`（與導航語音分開）。
- **R61（摔車偵測接線）**：啟用 R44 死碼 `lib\incident-detection.ts`；新增 `components\incident-alert-banner.tsx`；設定新增 `incidentDetectionEnabled`／`emergencyContactPhone`；加速度計 100 ms 訂閱；`tel:112` 與 `sms:` 救援動作。
- **i18n**：13 個 `core-ui.*.json` 各新增 `workouts` 9 鍵、`incident` 8 鍵、`settingsDetail` 5 鍵。
- **新增測試**：`workout-session`（8）、`workout-progress-panel`（10）、`incident-detection-ui`（7）＝ 25 tests。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **210 passed (210)**、**1088 passed (1088)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **建置交付**：`.tmp\build-apk-1.0.146.cmd`（`BUILD SUCCESSFUL in 6m 38s`／`GRADLE_EXIT=0`）；凍結複核三任務全 `UP-TO-DATE`；APK **54,527,892 bytes**／`6cc7edf5ed832386`；`COPY OK`；`PIKA_GUARD_OK=1`；`DISTINCT_SHA=1`／`ADDED_OK=1`／`KEPT_OK=1`／`STILL_REMOVED_OK=1`。

## 前次完成輪次（R57：1.0.145／10145，2026-10-09）

- 主題：**`map.tsx` 全面抽離（剩餘所有可抽離區塊）**（無新增使用者可見字串）。
- **純函式**：`haversine` → 既有 `lib/power-calc.ts` 的 `haversineDistance`（7 處；勿重複定義）；`windIntensityI18nKey` → `lib/weather-service.ts`。
- **新增元件（7 個）**：`simplified-nav-overlay-live`（28）、`ride-recovery-banner`（58）、`weather-strip`（89）、`ride-control-buttons`（121）、`pin-address-overlay`（114）、`poi-info-card`（145）、`supply-alert-modal`（181）。
- **`map.tsx` 6,513 → 6,069 行**（減少 444 行）。
- **測試同步（14 檔）**：改讀新檔。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors**；全量 Vitest **207 passed (207)**、**1063 passed (1063)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **建置交付**：`.tmp\build-apk-1.0.145.cmd`（`BUILD SUCCESSFUL in 6m 25s`／`GRADLE_EXIT=0`）；凍結複核三任務全 `UP-TO-DATE`；APK **54,496,920 bytes**／`f8e7e1c3fc425f7f`；`COPY OK`；`PIKA_GUARD_OK=1`；`DISTINCT_SHA=1`／`KEPT_OK=1`／`STILL_REMOVED_OK=1`。

## 前次完成輪次（R56：1.0.144／10144，2026-10-09，待實機驗收；`map.tsx` 覆蓋層抽離＋`intermediates` 清理完成、測試全綠）

- 主題：**效能重構（`map.tsx` 覆蓋層抽離）＋ 磁碟清理**（無新增使用者可見字串）。
- **磁碟清理**：`android\app\build\intermediates`（1,145.1 MB）刪除（`.tmp\r56-clean-intermediates.cjs` → `REMOVE OK`）。
- **效能**：`components\sport-picker-modal.tsx`（94 行）、`components\pin-location-card.tsx`（170 行）、`components\touch-guard-overlay.tsx`（70 行）；`map.tsx` 7,071 → 6,779 行（減少 292 行）。
- **測試同步（7 檔）**：改讀新元件（28 tests 通過）。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors**；全量 Vitest **207 passed (207)**、**1063 passed (1063)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **建置交付**：`.tmp\build-apk-1.0.144.cmd`（`BUILD SUCCESSFUL in 6m 40s`／`GRADLE_EXIT=0`）；凍結複核三任務全 `UP-TO-DATE`；APK **54,492,656 bytes**／`166831d7efcf6417`；`COPY OK`；`PIKA_GUARD_OK=1`；`DISTINCT_SHA=1`／`KEPT_OK=1`／`STILL_REMOVED_OK=1`。

## 前次完成輪次（R55：1.0.143／10143，2026-10-09，待實機驗收；效能重構＋磁碟清理＋功能缺口完成、測試全綠）

- 主題：**效能重構 ＋ 磁碟清理 ＋ 功能缺口**（無新增使用者可見字串）。
- **磁碟清理（約 2.7 GB）**：`.tmp\legacy-snapshots\`（697 MB）、歷史 APK 備份（1,870 MB，保留 1.0.142）、`.aab`／`pnpm-audit-production.json`／`apk-check-118/`／舊 `.log`／`.txt`（180 MB）；交付後 `gradlew clean`。
- **功能缺口**：`settings.tsx` 補「類別（energy／water）選擇」UI ＋ 距離觸發驗證；刪除孤兒元件 `components\custom-supply-item-modal.tsx`（備份 `.tmp\r55-removed-orphan\`）。
- **效能**：`components\map-styles.ts`（869 行樣式表）、`components\map-toolbar.tsx`（175 行工具列，`React.memo`）；`map.tsx` 7,964 → 6,986 行；GPS 處理器評估後不抽離。
- **測試同步（14 檔）**：5 檔改檢查 `settings.tsx`、9 檔新增 `mapStylesSource`／`mapToolbarSource`。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors**；全量 Vitest **207 passed (207)**、**1063 passed (1063)** ＝ **0 failed**；`expo export --platform web` → `Exported: dist`。
- **建置交付**：`.tmp\build-apk-1.0.143.cmd`（`BUILD SUCCESSFUL in 6m 26s`／`GRADLE_EXIT=0`）；凍結複核三任務全 `UP-TO-DATE`；APK **54,489,676 bytes**／`e36e46368a7df1c4`；`COPY OK`；`PIKA_GUARD_OK=1`；`DISTINCT_SHA=1`／`KEPT_OK=1`／`STILL_REMOVED_OK=1`。

## 前次完成輪次（R54：1.0.142／10142，2026-10-09，待實機驗收；技術債清理完成、測試全綠）

- 主題：**技術債清理**（純清理，**無使用者可見變更**）。
- **死碼移除（9 檔）**：`lib\heading-lock\heading-lock-system.ts`、`lib\map-interaction\map-interaction-manager.ts`、`lib\ride-recovery\app-startup-recovery.ts`、`lib\auto-pause-fsm.ts`、`lib\gpx-optimizer.ts`、`components\ui\collapsible.tsx`；空目錄一併移除；備份 `.tmp\r54-removed-dead-files\`。
- **孤兒元件**：`components\custom-supply-item-modal.tsx` 保留 + 加註解 + 記錄待辦（`settings.tsx` 缺類別選擇）。
- **scripts 清理（16 檔）**：備份 `.tmp\r54-removed-scripts\`。
- **測試統一**：`tests\jest\` 20 檔扁平化遷移 vitest；`jest.config.cjs`／`tsconfig.jest.json` 刪除；CI 移除 `pnpm test:jest`。
- **基線失敗全修（4 檔 → 0 failed）**：3 檔 CRLF 正規化 ＋ 1 檔時區依賴。
- **守衛斷言同步（6 處）**、**空 catch 補強（23 處加註解）**、**文件整理（16 個 `.md` → `docs\`）**、**ESLint 設定強化（全專案 0 errors）**、**`package.json` version `1.0.2` → `1.0.141`**。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors**；全量 Vitest **207 passed (207)**、**1063 passed (1063)** ＝**0 failed**；`expo export --platform web` → `Exported: dist`。
- **建置**：`.tmp\build-apk-1.0.142.cmd` → `BUILD SUCCESSFUL in 9m 18s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.142-recheck.cmd` → `BUILD SUCCESSFUL in 1m 14s`，三任務全 `UP-TO-DATE`。
- **APK**：54,486,616 bytes、SHA-256[:16] `dfa07ab7c02461f3`；備份 `.tmp\app-release-1.0.142-arm.apk`；桌面 `bike_assistant-1.0.142-10142-arm-release.apk`（`COPY OK`）。
- **交付一致性**：三份 `DISTINCT_SHA=1`、`KEPT_OK=1`、`STILL_REMOVED_OK=1`；`NEWER_THAN_APK=0`。

## 前一輪完成（R53：1.0.141／10141，2026-10-09，待實機驗收；B2 效能重構完成、tsc 0 錯）

- 主題：**完成 B2 效能重構 ＋ 技術債清理**。
- **新增元件**：`components\ride-dashboard-panel.tsx`（儀表板六格／溢位格／摘要列的 memo 葉節點，自行訂閱 `useRideLiveReadings()`）。
- **修改**：`app\(tabs)\map.tsx`（移除 `const live = useRideLiveReadings()`、6 個高頻衍生 memo、`<RideLiveReadings>` JSX、5 個子元件、19 個樣式、5 個無用 import；新增 `SimplifiedNavOverlayLive`）、`components\ride-live-readings.tsx`（`route` 不再逐點複製）、`lib\ride-context.tsx`（8 個空 catch 改 `reportRecoverableIssue`）。
- **技術債清理**：移除死檔 `Database.ts`／`RideScreen.tsx`／`LocationTaskManager.ts`／`RideMetrics.ts` 與散落檔 `fix-map.cjs`／`auto_patch.py`／`test_output.txt`／`test_output2.txt`（備份 `.tmp\r53-removed-dead-files\`）；`DashMetric` 的 `state: any` 改為 `DashboardMetricState`。
- **B2 狀態：完成**。`MapScreen` 已完全不再呼叫 `useRideLiveReadings()`。
- **測試**：新增 `tests\ride-dashboard-panel.test.ts`（6 tests）；更新 `tests\professional-meter-safety-performance.test.ts`、`tests\weather-refresh-policy.test.ts`。
- **驗證**：`tsc --noEmit` **0 錯**；改動檔 ESLint 0 errors 0 warnings；全量 Vitest **4 failed／183 passed (187)**、**4 failed／956 passed (960)**（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- **建置**：`.tmp\build-apk-1.0.141.cmd` → `BUILD SUCCESSFUL in 17m 50s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.141-recheck.cmd` → `BUILD SUCCESSFUL in 2m 3s`，三任務全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,487,236 bytes、SHA-256[:16] `12c8254298de5493`、mtime `2026-10-09T00:07:34.342Z`；備份 `.tmp\app-release-1.0.141-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.141-10141-arm-release.apk`（舊 1.0.140 已刪、`COPY OK`）。
- **一致性**：`.tmp\r53-delivery-check.cjs` → 三份皆 `12c8254298de5493`、`DISTINCT_SHA=1`、`ADDED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；`NEWER_THAN_APK=0`。

## 前一輪（R52：1.0.140／10140，2026-10-08，待實機驗收）

- 主題：**B2 效能重構 ＋ 紀錄頁面整理**（①處理 R41 遺留的 `map.tsx` B2 效能破口 ②紀錄頁面優化）。
- **新增元件**：`components\supply-progress-panel.tsx`（補給進度區塊的 memo 葉節點，自行訂閱 `useRideLiveReadings()`）。
- **修改**：`app\(tabs)\map.tsx`（移除約 190 行補給 JSX、12 個樣式、5 個 `live` 衍生純計算與 2 個無用 import）、`app\(tabs)\history.tsx`（五個入口改兩欄格狀＋`HISTORY_ENTRIES` 常數；卡片新增 `cardTitleRow`）。
- **順帶修正**：手動能量間隔標籤由硬編中文 `"能量時間"` 改走 `t("dashboard.energyCountdown")`。
- **測試更新**：`tests\supply-loss-readout.test.ts`、`tests\supply-loss-dashboard-ui.test.ts`、`tests\ride-runtime-performance.test.ts`。
- **驗證**：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors 0 warnings；全量 Vitest **4 failed／182 passed (186)**、**4 failed／950 passed (954)**（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- **建置**：`.tmp\build-apk-1.0.140.cmd` → `BUILD SUCCESSFUL in 6m 2s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.140-recheck.cmd` → `BUILD SUCCESSFUL in 48s`，三任務全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,485,748 bytes、SHA-256[:16] `9c260ec275ca498a`、mtime `2026-10-08T16:41:01.564Z`；備份 `.tmp\app-release-1.0.140-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.140-10140-arm-release.apk`（舊 1.0.139 已刪、`COPY OK`）。
- **一致性**：`.tmp\r52-delivery-check.cjs` → 三份皆 `9c260ec275ca498a`、`DISTINCT_SHA=1`、`ADDED_OK=1`、`REFACTOR_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；`NEWER_THAN_APK=0`。
- **未完成（誠實記錄）**：`MapScreen` 仍保留 `useRideLiveReadings()`，需再抽 2 個葉節點（約 440 行）才能完全移除。

## 前一輪（R51：1.0.139／10139，2026-10-08，待實機驗收；8 項功能清單全部完成）

- 主題：**分段 Segments ＋ 結構化課表**（使用者核准的 8 項功能清單第 7、8 項，最後兩項）。
- **新增純邏輯模組**：`lib\segments.ts`、`lib\workout-builder.ts`。
- **新增頁面**：`app\segments.tsx`、`app\workouts.tsx`；**修改**：`app\_layout.tsx`（註冊路由）、`app\(tabs)\history.tsx`（兩個入口按鈕）、`components\ui\icon-symbol.tsx`（`flag.checkered`／`list.bullet.rectangle`）、`lib\ride-context.tsx`（`saveRecord` 分段偵測寫入）。
- **複用既有資產**：`RideRecord.segmentAchievements`（R1 起即存在但從未被寫入的死欄位，本輪首次啟用）、`lib\local-activity-insights.ts` 的 `buildLocalActivityHighlights`、`lib\training-load.ts` 的 `AdaptiveWorkoutType`。
- **i18n**：13 個 `core-ui.*.json` 各新增 `segments`（26 鍵）與 `workouts`（16 鍵）；頂層鍵 12 → 14。
- **新增測試**：`tests\segments.test.ts`（18）、`tests\workout-builder.test.ts`（15）＝ 33 tests。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors（`lib\ride-context.tsx` 的 6 個 `catch (_) {}` 警告已用 `git show HEAD:` 證實為既有）；全量 Vitest **4 failed／182 passed (186)**、**4 failed／950 passed (954)**（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\build-apk-1.0.139.cmd` → `BUILD SUCCESSFUL in 6m 29s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.139-recheck.cmd` → `BUILD SUCCESSFUL in 55s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,485,152 bytes、SHA-256[:16] `2fc2302f8e17e152`、mtime `2026-10-08T11:34:58.578Z`；備份 `.tmp\app-release-1.0.139-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.139-10139-arm-release.apk`（舊 1.0.138 已刪、`COPY OK`）。
- 一致性（新增輪專用）：`.tmp\r51-delivery-check.cjs` → 三份皆 `2fc2302f8e17e152`、`DISTINCT_SHA=1`、`ADDED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；`NEWER_THAN_APK=0`。
- **8 項功能清單狀態：全部完成**（R48 訓練負荷／功率曲線、R49 目標／裝備、R50 路線建立／離線地圖、R51 分段／課表）。
- **未實作（需後端或原生模組）**：BLE 感測器（需 `expo prebuild`）、團騎即時位置與車對車訊息（需 relay 伺服器）。

## 前次完成輪次（R50：1.0.138／10138，2026-10-08，待實機驗收）

- 主題：**路線建立（多點）＋ 離線地圖**（使用者核准的 8 項功能清單第 5、6 項）。
- **新增純邏輯模組**：`lib\route-builder.ts`。
- **擴充**：`lib\route-service.ts`（`RouteResult.elevations`、`hasUsableRouteWaypoints`、`fetchBikeRouteViaWaypoints` 等）。
- **新增頁面**：`app\route-builder.tsx`；**修改**：`app\_layout.tsx`（註冊路由）、`app\(tabs)\navigate.tsx`（入口按鈕）、`components\leaflet-map.tsx`（IndexedDB 圖磚快取）。
- **複用既有資產**：`lib\gpx-context.tsx` 的 `setSharedRoute`、`lib\gpx-parser.ts` 的 `GpxRoute`／`GpxPoint`。
- **i18n**：13 個 `core-ui.*.json` 各新增 `routeBuilder`（26 鍵）；頂層鍵 11 → 12。
- **新增測試**：`tests\route-builder.test.ts`（13）、`tests\offline-map-cache.test.ts`（7）；**更新** `tests\route-service.test.ts`（+5，共 18）＝ 25 tests。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors 0 warnings；全量 Vitest **4 failed／180 passed (184)**、**4 failed／917 passed (921)**（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\build-apk-1.0.138.cmd` → `BUILD SUCCESSFUL in 6m 21s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.138-recheck.cmd` → `BUILD SUCCESSFUL in 1m 30s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,442,080 bytes、SHA-256[:16] `aa159c0a02fce3cd`、mtime `2026-10-08T10:39:19.206Z`；備份 `.tmp\app-release-1.0.138-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.138-10138-arm-release.apk`（舊 1.0.137 已刪、`COPY OK`）。
- 一致性（新增輪專用）：`.tmp\r50-delivery-check.cjs` → 三份皆 `aa159c0a02fce3cd`、`DISTINCT_SHA=1`、`ADDED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；`NEWER_THAN_APK=0`。
- **下一輪候選（尚餘 2 項）**：⑦ 分段 Segments ⑧ 結構化課表 → R51。

## 前次完成輪次（R49：1.0.137／10137，2026-10-08，待實機驗收）

- 主題：**目標／挑戰／年度統計 ＋ 裝備追蹤／保養提醒**（使用者核准的 8 項功能清單第 3、4 項）。
- **新增純邏輯模組**：`lib\ride-goals.ts`、`lib\gear-store.ts`。
- **新增頁面**：`app\goals.tsx`、`app\gear.tsx`；**修改**：`app\_layout.tsx`（註冊路由）、`app\(tabs)\history.tsx`（兩個入口按鈕）、`components\ui\icon-symbol.tsx`（`target`／`wrench.and.screwdriver.fill`）。
- **複用既有資產**：`lib\activity-stats.ts` 的 `calculateYearlyStats`／`formatStatDistanceKm`／`resolveRecordMovingTimeSec`、`lib\power-calc.ts` 的 `formatDuration`。
- **i18n**：13 個 `core-ui.*.json` 各新增 `goals`（32 鍵）與 `gear`（27 鍵）；頂層鍵 9 → 11。
- **新增測試**：`tests\ride-goals.test.ts`（16）、`tests\gear-store.test.ts`（19）＝ 35 tests。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors 0 warnings；全量 Vitest **4 failed／178 passed (182)**、**4 failed／892 passed (896)**（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\build-apk-1.0.137.cmd` → `BUILD SUCCESSFUL in 6m 33s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.137-recheck.cmd` → `BUILD SUCCESSFUL in 57s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,397,400 bytes、SHA-256[:16] `7efda7129d45c1df`、mtime `2026-10-08T09:44:40.308Z`；備份 `.tmp\app-release-1.0.137-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.137-10137-arm-release.apk`（舊 1.0.136 已刪、`COPY OK`）。
- 一致性（新增輪專用）：`.tmp\r49-delivery-check.cjs` → 三份皆 `7efda7129d45c1df`、`DISTINCT_SHA=1`、`ADDED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；`NEWER_THAN_APK=0`。
- **下一輪候選（尚餘 4 項）**：⑤ 路線建立（多點）⑥ 離線地圖 ⑦ 分段 Segments ⑧ 結構化課表。

## 前次完成輪次（R48：1.0.136／10136，2026-10-08，待實機驗收）

- 主題：**訓練分析頁 — CTL／ATL／TSB 圖表 ＋ 跨活動功率曲線**（使用者核准的 8 項功能清單第 1、2 項）。
- **新增純邏輯模組**：`lib\chart-scale.ts`、`lib\ride-history-index.ts`、`lib\power-curve.ts`。
- **新增元件**：`components\line-chart.tsx`、`components\training-load-chart.tsx`、`components\power-curve-chart.tsx`。
- **新增頁面**：`app\training-analysis.tsx`；**修改**：`app\_layout.tsx`（註冊路由）、`app\(tabs)\history.tsx`（入口按鈕）。
- **複用既有資產**：`lib\training-load.ts`（原本 0 UI 消費者）、`lib\activity-stats.ts` 的 `resolveRecordMovingTimeSec`。
- **i18n**：13 個 `core-ui.*.json` 各新增 `training` 區塊（28 鍵；頂層鍵 8 → 9）。
- **新增測試**：`tests\chart-scale.test.ts`（12）、`tests\ride-history-index.test.ts`（10）、`tests\power-curve.test.ts`（11）＝ 33 tests。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors 0 warnings；全量 Vitest **4 failed／176 passed (180)**、**4 failed／857 passed (861)**（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\build-apk-1.0.136.cmd` → `BUILD SUCCESSFUL in 12m 56s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.136-recheck.cmd` → `BUILD SUCCESSFUL in 1m 30s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,353,992 bytes、SHA-256[:16] `0692453e1cff6db9`、mtime `2026-10-08T08:43:35.892Z`；備份 `.tmp\app-release-1.0.136-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.136-10136-arm-release.apk`（舊 1.0.135 已刪、`COPY OK`）。
- 一致性（新增輪專用）：`.tmp\r48-delivery-check.cjs` → 三份皆 `0692453e1cff6db9`、`DISTINCT_SHA=1`、`ADDED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；`NEWER_THAN_APK=0`。
- **下一輪候選（尚餘 6 項）**：③ 目標／挑戰／年度統計 ④ 裝備追蹤／保養提醒 ⑤ 路線建立（多點）⑥ 離線地圖 ⑦ 分段 Segments ⑧ 結構化課表。

## 前次完成輪次（R47：1.0.135／10135，2026-10-08，待實機驗收）

- 主題：**移除「完賽獎勵」功能**（使用者要求）。
- **刪除 5 個檔案**：`lib\ride-rewards-store.ts`、`app\ride-rewards.tsx`、`tests\ride-rewards-store.test.ts`、`lib\climb-badges.ts`、`tests\climb-badges.test.ts`；備份於 `.tmp\r47-removed-ride-rewards\`。
- **還原修改**：`app\(tabs)\map.tsx`（`router` import、3 組 imports、騎乘結束獎勵寫入區塊、工具列「完賽獎勵」按鈕）、`lib\climb-pro.ts`（4 個獎勵輔助函式 ＋ `haversineDistance` import；`resolveUpcomingClimbInfo` 保留）、13 個 `core-ui.*.json`（移除 `rewards` 區塊）。
- **保留未動**：`lib\incident-detection.ts`（摔車偵測）、`lib\group-ride.ts`（團騎資料層）、`lib\climb-profile-chart.ts`／`lib\route-power-plan.ts`（R45 其餘功能）。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors 0 warnings；全量 Vitest **4 failed／173 passed (177)**、**4 failed／824 passed (828)**（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\build-apk-1.0.135.cmd` → `BUILD SUCCESSFUL in 6m 6s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.135-recheck.cmd` → `BUILD SUCCESSFUL in 2m 26s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,311,100 bytes（比 1.0.134 少 21,612 bytes）、SHA-256[:16] `da3c4b424429e165`、mtime `2026-10-08T06:28:18.726Z`；備份 `.tmp\app-release-1.0.135-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.135-10135-arm-release.apk`（舊 1.0.134 已刪、`COPY OK`）。
- 一致性（移除輪專用，三層）：`.tmp\r47-delivery-check.cjs` → 三份皆 `da3c4b424429e165`、`DISTINCT_SHA=1`、`REMOVED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；`NEWER_THAN_APK=0`。
- **⚠️ 改 `map.tsx` 必看的兩個守衛測試**：①`tests\deprecated-ui-style-migration.test.ts` 禁止 JSX `pointerEvents=`（一律寫在 style 物件）②`tests\map-heading-stability-ui.test.ts` 禁止 `map.tsx` 出現 `speakNavigationGuidance`（新語音要另開函式）。

## 前次完成輪次（R46：1.0.134／10134，2026-10-08，待實機驗收）

- 主題：**移除「路況危險回報」功能**（使用者要求）。
- **刪除 6 個檔案**：`lib\road-hazard.ts`、`lib\road-hazard-store.ts`、`components\road-hazard-alert-banner.tsx`、`tests\road-hazard.test.ts`、`tests\road-hazard-alert.test.ts`、`tests\road-hazard-store.test.ts`；備份於 `.tmp\r46-removed-road-hazard\`。
- **還原修改**：`lib\feedback-service.ts`（移除 `speakHazardAlert`）、`app\(tabs)\map.tsx`（移除 imports／state／effect／3 個 callback／GPS 取樣呼叫／工具列按鈕／警示橫幅／回報 Modal／4 個樣式）、13 個 `core-ui.*.json`（移除 `hazard` 區塊）。
- **保留未動**：`lib\incident-detection.ts`（摔車偵測）、`lib\climb-badges.ts`、`lib\group-ride.ts`、`lib\climb-profile-chart.ts`／`lib\route-power-plan.ts`／`lib\ride-rewards-store.ts`。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors 0 warnings；全量 Vitest **4 failed／175 passed (179)**、**4 failed／840 passed (844)**（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\build-apk-1.0.134.cmd` → `BUILD SUCCESSFUL in 11m 2s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.134-recheck.cmd` → `BUILD SUCCESSFUL in 1m 55s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,332,712 bytes（比 1.0.133 少 17,508 bytes）、SHA-256[:16] `6e6a9b778e3d9362`、mtime `2026-10-08T05:28:27.898Z`；備份 `.tmp\app-release-1.0.134-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.134-10134-arm-release.apk`（舊 1.0.133 已刪、`COPY OK`）。
- 一致性（移除輪專用）：`.tmp\r46-delivery-check.cjs` → 三份皆 `6e6a9b778e3d9362`、`DISTINCT_SHA=1`、`REMOVED_OK=1`、`KEPT_OK=1`；`NEWER_THAN_APK=0`。
- **⚠️ 改 `map.tsx` 必看的兩個守衛測試**：①`tests\deprecated-ui-style-migration.test.ts` 禁止 JSX `pointerEvents=`（一律寫在 style 物件）②`tests\map-heading-stability-ui.test.ts` 禁止 `map.tsx` 出現 `speakNavigationGuidance`（新語音要另開函式）。

## 前次完成輪次（R45：1.0.133／10133，2026-10-08，待實機驗收）

- 主題：**社群與團騎（路況危險回報＋語音／畫面警示、爬坡排行榜、完賽獎勵徽章、團騎資料層）＋ 頂級訓練與導航（動態 Power Guide 路線功率指引、無須匯入路線的 ClimbPro＋坡度剖面圖）**。
- **可行性分析**：✅ 本機完整＝路況回報（含語音／畫面警示）、爬坡排行榜（個人 PB）、完賽獎勵徽章、動態 Power Guide、無須匯入路線的 ClimbPro；❌ 需後端＝**車對車訊息發送**與**隊友即時位置**（只交付 `lib\group-ride.ts` 資料層 ＋ `GroupRideTransport` 介面 ＋ 純邏輯，**不假造連線**）。
- **新增純邏輯模組（5 個）**：`lib\road-hazard-store.ts`（險情本機儲存）、`lib\climb-profile-chart.ts`（剖面 → 圖表資料）、`lib\route-power-plan.ts`（路線前瞻功率規劃）、`lib\ride-rewards-store.ts`（徽章與爬坡排行持久化）、`lib\group-ride.ts`（團騎資料模型 ＋ 傳輸介面 ＋ 純邏輯）。
- **既有模組擴充**：`lib\road-hazard.ts`（`resolveHazardAlert` 300 m 提前警示 ＋ 10 分播報冷卻）、`lib\climb-pro.ts`（`resolveUpcomingClimbInfo`／`buildClimbProfileFromRoute`／`resolveClimbDurationSec`／`resolveHardestClimbCategory`）、`lib\feedback-service.ts`（`speakHazardAlert`）。
- **UI**：新增 `components\road-hazard-alert-banner.tsx`、`components\climb-profile-chart.tsx`（純 View，不新增繪圖依賴）、`app\ride-rewards.tsx`；`components\ride-insight-panel.tsx` 加剖面圖／前方爬坡／路線功率；`app\(tabs)\map.tsx` 加「回報路況」（騎乘中）與「完賽獎勵」（非騎乘）按鈕、回報 Modal、`checkRoadHazardProximity`、警示橫幅、騎乘結束寫入徽章與爬坡成績。
- **i18n**：13 個 `core-ui.*.json` 各補 `hazard.*`（11）、`insight.climbAheadLabel`／`climbAhead`／`routePowerLabel`／`routePowerAhead`（4）、`rewards.*`（12）。
- 測試：新增 6 檔 43 tests。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors 0 warnings；全量 Vitest **4 failed／178 passed (182)**、**4 failed／860 passed (864)**（既有基線 4 檔／4 tests、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\build-apk-1.0.133.cmd` → `BUILD SUCCESSFUL in 7m 18s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.133-recheck.cmd` → `BUILD SUCCESSFUL in 1m 4s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,350,220 bytes、SHA-256[:16] `5f7c0d729330081b`、mtime `2026-10-08T03:15:47.724Z`；備份 `.tmp\app-release-1.0.133-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.133-10133-arm-release.apk`（舊 1.0.132 已刪、`COPY OK`）。
- **⚠️ 改 `map.tsx` 必看的兩個守衛測試**：①`tests\deprecated-ui-style-migration.test.ts` 禁止 JSX `pointerEvents=`（一律寫在 style 物件）②`tests\map-heading-stability-ui.test.ts` 禁止 `map.tsx` 出現 `speakNavigationGuidance`（新語音要另開函式）。

## 前次完成輪次（R44：1.0.132／10132，2026-10-08，待實機驗收）

- 主題：**核心騎乘洞察（即時體力／功率指導／ClimbPro／適應性訓練）＋ 安全與徽章（事故偵測／路況回報／爬坡排行徽章）**。
- **可行性分析**：✅ 本機完整＝體力／功率指導／ClimbPro／補給（R43 已有）／適應性訓練；⚠️ 本機部分＝事故偵測（發訊需 SMS／後端）、路況回報（社群共享需後端）、爬坡排行徽章（跨使用者需後端）；❌ 需後端＝**群聊與位置共享**、**LiveTrack**（已在模組檔頭明確標示，資料結構可直接序列化上傳）。
- **新增純邏輯模組（8 個）**：`lib\stamina-model.ts`（W′bal／Skiba 2012 恢復）、`lib\power-guide.ts`（建議目標功率）、`lib\climb-pro.ts`（爬坡偵測與分級）、`lib\training-load.ts`（CTL／ATL／TSB ＋ 適應性建議）、`lib\incident-detection.ts`（摔車狀態機）、`lib\road-hazard.ts`（路況險情本機模型）、`lib\climb-badges.ts`（7 種徽章＋爬坡排行）。
- **UI**：新增 `components\ride-insight-panel.tsx`（葉節點，獨立訂閱高頻讀數 ＋ 1 秒節拍，避免主頁面每秒重繪）；`app\(tabs)\map.tsx` 新增 `headwindMsRef` 並在展開面板渲染。
- **設定**：`lib\settings-context.tsx` 新增 `criticalPowerW`／`wPrimeJ` 與四個功能開關（舊資料預設開啟）。
- **i18n**：13 個 `core-ui.*.json` 各補 `insight.*` 7 個字串。
- 測試：新增 8 檔 58 tests。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors；全量 Vitest **4 failed／172 passed (176)**（既有基線 4 檔、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\build-apk-1.0.132.cmd` → `BUILD SUCCESSFUL in 5m 38s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.132-recheck.cmd` → `BUILD SUCCESSFUL in 47s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,302,376 bytes、SHA-256[:16] `14c872c4d74662cf`、mtime `2026-10-08T01:40:44.402Z`；備份 `.tmp\app-release-1.0.132-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.132-10132-arm-release.apk`（舊 1.0.131 已刪、`COPY OK`）。
- 一致性：`.tmp\r44-delivery-check.cjs` → 三份皆 `14c872c4d74662cf`、`DISTINCT_SHA=1`、R44 標記 6 個全 `FOUND`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 待使用者實機驗收：①展開面板可見「即時體力 %」與體力條，且隨功率升降 ②「建議功率」隨坡度與風變化 ③進入爬坡時顯示分級與剩餘距離／坡度 ④設定頁可調整 CP／W′ 與四個功能開關。

## 前次完成輪次（R43：1.0.131／10131，2026-10-07，待實機驗收）

- 主題：**自動調暗觸控還原 ＋ 補給／補水絕對時間倒數制 ＋ 設定頁邏輯優化**（使用者三項需求）。
- **任務 A（自動調暗觸控還原）**：根因 3 處 —— ①`onUserInteraction()` 只掛在 `map.tsx` 根 `View.onTouchStart`，觸控鎖全螢幕遮罩與工具列按鈕都沒觸發 ②Leaflet WebView 吃掉觸控（不冒泡到 RN 根 View）③`wakeUp()` 在 `rideSessionActive === false` 時直接 return。修法：`smart-power-saving-system.ts` 抽出 `BrightnessAdapter`＋`createForTesting()`、`wakeUp()` 一律還原；`leaflet-map.tsx` 新增 `onUserInteraction` prop＋HTML 端 `document` 觸控回報（500ms 節流）＋容器 `onTouchStart`；`map.tsx` 新增 `handleMapUserInteraction` 並補觸控鎖遮罩與工具列按鈕。
- **任務 B（倒數制）**：新增 `lib\supply-countdown-round.ts`（絕對時間倒數純函式，長度夾 5–90 分）；`smart-supply-plan.ts` `deriveCountdowns` 納入 `roundEffort` 與暫停補償；`map.tsx` 每秒檢查改 `isSupplyCountdownDue`（暫停不停止）、GPS 樣本 `createSupplyCountdownRound`、確認後 `restartSupplyCountdownRound`（只重設該類別）；儀表主數值改倒數、次要文字顯示實際流失；背景改以 `smartCalorieCountdownDueAtMs`／`smartWaterCountdownDueAtMs` 判定；`feedback-service.ts` 新增 `scheduleSmartSupplyDueNotification`（DATE trigger）確保背景靜止也能準時提醒；13 個 `core-ui.*.json` 各補 4 個 `dashboard.*` 倒數字串。
- **任務 C（設定頁優化）**：`settings-context.tsx` 新增 `settingsRef`、400ms 去抖持久化（進背景／卸載強制 flush）、`applySettings`；更新函式改 `useCallback`；Provider value 改 `useMemo`。`settings.tsx` 三個推導值改 `useMemo`；兩個數字輸入改「本地草稿 + `onEndEditing`／`onBlur` 提交」；兩個滑桿改「`onValueChange` 只更新草稿、`onSlidingComplete` 才提交」。
- 測試：新增 3 檔 19 tests；改寫／更新 15 個既有測試檔。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors；全量 Vitest **4 failed／164 passed (168)**（既有基線 4 檔、0 回歸）；`expo export --platform web` → `BUILD_EXIT=0`。
- 建置：`.tmp\build-apk-1.0.131.cmd` → `BUILD SUCCESSFUL in 15m 36s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.131-recheck.cmd` → `BUILD SUCCESSFUL in 2m 22s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,285,256 bytes、SHA-256[:16] `c2081aac4ce8cc98`、mtime `2026-10-07T15:28:30.774Z`；備份 `.tmp\app-release-1.0.131-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.131-10131-arm-release.apk`（舊 1.0.130 已刪、`COPY OK`）。
- 一致性：`.tmp\r43-delivery-check2.cjs` → 三份皆 `c2081aac4ce8cc98`、`DISTINCT_SHA=1`、R43 標記 7 個全 `FOUND`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 待使用者實機驗收：①自動調暗後觸控地圖／觸控鎖遮罩／工具列按鈕，亮度立即恢復；停止騎乘後不再殘留調暗 ②智慧補給／補水儀表顯示倒數，歸零才彈窗，暫停時倒數仍前進，按下「已補給／已補水」後才重算下一輪 ③背景／鎖屏時倒數歸零仍能收到通知 ④設定頁拖曳滑桿與輸入數字時不再卡頓，離開頁面後設定仍保留。

## 前次完成輪次（R42：1.0.130／10130，2026-10-07，待實機驗收）

- 主題：**顯示數據一致性與體驗優化**（使用者貼出導航頁／路線分析頁／騎乘記錄頁三張截圖問「這裡面顯示的所有功能數據還有優化的空間嗎?」，拍板全部 4 階段）。
- **4 項「顯示與計算不一致」**：①`map.tsx` `updateWeather` 漏濕度（`calcAirDensity(w.temperature)`），與 `resolveInitialWeather` 不一致，且該值直接餵給功率計算 ②`navigate.tsx` 卡片顯示 current 溫濕度、空氣密度卻用 forecast 平均且忽略濕度 ③`history.tsx` 週/月統計距離 `toFixed(1)` 讓 40 m 顯示成「0.0 km」 ④`history.tsx` 卡片時間是 elapsed、均速是 moving 基準（0.04 km ÷ 160 s = 0.9 km/h 卻顯示 3.4 km/h）。
- **另發現**：`headingRef` 預設 0（正北），未騎乘時仍算相對風向 → 風向 78° 被誤判成「左側風」。
- **修法**：1.1 補 `w.humidity`；1.2 顯示用空氣密度改以 `routeWeather` 即時溫濕度計算；1.3 新增 `formatStatDistanceKm`；1.4 新增 `getAbsoluteWindLabel`／`getCompassLabel`／`getWindIntensity`；2.1 `history.weekStats` 改「近 7 日」；2.2 空氣密度 `toFixed(3)`；2.3 FTP 標示來源；2.4 風向加方位；2.5 無需改字串；3.1 卡片時間改移動時間＋「移動均速」；3.2 `calculateStats` 均速／配速改以移動時間為分母；4.1 加降雨機率；4.2 加風強文字（微風／和風／強風）；4.3 `WEATHER_INTERVAL` 10 分 → 5 分＋移動 ≥3 km 觸發；4.4 未開始功率顯示 `--`。
- 測試：新增 4 檔 17 tests；更新 `tests\\multi-sport-stats.test.ts`（+1）。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors；目標 12 檔 43 passed；全量 Vitest **4 failed／161 passed (165)、4 failed／740 passed (744)**（既有基線 4 檔、0 回歸）；`expo export --platform web` 成功。
- 建置：`.tmp\\build-apk-1.0.130.cmd` → `BUILD SUCCESSFUL in 5m 39s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\\build-apk-1.0.130-recheck.cmd` → `BUILD SUCCESSFUL in 54s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\\app\\build\\outputs\\apk\\release\\app-release.apk`＝54,278,620 bytes、SHA-256[:16] `2e42695b38fc072d`、mtime `2026-10-07T04:52:04.726Z`；備份 `.tmp\\app-release-1.0.130-arm.apk`（`PROMOTE OK`）；桌面 `C:\\Users\\YEE\\Desktop\\工作表\\bike_assistant-1.0.130-10130-arm-release.apk`（舊 1.0.129 已刪、`COPY OK`）。
- 一致性：`.tmp\\r42-delivery-check.cjs` → 三份皆 `2e42695b38fc072d`、`DISTINCT_SHA=1`、R42 標記全 `FOUND`；`.tmp\\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 待使用者實機驗收：①未開始騎乘時天氣列顯示「東風 20 km/h 和風」而非「左側風」②路線頁空氣密度與顯示的溫濕度一致（3 位小數）③FTP 標示「（預設值）」④騎乘記錄卡片時間與均速基準一致（移動時間＋移動均速）⑤本週統計 40 m 顯示「40 m」而非「0.0 km」⑥未開始時功率顯示 `--`。

## 前次完成輪次（R41：1.0.129／10129，2026-10-07，待實機驗收）

- 主題：**非破壞性深度優化與邊緣錯誤（Edge Case）預防**（四維度：數據與演算法精準度／React 效能與無效渲染／記憶體洩漏與防呆／邊緣錯誤預防）。
- **範圍決策（使用者拍板）**：只做零風險項（B1、B3）；**B2（`app\\(tabs)\\map.tsx` 直接 `useRideLiveReadings()` 導致整頁重繪）留待下一輪單獨評估**。
- **新增純模組**：`lib\\numeric-aggregate.ts`（`maxOf`／`minOf`／`maxOfOr`／`minOfOr`）、`lib\\geo-distance.ts`（`clampHaversineTerm`）。
- **A1**：實測 Node 22／V8 在 20 萬元素時 `Math.max(...arr)` 拋 `RangeError`；替換 12 處展開運算子（`ride-record-normalizer.ts`、`gpx-export.ts`、`ride-share-card-svg.ts`、`ride-context.tsx`、`activity-stats.ts` ×4、`auto-personal-metrics.ts`、`ftp-recommendation.ts`、`personal-bests.ts`）。
- **A2**：修 10 處 Haversine `Math.sqrt(1 - a)` 浮點 NaN（`power-calc.ts`、`track-point-quality.ts`、`ride-splits.ts`、`activity-analysis-data.ts`、`cog-navigation.ts`、`ride-record-normalizer.ts`、`elevation-bands.ts`、`fit-export.ts`、`gpx-optimizer.ts`、`route-service.ts`）；`background-location.ts` 內聯夾制。
- **A3**：`calcAirDensity`／`airDensity` 先夾溫度 −60～60 °C、濕度 0～100 %。
- **A4／A5**：`decimateRoute` 改 `Set` 去重（O(n²) → O(n)）；`recentRouteForVam` 依賴改 `[state.route]`。
- **B1／B3**：`RideContext.Provider` value 改 `useMemo`；`leaflet-map.tsx` 的 `handleMessage` 改 `useCallback`。
- **C1～C4**：`map.tsx` 新增 `screenMountedRef`／`backgroundTrackingRetryTimerRef`；卸載 cleanup 補齊天氣輪詢、BG-4 重試、防誤觸鎖 4 個計時器、自訂補給 tracker 計時器。
- **C5／C6**：`feedback-service.ts` 4 處、`background-location.ts` 8 處 `catch {}` 改 `reportRecoverableIssue`（release 為 no-op）。
- **D1～D3**：`settings-context.tsx` 補 `.catch`；`sport-metrics.ts` 防 `NaN:NaN`；`ride-context.tsx` 新增 `parseStoredRecords`＋`saveRecord` 儲存失敗只回報。
- 測試：新增 4 檔 35 tests；更新 `tests\\moving-time-gps-integrity.test.ts`。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors；全量 Vitest **4 failed／157 passed (161)、4 failed／722 passed (726)**（既有基線 4 檔、0 回歸）；`expo export --platform web` 成功。
- 建置：`.tmp\\build-apk-1.0.129.cmd` → `BUILD SUCCESSFUL in 5m 33s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\\build-apk-1.0.129-recheck.cmd` → `BUILD SUCCESSFUL in 53s`，三任務全 `UP-TO-DATE`。
- APK：原位 `android\\app\\build\\outputs\\apk\\release\\app-release.apk`＝54,275,716 bytes、SHA-256[:16] `9747d68abfd39224`、mtime `2026-10-06T18:17:46.837Z`；備份 `.tmp\\app-release-1.0.129-arm.apk`（`PROMOTE OK`）；桌面 `C:\\Users\\YEE\\Desktop\\工作表\\bike_assistant-1.0.129-10129-arm-release.apk`（舊 1.0.128 已刪、`COPY OK`）。
- 一致性：`.tmp\\r41-delivery-check.cjs` → 三份皆 `9747d68abfd39224`、`DISTINCT_SHA=1`、R41 標記全 `FOUND(utf16le)`；`.tmp\\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 待使用者實機驗收：①一般騎乘紀錄／統計／補給提醒與 1.0.128 行為一致 ②長騎乘儲存與 GPX／FIT 匯出正常 ③分享卡產生正常 ④離開地圖頁再回來不殘留計時器。

## 前次完成輪次（R40：1.0.128／10128，2026-10-06，待實機驗收）

- 主題：**①按下開始後 APP 必須持續運作（前台／後台）到按下結束騎乘 ②「內湖→新莊」路線為何走台北橋而非華江橋**。
- **需求 1 根因**：`lib\background-location.ts` 背景任務在 `idle_monitor` 偵測到重新移動時先 `Location.stopLocationUpdatesAsync()` 再 `Location.startLocationUpdatesAsync(..., foregroundService)`；expo-location 原生 `LocationModule.kt` 在 `!AppForegroundedSingleton.isForegrounded && options.foregroundService != null` 直接拋 `ForegroundServiceStartNotAllowedException` → 任務已 stop 且無法重建 → 背景追蹤永久消失。
- **需求 1 修法**：背景任務只標記 `state.trackingMode = "full"` 並持久化，本筆樣本直接以 full 模式記錄（`resumedFromIdleMonitor` → `const segmentStart = acceptedSegmentStart || resumedFromIdleMonitor;`）；恢復判定改用 `shouldResumeFromIdleMonitor(speedKmh, movementM)`；`app\(tabs)\map.tsx` AppState handler 補 `void setBackgroundLocationTrackingMode(settings.gpsAccuracy || "standard", "full")`；`setBackgroundLocationTrackingMode()` 失敗時以 `previousMode`／`previousAccuracy` 重建（`Tracking mode restore failed`）；`app\_layout.tsx` 頂層匯入確認無需修改。
- **需求 2 根因**：`lib\route-service.ts` 的 `fetchBrouterRoute()` 對任何 HTTP 錯誤（含公開端點 403 限流）直接回傳 null 且不重試 → 靜默退回 OSRM（一般道路）；且每次規劃多打一次 fastbike 號誌探針。
- **需求 2 修法**：`fetchBrouterRouteOnce` 回傳 `{ route, retryable }`（HTTP 錯誤／逾時／網路錯誤＝可重試）；`fetchBrouterRoute` 以 `BROUTER_MAX_ATTEMPTS = 2`／`BROUTER_RETRY_DELAY_MS = 700` 退避重試一次；新增純函式 `shouldProbeRoadSignals()`，探針改為需要時才抓。
- **實測（`.tmp\r40-route-probe.cjs`／`.tmp\r40-route-probe2.cjs`）**：內湖區公所→新莊區公所 trekking 17.69 km／52 min／過華江橋、OSRM 15.23 km／69 min／過台北橋；內湖站→新莊區公所 trekking 19.20 km／56 min／過台北橋、OSRM 17.84 km／77 min／過台北橋；大直→新莊區公所 trekking 14.67 km／44 min／過台北橋、OSRM 13.46 km／59 min／過台北橋。
- 測試：新增 `tests\background-tracking-continuity.test.ts`（5 tests）、`tests\route-service.test.ts` 追加 6 tests（共 13）。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors／2 既有 warnings；目標 6 檔 42 tests passed；全量 Vitest 4 failed／153 passed (157)、4 failed／687 passed (691)（既有基線 4 檔、0 回歸）；`expo export --platform web` → `Exported: dist`（1752 modules）。
- 建置：`.tmp\build-apk-1.0.128.cmd` → `BUILD SUCCESSFUL in 8m 44s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.128-recheck.cmd` → `BUILD SUCCESSFUL in 1m 42s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,271,576 bytes、SHA-256[:16] `e32ddf71b54d448d`、mtime `2026-10-06T12:46:45.722Z`；備份 `.tmp\app-release-1.0.128-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.128-10128-arm-release.apk`（舊 1.0.127 已刪、`COPY OK`）。
- 一致性：`.tmp\r40-delivery-check.cjs` → 三份皆 `e32ddf71d54d448d`、`DISTINCT_SHA=1`、R40 標記全 `FOUND(utf8)`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 待使用者實機驗收：①按開始後鎖屏／切到其他 App 仍持續記錄（含自動暫停後再起步）②回前景後距離／時間正確接續③結束騎乘後常駐通知消失④Brouter 限流時仍取得自行車道優先路線。

## 前次完成輪次（R39：1.0.127／10127，2026-10-06，待實機驗收）

- 主題：**①刪除 BG-4 提示視窗 ②騎乘期間不可滑掉的常駐通知 ③背景可直接從通知欄完成補給／補水**。
- **需求 1**：`app\(tabs)\map.tsx` 移除 `backgroundTrackingNotice`（state／5 秒輪詢 effect／提示條 JSX／`styles.backgroundTrackingBanner`／`styles.backgroundTrackingNoticeText`／`isBackgroundLocationTaskActive` import）；`start-error`（BG-4）只保留 8 秒靜默 `ensureBackgroundLocationTracking`；BG-3 仍保留「前往系統設定」Alert 與診斷碼。
- **需求 2**：`lib\feedback-service.ts` `showRidingNotification()` 由空操作改為 `sticky: true`（原生 `Notification.Builder.setOngoing(true)`，不可滑掉）＋`autoDismiss: false`＋`identifier: RIDING_NOTIFICATION_ID`（`bike-assistant-riding-status`）＋`trigger: { channelId: "ride_status" }`；新增 `ride_status` 頻道（`AndroidImportance.LOW`、無聲）。`map.tsx` 開始時 `void showRidingNotification()`、`finalizeStopRide()` `await cancelRidingNotification()`、放棄崩潰恢復時亦取消。
  - 根因：expo-location `LocationTaskService.buildServiceNotification()` **沒有** `setOngoing(true)`（已核對 SDK 57 原始碼）→ Android 14+ 前景服務通知可被滑掉。
  - 頻道只能由 trigger 指定：`ArgumentsNotificationContentBuilder` 不讀 `content.channelId`；`NotificationScheduler.kt` 的 `"channel" -> ChannelAwareTrigger(channelId)` 為證。
- **需求 3**：`lib\supply-notification-action-model.ts` 新增 `SUPPLY_WATER_NOTIFICATION_CATEGORY`（`SUPPLY_REMINDER_WATER`）＋純函式 `resolveSupplyNotificationCategory(kind)`；`lib\supply-notification-actions.ts` 註冊能量／補水兩個 category，snooze／confirm 皆 `options: { opensAppToForeground: false }`（原生 `ExpoNotificationCategoriesModule` 的 `Options.opensAppToForeground` 預設 true）；`onOpen` 只在 `action.action === "open"` 觸發。前景 `showSupplyNotification`、`scheduleSupplySnooze` 與背景任務 3 處皆改用該函式。
- **i18n**：`notifications.confirmWater`（已補水）／`ridingTitle`（騎乘進行中）／`ridingBody`（結束騎乘後會自動移除這則通知。）→ `lib\i18n\export-localization.ts` 的 `LOCALIZED_TERMS` 13 語系 ＋ `lib\i18n\locales\zh-TW.json`／`en-US.json`。
- 測試：新增 `tests\ride-status-notification.test.ts`（4 tests）、`tests\supply-notification-background-confirm.test.ts`（4 tests）；更新 `tests\background-tracking-start-diagnostics.test.ts`（R37 → R39 契約）、`tests\background-confirm-direct-action.test.ts`（onOpen 條件）。目標 13 檔 **62 passed**；全量 Vitest **4 failed／152 passed (156)、4 failed／676 passed (680)**＝既有基線 4 檔、0 回歸（+2 檔／+8 tests）；`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors**／2 既有 warnings；`expo export --platform web` → `Exported: dist`（1752 modules）。
- 版號 1.0.127／10127（`app.config.ts`、`android\app\build.gradle`、兩個版號測試）。建置 `.tmp\build-apk-1.0.127.cmd` → `BUILD SUCCESSFUL in 5m 35s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.127-recheck.cmd` → `BUILD SUCCESSFUL in 54s`、三關鍵任務 `UP-TO-DATE`。
- 交付：原位 `android\app\build\outputs\apk\release\app-release.apk`（54,269,416 bytes、sha256[:16] `b7da56c7d19f4853`）；備份 `.tmp\app-release-1.0.127-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.127-10127-arm-release.apk`（`COPY OK`，舊 1.0.126 已刪）。雙 ARM ABI、minSdk 24／targetSdk 36、V2 簽章通過；pika `INSTANCE`／`__pika$IntrospectionData` 均存在；`r39-delivery-check` → `DISTINCT_SHA=1`；`r34-freshness` → `NEWER_THAN_APK=0`。
- Agent 未啟動模擬器；實機驗收待使用者。

## 前次完成輪次（R38：1.0.126／10126，2026-10-06，待實機驗收）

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
- 測試：新增 `tests\model-calculation-hardening.test.ts`（15 tests）；22 個相關既有測試檔 + 新檔 → **Test Files 22 passed、Tests 87 passed**；全量 Vitest **4 failed／150 passed (154)、4 failed／668 passed (672)**＝既有基線 4 檔、0 回歸；`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors**／9 既有 warnings；`expo export --platform web` → `Exported: dist`（1752 modules）。
- 版號 1.0.126／10126（`app.config.ts`、`android\app\build.gradle`、兩個版號測試）。建置 `.tmp\build-apk-1.0.126.cmd` → `BUILD SUCCESSFUL in 6m 7s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.126-recheck.cmd` → `BUILD SUCCESSFUL in 1m 13s`、三關鍵任務 `UP-TO-DATE`。
- 交付：原位 `android\app\build\outputs\apk\release\app-release.apk`（54,268,144 bytes、sha256[:16] `f26963ab01e8a948`）；備份 `.tmp\app-release-1.0.126-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.126-10126-arm-release.apk`（`COPY OK`，舊 1.0.125 已刪）。雙 ARM ABI、minSdk 24／targetSdk 36、V2 簽章通過；pika `INSTANCE`／`__pika$IntrospectionData` 均存在；`r38-delivery-check` → `DISTINCT_SHA=1`；`r34-freshness` → `NEWER_THAN_APK=0`。
- Agent 未啟動模擬器；實機驗收待使用者。

## 前次完成輪次（R37：1.0.125／10125，2026-10-05，待實機驗收）

- **BG-4 真因**：與 BAL 無關。logcat 顯示權限全開、`AppState: active`，仍失敗於 `LocationTaskOptions` 的 Record 轉換 NPE。R8 移除了只經反射載入的 `LocationTaskServiceOptions$__Pika.INSTANCE`（舊 `usage.txt` 可證），pika 內省資料為 null → 退回 kotlin-reflect 路徑 → `property.javaField!!` NPE。
- 修正：`android\app\proguard-rules.pro` 新增 `**$__Pika`／`expo.modules.location.records.**`／`kotlin.Metadata` keep 規則（決定性）；`scripts\patch-expo-location-records.cjs`＋`postinstall` 補 `@OptimizedRecord`（防禦性）；`lib\background-location.ts` 加 `nativeStackAndroid` 診斷、退避 `[400, 1_200, 3_000]`、`isBackgroundLocationTaskActive()`；`app\(tabs)\map.tsx` BG-4 改非阻斷提示條＋自我修復。
- 觸控鎖：`nextTouchGuardRelockDelayMs()`＋`noteTouchGuardInteraction()` → 解鎖後操作中不計時，閒置逾時才重鎖。
- 測試：新增 `tests\expo-location-record-patch.test.ts`（5 tests）；更新 `tests\background-tracking-start-diagnostics.test.ts`（9 tests）；全量 Vitest **4 failed／149 passed (153)、4 failed／653 passed (657)**＝既有基線、0 回歸；`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors／2 既有 warnings。
- 版號 1.0.125／10125（`app.config.ts`、`android\app\build.gradle`、兩個版號測試）。建置 `.tmp\build-apk-1.0.125.cmd` → `BUILD SUCCESSFUL in 7m 28s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.125-recheck.cmd` → 56 秒、三關鍵任務 `UP-TO-DATE`。
- 交付：原位 `android\app\build\outputs\apk\release\app-release.apk`（54,266,796 bytes、sha256[:16] `9ebe689612af63ec`）；備份 `.tmp\app-release-1.0.125-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.125-10125-arm-release.apk`（`COPY OK`，舊 1.0.124 已刪）。雙 ARM ABI、minSdk 24／targetSdk 36、V2 簽章通過。
- Agent 未啟動模擬器；實機驗收待使用者。

## 前次完成輪次（R35：1.0.123／10123，2026-10-04，待實機驗收）

- 實機 logcat 複核（`.tmp\r32-moto-logcat.txt`）：`REQUEST_PERMISSIONS = 86`、`BAL_BLOCK = 3`、`GrantPermissionsActivity = 1968`；最後以 `ActivityTaskManager ... (BAL_BLOCK) result code=102` 拆 Task。判讀：按鈕隔離（R31）與 single-flight（R33）有效，但仍有非手勢路徑啟動前景服務，被 Android 14＋ BAL 阻擋。
- R35 修正 `lib\background-location.ts`：新增 `canStartForegroundService()`（前景檢查，讀取失敗不阻斷）；自我修復 `ensureBackgroundLocationTracking()` 先過同意閘門＋前景檢查並固定 `allowPermissionRequest = false`；`setBackgroundLocationTrackingMode()` 只讀權限、缺權限回報失敗。
- 測試：新增 `tests\background-tracking-consent-gate.test.ts`（8 tests）；目標 12 檔／86 passed；全量 Vitest **4 failed／147 passed (151)、4 failed／635 passed (639)**＝既有基線、0 回歸；`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 輸出；`expo export --platform web` 成功（1752 modules、WEB_EXIT=0）。
- 版號 1.0.123／10123（`app.config.ts`、`android\app\build.gradle`、兩個版號測試）。建置 `.tmp\build-apk-1.0.123.cmd` → `BUILD SUCCESSFUL in 6m`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.123-recheck.cmd` → 59 秒、三關鍵任務 `UP-TO-DATE`。
- 交付：原位 `android\app\build\outputs\apk\release\app-release.apk`（54,245,624 bytes、sha256[:16] `384bbdbe5af2f159`、mtime `2026-10-04T19:02:21.512Z`）；備份 `.tmp\app-release-1.0.123-arm.apk`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.123-10123-arm-release.apk`（`COPY OK`，舊 1.0.122 已刪）。雙 ARM ABI、minSdk 24／targetSdk 36、V2 簽章通過；`r35-delivery-check` → `DISTINCT_SHA=1` 且 R35 字串 FOUND；`r34-freshness` → `NEWER_THAN_APK=0`。
- 附帶清理：刪除落後的 relocate 備援 APK（1.0.118），避免誤交付。
- Agent 未啟動模擬器；實機驗收待使用者（按開始 busy 回饋、背景／回前景不閃權限視窗、背景定位通知持續）。

## 最新完成輪次（R31：1.0.120／10120，待實機驗收）

- 回報：1.0.119 實測仍卡。發現 Start press handler 在 `setIsBusy(true)` 同一同步 call stack 呼叫 `onStart`，即進入 `Location.hasServicesEnabledAsync`／權限 Native API，busy UI 還沒 commit/paint。MapScreen 的 root `useTransition` pending 也曾引發額外整頁 render。
- 修正：新增 `components/start-ride-button.tsx`，`React.memo` ＋ local busy state/ref；press 只 set busy，active effect commit 後再 `InteractionManager.runAfterInteractions`，並跨 `requestAnimationFrame` 才觸發 `onStart`。MapScreen 移除 `isStarting`／`useTransition`，Start 關聯狀態單一 batch 提交；父層仍以 `startingRideRef` 防重入。
- 目標測試 5 files／37 tests passed；修改檔 ESLint pass；Expo Web export pass。全量 Vitest 4 個既有 baseline failures／146 passed、4 failed／626 passed；TSC 仍是既有 4 錯誤。
- 版號 1.0.120／10120。建置腳本 `.tmp\build-apk-1.0.120.cmd`；原位 APK `android\app\build\outputs\apk\release\app-release.apk`；relocate fallback `android\app\build-apk\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.120-arm.apk`；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.120-10120-arm-release.apk`。
- 最後 app build 1m26s；凍結複核 57s，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 UP-TO-DATE，`BUILD SUCCESSFUL`／`GRADLE_EXIT=0`。54,243,616 bytes、sha256[:16] `cbf5bf2f6cc5545a`；dual ARM、minSdk 24／targetSdk 36、ABI/badging/V2 signature pass；bundle marker `StartRideButton`／`InteractionManager`／`requestAnimationFrame` FOUND；copy `COPY OK`。
- Agent 未啟動模擬器；實機驗收待使用者。按下後需先看見 busy feedback、可操作，之後再出定位權限；確認定位、地圖、背景與停止正常。

## R31 建置路徑與方法

- `.tmp\build-apk-1.0.120.cmd` 在 android 目錄執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`，4 個 `PLAY_UPLOAD_*`、不跑 `expo prebuild`；log `.tmp\build-1.0.120.log`。APK 原位 `android\app\build\outputs\apk\release\app-release.apk`，鎖檔時改 relocate 備援；`.tmp\app-release-1.0.120-arm.apk` 備份。
- `verify-apk-abi.cjs`＋`aapt2 dump badging`＋`apksigner verify --print-certs` 後，`node scripts\copy-apk-to-worksheet.cjs 1.0.120 10120`，要求 `COPY OK`。

## 最新完成輪次：R30 → 1.0.119／10119（2026-10-04，待使用者實機驗收）

- 1.0.118 實機開始後仍立即卡；辨識 R29 探針沒有量 React commit，舊根因只是推論。
- 修正：R29 未延遲的 `Location.getLastKnownPositionAsync()`（不 await 仍立即呼叫 Native API）移出 START 前；`useTransition` 排程 START／mapRideActive／定位追蹤與相機模式／觸控鎖；`StartRide_ReactCommit` 跨 state schedule→active commit 量測；重型初始化及所有位置快取 Native API 待 active commit 後才送 InteractionManager；停止／序號避免延遲工作落入已結束騎乘；已是空的 liveTrail、grade、alerts 不再以新引用觸發重繪。
- 目標測試 5 檔／37 通過；修改檔 eslint 通過；Expo Web export 1751 modules。全量 Vitest 4 個既有基線檔失敗／146 檔通過、4 failed／626 passed。TSC 只剩既有 4 錯誤；全 repo ESLint 遭 `.expo-export-web` 生成碼錯誤影響。
- 建置腳本 `.tmp\build-apk-1.0.119.cmd`；原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備援 relocate `android\app\build-apk\outputs\apk\release\app-release.apk`；專案備份 `.tmp\app-release-1.0.119-arm.apk`；log `.tmp\build-1.0.119.log`。
- 最後 app source rebuild 1m19s（36 tasks executed），定案複核 50 秒、bundle/package/assemble `UP-TO-DATE`、`BUILD SUCCESSFUL`／`GRADLE_EXIT=0`。最終 APK 54,241,968 bytes、sha256[:16] `fed669ae74198e0c`，10119／1.0.119，雙 ARM ABI、minSdk 24／targetSdk 36；ABI/badging/V2 簽章通過；`node scripts\copy-apk-to-worksheet.cjs 1.0.119 10119` → `COPY OK`，桌面產物 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.119-10119-arm-release.apk`。
- 實機測試待使用者；請看 `StartRide_ReactCommit` log，不以 build／source guard 代替實機結論。

## 本輪建置路徑與方法

- `android\app\build\outputs\apk\release\app-release.apk` 為原位 APK；同步鎖檔才改 `android\app\build-apk\outputs\apk\release\app-release.apk`。備份 `.tmp\app-release-<versionName>-arm.apk`，交付至 `C:\Users\YEE\Desktop\工作表\bike_assistant-<versionName>-<versionCode>-arm-release.apk`。
- 由 `.tmp\build-apk-1.0.119.cmd` 在 `android\` 呼叫 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`，帶 4 個 `PLAY_UPLOAD_*`，不跑 `expo prebuild`；定案 log `.tmp\build-1.0.119.log`。
- 驗證 `verify-apk-abi.cjs`、`aapt2 dump badging`、`apksigner verify --print-certs`；交付執行 `node scripts\copy-apk-to-worksheet.cjs <versionName> <versionCode>` 並要求 `COPY OK`。

> ⚠️ 本檔是**使用者指定路徑的鏡像**。權威紀錄為 `cline_docs/progress.md`（內容衝突時以該檔為準）。
> 依 `.clinerules` §8.4，每次改動定案都要同步「建置的路徑與方法」到本檔。

## 目前輪次：R29 → 1.0.118／10118（2026-10-03）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | 「按下開始騎乘會嚴重卡頓 → 用隔離排查法＋非同步優化找出真正阻塞 UI 執行緒的步驟」；並要求輸出「建置的路徑與方法」到 `.clinerules` 與 `memory-bank/` 全部文件 |
| 根因 ① | R28 的延遲區塊內**重複呼叫** `setMapRideActive(true)`／`selectLocationCameraMode("heading-up")`／`setTouchGuardEnabled(false)` → 第二次全頁重繪 |
| 根因 ② | 鏡頭對準與 expo-location 首次定位回傳的鏡頭命令在**同一幀**互搶（兩個動畫互相 cancel → 抖動＋主執行緒尖峰） |
| 根因 ③ | 完全沒有可量測節點，無法判斷哪一步 > 100ms |
| 修正 ① | 立即段只留最輕量 State 更新；繁重初始化（背景狀態／背景定位 TaskManager＋WakeLock／位置與天氣預取／快照）全留 `InteractionManager.runAfterInteractions`，並移除延遲區塊的重複呼叫 |
| 修正 ② | 新增 `RIDE_START_CAMERA_DELAY_MS = 500` 與 `scheduleRideStartCameraRecenter()`；`selectLocationCameraMode(nextMode, { deferRecenter: true })` 讓按下開始時**只切模式、不下鏡頭命令**，鏡頭 500ms 後才對準；`rideStartCameraTimerRef` 於排程函式／`finalizeStopRide()`／卸載 Cleanup 共 3 處清除 |
| 修正 ③ | 8 組 `console.time/timeEnd` 探針：`StartRide_Permission`、`StartRide_Immediate`、`StartRide_Deferred_Total`、`_Sync`、`_Location`、`_Weather`、`_BackgroundState`、`_BackgroundTracking`（每輪騎乘各一次） |
| 測試守衛 | `tests/ride-runtime-performance.test.ts`（22 tests，含 3 個 R29 守衛）；`tests/map-heading-stability-ui.test.ts` 第 3 個測試改為斷言 **R29 新契約**：`selectLocationCameraMode("heading-up", { deferRecenter: true });`、`if (!options?.deferRecenter) recenterForLocationMode(nextMode);`、`locationCameraModeRef.current = nextMode;`、`setLocationCameraMode(nextMode);`（原本斷言立即段舊字面 → 重構後曾誤報 1 failed，已修正） |
| 目標測試 | `npx vitest run tests/map-heading-stability-ui.test.ts tests/ride-runtime-performance.test.ts tests/map-camera-throttle.test.ts` → **3 files / 32 tests passed** |
| 版本同步 | `app.config.ts`（`version`／`versionCode`／`runtimeVersion`）＋ `android/app/build.gradle` ＋ `tests/expo-go-runtime-compat.test.ts` ＋ `tests/android-device-compatibility-plugin.test.ts` → 1.0.118／10118 |
| 建置（web） | `npx expo export --platform web` → `Web Bundled 2803ms … (1751 modules)`／`Exported: dist` |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 個殘留錯誤（`Database.ts`／`RideScreen.tsx`），無新增 |
| ESLint | 改動檔（`app/(tabs)/map.tsx`、`app.config.ts`、`tests/ride-runtime-performance.test.ts`、`tests/map-heading-stability-ui.test.ts`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts`）→ `ESLINT_EXIT=0`（log `.tmp/r29-lint-final2.log`） |
| 全專案測試 | **Test Files 4 failed／146 passed (150)；Tests 4 failed／624 passed (628)**＝既有 4 檔、0 回歸（log `.tmp/vitest-1.0.118-full4.log`；守衛修正前的 5 failed 中第 5 檔＝`map-heading-stability-ui` 舊字面誤報，已修） |
| 建置（Android release） | 同一支 `.tmp/build-apk-1.0.118-relocated.cmd` 共 4 輪：r1 `19m 22s`（`.tmp/build-1.0.118.log`）→ r2 `5m`（`-r2.log`）→ r3 `1m 42s`（`-r3.log`；`:app:createBundleReleaseJsAndAssets`＋`packageRelease` 實際執行 → **現行交付的 APK 即此輪產物**）→ r4 `1m 23s`（`-r4.log`；三關鍵任務全 `UP-TO-DATE`） |
| 原始碼↔產物一致性 | ① r4 `assembleRelease` 三關鍵任務全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物（`.tmp/build-1.0.118-r4.log`）② bundle 內 `deferRecenter`／`StartRide_Deferred_BackgroundTracking` 皆 `FOUND` ③ `.tmp/r29-source-freshness.cjs` → `NEWER_THAN_APK=0` |
| APK 推廣與驗證 | `PROMOTE OK`：原位／relocated／`.tmp` 備份／桌面四處 **bytes 54,240,772**、sha256 前 16 碼 **`b9f7d1aada53c4c5`**、mtime `2026-10-03T16:08:39Z` 全 MATCH；`verify-apk-abi` 通過（arm64-v8a／armeabi-v7a 各 26 個原生庫）；`aapt2 badging` → `versionCode 10118`／`versionName 1.0.118`／minSdk 24／targetSdk 36／`native-code 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `CN=BikeAssistant`、SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`（輸出 `.tmp/apk-verify-1.0.118-final.out`） |
| 桌面交付（§6.5） | `工作表\bike_assistant-1.0.118-10118-arm-release.apk`（複製前刪除同版舊檔）→ **`COPY OK`**（`.tmp/copy-worksheet-1.0.118-final.out`） |
| 待使用者實機驗收 | 安裝 1.0.118 → 按「開始騎乘」：①按鈕立即回應 ②鏡頭不與定位互搶 ③logcat 可見 `StartRide_*` 各節點耗時 ④背景定位／騎乘記錄照常 ⑤結束騎乘正常 |

## 本機建置路徑與方法（權威版：`.clinerules` §8；展開版：`memory-bank/build-and-release.md`）

- 產物：`android\app\build\outputs\apk\release\app-release.apk`（原位；relocate 備援
  `android\app\build-apk\outputs\apk\release\app-release.apk`）；備份 `.tmp\app-release-<ver>-arm.apk`；
  桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-<ver>-<code>-arm-release.apk`。
- 建置：`.tmp\build-apk-<ver>-relocated.cmd` → `android\gradlew.bat -I ..\.tmp\relocate-app-build.gradle
  assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`
  （4 個 `PLAY_UPLOAD_*` 簽章環境變數缺一不可；log `.tmp\build-<ver>.log` 末行須為 `GRADLE_EXIT=0`；**不跑** `expo prebuild`）。
- 驗證：`node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a`、`aapt2 dump badging`、
  `apksigner verify --print-certs`（V2 SHA-256 固定
  `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`）。
- 交付：`node scripts\copy-apk-to-worksheet.cjs <versionName> <versionCode>` → 需 `COPY OK`；實機驗收由使用者安裝 APK（§6.1 不得啟動模擬器）。

## 既有基線（非本輪造成）

- `npx tsc --noEmit`：固定 4 個錯誤（根目錄殘留 `Database.ts`、`RideScreen.tsx`）。
- 全專案 `vitest`：固定 4 個失敗檔（`readability-contrast-ui`、`app-health-guardrails`、`activity-replay-and-local-markers`、`settings-reset-ui`），已用原始 HEAD `git stash` 重現。
