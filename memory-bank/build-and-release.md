# 本機建置路徑與方法（build-and-release.md）

## 最新建置交付（R69：1.0.153／10153，2026-10-10）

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
