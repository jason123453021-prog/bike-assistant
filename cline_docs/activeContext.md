# 當前上下文（activeContext.md）

- 更新時間：2026-10-10（**R69 → 1.0.153／10153 已建置及交付，待使用者實機驗收；跑步課表配速語音指導**）

## R69 最新狀態（跑步課表配速語音指導）

### 需求：跑步的課表語音指導

**現況**：R68 的語音指南是**通用**的（跑步課表已會播報 `start`／`step`／`countdown`／`cue`／`complete`），但**配速目標的語音唸法有缺陷**。

**問題**：`formatPaceSecPerKm` 產生 `"5:38–5:58 /km"`，**TTS 會唸成「五點三八」**而非「五分三十八秒」。

**修正**：
- `lib/workout-builder.ts` 新增 `splitPaceSecPerKm(secPerKm)` → `{ minutes, seconds } | null`（非法值回 `null`）。
- 語音改以 i18n 組「每公里 5 分 38 秒 到 5 分 58 秒」。
- **畫面顯示仍用 `formatPaceSecPerKm`**（視覺上「5:38」很清楚）；只有語音走 `splitPaceSecPerKm`。

**新增 i18n（4 鍵）**：

| 鍵 | zh-TW |
| --- | --- |
| `workouts.voicePaceValue` | `{{minutes}} 分 {{seconds}} 秒` |
| `workouts.voicePaceTarget` | `每公里 {{min}} 到 {{max}}` |
| `workouts.voicePaceSpeedUp` | `配速太慢，請加速` |
| `workouts.voicePaceSlowDown` | `配速太快，請放慢` |

**畫面**（`components/workout-progress-panel.tsx`）：新增 `describePaceForSpeech`（`useCallback`）；`step` 事件的配速目標改走語音格式；`cue` 事件對配速目標改用 `voicePaceSpeedUp`／`voicePaceSlowDown`（功率目標仍用 `cueSpeedUp`／`cueSlowDown`）。

**測試**：`tests/workout-builder.test.ts` 24 tests（+1）。

**驗證**：`tsc --noEmit` 0 錯；`eslint .` 0 errors 0 warnings；全量 Vitest **209 檔／1107 tests 全通過**；`expo export --platform web` → `Exported: dist`。

**交付**：1.0.153／10153，APK 54,537,032 bytes、SHA-256[:16] `b5b2f82b83ad4509`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.153-10153-arm-release.apk`（`COPY OK`）。

**待實機驗收**：①設定閾值配速 5:00/km ②跑步課表 → Easy Run → 「開始此課表」③開始跑步後聽到「開始課表 Easy Run，共 1 個步驟」④步驟播報應為「穩定，目標 **每公里 6 分 15 秒 到 6 分 38 秒**」（不是「六點一五」）⑤跑太慢 20 秒以上 → 聽到「**配速太慢，請加速**」⑥自行車課表仍聽到「暖身，目標 120–132 W」與「請加速」。

## R68 狀態（訓練課表完整語音指南）

### 需求：訓練課表語音指南

**現況**：R60 已有基本語音（僅步驟切換播報一次 `voiceStepChange`），本輪擴充為**完整語音指南**。

**設計決策**：語音判定抽成**純函式**（依 §4.1 畫面與邏輯分離）；畫面只負責把事件轉成語音。

**新增模組**（`lib/workout-voice-guide.ts`）：

| 常數 | 值 | 說明 |
| --- | --- | --- |
| `WORKOUT_COUNTDOWN_SEC` | 10 | 步驟結束前倒數門檻 |
| `WORKOUT_CUE_MIN_DURATION_SEC` | 20 | 偏離需持續多久才播報 |
| `WORKOUT_CUE_COOLDOWN_SEC` | 60 | 同方向提示冷卻 |
| `WORKOUT_PACE_CUE_TOLERANCE_SEC_PER_KM` | 15 | 配速提示容差 |
| `WORKOUT_PACE_MIN_SPEED_KMH` | 1 | 低於此速度視為靜止 |

**五種語音事件**：

| 事件 | 時機 | 頻率 |
| --- | --- | --- |
| `start` | 課表開始 | 一次 |
| `step` | 步驟切換 | 每步驟一次 |
| `countdown` | 步驟剩 10 秒 | 每步驟一次 |
| `cue` | 偏離目標持續 20 秒 | 同方向冷卻 60 秒 |
| `complete` | 課表完成 | 一次 |

**狀態**（`WorkoutVoiceGuideState`）：`announcedStart`／`announcedStepIndex`／`announcedCountdownStepIndex`／`cueDirection`／`cueSinceSec`／`lastCueAnnouncedAtSec`／`announcedComplete`。

**純函式**：`resolveWorkoutVoiceEvents(input)` → `{ events, state }`；**不修改傳入的 `state`**（測試有斷言）。

**配速提示**：`speedKmhToPaceSecPerKm(speedKmh)`（< 1 km/h 回 `null`）＋ `resolveWorkoutPaceCue(currentPace, targetPace)`。**配速數值越大越慢**，因此「超過上限 + 容差」＝太慢（`speed-up`）。

**提示優先序**：功率目標優先（`progress.targetPowerW` 存在時用 `resolveWorkoutPowerCue`），其次配速目標。

**畫面**（`components/workout-progress-panel.tsx`）：改用 `voiceStateRef` ＋ `resolveWorkoutVoiceEvents`；`cue` 計算一次，畫面提示與語音共用。

**語音函式**：一律走 `speakWorkoutStep`（**不可用 `speakNavigationGuidance`**，`tests/map-heading-stability-ui.test.ts` 守衛）。

**靜音行為**：`ttsEnabled` 為 false 時**仍會推進狀態**（避免開啟語音後補播舊事件），只是不呼叫 `speakWorkoutStep`。

**i18n**：13 個 `core-ui.*.json` 新增 `workouts.voiceStart`／`voiceCountdown`／`voiceComplete`；提示文字重用 `workouts.cueSpeedUp`／`cueSlowDown`。

**測試**：新增 `tests/workout-voice-guide.test.ts`（15 tests）。

**驗證**：`tsc --noEmit` 0 錯；`eslint .` 0 errors 0 warnings；全量 Vitest **209 檔／1106 tests 全通過**；`expo export --platform web` → `Exported: dist`。

**交付**：1.0.152／10152，APK 54,534,200 bytes、SHA-256[:16] `6797be733159f91b`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.152-10152-arm-release.apk`（`COPY OK`）。

**待實機驗收**：①開始課表後立即聽到「開始課表 …，共 N 個步驟」②步驟切換聽到「暖身，目標 …」③步驟剩 10 秒聽到「暖身 剩 10 秒」④低於目標功率 20 秒以上聽到「請加速」（60 秒內不重複）⑤課表跑完聽到「課表完成，辛苦了」⑥關閉語音 → 全部靜音但畫面提示仍正常。

## R67 狀態（跑步課表改用配速目標（min/km）＋閾值配速設定）

### 需求：配速目標（min/km）＋閾值配速設定

**設計決策**：`targetValue` 為 **閾值配速的倍數**——1.0 = 閾值配速、1.25 = 比閾值慢 25%（輕鬆跑）、0.92 = 比閾值快 8%（間歇）。**數字越大越慢**（與功率相反，但符合跑者直覺）。

**型別**（`lib/workout-builder.ts`）：
- `WorkoutTargetType` 新增 `"pace"`（`"power" | "rpe" | "pace"`）。
- `TARGET_TYPES` 加入 `"pace"`。

**常數**：
| 常數 | 值 | 說明 |
| --- | --- | --- |
| `WORKOUT_PACE_MIN` | 0.85 | 比閾值快 15% |
| `WORKOUT_PACE_MAX` | 1.4 | 比閾值慢 40% |
| `THRESHOLD_PACE_MIN_SEC_PER_KM` | 150 | 2:30/km |
| `THRESHOLD_PACE_MAX_SEC_PER_KM` | 600 | 10:00/km |
| `DEFAULT_THRESHOLD_PACE_SEC_PER_KM` | 300 | 5:00/km |

**新增函式**：
- `resolveWorkoutTargetPaceSecPerKm(step, thresholdPaceSecPerKm)` → `{ min, max }`（秒/公里；`min` 較快、`max` 較慢）；非配速目標或閾值非法回 `null`。
- `formatPaceSecPerKm(secPerKm)` → `"5:30"`；非法值回 `"--:--"`。
- `normalizeThresholdPaceSecPerKm(value)` → 夾 150–600；非法回 300。
- `normalizeWorkoutTargetValue` 新增 `pace` 分支（夾 0.85–1.4，非法回 1.2）。

**跑步課表（5 個，全部改用 `targetType: "pace"`）**：
| 課表 | 內容（倍數） |
| --- | --- |
| **Easy Run** | 30 分 × 1.25 |
| **Long Run** | 90 分 × 1.2 |
| **Tempo Run** | 暖身 10 分 × 1.25 → 20 分 × 1.02 → 緩和 10 分 × 1.3 |
| **Intervals** | 暖身 15 分 × 1.25 → 5×(3 分 × 0.92 + 2 分 × 1.35) → 緩和 10 分 × 1.3 |
| **Hill Repeats** | 暖身 15 分 × 1.25 → 6×(2 分 × 0.95 + 2 分 × 1.35) → 緩和 10 分 × 1.3 |

**容差**：`templateStep` 對 `pace` 設 `targetTolerance: 0.03`（±3%）；`rpe` 維持 0、`power` 維持 0.05。

**設定**（`lib/settings-context.tsx`）：新增 `thresholdPaceSecPerKm: number`（interface ＋ `DEFAULT_SETTINGS` ＋ normalize ＋ `updateSettings` 四處）。

**設定頁**（`app/(tabs)/settings.tsx`）：新增「閾值配速」列（`NumberRow`，以**分/公里**輸入，hint 顯示「= 5:00 /km；範圍 2.5–10.0」）；`saveEdit` 新增 `thresholdPaceSecPerKm` 分支（`× 60` 換算為秒並夾 150–600）。

**課表頁**（`app/workouts.tsx`）：步驟目標改三段判斷（功率 → 配速 → RPE）；跑步組提示改「依閾值配速 {{pace}} /km 換算；可在設定調整。」

**進度面板**（`components/workout-progress-panel.tsx`）：新增 `thresholdPaceSecPerKm` prop；目標顯示與語音播報皆支援配速（`5:00–5:18 /km`）。

**圖示**（`components/ui/icon-symbol.tsx`）：新增 `"figure.run": "directions-run"` 映射（設定頁閾值配速列的圖示；未映射會 fallback 成中性的 `more-horiz`）。

**i18n**：13 個 `core-ui.*.json` 改寫 `workouts.runningNote` 值（帶 `{{pace}}`）＋新增 `workouts.targetPace`、`settingsDetail.thresholdPace`／`minutesPerKm`／`thresholdPaceHint`。

**驗證**：`tsc --noEmit` 0 錯；`eslint .` 0 errors 0 warnings；全量 Vitest **209 檔／1091 tests 全通過**；`expo export --platform web` → `Exported: dist`。

**交付**：1.0.151／10151，APK 54,529,708 bytes、SHA-256[:16] `07a6c566741d2a92`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.151-10151-arm-release.apk`（`COPY OK`）。

**待實機驗收**：①設定 → 個人資料 → 「閾值配速」顯示 5 分/km ②改為 4.5 → 顯示「= 4:30 /km」③「結構化課表」→ 跑步組提示「依閾值配速 4:30 /km 換算」④Easy Run 步驟顯示「5:38–5:58 /km」⑤按「開始此課表」→ 地圖上方浮動卡片目標顯示配速區間 ⑥自行車課表仍顯示瓦數。

## R66 狀態（加入跑步課表清單）

### 需求：加入跑步課表清單

**設計決策**：跑步課表一律用 **RPE（自覺強度 1–10）** 為目標——多數跑者沒有功率計，且跑步功率普及度仍低。

**型別**（`lib/workout-builder.ts`）：
- 新增 `WorkoutSport = "cycling" | "running"`。
- `StructuredWorkout` 新增 `sport: WorkoutSport`。
- `normalizeWorkoutSport` 對未知值回 `"cycling"`（**向後相容舊資料**）。
- `createStructuredWorkout` 接受 `sport`；`normalizeStructuredWorkouts` 保留 `sport`。

**新增課表（5 個）**：`RUNNING_WORKOUT_TEMPLATES`
| 課表 | 內容 |
| --- | --- |
| **Easy Run** | 30 分 RPE 3 |
| **Long Run** | 90 分 RPE 4 |
| **Tempo Run** | 暖身 10 分 RPE 3 → 20 分 RPE 6 → 緩和 10 分 RPE 2 |
| **Intervals** | 暖身 15 分 RPE 3 → 5×(3 分 RPE 8 + 2 分 RPE 2) → 緩和 10 分 RPE 2 |
| **Hill Repeats** | 暖身 15 分 RPE 3 → 6×(2 分 RPE 8 + 2 分 RPE 2) → 緩和 10 分 RPE 2 |

**合併清單**：`ALL_WORKOUT_TEMPLATES`（自行車 5 ＋ 跑步 5）。

**RPE 容差**：`templateStep` 對 `targetType === "rpe"` 設 `targetTolerance: 0`（整數主觀強度，±比例沒有意義）。

**UI**（`app/workouts.tsx`）：
- 分兩組顯示：「自行車課表」／「跑步課表」。
- 課表卡片抽成 `renderTemplate`（`useCallback`），兩組共用。
- 跑步組顯示「以自覺強度（RPE 1–10）為目標，不需 FTP」。

**既有行為不變**：自行車課表維持 `targetType: "power"`（%FTP）；`resolveWorkoutTargetPowerW` 對 RPE 步驟回 `null`，畫面改顯示「RPE n」與「依體感調整」。

### 交付（1.0.150／10150）

- 建置：`.tmp/build-apk-1.0.150.cmd` → `BUILD SUCCESSFUL in 6m 2s`／`GRADLE_EXIT=0`。
- 凍結複核：`.tmp/build-apk-1.0.150-recheck.cmd` → `BUILD SUCCESSFUL in 1m`，三關鍵任務全 `UP-TO-DATE`。
- APK：**54,526,092 bytes**、SHA-256[:16] `ed41efe11fa59cd0`；桌面交付 `bike_assistant-1.0.150-10150-arm-release.apk`（`COPY OK`）。
- 交付一致性：`.tmp/r66-delivery-check.cjs` → `DISTINCT_SHA=1`、`ADDED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`。
- BG-4 防護：`.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- 驗證：`tsc` 0 錯、`eslint` 0 errors 0 warnings、全量 Vitest **209 檔／1087 tests 全綠**（+4 tests）。

### 待實機驗收（1.0.150）

①「結構化課表」頁出現「自行車課表」與「跑步課表」兩組 ②跑步組有 5 個課表 ③點選跑步課表，步驟顯示「RPE n」而非瓦數 ④按「開始此課表」→ 地圖上方浮動卡片顯示步驟／剩餘／RPE 目標。

## R65 狀態（1.0.149／10149；課表進度改為地圖上方浮動顯示）

### 需求：課表載入後在地圖上方顯示，讓用戶易於使用

**問題**：R60 把 `WorkoutProgressPanel` 放在 `RideDashboardPanel` 的 `children` 內 → **只在展開底部面板時才看得到**，騎乘中不易使用。

**修正**：移到**地圖上方的浮動容器**。

- `components/map-styles.ts` 新增 `workoutOverlayWrap`：
  - `position: absolute`、`left: 16`、`right: 76`（**避開右側工具列**，與 `pinAddressOverlay` 同寬）、`zIndex: 35`（高於 `toolBar` 的 30、低於 `pinAddressOverlay` 的 40）。
- `app/(tabs)/map.tsx`：
  - 從 `RideDashboardPanel` 的 `children` **移除** `WorkoutProgressPanel`。
  - 在 `PinAddressOverlay` 之後加入浮動容器：`{activeWorkout && !pinSelectMode && (<View style={[styles.workoutOverlayWrap, { top: insets.top + 8 }]}>…</View>)}`。
  - **釘選模式時讓位**（避免與 `PinAddressOverlay` 重疊）。
- `components/workout-progress-panel.tsx`：`card` 加陰影（`elevation: 6` ＋ iOS `shadow*`），避免與地圖底圖混淆。

**⚠️ 不要再把它放回 `RideDashboardPanel` 的 children**（會重現「不易使用」的問題）。

### 交付（1.0.149／10149）

- 建置：`.tmp/build-apk-1.0.149.cmd` → `BUILD SUCCESSFUL in 6m`／`GRADLE_EXIT=0`。
- 凍結複核：`.tmp/build-apk-1.0.149-recheck.cmd` → `BUILD SUCCESSFUL in 1m 7s`，三關鍵任務全 `UP-TO-DATE`。
- APK：**54,521,272 bytes**、SHA-256[:16] `d54001c431845997`；桌面交付 `bike_assistant-1.0.149-10149-arm-release.apk`（`COPY OK`）。
- 交付一致性：`.tmp/r65-delivery-check.cjs` → `DISTINCT_SHA=1`、`KEPT_OK=1`、`STILL_REMOVED_OK=1`。
- BG-4 防護：`.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- 驗證：`tsc` 0 錯、`eslint` 0 errors 0 warnings、全量 Vitest **209 檔／1083 tests 全綠**（+1 test）。

### 待實機驗收（1.0.149）

①從「結構化課表」按「開始此課表」→ 地圖頁**上方立即出現課表進度卡片**（步驟／剩餘／目標功率／提示）②不需展開底部面板即可看到 ③進入釘選模式時卡片讓位 ④騎乘結束後卡片消失。

## R64 狀態（1.0.148／10148；移除摔車偵測功能）

### 需求：刪除「偵測到可能的事故」功能

R61 加入的摔車偵測已**完整移除**（UI ＋ 邏輯 ＋ 設定 ＋ i18n ＋ 測試）。

**刪除檔案（4 個）**：
- `lib/incident-detection.ts`
- `components/incident-alert-banner.tsx`
- `tests/incident-detection.test.ts`
- `tests/incident-detection-ui.test.ts`

**備份**：`.tmp/r64-removed-incident-detection/`（不上版控）。

**還原修改**：
- `app/(tabs)/map.tsx`：移除 `IncidentAlertBanner` import、`lib/incident-detection` 7 個 import、`incidentStateRef`／`incidentPhase`／`incidentRemainingSec` state、加速度計 **100 ms** 訂閱、`confirming` 每秒節拍、`handleIncidentCancel`／`handleIncidentCall`／`handleIncidentSendSms`、`alert` 階段震動、警示橫幅渲染。
- `lib/settings-context.tsx`：移除 `incidentDetectionEnabled`／`emergencyContactPhone`（interface ＋ `DEFAULT_SETTINGS` ＋ normalize 三處）。
- `app/(tabs)/settings.tsx`：移除「摔車偵測」區塊。
- `components/map-styles.ts`：移除 `incidentBannerWrap`。
- 13 個 `lib/i18n/locales/core-ui.*.json`：移除 `incident` 區塊（8 鍵）與 `settingsDetail` 5 鍵（頂層鍵 15 → 14）。

**⚠️ 保留未動**：自動暫停的 **500 ms** 加速度計訂閱（`sportTrackingPolicy.autoPause.requiresStillness`）——那是獨立功能。

**移除工具**：`.tmp/r64-remove-incident-detection.cjs`（備份＋刪除）、`.tmp/r64-strip-incident-i18n.cjs`（文字精準移除 i18n，不重新序列化整檔）。

### 交付（1.0.148／10148）

- 建置：`.tmp/build-apk-1.0.148.cmd` → `BUILD SUCCESSFUL in 6m 3s`／`GRADLE_EXIT=0`。
- 凍結複核：`.tmp/build-apk-1.0.148-recheck.cmd` → `BUILD SUCCESSFUL in 1m 1s`，三關鍵任務全 `UP-TO-DATE`。
- APK：**54,521,000 bytes**（比 1.0.147 少 17,724 bytes）、SHA-256[:16] `09d2d12d20c17334`；桌面交付 `bike_assistant-1.0.148-10148-arm-release.apk`（`COPY OK`）。
- 交付一致性：`.tmp/r64-delivery-check.cjs` → `DISTINCT_SHA=1`、`REMOVED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`。
- BG-4 防護：`.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- 驗證：`tsc` 0 錯、`eslint` 0 errors 0 warnings、全量 Vitest **209 檔／1082 tests 全綠**（−2 檔／−16 tests 正是移除的測試檔）。

### 待實機驗收（1.0.148）

①設定頁**不再有「摔車偵測」區塊** ②騎乘中**不再出現事故警示橫幅** ③其餘功能（課表、路線建立、補給、導航）行為與 1.0.147 一致。

## R63 狀態（1.0.147／10147）

### 需求 1：不要顯示「第 N 點」，直接顯示使用者輸入的地址或地標

- `lib/route-builder.ts`：`RouteWaypoint` 新增 `label: string`；新增 `normalizeWaypointLabel`（trim、上限 `ROUTE_WAYPOINT_LABEL_MAX_LENGTH = 80`）；`createRouteWaypoint` 接受 `label`；`normalizeRouteWaypoints` 保留 `label`。
- `app/route-builder.tsx`：
  - 地址搜尋 → `addWaypoint(lat, lon, query)`（`label = 使用者輸入的查詢字串`）。
  - 「加入目前位置」→ `label = t("routeBuilder.currentLocationLabel")`。
  - 卡片標題：`waypoint.label || t("routeBuilder.waypointLabel", { index })`（**空字串才退回「第 N 點」**，例如 R63 之前儲存的舊資料）。
  - `cardTitle` 加 `flex: 1` ＋ `numberOfLines={2}`，長地址可換行。

### 需求 2：可命名本次路線並儲存，供日後再次使用

- 新增 `lib/saved-routes.ts`：
  - `SAVED_ROUTES_STORAGE_KEY = "@bike_saved_routes"`（**本機 AsyncStorage**，不上傳）。
  - `SavedRoute` 同時保存 `waypoints`（供編輯）與 `gpx`（供**離線**直接導航）。
  - `createSavedRoute` 對空名稱／不可用幾何（`points.length < 2`）回 `null`。
  - `normalizeSavedRoutes` 略過壞資料並套用 `SAVED_ROUTE_MAX_COUNT = 30`。
  - `upsertSavedRoute` 依 `id`：新增置頂、更新保留 `createdAtMs`。
  - `findSavedRouteByName` 忽略大小寫與前後空白 → **同名儲存視為更新**（沿用既有 `id`）。
- `app/route-builder.tsx`：
  - 結果區新增「路線名稱」輸入（`maxLength = SAVED_ROUTE_NAME_MAX_LENGTH = 60`）與「儲存路線」按鈕。
  - 頁面下方新增「已儲存路線」清單，每筆有 **載入**（恢復 waypoints ＋ 名稱，需重新建立）／**導航**（直接用已存 `gpx`）／**刪除**。
  - `resolveRouteName()`：使用者輸入優先，否則 `t("routeBuilder.generatedName", { count })`。

### 需求 3：不要顯示最近搜尋（擋住地圖）

- `components/pin-address-overlay.tsx`：移除 `recentSearches` prop 與「最近搜尋」區塊；**保留 `candidates`**（按下搜尋後才出現的候選結果）。
- `app/(tabs)/map.tsx`：移除 `recentAddressSearches` state、載入 effect、`mergeRecentAddressSearches`／`saveRecentAddressSearches` 呼叫、`recentSearches` prop。
- `lib/address-search-history.ts`：移除 `loadRecentAddressSearches`／`saveRecentAddressSearches`／`mergeRecentAddressSearches`／`MAX_RECENT_ADDRESS_SEARCHES`／`RECENT_ADDRESS_SEARCHES_KEY`；**只保留 `RecentAddressSearch` 型別與 `formatNavigationDataFreshness`**（後者仍被 `components/pin-location-card.tsx` 使用）。
- 守衛測試 `tests/address-navigation-enhancements.test.ts` 改為斷言**不得**出現 `recentSearches`／`loadRecentAddressSearches`／`saveRecentAddressSearches`。

### 交付（1.0.147／10147）

- 建置：`.tmp/build-apk-1.0.147.cmd` → `BUILD SUCCESSFUL in 6m 7s`／`GRADLE_EXIT=0`。
- 凍結複核：`.tmp/build-apk-1.0.147-recheck.cmd` → `BUILD SUCCESSFUL in 49s`，三關鍵任務全 `UP-TO-DATE`。
- APK：**54,538,724 bytes**、SHA-256[:16] `975a5a8da842a45c`；桌面交付 `bike_assistant-1.0.147-10147-arm-release.apk`（`COPY OK`）。
- 交付一致性：`.tmp/r63-delivery-check.cjs` → `DISTINCT_SHA=1`、`ADDED_OK=1`、`REMOVED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`。
- BG-4 防護：`.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。

### 待實機驗收（1.0.147）

①路線建立頁途經點卡片顯示**地址／地標** ②輸入路線名稱並「儲存路線」 ③「已儲存路線」清單可載入／導航／刪除 ④地圖頁地址搜尋**不再出現最近搜尋清單**。

## R58～R61 狀態（1.0.146／10146）

### R58：風險與清理

- **git 還原點**：4 個 commit（`d593c13` 設定／`9478716` 原始碼／`474bf43` 測試／`2781164` R58）＋ `.tmp/bike_assistant-r58-backup.bundle`（51.9 MB）。
- **磁碟清理**：`.tmp/r58-disk-cleanup.cjs` → 釋出 **187.9 MB**。
- **`.gitignore`**：新增 `.expo-export-*/`、`reports/`、`build/`、`pnpm-lock.yaml`。
- **`map.tsx` 未使用 import**：移除 12 處（R57 抽離遺留）。
- **`exhaustive-deps` 真 bug 3 處**（已修）：
  - `handlePinStartNavigation` 缺 `startPinnedNavigationRoute`
  - `handleRecoveryResume` 缺 `dispatch`、`requestBackgroundLocationDisclosure`
  - `handleRecoveryDiscard` 缺 `clearSnapshot`
- **Lint**：`npx eslint .` → **0 errors 0 warnings**（原 60 warnings）。

### R59：頁面顯示優化（需求 1、2）

- **需求 2（統計面板截斷）**：`app/(tabs)/history.tsx` 整頁改為**單一捲動容器**。
  - 原本標題列／入口／統計面板／搜尋欄位於**不可捲動**的 header 內 → 統計面板展開時日曆下方被 tab bar 遮住且無法捲動。
  - 改以 `FlatList` ＋ `ListHeaderComponent`（`listHeader` 變數）＋ `ListEmptyComponent`。
  - `emptyState` 由 `flex:1` 改 `paddingVertical:48`（在 FlatList 內才正確顯示）。
- **需求 1**：入口格 5 格由 2 欄（2+2+1）改 **3 欄**（`flexBasis:"31%"`）；搜尋欄與運動篩選**上移**至入口格之前。
- **`navigate.tsx`**：「路線建立」＋「匯入 GPX」合併為並排「快速動作」區（`quickActions`／`quickAction`，`minHeight:112`）。
  - ⚠️ RTL 鏡像改由「開始導航」按鈕的 `flexDirection: isRTL ? "row-reverse" : "row"` 負責（原 chevron 已移除）；`tests/i18n-rtl-layout-resilience.test.ts` 已同步。
- **`workouts.tsx`**：新增「開始此課表」按鈕（`saveActiveWorkout` → `router.push("/map")`）。

### R60：課表套用 ＋ ZWIFT 式提示（需求 3）

- `lib/workout-session.ts`（新增）：`loadActiveWorkout`／`saveActiveWorkout`／`clearActiveWorkout`。
  - ⚠️ **`lib/` 內一律用相對路徑 import**（`./release-safe-log`），不可用 `@/`（vitest 無 alias，只有 `import type` 會被抹除）。
- `components/workout-progress-panel.tsx`（新增）：`React.memo` 葉節點，**自行訂閱 `useRideLiveReadings()`**，**無 `setInterval`**。
- `lib/workout-builder.ts`：新增 `resolveWorkoutPowerCue` ＋ `WORKOUT_POWER_TOLERANCE_W = 10`。
- `lib/feedback-service.ts`：新增 `speakWorkoutStep`。
  - ⚠️ **必須與 `speakNavigationGuidance` 分開**：`tests/map-heading-stability-ui.test.ts` 守衛 `map.tsx` 不得出現導航轉向語音。
- `map.tsx`：載入課表工作階段並渲染面板；`finalizeStopRide` 清除工作階段。

### R61：摔車偵測 UI 接線

- **背景**：`lib/incident-detection.ts`（R44 建立）自始**無任何消費者**，屬死碼；本輪接進實際騎乘流程。
- `components/incident-alert-banner.tsx`（新增）：`React.memo` 純呈現，**無計時器**，`accessibilityRole="alert"`。
- `lib/settings-context.tsx`：新增 `incidentDetectionEnabled`（舊資料預設開啟）與 `emergencyContactPhone`（僅存本機，trim 上限 32 字元）。
- `map.tsx`：
  - 加速度計 **100 ms** 訂閱餵入 `updateIncidentDetector`。
    - ⚠️ **與自動暫停的 500 ms 訂閱分開**：撞擊尖峰 < 100 ms，500 ms 取樣會漏掉。
  - `confirming` 階段每秒節拍（讓倒數與逾時轉換在無新樣本時仍前進）。
  - 救援動作：`Linking.openURL("tel:112")`（GSM 通用緊急號碼）與 `sms:<phone>?body=...`（iOS 用 `&`）；失敗一律 `reportRecoverableIssue`。
  - `alert` 階段震動（尊重 `settings.vibrationEnabled`）。
  - 樣式 `styles.incidentBannerWrap` 置於 `components/map-styles.ts`。
- `settings.tsx`：新增「摔車偵測」區塊（開關 ＋ `phone-pad` 電話輸入）。
- **補給品類別 UI**：R54 遺留待辦，**R55 已補**（`forms.supplyItem.reminderCategory`），本輪確認無缺口。

### 交付（1.0.146／10146）

- 建置：`.tmp/build-apk-1.0.146.cmd` → `BUILD SUCCESSFUL in 6m 38s`／`GRADLE_EXIT=0`。
- 凍結複核：`.tmp/build-apk-1.0.146-recheck.cmd` → `BUILD SUCCESSFUL in 12m 22s`，三關鍵任務全 `UP-TO-DATE`。
- APK：**54,527,892 bytes**、SHA-256[:16] `6cc7edf5ed832386`；桌面交付 `bike_assistant-1.0.146-10146-arm-release.apk`（`COPY OK`）。
- 交付一致性：`.tmp/r62-delivery-check.cjs` → `DISTINCT_SHA=1`、`ADDED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`。
- BG-4 防護：`.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。

### 待實機驗收（1.0.146）

①紀錄頁整頁可捲動（統計面板不再被 tab bar 遮住）②入口格 3 欄 ③搜尋欄位置 ④導航頁快速動作並排 ⑤課表「開始此課表」→ 騎乘中顯示步驟／剩餘／目標功率與語音 ⑥設定頁「摔車偵測」開關與緊急聯絡人。

## R57 狀態（`map.tsx` 全面抽離）

- 需求來源：使用者要求「一次抽完，不只這三個，把建議的全部剩餘可抽離區塊一起做完」。
- **本輪性質：重構**（無新增使用者可見字串；App 行為與 1.0.144 一致）。

### 一、純函式搬移

- `haversine` → 改用**既有** `lib/power-calc.ts` 的 `haversineDistance`（7 處呼叫）。
  - ⚠️ **重要**：專案原本就有 `haversineDistance`（含 `clampHaversineTerm` 防護），**勿重複定義**。
- `windIntensityI18nKey` → `lib/weather-service.ts`。

### 二、新增元件（7 個，皆 `React.memo` 純呈現）

| 元件 | 行數 | 負責區塊 |
| --- | --- | --- |
| `components/simplified-nav-overlay-live.tsx` | 28 | 精簡導航覆蓋層即時讀數葉節點 |
| `components/ride-recovery-banner.tsx` | 58 | 崩潰恢復橫幅 |
| `components/weather-strip.tsx` | 89 | 天氣列（時鐘／溫濕度／風向／風強／降雨／暫停徽章） |
| `components/ride-control-buttons.tsx` | 121 | 控制按鈕 ＋ 展開／收縮提示 |
| `components/pin-address-overlay.tsx` | 114 | 釘選地址搜尋覆蓋層 |
| `components/poi-info-card.tsx` | 145 | POI 資訊卡 |
| `components/supply-alert-modal.tsx` | 181 | 補給提醒 Modal 容器（含 props 計算） |

- 畫面層新增回呼：`handleRecoveryResume`／`handleRecoveryDiscard`／`handlePoiPinDestination`。
- **測試同步（14 個測試檔）**：改讀新檔（詳見 `progress.md`）。

### 三、驗證與交付

- `npx tsc --noEmit` → **0 錯**；`npx eslint .` → **0 errors**（60 warnings）。
- 全量 Vitest → **Test Files 207 passed (207)**、**Tests 1063 passed (1063)** ＝ **0 failed**。
- `npx expo export --platform web` → `Exported: dist`。
- 版號同步 → **1.0.145 / 10145**（`app.config.ts`、`android/app/build.gradle`、兩個版號測試）。
- 建置 `.tmp/build-apk-1.0.145.cmd` → `BUILD SUCCESSFUL in 6m 25s`／`GRADLE_EXIT=0`。
- 凍結複核 `.tmp/build-apk-1.0.145-recheck.cmd` → `BUILD SUCCESSFUL in 1m 1s`，三任務全 `UP-TO-DATE`。
- APK：**54,496,920 bytes**、SHA-256[:16] `f8e7e1c3fc425f7f`、mtime `2026-10-09T07:41:49.274Z`；ABI arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 簽章 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **BG-4 防護**：`.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- 交付：`node scripts/copy-apk-to-worksheet.cjs 1.0.145 10145` → 先刪舊版 1.0.144，再複製 → `COPY OK`。
- 交付一致性：`.tmp/r57-delivery-check.cjs` → 三份皆 `f8e7e1c3fc425f7f`、`DISTINCT_SHA=1`、`KEPT_OK=1`、`STILL_REMOVED_OK=1`。
- **待使用者實機驗收**：①崩潰恢復橫幅（恢復／放棄）②天氣列（時鐘／溫濕度／風向／風強／降雨／暫停）③控制按鈕（運動選擇／開始／暫停／繼續／結束／展開提示）④釘選地址搜尋（輸入／搜尋／候選／最近搜尋）⑤POI 資訊卡（圖片／距離／釘選為目的地）⑥補給提醒 Modal（自訂補給／間隔提醒／稍後）⑦精簡導航覆蓋層（均速）—— 以上行為皆應與 1.0.144 一致。

## R56 狀態（效能重構 ＋ 磁碟清理）

- 需求來源：使用者要求「抽 Modal 群（約 400 行）」＋「清除 `android/app/build/intermediates`（1,145 MB）」。
- **本輪性質：重構 ＋ 清理**（無新增使用者可見字串；App 行為與 1.0.143 一致）。
- **調查結論**：`map.tsx` 真正的 `<Modal>` 只有 1 個（運動選擇器，94 行）；連同兩個大型覆蓋層區塊（釘選地點卡片 170 行、觸控鎖遮罩 70 行）合計 **334 行**，接近原估 400 行。

### 一、磁碟清理

- `android/app/build/intermediates`（**1,145.1 MB**）刪除（`.tmp/r56-clean-intermediates.cjs` → `REMOVE OK`）。
- **最終狀態**：交付完成後再次執行清理 → `android/app/build` 由 1,359.6 MB 降至 **214.5 MB**（`intermediates` 不存在、`outputs` 193.1 MB 含原位 APK）。
- ⚠️ **注意**：`intermediates` 是 Gradle 建置快取，**下次建置會自動重建**（本次建置 6m 40s）；若要長期維持低佔用，需在「不再建置」時才清理。

### 二、效能重構（`map.tsx` 7,071 → 6,779 行，減少 292 行）

| 抽離項目 | 新檔案 | 行數變化 |
|---------|--------|---------|
| 運動選擇器 Modal | `components/sport-picker-modal.tsx` | 94 → 11 行呼叫 |
| 釘選地點卡片 | `components/pin-location-card.tsx` | 170 → 14 行呼叫 |
| 觸控鎖遮罩 | `components/touch-guard-overlay.tsx` | 70 → 17 行呼叫 |

- 三個元件皆為 `React.memo` 純呈現元件；副作用留在畫面層。
- `map.tsx` 新增回呼：`handlePinClose`／`handlePinCalculateRoute`／`handlePinStartNavigation`／`handleTouchGuardUserInteraction`。
- **測試同步（7 個測試檔）**：`address-navigation-enhancements`、`overlay-permission-removal`、`power-saving-brightness-restore`、`ride-control-data-alignment`、`sport-picker-ui`、`touch-guard-cancel-ui`、`touch-guard-press-event` 改讀新元件（28 tests 通過）。

### 三、驗證與交付

- `npx tsc --noEmit` → **0 錯**；`npx eslint .` → **0 errors**（46 warnings）。
- 全量 Vitest → **Test Files 207 passed (207)**、**Tests 1063 passed (1063)** ＝ **0 failed**。
- `npx expo export --platform web` → `Exported: dist`。
- 版號同步 → **1.0.144 / 10144**（`app.config.ts`、`android/app/build.gradle`、兩個版號測試）。
- 建置 `.tmp/build-apk-1.0.144.cmd` → `BUILD SUCCESSFUL in 6m 40s`／`GRADLE_EXIT=0`。
- 凍結複核 `.tmp/build-apk-1.0.144-recheck.cmd` → `BUILD SUCCESSFUL in 1m 1s`，三任務全 `UP-TO-DATE`。
- APK：**54,492,656 bytes**、SHA-256[:16] `166831d7efcf6417`、mtime `2026-10-09T05:47:36.493Z`；ABI arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 簽章 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **BG-4 防護**：`.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- 交付：`node scripts/copy-apk-to-worksheet.cjs 1.0.144 10144` → 先刪舊版 1.0.143，再複製 → `COPY OK`。
- 交付一致性：`.tmp/r56-delivery-check.cjs` → 三份皆 `166831d7efcf6417`、`DISTINCT_SHA=1`、`KEPT_OK=1`、`STILL_REMOVED_OK=1`。
- **待使用者實機驗收**：①運動選擇器（開始按鈕左側觸發 → 底部可搜尋清單）行為與 1.0.143 一致 ②釘選地點卡片（計算路線／開始導航／重新整理圖磚）行為一致 ③觸控鎖遮罩（長按解鎖、進度環、成功提示）行為一致。

## R55 狀態（效能重構 ＋ 磁碟清理 ＋ 功能缺口）

- 需求來源：使用者核准的「效能 → 磁碟」第二、三階段 ＋ 功能缺口（R54 遺留待辦）。
- **本輪性質：重構 ＋ 清理 ＋ 小功能補強**（無新增使用者可見字串；App 行為除「補給品類別選擇」外與 1.0.142 一致）。

### 一、磁碟清理（約 2.7 GB）

- `.tmp/legacy-snapshots/`（舊版專案快照，697 MB）刪除。
- 歷史 APK 備份（保留 1.0.142，約 1,870 MB）刪除。
- `.aab`／`pnpm-audit-production.json`／`apk-check-118/`／舊 `.log`／`.txt`（約 180 MB）刪除。
- 交付後執行 `gradlew clean --rerun-tasks`（28 tasks executed），但 `android/app/build/`（1,359 MB，其中 `intermediates` 1,145 MB）未清空（疑被桌面同步程序鎖定）；**決策：保留作為 Gradle 建置快取**（可加速下輪建置）。`.tmp/` 已由約 2.9 GB 降至 **112.7 MB**。
- 工具：`.tmp/r55-disk-cleanup.cjs`、`.tmp/r55-disk-cleanup2.cjs`（Node `node:fs/promises`，符合 §6.2）。

### 二、功能缺口修補（R54 遺留）

- `app/(tabs)/settings.tsx` 補上**「類別（energy／water）選擇」UI**（`forms.supplyItem.reminderCategory`／`reminderCategoryHint`）。
- 同時補上**距離觸發驗證**（`supplyDistanceError`；原本只驗名稱與時間，距離為 0 仍可提交）。
  - `supplyTouched` 新增 `distance` 欄位；`handleSaveSupply` 加入距離檢查；UI 顯示錯誤訊息。
  - 型別窄化：`typeof supplyForm.triggerValue !== "number"` 前置檢查（`triggerValue` 為 optional）。
- **刪除孤兒元件** `components/custom-supply-item-modal.tsx`（備份 `.tmp/r55-removed-orphan/`）。
- 同步更新 5 個測試檔（改檢查 `settings.tsx`）：`custom-supply-integration`、`font-scale-accessibility-ui`、`i18n-form-modal-validation`、`i18n-rtl-layout-resilience`、`readability-contrast-ui` → **27 tests 通過**。

### 三、效能重構（`map.tsx` 7,964 → 6,986 行，減少 978 行）

- **styles 抽離**：`const styles = StyleSheet.create({...})`（869 行）→ `components/map-styles.ts`（`export const styles`，自行取得 `SCREEN_W`）。
- **工具列抽離**：右側工具列 JSX（175 行）→ `components/map-toolbar.tsx`（`React.memo` 純呈現元件，19 個 props）。
  - 互動邏輯留在畫面層：新增 `handleToolbarPinPress`／`handleToolbarTouchGuardPressIn`／`handleToolbarClearNavigationLayers` 三個 `useCallback`。
- **GPS 處理器（969 行）評估後不執行**：涉及 20+ ref/state，抽離需傳遞大量 props 且對執行效能無幫助（僅減少行數），風險／效益比極差。
- **測試同步（9 個測試檔）**：新增 `mapStylesSource`／`mapToolbarSource` 讀取，styles 斷言改指向新檔。

### 四、驗證與交付

- `npx tsc --noEmit` → **0 錯**；`npx eslint .` → **0 errors**（40 warnings）。
- 全量 Vitest → **Test Files 207 passed (207)**、**Tests 1063 passed (1063)** ＝ **0 failed**。
- `npx expo export --platform web` → `Exported: dist`。
- 版號同步 → **1.0.143 / 10143**（`app.config.ts`、`android/app/build.gradle`、兩個版號測試）。
- 建置 `.tmp/build-apk-1.0.143.cmd` → `BUILD SUCCESSFUL in 6m 26s`／`GRADLE_EXIT=0`。
- 凍結複核 `.tmp/build-apk-1.0.143-recheck.cmd` → `BUILD SUCCESSFUL in 1m 4s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`。
- APK：**54,489,676 bytes**、SHA-256[:16] `e36e46368a7df1c4`、mtime `2026-10-09T04:25:50.420Z`；ABI arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 簽章 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **BG-4 防護**：`.tmp/r55-pika-check.cjs`（直接解析 APK 內 dex）→ `LocationTaskServiceOptions$__Pika` FOUND、`__pika$IntrospectionData` FOUND、`INSTANCE` FOUND、`PIKA_GUARD_OK=1`。
- 交付：`node scripts/copy-apk-to-worksheet.cjs 1.0.143 10143` → 先刪舊版 1.0.142，再複製 → `COPY OK`。
- 交付一致性：`.tmp/r55-delivery-check.cjs` → 三份皆 `e36e46368a7df1c4`、`DISTINCT_SHA=1`、`KEPT_OK=1`、`STILL_REMOVED_OK=1`。
- **待使用者實機驗收**：①設定頁新增自訂補給品時可選「能量／補水」類別 ②距離觸發為 0 時顯示錯誤 ③右側工具列（定位模式／觸控鎖／清除路線／精簡導航／釘選）外觀與行為與 1.0.142 一致。

## R54 狀態（技術債清理）

- 需求來源：使用者問「還有可以優化的空間嗎」→ 核准「全部依序做（技術債 → 效能 → 磁碟）」，R54 為第一階段。
- **本輪性質：純技術債清理，無使用者可見變更**（App 行為與 1.0.141 一致）。
- **死碼移除（9 檔，產品與測試皆 0 引用）**：
  - `lib/heading-lock/heading-lock-system.ts`、`lib/map-interaction/map-interaction-manager.ts`、`lib/ride-recovery/app-startup-recovery.ts`（**位於子目錄，非 `lib/` 根目錄**）、`lib/auto-pause-fsm.ts`、`lib/gpx-optimizer.ts`、`components/ui/collapsible.tsx`。
  - 空目錄 `lib/heading-lock/`、`lib/map-interaction/` 一併移除。
  - 備份 `.tmp/r54-removed-dead-files/`。
- **孤兒元件處置（重要決策）**：`components/custom-supply-item-modal.tsx` **保留 + 加註解 + 記錄待辦**。
  - 調查發現：`app/(tabs)/settings.tsx` 已內嵌等價的補給品表單（名稱／觸發方式／時間／距離），但**缺少「類別（energy／water）選擇」UI**（`forms.supplyItem.reminderCategory`）。
  - 直接刪除會使「新增補水類別自訂補給品」的能力消失 → 屬**既有功能缺口**，不在技術債輪引入功能變更。
  - 待辦（下一輪）：把類別選擇補進 `settings.tsx` 後，即可刪除本檔並同步更新 5 個測試檔。
- **scripts 清理（16 檔）**：8 個 `.ps1` 診斷腳本、6 個一次性 `.js` 修補腳本、`find-in-file.mjs`、`build-apk-1.0.124.cmd`；備份 `.tmp/r54-removed-scripts/`。
- **測試流程統一（jest → vitest）**：
  - `tests/jest/` **20 檔扁平化遷移**到 `tests/`：路徑深度修正（`__dirname, "../.."` → `".."`、`"../../` → `"../`）、`jest.` → `vi.`、補上 vitest import（`describe`／`it`／`expect`／`afterEach`）。
  - **踩到的坑**：①`jest\n  .fn()` 換行寫法會讓 `\bjest\.` 正則漏掉 → 需人工補 ②`it.each` 不會被 `it\s*\(` 偵測到 → 需人工補 ③`require("../../plugins/...")` 也要改深度。
  - `jest.config.cjs`、`tsconfig.jest.json` 刪除；`package.json` 移除 `test:jest`、`test:automated` 改 `pnpm test`；CI（`android-apk.yml`、`android-e2e.yml`）移除 `pnpm test:jest` 步驟。
  - `vitest.config.ts` 移除 `tests/jest/**` 排除。
- **基線失敗全修（4 檔 → 0 failed）**：
  - 3 檔 CRLF 正規化：`readability-contrast-ui`、`settings-reset-ui`、`app-health-guardrails`（`.replace(/\r\n/g, "\n")`）。
  - 1 檔時區依賴：`activity-replay-and-local-markers` 改用 `Date.parse("1970-01-01T00:00:10")` 作為 EXIF 基準（原本固定 `10_000` 在 UTC+8 會超出 6 小時配對上限）。
- **守衛斷言同步（6 處落後）**：`i18n-rtl-layout-resilience` ×2、`settings-i18n-deep-audit` ×1、`poi-layers-i18n-and-ui` ×1、`i18n-notification-refresh-detail` ×3、`i18n-dashboard-settings-route-coverage` ×3。
- **空 catch 補強（23 處加註解）**：`map.tsx` 8（音效播放）、`leaflet-map.tsx` 2（WebView 訊息）、`ride-summary-modal.tsx` 1（系統分享）、`background-location.ts` 1（啟動退避重試）、`feedback-service.ts` 11（震動／語音）。
- **文件整理**：根目錄 16 個 `.md` 移到 `docs/`（保留 `todo.md`）。
- **ESLint 設定強化**：`eslint.config.mjs` 新增 ignore（`.tmp/**`、`android/**`、`docs/**`、`.expo-export-web/**`、`.expo/**`）與 `**/*.cjs` 的 Node globals → **全專案 0 errors**（原 5851 errors，其中 5850 來自 `.expo-export-web/` 產物）。
- **版號修正**：`package.json` version `1.0.2` → `1.0.141`（原本嚴重落後）。
- **驗證**：`tsc --noEmit` **0 錯**；`npx eslint .` **0 errors**（37 個既有 warnings）；全量 Vitest **207 passed (207)**、**1063 passed (1063)** ＝**0 failed**；`expo export --platform web` → `Exported: dist`。
- **版號同步**：`app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.142 / 10142**。
- **1.0.142 Release**：`.tmp/build-apk-1.0.142.cmd` → `BUILD SUCCESSFUL in 9m 18s`／`GRADLE_EXIT=0`；凍結複核 `.tmp/build-apk-1.0.142-recheck.cmd` → `BUILD SUCCESSFUL in 1m 14s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,486,616 bytes**、SHA-256[:16] `dfa07ab7c02461f3`、mtime `2026-10-09T02:37:03.496Z`；備份 `.tmp\app-release-1.0.142-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.142-10142-arm-release.apk`（舊 1.0.141 已刪、`COPY OK`）。
- **交付一致性**：`.tmp\r54-delivery-check.cjs` → 三份皆 `dfa07ab7c02461f3`、`DISTINCT_SHA=1`、`KEPT_OK=1`、`STILL_REMOVED_OK=1`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。pika `INSTANCE`／`__pika$IntrospectionData` 均存在。
- **待使用者實機驗收**：本輪無使用者可見變更，驗收重點為「功能與 1.0.141 一致」：①騎乘記錄正常 ②背景追蹤正常 ③補給倒數正常 ④各功能頁（訓練分析／目標／裝備／路線建立／分段／課表）可開啟。
- **下一輪待辦（使用者核准的「效能 → 磁碟」第二、三階段）**：
  - **效能**：`map.tsx` 仍約 8,000 行；可再抽離的候選為「工具列按鈕群」「Modal 群」「GPS 處理器」。
  - **磁碟**：`.tmp/` 累積大量歷史 log 與備份（可清理）；`android/app/build/` 可 `gradlew clean`。
  - **功能缺口**：`settings.tsx` 補上補給品「類別（energy／water）選擇」後刪除 `custom-supply-item-modal.tsx`。

## R53 狀態（完成 B2 效能重構 ＋ 技術債清理）

- 需求來源：使用者要求 ①「繼續完成」R52 未竟的 B2 效能重構 ②「順便把技術債處理一下」。
- **B2 完成（`MapScreen` 完全不再訂閱高頻讀數）**：
  - 新增 `components\ride-dashboard-panel.tsx`：**收縮六格 ＋ 展開溢位格 ＋ 摘要列**的 memo 葉節點，**自行呼叫 `useRideLiveReadings()`**（來源 `@/lib/ride-context`），並在內部推導 `avgSpeed`／`sportSpeedKmh`／`sportVam`／`sportGapPace`／`sportDashboardMetrics`／`expandedPanelData`。
  - 一併移入 `DashMetric`／`MemoizedDashMetric`／`DashboardSummaryMetric`／`BigMetric`／`bigMetricStyles`；以 `children` 插槽保留「溢位格 → 摘要列 → 補給進度 → 騎乘洞察」的原本視覺順序。
  - `app\(tabs)\map.tsx` 移除：`const live = useRideLiveReadings()`、`avgSpeed`／`sportSpeedKmh`／`sportVam`／`sportGapPace`／`sportDashboardMetrics`／`expandedPanelData` 六個 memo、`<RideLiveReadings>` render-prop 儀表板 JSX、5 個子元件、19 個已移出的樣式與 5 個無用 import。
  - 新增 `SimplifiedNavOverlayLive`（`React.memo`；未顯示時直接回傳 `null`，連訂閱都不建立）讓精簡導航覆蓋層自行取得均速；GPS 處理器內改以 `currentState.route` 就地計算 `sportVam`。
  - **結果**：高頻讀數只由 `RideDashboardPanel`／`SupplyProgressPanel`／`SimplifiedNavOverlayLive`／`RideInsightPanel` 四個葉節點訂閱。
- **技術債清理**：
  - `components\ride-live-readings.tsx`：`route` 由「逐點複製成新物件」改為直接沿用 `LocationPoint[]`（3 小時騎乘約 3,600 點 → 原本每次取樣配置 3,600 個物件）。
  - `lib\ride-context.tsx`：8 個空 catch（`catch (_) {}`／`.catch(() => {})`）改為 `reportRecoverableIssue`（release 為 no-op）。
  - 移除死檔 `Database.ts`／`RideScreen.tsx`／`LocationTaskManager.ts`／`RideMetrics.ts`（互相引用但無任何 App 程式碼引用）與散落檔 `fix-map.cjs`／`auto_patch.py`／`test_output.txt`／`test_output2.txt`；備份於 `.tmp\r53-removed-dead-files\`。
  - **`npx tsc --noEmit` 由固定 4 錯降為 0 錯**（原 4 個既有錯誤的唯一來源就是那組死檔）。
  - `DashMetric` 的 `state: any` 改為 `DashboardMetricState` 介面，並為所有被解引用的欄位補上安全預設值（`.clinerules` §3.1 嚴禁 `any`）。
- **測試**：新增 `tests\ride-dashboard-panel.test.ts`（6 tests，含「`MapScreen` 本體不得出現 `useRideLiveReadings`」的切片斷言）；更新 `tests\professional-meter-safety-performance.test.ts`、`tests\weather-refresh-policy.test.ts`。
- **驗證**：`tsc --noEmit` **0 錯**；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **4 failed／183 passed (187)**、**4 failed／956 passed (960)**＝既有基線 4 檔／4 tests、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- **版號同步**：`app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.141 / 10141**。
- **1.0.141 Release**：`.tmp/build-apk-1.0.141.cmd` → `BUILD SUCCESSFUL in 17m 50s`／`GRADLE_EXIT=0`；凍結複核 `.tmp/build-apk-1.0.141-recheck.cmd` → `BUILD SUCCESSFUL in 2m 3s`，三任務全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,487,236 bytes**、SHA-256[:16] `12c8254298de5493`、mtime `2026-10-09T00:07:34.342Z`；備份 `.tmp\app-release-1.0.141-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.141-10141-arm-release.apk`（舊 1.0.140 已刪、`COPY OK`）。
- **交付一致性**：`.tmp\r53-delivery-check.cjs` → 三份皆 `12c8254298de5493`、`DISTINCT_SHA=1`、`ADDED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；`NEWER_THAN_APK=0`。pika `INSTANCE`／`__pika$IntrospectionData` 均存在。
- **待使用者實機驗收**：①騎乘中儀表板六格數值正常更新（速度／功率／距離／時間／坡度／均速）②展開面板的溢位格、摘要列、補給進度條、騎乘洞察順序與外觀不變 ③非自行車運動（跑步／健行／越野跑）的運動儀表格正常 ④精簡導航模式的均速欄位正常 ⑤整體滑順度（每秒重繪範圍已縮到葉節點）。

## R52 狀態（B2 效能重構第一階段 ＋ 紀錄頁面整理）

- 需求來源：使用者要求 ①處理 R41 遺留的 `map.tsx` B2 效能破口 ②優化整理紀錄頁面，讓使用者易於閱讀使用。
- **B2 效能重構（補給進度區塊抽成葉節點）**：
  - 新增 `components/supply-progress-panel.tsx`：**卡路里進度條 ＋ 自訂補給品進度條 ＋ 水分進度條**三段的葉節點，`memo(SupplyProgressPanelInner)`。
  - 該元件**自行呼叫 `useRideLiveReadings()`**（來源 `@/lib/ride-context`，取原始 context 值，不做逐點複製），因此高頻讀數（`elapsed`／`distance`／`calories`／`sweatSinceLastRefill`／`currentSweatRatePerHour`）的訂閱範圍縮到這個葉節點。
  - 內部自行計算：`sweatCurrent`／`calorieTarget`／`sweatTarget`／`waterProgress`／`waterBarColor`／`calorieLossText`／`calorieLossHint`／`waterLossText`／`waterLossHint`／`manualEnergyDashboard`／`manualWaterDashboard`／`sweatRateLabel`／`enabledSupplyItems`。
  - Props：`isActive`／`settings`／`smartEnergySupplyEnabled`／`smartWaterSupplyEnabled`／`calorieTriggerKcal`／`waterTriggerMl`／`calorieCountdownRemainingSec`／`waterCountdownRemainingSec`／`supplyItemsTrackerRef`／`intervalSupplyTrackerRef`／`pendingCalorie`／`pendingWater`／`customSupplyAlerts`／`onConfirmCustomSupply`／`calorieWidth`／`waterWidth`。
  - `app/(tabs)/map.tsx`：移除該區塊約 190 行 JSX、6 個樣式（`progressSection`／`progressHeader`／`progressLabelRow`／`progressLabel`／`progressValue`／`progressTrack`／`progressFill`／`ratePill`／`rateText`／`supplyLossHint`／`supplyConfirmBtn`／`supplyConfirmText`）與 5 個 `live` 衍生純計算；改為一行 `<SupplyProgressPanel … />`。同時移除已無用的 `SupplyLossText`／`formatSweatRate` import。
  - **順帶修正**：手動能量間隔標籤原本是硬編中文 `"能量時間"`，改走 `t("dashboard.energyCountdown")`（i18n 合規）。
  - **未完成的部分（誠實記錄）**：`MapScreen` 仍保留 `useRideLiveReadings()`，因為 `avgSpeed`／`currentGrade`／`sportDashboardMetrics`／`expandedPanelData` 同時被**儀表板格線**與 `SimplifiedNavOverlay` 使用；要完全移除需再抽 2 個葉節點（約 440 行），屬下一輪候選。
- **紀錄頁面整理（`app/(tabs)/history.tsx`）**：
  - 五個入口（訓練分析／目標與挑戰／裝備與保養／分段／結構化課表）原本各是一條滿版列（約 60 px × 5 ≈ 300 px），改為**兩欄格狀**（`entryGrid`／`entryTile`／`entryTileLabel`，每格 `minHeight: 44`、`flexBasis: "47%"`），約 150 px，全部維持可見不需展開。
  - 入口清單抽成模組常數 `HISTORY_ENTRIES`（`route`／`icon`／`labelKey`），JSX 只負責呈現（`.clinerules` §4.1）。
  - 紀錄卡片：路線名稱與運動徽章**併為同一列**（新增 `cardTitleRow`），每張卡片少一列、更好掃讀；`recordCard` 的 `padding`／`borderRadius`／`borderWidth` **未動**（`tests/readability-contrast-ui.test.ts` 有斷言）。
- **測試更新（守衛測試同步）**：`tests/supply-loss-readout.test.ts`、`tests/supply-loss-dashboard-ui.test.ts`、`tests/ride-runtime-performance.test.ts` 改為檢查 `components/supply-progress-panel.tsx`（並新增「必須是 memo 葉節點、不得有 `setInterval(`」斷言）。
- **驗證**：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **4 failed／182 passed (186)**、**4 failed／950 passed (954)**＝既有基線 4 檔／4 tests、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- **版號同步**：`app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.140 / 10140**。
- **1.0.140 Release**：`.tmp/build-apk-1.0.140.cmd` → `BUILD SUCCESSFUL in 6m 2s`／`GRADLE_EXIT=0`；凍結複核 `.tmp/build-apk-1.0.140-recheck.cmd` → `BUILD SUCCESSFUL in 48s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,485,748 bytes**、SHA-256[:16] `9c260ec275ca498a`、mtime `2026-10-08T16:41:01.564Z`；備份 `.tmp\app-release-1.0.140-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.140-10140-arm-release.apk`（舊 1.0.139 已刪、`COPY OK`）。
- **交付一致性**：`.tmp\r52-delivery-check.cjs` → 三份皆 `9c260ec275ca498a`、`DISTINCT_SHA=1`、`ADDED_OK=1`、**`REFACTOR_OK=1`**（舊硬編 `能量時間` 已從 bundle 消失）、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；`NEWER_THAN_APK=0`。pika `INSTANCE`／`__pika$IntrospectionData` 均存在。
- **待使用者實機驗收**：①騎乘中展開面板，卡路里／自訂補給品／水分三條進度條數值與顏色正確、確認按鈕可用 ②手動（非智慧）模式下能量／補水間隔文字正確 ③紀錄頁五個入口為兩欄格狀、可點擊進入 ④紀錄卡片名稱與運動徽章同列、不擠壓 ⑤13 語系文字正確。

## R51 狀態（分段 Segments ＋ 結構化課表）

- 需求來源：使用者要求新增 8 項功能，本輪交付最後兩項（第 7、8 項）。
- **新增純邏輯模組**：
  - `lib/segments.ts`：`RideSegment`／`SegmentEffort`、`SEGMENT_DEFAULT_RADIUS_M = 40`（夾 15–200）、`SEGMENT_MIN_LENGTH_M = 200`、`SEGMENT_MAX_ELAPSED_SEC = 6h`、`createRideSegment`／`normalizeRideSegments`／`segmentLengthM`／`segmentPointDistanceM`／`detectSegmentEffort`（**正向通過才判定**）／`detectSegmentEfforts`／`applyPersonalRecords`／`buildSegmentBestTimes`／`parseSegmentTimeToSec`／`formatSegmentTime`／`toSegmentAchievements`／`buildRideSegmentAchievements`／`loadRideSegments`／`saveRideSegments`。
  - `lib/workout-builder.ts`：`WorkoutStep`／`StructuredWorkout`／`WorkoutStepProgress`、`WORKOUT_MAX_STEPS = 40`、`WORKOUT_MIN_STEP_SEC = 30`、`WORKOUT_MAX_STEP_SEC = 3h`、`WORKOUT_TARGET_MIN/MAX = 0.4/1.5`、`createWorkoutStep`／`normalizeWorkoutSteps`／`createStructuredWorkout`／`normalizeStructuredWorkouts`／`workoutTotalDurationSec`／`resolveWorkoutTargetPowerW`／`resolveWorkoutStepProgress`／`formatWorkoutDuration`／`WORKOUT_TEMPLATES`（recovery／endurance／tempo／threshold／vo2max）。
- **新增頁面**：`app/segments.tsx`（分段清單＋以目前位置標記起終點＋刪除）、`app/workouts.tsx`（範本清單＋依 FTP 換算的步驟目標功率）。
- **核心整合**：`lib/ride-context.tsx` 的 `saveRecord` 新增分段偵測（`loadRideSegments()` → `buildRideSegmentAchievements()` → 寫入 `RideRecord.segmentAchievements`）。**分段清單為空或無通過時維持 `undefined`**；讀取失敗只回報，不影響儲存。這是 `segmentAchievements` 這個 R1 起就存在、但從未被寫入的死欄位**首次啟用**。
- **修改**：`app/_layout.tsx`（`<Stack.Screen name="segments" />`／`<Stack.Screen name="workouts" />`）、`app/(tabs)/history.tsx`（兩個入口按鈕）、`components/ui/icon-symbol.tsx`（`flag.checkered`→`flag`、`list.bullet.rectangle`→`list-alt`）。
- **i18n**：13 個 `lib/i18n/locales/core-ui.*.json` 各新增 `segments`（26 鍵）與 `workouts`（16 鍵）；頂層鍵 12 → 14。
- **驗證**：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors**（`lib/ride-context.tsx` 的 6 個 `catch (_) {}` 警告已用 `git show HEAD:` 證實為既有）；全量 Vitest **4 failed／182 passed (186)**、**4 failed／950 passed (954)**＝既有基線 4 檔／4 tests、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- **版號同步**：`app.config.ts`、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.139 / 10139**。
- **1.0.139 Release**：`.tmp/build-apk-1.0.139.cmd` → `BUILD SUCCESSFUL in 6m 29s`／`GRADLE_EXIT=0`；凍結複核 `.tmp/build-apk-1.0.139-recheck.cmd` → `BUILD SUCCESSFUL in 55s`，三任務全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,485,152 bytes**、SHA-256[:16] `2fc2302f8e17e152`、mtime `2026-10-08T11:34:58.578Z`；備份 `.tmp\app-release-1.0.139-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.139-10139-arm-release.apk`（舊 1.0.138 已刪、`COPY OK`）。
- **交付一致性**：`.tmp\r51-delivery-check.cjs` → 三份皆 `2fc2302f8e17e152`、`DISTINCT_SHA=1`、`ADDED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；`NEWER_THAN_APK=0`。pika `INSTANCE`／`__pika$IntrospectionData` 均存在。
- **待使用者實機驗收**：①歷史頁出現「分段」「結構化課表」兩個入口 ②分段頁可用目前位置標記起終點並建立分段 ③完成一趟經過該分段的騎乘後，活動詳情出現分段成績與 PR ④課表頁顯示 5 個範本與依 FTP 換算的步驟目標功率 ⑤13 語系文字正確。
- **8 項功能清單狀態：全部完成**（R48 訓練負荷／功率曲線、R49 目標／裝備、R50 路線建立／離線地圖、R51 分段／課表）。
- **後端決策（2026-10-07）**：使用者選擇**暫不導入後端，維持本機版**。團騎的「車對車訊息」與「隊友即時位置」維持未實作，只保留 `lib/group-ride.ts` 資料層。免費方案調查結果見 **`cline_docs/group-ride-backend-options.md`**。
- **效能遺留**：`map.tsx` 第 390 行 `useRideLiveReadings()` 仍在 render body 使用（R41 遺留的效能破口 B2），尚未處理。
- **未實作（需後端或原生模組）**：BLE 感測器（心率／踏頻／功率計，需 `expo prebuild`）、團騎即時位置與車對車訊息（需 relay 伺服器）。

## R50 狀態（路線建立（多點）＋ 離線地圖）

- 需求來源：使用者要求新增 8 項功能，本輪交付第 5、6 項。
- **新增純邏輯模組**：`lib/route-builder.ts`（`RouteWaypoint`、`ROUTE_BUILDER_MAX_WAYPOINTS = 10`、`ROUTE_BUILDER_MIN_LEG_M = 20`、`createRouteWaypoint`／`normalizeRouteWaypoints`／`appendRouteWaypoint`／`removeRouteWaypoint`／`moveRouteWaypoint`／`canAddRouteWaypoint`／`canBuildRoute`／`toRouteCoordinates`／`waypointLegDistanceM`／`totalWaypointDistanceM`／`formatWaypointIndex`／`buildGpxRouteFromResult`）。
- **擴充 `lib/route-service.ts`**：
  - `RouteResult.elevations?: number[]`（Brouter GeoJSON 座標第 3 分量；OSRM 無）。
  - `hasUsableRouteWaypoints(coordinates, waypoints)`（多點端點吸附檢查）。
  - `buildBrouterLonLats`（`lon1,lat1|lon2,lat2|…`）／`buildOsrmCoordinates`（`;` 串接）。
  - `fetchBrouterRouteOnceVia`／`fetchBrouterRouteVia`／`fetchOsrmRouteVia`／`fetchBikeRouteViaWaypoints`（**Brouter 單次多點請求**，不逐段串接；候選選擇規則與兩點版本共用 `selectBikeRouteCandidate`）。
- **新增頁面**：`app/route-builder.tsx`（途經點清單＋上移／下移／移除、地址搜尋 `Location.geocodeAsync`、加入目前位置、建立路線、結果統計、儲存並前往導航）。
- **離線地圖**：`components/leaflet-map.tsx` 新增 WebView 內 **IndexedDB 被動圖磚快取**（`CachedTileLayer` 覆寫 `createTile`：先查快取 → 未命中 `fetch` 後寫入 → 失敗回退直接載入）、`TILE_CACHE_MAX_ENTRIES = 3000`、超過時淘汰最舊 25%、`clearTileCache` 訊息通道。**不做批量預下載**（遵守 OSM 圖磚使用政策）。
- **修改**：`app/_layout.tsx`（`<Stack.Screen name="route-builder" />`）、`app/(tabs)/navigate.tsx`（新增「路線建立」入口按鈕）。
- **複用既有資產**：`lib/gpx-context.tsx` 的 `setSharedRoute`、`lib/gpx-parser.ts` 的 `GpxRoute`／`GpxPoint`、`lib/geo-distance.ts` 的 `clampHaversineTerm`。
- **i18n**：13 個 `lib/i18n/locales/core-ui.*.json` 各新增 `routeBuilder`（26 鍵）；頂層鍵 11 → 12。
- **驗證**：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **4 failed／180 passed (184)**、**4 failed／917 passed (921)**＝既有基線 4 檔／4 tests、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- **版號同步**：`app.config.ts`、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.138 / 10138**。
- **1.0.138 Release**：`.tmp/build-apk-1.0.138.cmd` → `BUILD SUCCESSFUL in 6m 21s`／`GRADLE_EXIT=0`；凍結複核 `.tmp/build-apk-1.0.138-recheck.cmd` → `BUILD SUCCESSFUL in 1m 30s`，三任務全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,442,080 bytes**、SHA-256[:16] `aa159c0a02fce3cd`、mtime `2026-10-08T10:39:19.206Z`；備份 `.tmp\app-release-1.0.138-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.138-10138-arm-release.apk`（舊 1.0.137 已刪、`COPY OK`）。
- **交付一致性**：`.tmp\r50-delivery-check.cjs` → 三份皆 `aa159c0a02fce3cd`、`DISTINCT_SHA=1`、`ADDED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；`NEWER_THAN_APK=0`。pika `INSTANCE`／`__pika$IntrospectionData` 均存在。
- **待使用者實機驗收**：①路線分析頁出現「路線建立」入口 ②可加入 2–10 個途經點（地址搜尋／目前位置）、上移下移移除 ③建立路線後顯示距離／時間／轉彎數 ④「儲存並前往導航」後地圖頁顯示該路線 ⑤地圖圖磚在第二次瀏覽同一區域時明顯較快（IndexedDB 命中）⑥13 語系文字正確。
- **下一輪候選（使用者已核准的 8 項清單，尚餘 2 項）**：⑦ 分段 Segments ⑧ 結構化課表 → **R51**。
- **後端決策（2026-10-07）**：使用者選擇**暫不導入後端，維持本機版**。團騎的「車對車訊息」與「隊友即時位置」維持未實作，只保留 `lib/group-ride.ts` 資料層。免費方案調查結果見 **`cline_docs/group-ride-backend-options.md`**。
- **效能遺留**：`map.tsx` 第 390 行 `useRideLiveReadings()` 仍在 render body 使用（R41 遺留的效能破口 B2），尚未處理。

## R49 狀態（目標／挑戰／年度統計 ＋ 裝備追蹤／保養提醒）

- 需求來源：使用者要求新增 8 項功能，本輪交付第 3、4 項。
- **新增純邏輯模組（可單獨單元測試）**：
  - `lib/ride-goals.ts`：`GoalMetric`（distance／duration／elevation／count）、`GoalPeriod`（week／month／year）、`createRideGoal`／`normalizeRideGoals`／`resolveGoalPeriodRange`（**本機時區**，週一為一週之始）／`resolveGoalMetricValue`／`calculateGoalProgress`／`calculateAllGoalProgress`／`GOAL_PRESETS`（9 個本機挑戰）／`formatGoalValue`／`goalProgressPercent`／`loadRideGoals`／`saveRideGoals`。
  - `lib/gear-store.ts`：`GearType`（bike／shoes／other）、`createGearItem`／`normalizeGearItems`／`gearMatchKey`（**名稱 trim＋小寫比對 `RideRecord.equipment`**）／`calculateGearUsage`／`calculateAllGearUsage`／`resolveGearMaintenanceDue`／`markGearMaintained`／`formatGearDistance`／`loadGearItems`／`saveGearItems`。
- **新增頁面**：`app/goals.tsx`（年度統計四卡＋目標進度條＋新增目標＋挑戰預設）、`app/gear.tsx`（裝備清單＋保養進度＋新增裝備）。
- **修改**：`app/_layout.tsx`（`<Stack.Screen name="goals" />`／`<Stack.Screen name="gear" />`）、`app/(tabs)/history.tsx`（新增兩個入口按鈕）、`components/ui/icon-symbol.tsx`（`target`→`track-changes`、`wrench.and.screwdriver.fill`→`build`）。
- **複用既有資產**：`lib/activity-stats.ts` 的 `calculateYearlyStats`／`formatStatDistanceKm`／`resolveRecordMovingTimeSec`、`lib/power-calc.ts` 的 `formatDuration`。**既有 `RideRecord.equipment` 自由文字不需遷移**。
- **i18n**：13 個 `lib/i18n/locales/core-ui.*.json` 各新增 `goals`（32 鍵）與 `gear`（27 鍵）；頂層鍵 9 → 11。
- **驗證**：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **4 failed／178 passed (182)**、**4 failed／892 passed (896)**＝既有基線 4 檔／4 tests、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- **版號同步**：`app.config.ts`、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.137 / 10137**。
- **1.0.137 Release**：`.tmp/build-apk-1.0.137.cmd` → `BUILD SUCCESSFUL in 6m 33s`／`GRADLE_EXIT=0`；凍結複核 `.tmp/build-apk-1.0.137-recheck.cmd` → `BUILD SUCCESSFUL in 57s`，三任務全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,397,400 bytes**、SHA-256[:16] `7efda7129d45c1df`、mtime `2026-10-08T09:44:40.308Z`；備份 `.tmp\app-release-1.0.137-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.137-10137-arm-release.apk`（舊 1.0.136 已刪、`COPY OK`）。
- **交付一致性**：`.tmp\r49-delivery-check.cjs` → 三份皆 `7efda7129d45c1df`、`DISTINCT_SHA=1`、`ADDED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；`NEWER_THAN_APK=0`。pika `INSTANCE`／`__pika$IntrospectionData` 均存在。
- **待使用者實機驗收**：①歷史頁出現「目標與挑戰」「裝備與保養」兩個入口 ②目標頁顯示年度統計與進度條，可新增／刪除目標與一鍵加入挑戰 ③裝備頁可新增裝備、顯示累計里程與保養進度、可標記已保養 ④13 語系文字正確。
- **下一輪候選（使用者已核准的 8 項清單，尚餘 4 項）**：⑤ 路線建立（多點）⑥ 離線地圖 ⑦ 分段 Segments ⑧ 結構化課表。建議順序：R50（⑤⑥）→ R51（⑦⑧）。
- **後端決策（2026-10-07）**：使用者選擇**暫不導入後端，維持本機版**。團騎的「車對車訊息」與「隊友即時位置」維持未實作，只保留 `lib/group-ride.ts` 資料層。免費方案調查結果見 **`cline_docs/group-ride-backend-options.md`**。
- **效能遺留**：`map.tsx` 第 390 行 `useRideLiveReadings()` 仍在 render body 使用（R41 遺留的效能破口 B2），尚未處理。

## R48 狀態（訓練分析頁：CTL／ATL／TSB 圖表 ＋ 跨活動功率曲線）

- 需求來源：使用者要求新增 8 項功能，本輪先交付第 1、2 項（訓練負荷圖表、跨活動功率曲線）。
- **新增純邏輯模組（可單獨單元測試）**：
  - `lib/chart-scale.ts`：`resolveChartScale`／`normalizeChartValue`／`normalizeChartSeries`／`buildChartPoints`／`buildChartPath`／`buildGridRatios`／`chartValueAtRatio`。聚合一律走 `lib/numeric-aggregate.ts`（不用 `Math.max(...arr)`）。
  - `lib/ride-history-index.ts`：`startOfLocalDayMs`／`buildDailyRideAggregates`／`toTrainingLoadInput`／`hasTrainingLoadData`／`sliceDailyAggregatesByRange`／`sumDailyAggregates`。日期以**本機時區當日 00:00** 為鍵。
  - `lib/power-curve.ts`：`POWER_CURVE_DURATIONS_SEC`（1s–60min）／`calculateRidePowerCurve`／`mergePowerCurves`／`buildPowerCurve`／`hasPowerCurveData`／`formatPowerCurveDuration`／`peakPowerCurveWatts`。滑動窗口法與 `lib/local-activity-insights.ts` 的 `calculateBestPowerEfforts` 同源。
- **新增元件**：`components/line-chart.tsx`（通用多序列折線圖，`react-native-svg`，`React.memo` 葉節點）、`components/training-load-chart.tsx`（CTL 藍／ATL 橘／TSB 綠＋圖例＋0 基準虛線）、`components/power-curve-chart.tsx`（各時距最佳功率直方圖，峰值以橘色標示）。
- **新增頁面**：`app/training-analysis.tsx`（訓練負荷三卡＋狀態徽章＋今日建議＋折線圖；功率曲線圖＋逐時距表格含來源日期）。
- **修改**：`app/_layout.tsx`（`<Stack.Screen name="training-analysis" />`）、`app/(tabs)/history.tsx`（標題列下方新增「訓練分析」入口按鈕，圖示 `chart.bar.fill`）。
- **複用既有資產**：`lib/training-load.ts`（原本 0 UI 消費者）、`lib/activity-stats.ts` 的 `resolveRecordMovingTimeSec`。
- **i18n**：13 個 `lib/i18n/locales/core-ui.*.json` 各新增 `training` 區塊（28 鍵；頂層鍵 8 → 9）。
- **驗證**：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **4 failed／176 passed (180)**、**4 failed／857 passed (861)**＝既有基線 4 檔／4 tests、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- **版號同步**：`app.config.ts`、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.136 / 10136**。
- **1.0.136 Release**：`.tmp/build-apk-1.0.136.cmd` → `BUILD SUCCESSFUL in 12m 56s`／`GRADLE_EXIT=0`；凍結複核 `.tmp/build-apk-1.0.136-recheck.cmd` → `BUILD SUCCESSFUL in 1m 30s`，三任務全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,353,992 bytes**、SHA-256[:16] `0692453e1cff6db9`、mtime `2026-10-08T08:43:35.892Z`；備份 `.tmp\app-release-1.0.136-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.136-10136-arm-release.apk`（舊 1.0.135 已刪、`COPY OK`）。
- **交付一致性**：`.tmp\r48-delivery-check.cjs` → 三份皆 `0692453e1cff6db9`、`DISTINCT_SHA=1`、`ADDED_OK=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`；`NEWER_THAN_APK=0`。pika `INSTANCE`／`__pika$IntrospectionData` 均存在。
- **待使用者實機驗收**：①歷史頁出現「訓練分析」入口 ②CTL／ATL／TSB 三線圖與今日建議正確 ③功率曲線顯示各時距最佳瓦數與來源日期 ④無資料時顯示「資料不足」⑤13 語系文字正確。
- **下一輪候選（使用者已核准的 8 項清單，尚餘 6 項）**：③ 目標／挑戰／年度統計 ④ 裝備追蹤／保養提醒 ⑤ 路線建立（多點）⑥ 離線地圖 ⑦ 分段 Segments ⑧ 結構化課表。建議順序：R49（③④）→ R50（⑤⑥）→ R51（⑦⑧）。
- **後端決策（2026-10-07）**：使用者選擇**暫不導入後端，維持本機版**。團騎的「車對車訊息」與「隊友即時位置」維持未實作，只保留 `lib/group-ride.ts` 資料層。免費方案調查結果見 **`cline_docs/group-ride-backend-options.md`**。
- **效能遺留**：`map.tsx` 第 390 行 `useRideLiveReadings()` 仍在 render body 使用（R41 遺留的效能破口 B2），尚未處理。

## R47 狀態（移除「完賽獎勵」功能）

- 需求來源：使用者要求「刪除完賽獎勵功能」。
- **移除範圍（完整清單）**：
  - **刪除 5 個檔案**：`lib/ride-rewards-store.ts`、`app/ride-rewards.tsx`、`tests/ride-rewards-store.test.ts`、`lib/climb-badges.ts`（徽章與爬坡排行的純邏輯，移除後已無任何消費者）、`tests/climb-badges.test.ts`。
  - **備份**：`.tmp/r47-removed-ride-rewards/`（不上版控、不進 App；確認無誤後可自行刪除）。
  - **還原 `app/(tabs)/map.tsx`**：移除 `import { router } from "expo-router"`、`climb-pro`／`ride-rewards-store`／`climb-badges` 三組 imports、騎乘結束的獎勵寫入區塊、工具列「完賽獎勵」按鈕。
  - **還原 `lib/climb-pro.ts`**：移除 R45 為獎勵功能新增的 `ClimbRoutePoint`／`buildClimbProfileFromRoute`／`resolveClimbDurationSec`／`CLIMB_CATEGORY_RANK`／`resolveHardestClimbCategory`，以及因此不再使用的 `haversineDistance` import。**`resolveUpcomingClimbInfo` 保留**（ClimbPro 面板仍在用）。
  - **還原 13 個 `lib/i18n/locales/core-ui.*.json`**：移除 `rewards` 區塊（各檔頂層鍵 9 → 8）。
- **移除工具**：`.tmp/r47-remove-ride-rewards.cjs`（備份＋刪除）、`.tmp/r47-strip-rewards-i18n.cjs`（文字精準移除 i18n 區塊；**語系檔為 CRLF，regex 需用 `\r?\n`**）。
- **保留未動**：`lib/incident-detection.ts`（摔車偵測）、`lib/group-ride.ts`（團騎資料層）、`lib/climb-profile-chart.ts`／`lib/route-power-plan.ts`（R45 其餘功能）、`lib/climb-pro.ts` 的 ClimbPro 本體與 `resolveUpcomingClimbInfo`。
- **驗證**：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **4 failed／173 passed (177)**、**4 failed／824 passed (828)**＝既有基線 4 檔／4 tests、**0 回歸**（檔案 −2、測試 −16 正是移除的 2 個測試檔）；`expo export --platform web` → `BUILD_EXIT=0`。
- **版號同步**：`app.config.ts`、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.135 / 10135**。
- **1.0.135 Release**：`.tmp/build-apk-1.0.135.cmd` → `BUILD SUCCESSFUL in 6m 6s`／`GRADLE_EXIT=0`；凍結複核 `.tmp/build-apk-1.0.135-recheck.cmd` → `BUILD SUCCESSFUL in 2m 26s`，三任務全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,311,100 bytes**（比 1.0.134 少 21,612 bytes）、SHA-256[:16] `da3c4b424429e165`、mtime `2026-10-08T06:28:18.726Z`；備份 `.tmp\app-release-1.0.135-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.135-10135-arm-release.apk`（舊 1.0.134 已刪、`COPY OK`）。
- **交付一致性（移除輪專用，三層檢查）**：`.tmp\r47-delivery-check.cjs` → 三份皆 `da3c4b424429e165`、`DISTINCT_SHA=1`、**`REMOVED_OK=1`**（`rewards.title`／`rewards.climbRankingTitle`／`rewards.badgeSprint`／`完賽獎勵` 全 MISSING）、**`STILL_REMOVED_OK=1`**（`hazard.reportTitle`／`回報路況` 仍 MISSING，無回歸）、**`KEPT_OK=1`**（`insight.routePowerLabel`／`insight.climbAheadLabel`／`前方爬坡` 全 FOUND）；`NEWER_THAN_APK=0`。pika `INSTANCE`／`__pika$IntrospectionData` 均存在。
- **待使用者實機驗收**：①工具列**不再**出現「🏅 完賽獎勵」按鈕 ②完成騎乘後不會再寫入徽章或爬坡排行 ③其餘功能（爬坡剖面圖、前方爬坡、路線功率）照常運作。
- **後端決策（2026-10-07）**：使用者選擇**暫不導入後端，維持本機版**。團騎的「車對車訊息」與「隊友即時位置」維持未實作，只保留 `lib/group-ride.ts` 資料層（`GroupRideTransport` 介面已就緒，未來接後端只需實作該介面）。免費方案調查結果與導入注意事項見 **`cline_docs/group-ride-backend-options.md`**。
- **下一輪候選**：`map.tsx` 第 390 行 `useRideLiveReadings()` 仍在 render body 使用（R41 遺留的效能破口 B2）。

## R46 狀態（移除「路況危險回報」功能）

- 需求來源：使用者要求「路況危險回報 刪除這個功能」。
- **移除範圍（完整清單）**：
  - **刪除 6 個檔案**：`lib/road-hazard.ts`、`lib/road-hazard-store.ts`、`components/road-hazard-alert-banner.tsx`、`tests/road-hazard.test.ts`、`tests/road-hazard-alert.test.ts`、`tests/road-hazard-store.test.ts`。
  - **備份**：`.tmp/r46-removed-road-hazard/`（不上版控、不進 App；確認無誤後可自行刪除）。
  - **還原 `lib/feedback-service.ts`**：移除 `speakHazardAlert`。
  - **還原 `app/(tabs)/map.tsx`**：移除 3 組 imports、`roadHazardsRef`／`hazardAnnouncedRef`／`hazardAlert`／`hazardReportVisible` state、`loadRoadHazards` effect、`submitHazardReport`／`openHazardReport`／`checkRoadHazardProximity`、GPS 取樣中的呼叫、工具列「回報路況」按鈕、警示橫幅、回報 Modal、4 個 `hazard*` 樣式。
  - **還原 13 個 `lib/i18n/locales/core-ui.*.json`**：移除 `hazard` 區塊（各檔頂層鍵 10 → 9）。
- **移除工具**：`.tmp/r46-remove-road-hazard.cjs`（備份＋刪除）、`.tmp/r46-strip-hazard-i18n.cjs`（以文字精準移除 i18n 區塊，**不重新序列化整檔**；寫回前驗證 JSON 合法且鍵數 −1；注意語系檔為 **CRLF**，regex 需用 `\r?\n`）。
- **保留未動**：`lib/incident-detection.ts`（摔車偵測，R44 獨立功能）、`lib/climb-badges.ts`（徽章與爬坡排行）、`lib/group-ride.ts`（團騎資料層）、`lib/climb-profile-chart.ts`／`lib/route-power-plan.ts`／`lib/ride-rewards-store.ts`（R45 其餘功能）。
- **驗證**：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **4 failed／175 passed (179)**、**4 failed／840 passed (844)**＝既有基線 4 檔／4 tests、**0 回歸**（檔案 −3、測試 −20 正是移除的 3 個測試檔）；`expo export --platform web` → `BUILD_EXIT=0`。
- **版號同步**：`app.config.ts`、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.134 / 10134**。
- **1.0.134 Release**：`.tmp/build-apk-1.0.134.cmd` → `BUILD SUCCESSFUL in 11m 2s`／`GRADLE_EXIT=0`；凍結複核 `.tmp/build-apk-1.0.134-recheck.cmd` → `BUILD SUCCESSFUL in 1m 55s`，三任務全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,332,712 bytes**（比 1.0.133 少 17,508 bytes）、SHA-256[:16] `6e6a9b778e3d9362`、mtime `2026-10-08T05:28:27.898Z`；備份 `.tmp\app-release-1.0.134-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.134-10134-arm-release.apk`（舊 1.0.133 已刪、`COPY OK`）。
- **交付一致性（移除輪專用）**：`.tmp\r46-delivery-check.cjs` → 三份皆 `6e6a9b778e3d9362`、`DISTINCT_SHA=1`、**`REMOVED_OK=1`**（`hazard.reportTitle`／`hazard.voiceAlert`／`hazard.kindPothole`／`回報路況` 全 MISSING）、**`KEPT_OK=1`**（`insight.routePowerLabel`／`insight.climbAheadLabel`／`rewards.climbRankingTitle`／`前方爬坡` 全 FOUND）；`NEWER_THAN_APK=0`。pika `INSTANCE`／`__pika$IntrospectionData` 均存在。
- **待使用者實機驗收**：①工具列**不再**出現「回報路況」按鈕 ②騎乘中不會再出現路況警示橫幅或語音 ③其餘功能（爬坡剖面圖、前方爬坡、路線功率、完賽獎勵）照常運作。
- **後端決策（2026-10-07）**：使用者選擇**暫不導入後端，維持本機版**。團騎的「車對車訊息」與「隊友即時位置」維持未實作，只保留 `lib/group-ride.ts` 資料層（`GroupRideTransport` 介面已就緒，未來接後端只需實作該介面）。免費方案調查結果與導入注意事項見 **`cline_docs/group-ride-backend-options.md`**。
- **下一輪候選**：`map.tsx` 第 390 行 `useRideLiveReadings()` 仍在 render body 使用（R41 遺留的效能破口 B2）。

## R45 狀態（社群與團騎 ＋ 頂級訓練與導航）

- 需求來源：使用者要求加入 ①路況危險回報系統（Waze 式，含語音與畫面警示）②團體騎乘互動（隊友位置、車對車訊息、爬坡排行榜、完賽獎勵）③動態 Power Guide（路線功率指引）④無須匯入路線的 ClimbPro（坡度剖面圖）。
- **可行性分析（先做，避免做出假功能）**：
  - ✅ **本機可完整實作**：路況危險回報（回報／本機儲存／接近判定／TTS 語音＋橫幅警示）、爬坡排行榜（個人 PB）、完賽獎勵徽章、動態 Power Guide（路線前瞻規劃）、無須匯入路線的 ClimbPro（即時軌跡偵測＋坡度剖面圖）。
  - ❌ **需後端服務，本輪只交付資料層**：**車對車訊息發送**與**隊友即時位置**（需 relay 伺服器與帳號系統）。`lib/group-ride.ts` 提供資料模型 ＋ `GroupRideTransport` 介面 ＋ 純邏輯（合併／去重／過期），**不會也不能自行連線**；未設定後端時 UI 必須顯示「未連線」，不得以假資料模擬。
- **Phase A：路況危險回報（完整 UI ＋ 語音／畫面警示）**
  - `lib/road-hazard.ts` 擴充：`ROAD_HAZARD_STORAGE_KEY`、`ROAD_HAZARD_ANNOUNCE_RADIUS_M = 300`、`ROAD_HAZARD_ANNOUNCE_COOLDOWN_MS = 10 分`、`resolveHazardAlert`（半徑內最近一筆 ＋ 播報冷卻）、`markHazardAnnounced`、`pruneAnnouncedHazards`、`serializeRoadHazards`。
  - `lib/road-hazard-store.ts`（新增）：AsyncStorage 讀寫（`loadRoadHazards`／`saveRoadHazards`／`addRoadHazardToStore`／`clearRoadHazards`），壞資料一律略過。
  - `components/road-hazard-alert-banner.tsx`（新增）：畫面警示橫幅（險情種類 → i18n key／警示色對照表）。
  - `lib/feedback-service.ts`：新增 `speakHazardAlert(text, enabled)`（**刻意與 `speakNavigationGuidance` 分開**，因 `tests/map-heading-stability-ui.test.ts` 守衛「map.tsx 不得再出現導航轉向語音」）。
  - `app/(tabs)/map.tsx`：工具列新增「回報路況」按鈕（騎乘中顯示）＋ 回報 Modal（5 種險情）＋ GPS 取樣時 `checkRoadHazardProximity`（畫面警示 ＋ TTS ＋ 震動）。
- **Phase B：ClimbPro 坡度剖面圖 ＋ 前方爬坡預測**
  - `lib/climb-profile-chart.ts`（新增）：剖面 → 圖表資料（只取該爬坡段、降採樣至 48 點、正規化 x／y、目前位置 `currentX`）。
  - `components/climb-profile-chart.tsx`（新增）：純 View 直方圖（**不新增任何繪圖依賴**）＋ 目前位置標記。
  - `lib/climb-pro.ts`：新增 `resolveUpcomingClimbInfo`（前方爬坡 ＋ 距離）、`buildClimbProfileFromRoute`（由 GPS 軌跡建剖面，含時間戳）、`resolveClimbDurationSec`、`CLIMB_CATEGORY_RANK`、`resolveHardestClimbCategory`。
  - `components/ride-insight-panel.tsx`：爬坡中顯示剖面圖；未在爬坡時顯示「前方爬坡 X km 後 · Y%」。
- **Phase C：動態 Power Guide（路線功率指引）**
  - `lib/route-power-plan.ts`（新增）：`estimateTargetSpeedMs`（坡度 → 規劃用目標速度，8–45 km/h）＋ `buildRoutePowerPlan`（前瞻 3 km、每 500 m 一段、最多 12 段；每段呼叫 `resolvePowerGuide`，因此坡度／體力／風的處理與即時指導**完全一致**）。
  - `components/ride-insight-panel.tsx`：顯示「路線功率 Z W（前方 X m · Y%）」。
- **Phase D：爬坡排行榜 ＋ 完賽獎勵**
  - `lib/ride-rewards-store.ts`（新增）：`loadRideRewards`／`saveRideRewards`／`recordRideRewards`（評估新徽章 ＋ 合併爬坡成績）／`clearRideRewards`；爬坡排行上限 100 筆。
  - `app/ride-rewards.tsx`（新增）：徽章牆（7 種，未取得者淡化）＋ 爬坡排行（個人最佳）。
  - `app/(tabs)/map.tsx`：騎乘結束儲存成功後，由 `stateRef.current.route` 建剖面 → 偵測爬坡 → 寫入徽章與爬坡成績（包 try/catch，失敗不影響儲存流程）；工具列新增「完賽獎勵」入口（非騎乘時顯示）。
- **Phase E：團騎資料層（需後端，只交付抽象）**
  - `lib/group-ride.ts`（新增）：`GroupRideMember`／`GroupRideMessage`／`GroupRideTransport` 介面；純邏輯 `normalizeRoomCode`（6 碼）、`normalizeGroupRideMembers`、`isGroupRideMemberStale`（60 s）、`mergeGroupRideMembers`（同 id 取較新、移除過期、依 id 排序避免 UI 閃爍）、`createGroupRideMessage`（截斷 200 字）、`normalizeGroupRideMessages`、`appendGroupRideMessage`（去重／排序／上限 200）。
- **i18n**：13 個 `core-ui.*.json` 各補 `hazard.*`（11）、`insight.climbAheadLabel`／`climbAhead`／`routePowerLabel`／`routePowerAhead`（4）、`rewards.*`（12）＝ 27 個字串。
- **新增測試**：`tests/road-hazard-alert.test.ts`（7）、`road-hazard-store.test.ts`（7）、`climb-profile-chart.test.ts`（7）、`route-power-plan.test.ts`（7）、`ride-rewards-store.test.ts`（7）、`group-ride.test.ts`（8）＝ **43 tests**；更新 `tests/ride-insight-i18n.test.ts`（+4 鍵）、`tests/settings-reset-ui.test.ts`（R43 遺留守衛修正）。
- **驗證**：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **4 failed／178 passed (182)**＝既有基線 4 檔、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- **版號同步**：`app.config.ts`、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.133 / 10133**。
- **1.0.133 Release**：`.tmp/build-apk-1.0.133.cmd` → `BUILD SUCCESSFUL in 7m 18s`／`GRADLE_EXIT=0`；凍結複核 `.tmp/build-apk-1.0.133-recheck.cmd` → `BUILD SUCCESSFUL in 1m 4s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,350,220 bytes**、SHA-256[:16] `5f7c0d729330081b`、mtime `2026-10-08T03:15:47.724Z`；備份 `.tmp\app-release-1.0.133-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.133-10133-arm-release.apk`（舊 1.0.132 已刪、`COPY OK`）。
- **一致性**：`.tmp\r45-delivery-check.cjs` → 三份皆 `5f7c0d729330081b`、`DISTINCT_SHA=1`、R45 標記 7 個全 `FOUND`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。pika `INSTANCE`／`__pika$IntrospectionData` 均存在（BG-4 防護未回歸）。
- **待使用者實機驗收**：①騎乘中按「回報路況」可選 5 種險情並看到成功提示 ②再次騎經該點 300 m 內會出現警示橫幅並播報語音（同一筆 10 分鐘內不重複）③爬坡中面板出現坡度剖面圖與目前位置標記 ④未在爬坡時顯示「前方爬坡 X km 後 · Y%」⑤「路線功率」顯示前方分段建議瓦數 ⑥非騎乘時工具列可進入「完賽獎勵」看到徽章牆與爬坡排行 ⑦完成一趟騎乘後徽章／排行會累積。
- **後端決策（2026-10-07）**：使用者選擇**暫不導入後端，維持本機版**。團騎的「車對車訊息」與「隊友即時位置」維持未實作，只保留 `lib/group-ride.ts` 資料層（`GroupRideTransport` 介面已就緒，未來接後端只需實作該介面）。免費方案調查結果與導入注意事項見 **`cline_docs/group-ride-backend-options.md`**。
- **下一輪候選**：`map.tsx` 第 390 行 `useRideLiveReadings()` 仍在 render body 使用（R41 遺留的效能破口 B2）。

## R44 狀態（核心騎乘洞察 ＋ 安全與徽章）

- 需求來源：使用者要求加入 Garmin Edge 等級功能（核心騎乘與訓練／團騎社交／安全與連接）。
- **可行性分析（先做，避免做出假功能）**：
  - ✅ **本機可完整實作**：即時體力洞察、功率指導、ClimbPro 爬坡規劃、智能補給提醒（R43 已有）、適應性訓練計畫。
  - ⚠️ **本機可部分實作**：事故偵測（加速度計判定可行；自動發訊需 SMS／後端）、道路危險回報（本機儲存＋地圖標記可行；社群共享需後端）、爬坡排行榜與徽章（本機 PB＋徽章可行；跨使用者排行需後端）。
  - ❌ **需後端服務，本輪不實作**：**群聊與位置共享**（需 relay 伺服器與帳號系統）、**LiveTrack 即時追蹤**（需伺服器發佈位置）。這兩項已在 `lib/road-hazard.ts`／`lib/climb-badges.ts` 的檔頭明確標示，且資料結構刻意設計成可直接序列化上傳，未來接後端不需改動。
- **Phase 1：核心騎乘洞察（純計算模組 ＋ 儀表整合）**
  - `lib/stamina-model.ts`：W′bal 即時體力（CP／W′、Skiba 2012 指數恢復式、`estimateWPrimeJ`、`staminaTimeToDepletionSec`、`staminaDistanceToDepletionM`、`sustainablePowerForDurationW`）。
  - `lib/power-guide.ts`：建議目標功率（配速基準 × 坡度物理需求 × 體力上限；輸出建議值／區間／IF／功率區間）。
  - `lib/climb-pro.ts`：爬坡段偵測（海拔平滑 → 滾動坡度 → 起訖判定 → 分級 HC／1／2／3／4）與 `resolveActiveClimb`（剩餘距離／剩餘爬升／剩餘坡度／進度）。
  - `lib/training-load.ts`：CTL（42 日）／ATL（7 日）／TSB ＋ `recommendAdaptiveTraining`（含每週 TSS 增幅上限 `TRAINING_MAX_WEEKLY_RAMP = 1.08`）。
  - `lib/settings-context.tsx`：新增 `criticalPowerW`／`wPrimeJ`（含 `normalizeCriticalPowerW`／`normalizeWPrimeJ`）與 `staminaEnabled`／`powerGuideEnabled`／`climbProEnabled`／`adaptiveTrainingEnabled`（舊資料一律預設開啟）。
  - `components/ride-insight-panel.tsx`（新增葉節點）：獨立訂閱 `useRideLiveReadings()` ＋ 自帶 1 秒節拍，**避免 8,800 行的 `map.tsx` 每秒重繪**；爬坡剖面每 20 m 取樣、每 200 m 重新偵測。
  - `app/(tabs)/map.tsx`：新增 `headwindMsRef`（GPS 取樣時同步逆風分量），並在展開面板渲染 `<RideInsightPanel />`。
  - i18n：13 個 `core-ui.*.json` 各補 `insight.*` 7 個字串。
- **Phase 2：安全與徽章（本機版）**
  - `lib/incident-detection.ts`：摔車偵測狀態機（`idle → impact → confirming → alert`；3 G 門檻、5 s 靜止、30 s 確認視窗、速度恢復視為誤判）＋ `buildIncidentMessage`（含 Google Maps 連結）。
  - `lib/road-hazard.ts`：路況險情本機模型（5 種險情、30 天 TTL、200 筆上限、`findNearbyRoadHazards` 半徑提醒）。
  - `lib/climb-badges.ts`：7 種趣味徽章（極速衝刺／爬坡／百公里／耐力／早鳥／夜貓／連續 7 日）＋ `buildClimbRanking` 個人爬坡排行。
- **新增測試**：`tests/stamina-model.test.ts`（11）、`power-guide.test.ts`（7）、`climb-pro.test.ts`（7）、`training-load.test.ts`（8）、`ride-insight-i18n.test.ts`（1）、`incident-detection.test.ts`（9）、`road-hazard.test.ts`（6）、`climb-badges.test.ts`（9）＝ **58 tests**。
- **驗證**：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors**（1 個刻意 `require` 警告）；全量 Vitest **4 failed／172 passed (176)**＝既有基線 4 檔、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- **版號同步**：`app.config.ts`、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.132 / 10132**。
- **1.0.132 Release**：`.tmp/build-apk-1.0.132.cmd` → `BUILD SUCCESSFUL in 5m 38s`／`GRADLE_EXIT=0`；凍結複核 `.tmp/build-apk-1.0.132-recheck.cmd` → `BUILD SUCCESSFUL in 47s`，三任務全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,302,376 bytes**、SHA-256[:16] `14c872c4d74662cf`、mtime `2026-10-08T01:40:44.402Z`；備份 `.tmp\app-release-1.0.132-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.132-10132-arm-release.apk`（舊 1.0.131 已刪、`COPY OK`）。
- **一致性**：`.tmp\r44-delivery-check.cjs` → 三份皆 `14c872c4d74662cf`、`DISTINCT_SHA=1`、R44 標記 6 個全 `FOUND`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。pika `INSTANCE`／`__pika$IntrospectionData` 均存在。
- **待使用者實機驗收**：①騎乘中展開面板可見「即時體力 %」與體力條，且會隨功率升降 ②「建議功率」隨坡度與風變化 ③進入爬坡時顯示分級與剩餘距離／坡度 ④設定頁可調整 CP／W′ 與四個功能開關。

## R43 狀態（自動調暗觸控還原 ＋ 補給倒數制 ＋ 設定頁優化）

- 需求來源：使用者提出三項需求 —— ①「自動調暗後觸控螢幕亮度沒有恢復」②「補水補給模型改成倒計時，依照身體素質、環境、騎乘強度科學化計算每一輪的補給／補水倒計時時間，倒數歸零即提醒，使用者按下已補給／補水後重新計算下一輪」③「優化設定頁面的邏輯」。
- **任務 A：自動調暗觸控還原（根因 3 處）**
  1. `onUserInteraction()` 只掛在 `map.tsx` 根 `View.onTouchStart`；**觸控鎖全螢幕遮罩**（`styles.touchGuard` 的 `Pressable`）與**工具列按鈕**（`onPressIn`）都沒有觸發。
  2. **Leaflet WebView 吃掉觸控**：地圖佔畫面絕大部分，WebView 內的觸控不會冒泡到 RN 根 View。
  3. `wakeUp()` 在 `rideSessionActive === false` 時直接 return → 停止騎乘後殘留調暗。
  - 修法：`lib/power-saving/smart-power-saving-system.ts` 抽出 `BrightnessAdapter` 介面＋`createForTesting()`（可注入假亮度做單元測試）；`wakeUp()` 改為**一律** `exitPowerSavingMode()` 再 `resetInactivityTimer()`。`components/leaflet-map.tsx` 新增 `onUserInteraction` prop，HTML 端以 `document` 的 `touchstart`／`mousedown`／`wheel`（500ms 節流）postMessage `userInteraction`，容器 `View` 也加 `onTouchStart`。`map.tsx` 新增 `handleMapUserInteraction`，並在觸控鎖遮罩 `onPressIn` 與工具列按鈕 `onPressIn` 補呼叫。
- **任務 B：補給／補水改絕對時間倒數制**
  - 新增純函式模組 **`lib/supply-countdown-round.ts`**：`createSupplyCountdownRound`／`restartSupplyCountdownRound`／`supplyCountdownRemainingSec`／`isSupplyCountdownDue`／`supplyCountdownDurationSec`／`seedSupplyCountdownRoundFromBackground`；倒數長度夾在 5–90 分鐘。
  - `lib/smart-supply-plan.ts` `deriveCountdowns` 納入 `roundEffort`（上一輪爬坡／高速 → 倒數縮短；下坡滑行 → 延長）與暫停補償，並在 `reason` 加上「倒數制（R43）」說明。
  - **倒數以 `Date.now()` 絕對時間計時，暫停不停止**；`map.tsx` 每秒檢查改 `isSupplyCountdownDue(round, kind, nowMs)`（`isActive = isRiding || isPaused` 已涵蓋暫停），GPS 樣本改 `createSupplyCountdownRound`，確認補給／補水改 `restartSupplyCountdownRound`（只重設該類別）。
  - 儀表主數值改顯示倒數（`dashboard.energyCountdownReadout`／`waterCountdownReadout`），次要文字顯示實際流失（`energyLossSecondary`／`waterLossSecondary`）；進度條改以「倒數已過比例」呈現。
  - 背景：`lib/background-location.ts` 改以 `smartCalorieCountdownDueAtMs`／`smartWaterCountdownDueAtMs` 判定；`lib/background-supply-state-guard.ts` 的「本輪」欄位改為倒數四欄；`lib/background-supply-recovery.ts` 改為 `isSmartSupplyCountdownReached`／`resolveSmartSupplyCountdownRestore`。
  - **背景可靠性**：`lib/feedback-service.ts` 新增 `scheduleSmartSupplyDueNotification(type, dueAtMs)`（`SchedulableTriggerInputTypes.DATE`），`syncSupplyCountdownRound` 在倒數變更時同步排程，確保 App 在背景且靜止（背景定位任務因 `distanceInterval` 不觸發）也能準時提醒。
  - i18n：13 個 `core-ui.*.json` 各補 4 個 `dashboard.*` 倒數字串。
- **任務 C：設定頁邏輯優化**
  - `lib/settings-context.tsx`：新增 `settingsRef`（更新函式改讀 ref，避免閉包過期並可維持穩定身分）、`flushSettingsPersistence`／`scheduleSettingsPersistence`（**400ms 去抖**，App 進背景與 Provider 卸載時強制 flush）、`applySettings`；所有更新函式改 `useCallback`；Provider value 改 `useMemo`。`resetAllSettings` 仍**立即**落地（破壞性操作）。
  - `app/(tabs)/settings.tsx`：`autoPersonalMetrics`／`effectiveCarbohydrateHourlyLimitG`／`smartCarbohydrateHourlySuggestionG` 改 `useMemo`；兩個數字輸入改「本地草稿 + `onEndEditing`／`onBlur` 提交」；兩個滑桿改「`onValueChange` 只更新草稿、`onSlidingComplete` 才提交」。
- **新增測試**：`tests/power-saving-brightness-restore.test.ts`（6）、`tests/supply-countdown-round.test.ts`（8）、`tests/settings-update-throttle.test.ts`（5）＝ 19 tests；改寫／更新 15 個既有測試檔。
- **驗證**：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors**（1 個刻意 `require` 警告）；全量 Vitest **4 failed／164 passed (168)**＝既有基線 4 檔、**0 回歸**；`expo export --platform web` → `BUILD_EXIT=0`。
- **版號同步**：`app.config.ts`、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.131 / 10131**。
- **1.0.131 Release**：`.tmp/build-apk-1.0.131.cmd`（需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`）→ `BUILD SUCCESSFUL in 15m 36s`／`GRADLE_EXIT=0`；凍結複核 `.tmp/build-apk-1.0.131-recheck.cmd` → `BUILD SUCCESSFUL in 2m 22s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,285,256 bytes**、SHA-256[:16] `c2081aac4ce8cc98`、mtime `2026-10-07T15:28:30.774Z`；備份 `.tmp\app-release-1.0.131-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.131-10131-arm-release.apk`（舊 1.0.130 已刪、`COPY OK`）。
- **一致性**：`.tmp\r43-delivery-check2.cjs` → 三份皆 `c2081aac4ce8cc98`、`DISTINCT_SHA=1`、R43 標記 7 個全 `FOUND`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。pika `INSTANCE`／`__pika$IntrospectionData` 均存在（BG-4 防護未回歸）。
- **待使用者實機驗收**：①自動調暗後觸控地圖／觸控鎖遮罩／工具列按鈕，亮度立即恢復；停止騎乘後不再殘留調暗 ②智慧補給／補水儀表顯示倒數，歸零才彈窗，暫停時倒數仍前進，按下「已補給／已補水」後才重算下一輪 ③背景／鎖屏時倒數歸零仍能收到通知 ④設定頁拖曳滑桿與輸入數字時不再卡頓，離開頁面後設定仍保留。

## R42 狀態（顯示數據一致性與體驗優化）

- 需求來源：使用者貼出三張截圖（導航頁、路線分析頁、騎乘記錄頁）問「這裡面顯示的所有功能數據還有優化的空間嗎?」；分析後提出 4 階段計畫，使用者拍板**全部 4 階段**。
- **核心發現（4 項「顯示與計算不一致」）**：
  1. `map.tsx` `updateWeather` 用 `calcAirDensity(w.temperature)`（漏濕度），但 `resolveInitialWeather` 用 `calcAirDensity(temp, humidity)` → 第一次 10 分鐘更新後空氣密度悄悄退回 60% 濕度，而該值直接餵給功率計算（`airDensityRef.current` → `map.tsx` 功率計算）。
  2. `navigate.tsx` 卡片顯示 `routeWeather`（current）溫濕度，空氣密度卻用 `routeTempC = forecastEnvironment.temperature`（forecast 4 點 × 2 小時平均）且忽略濕度 → 顯示層與估算層混用。
  3. `history.tsx` 週/月統計距離 `toFixed(1)` → 40 m 顯示成「0.0 km」。
  4. `history.tsx` 卡片時間 chip 是 elapsed（`item.duration`），footer 均速是 moving 基準（`avgSpeed`）→ 0.04 km ÷ 160 s = 0.9 km/h 卻顯示 3.4 km/h。
- **另發現**：`headingRef` 預設 `0`（正北），未騎乘時仍以「北」算相對風向 → 風向 78° 被誤判成「左側風」。
- **修法（依階段）**：
  - 1.1 `map.tsx` `updateWeather` 補 `w.humidity`。
  - 1.2 `navigate.tsx` 顯示用 `routeAirDensity` 改 `calcAirDensity(routeWeather?.temperature ?? routeTempC, routeWeather?.humidity ?? forecastEnvironment.humidity)`；`routeEstimate` 仍用 forecast 平均。
  - 1.3 `lib/activity-stats.ts` 新增 `formatStatDistanceKm`（<1 km → 公尺）；`history.tsx` 三處改用。
  - 1.4 `lib/weather-service.ts` 新增 `getWindIntensity`／`getCompassLabel`／`getAbsoluteWindLabel`；`map.tsx` 天氣列 `!isActive` 時顯示絕對風向。
  - 2.1 `history.weekStats`「本週」→「近 7 日」（實作是 rolling 7 天）。
  - 2.2 空氣密度 `toFixed(4)` → `toFixed(3)`（**不動** `routes.airDensity` 模板，避免破壞 i18n 守衛的 en-US 斷言）。
  - 2.3 FTP 依 `autoMetrics.sources.ftp` 標示「（預設值）」或「（依 N 次騎乘）」。
  - 2.4 風向格改 `78° 東`。
  - 2.5 無需改字串（1.2 已修正根因；`routes.forecastTitle` 另有獨立預報區塊）。
  - 3.1 `history.tsx` 時間 chip 改 `resolveRecordMovingTimeSec(item)`，均速標籤改「移動均速」。
  - 3.2 `lib/activity-stats.ts` `calculateStats` 新增 `totalMovingTime`，`averageSpeed`／`averagePace` 改以移動時間為分母（`totalTime` 仍為 elapsed，供「總時間」顯示）。
  - 4.1 天氣列加降雨機率（`precipitationProb > 0`）。
  - 4.2 風強文字（微風／和風／強風，**刻意避開「中風」**）。
  - 4.3 `WEATHER_INTERVAL` 10 分 → 5 分；新增 `WEATHER_MOVE_TRIGGER_M = 3_000`＋`lastWeatherFetchRef`，移動 ≥3 km 提前更新。
  - 4.4 `DashMetric` `showPower` 未開始顯示 `--`。
- **新增純函式**：`lib/weather-service.ts` 的 `getWindIntensity`／`getCompassLabel`／`getAbsoluteWindLabel`；`lib/activity-stats.ts` 的 `resolveRecordMovingTimeSec`／`formatStatDistanceKm`。
- **測試**：新增 `tests/weather-wind-label.test.ts`（4）、`tests/air-density-consistency.test.ts`（7）、`tests/history-stat-distance-format.test.ts`（3）、`tests/weather-refresh-policy.test.ts`（3）＝ 17 tests；更新 `tests/multi-sport-stats.test.ts`（+1）。
- **驗證**：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors**；目標 12 檔 **43 passed**；全量 Vitest **4 failed／161 passed (165)、4 failed／740 passed (744)**＝既有基線 4 檔、**0 回歸**；`expo export --platform web` 成功。
- **版號同步**：`app.config.ts`、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.130 / 10130**。
- **1.0.130 Release**：`.tmp/build-apk-1.0.130.cmd`（需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`）→ `BUILD SUCCESSFUL in 5m 39s`／`GRADLE_EXIT=0`；凍結複核 `.tmp/build-apk-1.0.130-recheck.cmd` → `BUILD SUCCESSFUL in 54s`，三任務全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,278,620 bytes**、SHA-256[:16] `2e42695b38fc072d`、mtime `2026-10-07T04:52:04.726Z`；備份 `.tmp\app-release-1.0.130-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.130-10130-arm-release.apk`（舊 1.0.129 已刪、`COPY OK`）。
- **一致性**：`.tmp\r42-delivery-check.cjs` → 三份皆 `2e42695b38fc072d`、`DISTINCT_SHA=1`、R42 標記 5 個全 `FOUND`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- **待使用者實機驗收**：①未開始騎乘時天氣列顯示「東風 20 km/h 和風」而非「左側風」②路線頁空氣密度與顯示的溫濕度一致（3 位小數）③FTP 標示「（預設值）」④騎乘記錄卡片時間與均速基準一致（移動時間＋移動均速）⑤本週統計 40 m 顯示「40 m」而非「0.0 km」⑥未開始時功率顯示 `--`。

## R41 狀態（非破壞性深度優化與邊緣錯誤預防）

- 需求來源：「不影響核心功能、邏輯、計算、優化、功能 BUG 的空間嗎？幫我提交需求進行非破壞性的深度優化與邊緣錯誤（Edge Case）預防」，四個維度：①數據與演算法精準度 ②React 效能與無效渲染 ③記憶體洩漏與防呆 ④邊緣錯誤預防。
- **範圍決策（使用者拍板）**：只做零風險項（B1、B3）；**B2（`app/(tabs)/map.tsx` 第 390 行 `const live = useRideLiveReadings()` 讓 8,708 行整頁隨每個 GPS 取樣／每秒 TICK 重繪）留待下一輪單獨評估**，本輪不動 JSX 結構。
- **新增純模組**：
  - `lib/numeric-aggregate.ts`：`maxOf`／`minOf`／`maxOfOr`／`minOfOr`。單次迴圈、空陣列或全非有限值回 `undefined`（不回 ±Infinity）、略過 `NaN`／`Infinity`。**實測 Node 22／V8：20 萬元素時 `Math.max(...arr)` 拋 `RangeError`**（12 萬仍可通過，故測試門檻取 20 萬）。
  - `lib/geo-distance.ts`：`clampHaversineTerm(value)` 夾在 [0,1]、非有限值視為 0。
- **A1（展開運算子 RangeError）**：替換 12 處 → `ride-record-normalizer.ts`（elevations）、`gpx-export.ts`（bounds 四值）、`ride-share-card-svg.ts`（lats／lons）、`ride-context.tsx`（getRouteStats 三處，改單次迴圈）、`activity-stats.ts`（4 處）、`auto-personal-metrics.ts`、`ftp-recommendation.ts`、`personal-bests.ts`。
- **A2（Haversine 浮點 NaN）**：修 10 處 → `power-calc.ts`、`track-point-quality.ts`、`ride-splits.ts`、`activity-analysis-data.ts`、`cog-navigation.ts`、`ride-record-normalizer.ts`、`elevation-bands.ts`、`fit-export.ts`、`gpx-optimizer.ts`、`route-service.ts`。`background-location.ts` 的 `bgHaversine` 依「背景任務自足」原則**不 import**，改內聯 `Number.isFinite(a) ? Math.min(1, Math.max(0, a)) : 0`。
- **A3（空氣密度除以零）**：`power-calc.ts` `calcAirDensity` 與 `gpx-parser.ts` `airDensity` 先夾溫度 −60～60 °C（濕度 0～100 %），避免 `237.3 + tempC`／`273.15 + tempC` 為 0 時 `Infinity` → `NaN`。
- **A4／A5（ride-context）**：`decimateRoute` 的 `result.includes(point)` 改 `Set<LocationPoint>` 的 `included.has(point)`（O(n²) → O(n)，語意不變）；`recentRouteForVam` 依賴由 `[state.route.length]` 改 `[state.route]`（避免 RESET／RESTORE 後長度相同時 VAM／Pace 取到上一趟切片）。
- **B1／B3（React 效能）**：`RideContext.Provider` 的 value 改為 `useMemo<RideContextValue>` 的 `rideContextValue`；`components/leaflet-map.tsx` 的 `handleMessage` 以 `useCallback` 包住（9 個依賴）。
- **C1～C4（卸載計時器）**：`app/(tabs)/map.tsx` 新增 `screenMountedRef` 與 `backgroundTrackingRetryTimerRef`；BG-4 的 8 秒重試改存 ref 並在卸載清除；天氣 interval 的 async 回呼前後檢查 `screenMountedRef`；卸載 cleanup 補上防誤觸鎖 4 個計時器與 `supplyItemsTrackerRef` 內每個 tracker 的 `dismissTimeoutId`／`repeatIntervalId`（**只清計時器，不動補給狀態與背景提醒開關**）。
- **C5／C6（靜默失敗可診斷）**：`lib/feedback-service.ts` 4 處、`lib/background-location.ts` 8 處由 `catch {}` 改為 `reportRecoverableIssue`。**`reportRecoverableIssue` 只在 `__DEV__` 輸出，release 為 no-op**，因此零行為風險、零 log 洪水。
- **D1～D3（邊緣錯誤）**：`settings-context.tsx` 的 `AsyncStorage.getItem(SETTINGS_KEY).then(...)` 補 `.catch`；`sport-metrics.ts` 的 `buildSportDashboardMetrics` 以 `safeElapsedSec` 防 `NaN:NaN`；`ride-context.tsx` 新增 `parseStoredRecords`（非 JSON／非陣列回空清單）並讓 `saveRecord`／`updateRecordName`／`updateRideActivity` 全走它，`saveRecord` 的 AsyncStorage 讀寫包 try/catch 並回報。
- **測試**：新增 `tests/numeric-aggregate.test.ts`（9）、`tests/geo-distance-edge.test.ts`（8）、`tests/ride-context-aggregate.test.ts`（10）、`tests/map-timer-cleanup.test.ts`（8）＝ 35 tests；更新 `tests/moving-time-gps-integrity.test.ts`（`decimateRoute` 去重契約同步）。
- **驗證**：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors**；4 個新測試檔 **35 passed**；全量 Vitest **4 failed／157 passed (161)、4 failed／722 passed (726)**＝既有基線 4 檔、**0 回歸**；`expo export --platform web` 成功。
- **版號同步**：`app.config.ts`、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.129 / 10129**。
- **1.0.129 Release**：`.tmp/build-apk-1.0.129.cmd`（需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`）→ `BUILD SUCCESSFUL in 5m 33s`／`GRADLE_EXIT=0`；凍結複核 `.tmp/build-apk-1.0.129-recheck.cmd` → `BUILD SUCCESSFUL in 53s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`。
- **APK**：原位 `android\app\build\outputs\apk\release\app-release.apk`（**54,275,716 bytes**、SHA-256[:16] `9747d68abfd39224`、mtime `2026-10-06T18:17:46.837Z`）；備份 `.tmp\app-release-1.0.129-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.129-10129-arm-release.apk`（舊 1.0.128 已刪、`COPY OK`）。
- **APK 驗證**：`verify-apk-abi.cjs` 雙 ABI 通過（各 26 個原生庫）；`aapt2 dump badging` → `versionCode=10129`／`versionName=1.0.129`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE`／`__pika$IntrospectionData` 均存在（BG-4 防護未回歸）。
- **交付一致性**：`.tmp\r41-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `9747d68abfd39224`、`DISTINCT_SHA=1`，R41 標記 4 個全 `FOUND(utf16le)`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- **下一輪待辦（B2）**：`app/(tabs)/map.tsx` 直接 `useRideLiveReadings()` 並在 render body 使用 `live.*`（約 5646–6475 行），使高頻 context 拆分失效。要真正解掉需把只用 `live.*` 的儀表區塊抽成 memo 葉節點，屬結構性改動，需完整回歸測試後再執行。

## R40 狀態（背景持續運作 ＋ 路線選擇可靠性）

- 需求來源：①「按下開始時，APP 要持續運作，不論是前台還是後台，直到按下結束騎乘」②「從內湖到新莊的路線為何走台北橋而不是華江橋，這樣不是繞路嗎」。
- **需求 1 根因（已修）**：`lib\background-location.ts` 的背景任務在 `idle_monitor`（自動暫停後的省電監測）偵測到重新移動時，會先 `Location.stopLocationUpdatesAsync()` 再 `Location.startLocationUpdatesAsync(..., foregroundService)`；但 expo-location 原生 `LocationModule.kt` 在 `!AppForegroundedSingleton.isForegrounded && options.foregroundService != null` 時直接拋 `ForegroundServiceStartNotAllowedException` → 任務已被 stop 且無法重建 → **背景追蹤永久消失**，直到回到前景（90 秒自我修復）才恢復。
  - 修法：背景任務**不得**在背景 stop／start 前景服務；改為只把 `state.trackingMode` 標記為 `"full"` 並持久化，本筆樣本直接以 full 模式記錄（`resumedFromIdleMonitor` → `segmentStart` 另起分段）。
  - 回到前景時（`app\(tabs)\map.tsx` AppState handler）在既有 `RESUME` 之外補 `void setBackgroundLocationTrackingMode(gpsAccuracy, "full")`，以 full 選項重建任務、恢復完整取樣率。
  - `setBackgroundLocationTrackingMode()` 先 stop 再 start，若 start 失敗會留下「任務已停止」；已補上以 `previousMode`／`previousAccuracy` 盡力重建（`Tracking mode restore failed`）並回寫狀態。
  - `app\_layout.tsx` 早已在頂層 `import { acknowledgeBackgroundSupplyInterval, acknowledgeBackgroundSupplyReminder } from "@/lib/background-location"`（確保 TaskManager 任務被定義），本輪確認無需修改。
- **需求 2 根因（已修）**：`lib\route-service.ts` 的 `fetchBrouterRoute()` 對任何 HTTP 錯誤（含公開端點常見的 **403 限流**）直接回傳 null 且不重試 → 靜默退回 OSRM（一般道路）→ 使用者看到的就是「台北橋」那條；且 `fetchBikeRoute()` 每次都同時打 2 個 Brouter 請求（trekking ＋ fastbike 號誌探針），而探針只在自行車道明顯繞路／更慢時才會被用到。
  - 修法：`fetchBrouterRouteOnce` 回傳 `{ route, retryable }`（HTTP 錯誤／逾時／網路錯誤＝可重試；查無路線／端點吸附過遠＝不重試），`fetchBrouterRoute` 以 `BROUTER_MAX_ATTEMPTS = 2`、`BROUTER_RETRY_DELAY_MS = 700` 退避重試一次；新增純函式 `shouldProbeRoadSignals()`，號誌探針改為「需要時才抓」。
- **實測證據（`.tmp\r40-route-probe.cjs`、`.tmp\r40-route-probe2.cjs`，2026-10-06）**：內湖區公所→新莊區公所 trekking 17.69 km／52 min／**過華江橋**、OSRM 15.23 km／69 min／過台北橋；內湖站→新莊區公所 trekking 19.20 km／56 min／過台北橋、OSRM 17.84 km／77 min／過台北橋；大直→新莊區公所 trekking 14.67 km／44 min／過台北橋、OSRM 13.46 km／59 min／過台北橋。距離比 1.02～1.16（< 1.3 門檻）→ 依規則應選自行車道候選，故「走台北橋」多半是 Brouter 失敗後的 OSRM 退回。
- 測試：新增 `tests\background-tracking-continuity.test.ts`（5 tests）、`tests\route-service.test.ts` 追加 6 tests（共 13）。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors**／2 既有 warnings；目標 6 檔 **42 tests passed**；全量 Vitest **4 failed／153 passed (157)、4 failed／687 passed (691)**＝既有基線 4 檔、0 回歸（+1 檔／+11 tests）；`expo export --platform web` → `Exported: dist`（1752 modules）。
- 版號同步：`app.config.ts`、`android\app\build.gradle`、`tests\expo-go-runtime-compat.test.ts`、`tests\android-device-compatibility-plugin.test.ts` → **1.0.128 / 10128**。
- 1.0.128 Release：`.tmp\build-apk-1.0.128.cmd`（需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`）→ `BUILD SUCCESSFUL in 8m 44s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.128-recheck.cmd` → `BUILD SUCCESSFUL in 1m 42s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`（**54,271,576 bytes**、SHA-256[:16] `e32ddf71b54d448d`、mtime `2026-10-06T12:46:45.722Z`）；備份 `.tmp\app-release-1.0.128-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.128-10128-arm-release.apk`（舊 1.0.127 已刪、`COPY OK`）。
- APK 驗證：`verify-apk-abi.cjs` 雙 ABI 通過（各 26 個原生庫）；`aapt2 dump badging` → `versionCode=10128`／`versionName=1.0.128`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE`／`__pika$IntrospectionData` 均存在（BG-4 防護未回歸）。
- 交付一致性：`.tmp\r40-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `e32ddf71b54d448d`、`DISTINCT_SHA=1`，R40 標記 `[BackgroundLocation] Tracking mode restore failed`／`[BackgroundLocation] Idle monitor attempt failed`／`[RouteService] Brouter HTTP error`／`bike-assistant-riding-status`／`ride_status` 全 `FOUND(utf8)`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- **待使用者實機驗收**：①按開始後鎖屏／切到其他 App，騎乘仍持續記錄（含自動暫停後再起步的情境）②回到前景後距離／時間正確接續③結束騎乘後常駐通知消失④路線規劃在 Brouter 限流時仍能取得自行車道優先路線。

## R39 狀態（三項通知／提示需求）

- 主題：**①刪除 BG-4 提示視窗 ②騎乘期間不可滑掉的常駐通知 ③背景可直接從通知欄完成補給／補水**。
- **需求 1（BG-4 提示視窗）**：`app\(tabs)\map.tsx` 移除 `backgroundTrackingNotice` state、5 秒輪詢 effect、頂部提示條 JSX 與 `styles.backgroundTrackingBanner`／`backgroundTrackingNoticeText`，並移除 `isBackgroundLocationTaskActive` import。`start-error`（BG-4）分支只保留 8 秒後的**靜默**自我修復 `ensureBackgroundLocationTracking`；BG-3（真的缺少系統權限）仍保留「前往系統設定」Alert 與診斷碼。
- **需求 2（常駐通知）**：`lib\feedback-service.ts` 的 `showRidingNotification()` 由「空操作」改為以 expo-notifications 建立 **sticky** 通知（`sticky: true` → 原生 `Notification.Builder.setOngoing(true)`，使用者無法滑掉；`autoDismiss: false` 讓點擊後仍保留），識別碼 `bike-assistant-riding-status`，頻道 `ride_status`（新增，`AndroidImportance.LOW`：狀態列可見、不發聲）。`app\(tabs)\map.tsx` 在按下開始的延遲初始化最前面 `void showRidingNotification()`；`finalizeStopRide()` 既有 `await cancelRidingNotification()` 移除；放棄崩潰恢復（「新騎乘」）時也一併取消。
  - **根因**：expo-location 的 `LocationTaskService.buildServiceNotification()` **沒有** `setOngoing(true)`，Android 14+ 的前景服務通知可被使用者滑掉，因此必須另外建立一則 ongoing 通知。
  - **頻道只能由 trigger 指定**：`ArgumentsNotificationContentBuilder` 不讀 `content.channelId`，故使用 `trigger: { channelId: "ride_status" }`（型別安全，原生解析為 `ChannelAwareTrigger`）。
- **需求 3（背景完成補給／補水）**：`lib\supply-notification-action-model.ts` 新增 `SUPPLY_WATER_NOTIFICATION_CATEGORY`（`SUPPLY_REMINDER_WATER`）與純函式 `resolveSupplyNotificationCategory(kind)`（water／custom-water／interval-water-* → 補水 category，其餘 → 既有 category）。`lib\supply-notification-actions.ts` 註冊**兩個** category，且 snooze／confirm 兩個按鈕都設 `options: { opensAppToForeground: false }`（原生 `ExpoNotificationCategoriesModule` 的 `Options.opensAppToForeground` 預設 true）→ 在背景點「已補給／已補水」不會把 App 拉到前景，改由 JS listener 完成 `onConfirm`（`acknowledgeBackgroundSupplyReminder`／`acknowledgeBackgroundSupplyInterval`）並佇列動作。`onOpen` 只在 `action.action === "open"`（點通知本體）時觸發。前景 `showSupplyNotification`、snooze 與背景任務（3 處）皆改用 `resolveSupplyNotificationCategory`。
- **i18n**：新增 `notifications.confirmWater`（「已補水」）、`notifications.ridingTitle`（「騎乘進行中」）、`notifications.ridingBody`（「結束騎乘後會自動移除這則通知。」）→ `lib\i18n\export-localization.ts` 的 `LOCALIZED_TERMS` 13 語系 ＋ `lib\i18n\locales\zh-TW.json`／`en-US.json`。
- 測試：新增 `tests\ride-status-notification.test.ts`（4 tests）、`tests\supply-notification-background-confirm.test.ts`（4 tests）；更新 `tests\background-tracking-start-diagnostics.test.ts`（R37 → R39 契約）、`tests\background-confirm-direct-action.test.ts`（onOpen 條件）。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors**／2 既有 warnings；目標 13 檔 **62 tests passed**；全量 Vitest **4 failed／152 passed (156)、4 failed／676 passed (680)**＝既有基線 4 檔、0 回歸（+2 檔／+8 tests）；`expo export --platform web` → `Exported: dist`（1752 modules）。
- 版號同步：`app.config.ts`、`android\app\build.gradle`、`tests\expo-go-runtime-compat.test.ts`、`tests\android-device-compatibility-plugin.test.ts` → **1.0.127 / 10127**。
- 1.0.127 Release：`.tmp\build-apk-1.0.127.cmd`（需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`）→ `BUILD SUCCESSFUL in 5m 35s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.127-recheck.cmd` → `BUILD SUCCESSFUL in 54s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`（**54,269,416 bytes**、SHA-256[:16] `b7da56c7d19f4853`、mtime `2026-10-06T07:25:55.594Z`）；備份 `.tmp\app-release-1.0.127-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.127-10127-arm-release.apk`（舊 1.0.126 已刪、`COPY OK`）。
- APK 驗證：`verify-apk-abi.cjs` 雙 ABI 通過；`aapt2 dump badging` → `versionCode=10127`／`versionName=1.0.127`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE` 與 `__pika$IntrospectionData` 均存在。
- 交付一致性：`.tmp\r39-delivery-check.cjs` → 三份副本皆 `b7da56c7d19f4853`、`DISTINCT_SHA=1`，R39 標記 `bike-assistant-riding-status`／`ride_status`／`SUPPLY_REMINDER_WATER`（utf8）與 `已補水`／`騎乘進行中`（utf16le）全 `FOUND`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 待實機驗收（由使用者安裝 APK）：①BG-4 情境不再出現任何提示視窗 ②按下開始後通知欄出現不可滑掉的常駐通知、結束騎乘後消失 ③App 在背景時可從通知欄按「已補給／已補水」完成本輪補給且不被強制切換到前景。
- ⚠️ 環境注意：本機 `adb devices` 上的 `emulator-5554` 與 `127.0.0.1:16384` 經 `ro.product.cpu.abi=x86_64` 判定為模擬器／雲手機，依 §6.1 **不得使用**；本輪全程未使用。

## R38 前次狀態（模型計算層 BUG 修正與效能優化）

- 主題：**模型計算層 BUG 修正與效能優化**（不影響核心功能運作；P0 修錯誤、P1 等價改寫、P2 只標註不刪除）。
- **B1**：`lib\ride-record-normalizer.ts` 的 `Math.max(source.maxPower, ...normalizedPowerHistory, 0)` 改為單次迴圈求峰值。展開運算子在 20 萬點即拋 `RangeError`（本機 Node 實測 100,000 OK／200,000 RangeError），長騎乘或 1 Hz 匯入檔會使整筆紀錄正規化失敗。
- **B2**：`lib\ftp-recommendation.ts` 的 `bestTwentyMinutePower` 改用 `record.movingTime ?? record.duration - record.totalPausedSec` 推估取樣間距；原本用含暫停的總時長會高估間距、低估視窗長度而使 FTP 高估。
- **B3**：`lib\tss-calc.ts` 的 `calculatePeriodStats` 在 `ifValues` 為空時 `averageIntensity` 與 `intensityDistribution` 會產生 `NaN`；已加 `total > 0` 防護。
- **B4**：`lib\model-update-service.ts` 的 `lastCheckAt` 改為「取得伺服器回應後」才寫入；原本在 fetch 前寫入，一次離線／逾時就讓模型更新停滯 7 天。
- **B5**：同檔兩處空 `catch {}` 改為 `reportRecoverableIssue("[ModelUpdate] …", error)`（符合 §3.3）。
- **B6**：`lib\supply-calibration.ts` 的 `heightCm: 175` 硬編碼改為可選 `riderHeightCm`（預設 `DEFAULT_CALIBRATION_RIDER_HEIGHT_CM = 175`，維持舊行為），使校正基準與 `calculateSweatLoss` 的 BSA 輸入一致。
- **B7**：`lib\power-calc.ts` 的 `estimateMETFromSpeed` 坡度加成由 `gradePct / 100 * 0.3`（10% 坡僅 +3%）改為 `gradePct * 0.03`（每 1% 坡 +3%、上限 +50%），符合註解所述 20–50% 區間。
- **B8（實作中發現）**：`lib\model-update-contract.ts` 的 `VERSION_PATTERN` 不接受內建版本 `2026.08.24-r3`，使 `isModelVersionNewer` 永遠回 false → **遠端模型更新從未生效**。已改為 `^(\d{4})\.(\d{2})\.(\d{2})(?:\.(\d+))?(?:-r(\d+))?$` 並以 `parseModelVersion` 比較 [年,月,日,序號,修訂號]。
- **O1**：`calculatePower` 以 `sinθ = t/√(1+t²)`、`cosθ = 1/√(1+t²)`（`t = grade/100`）取代 `Math.atan` + `Math.cos` + `Math.sin`（數學等價，少 3 次三角函式）。
- **O2**：`lib\route-time-estimator.ts` 二分搜尋 22 → 14 次（精度 < 0.002 m/s）。**O3**：同檔 `averageHeadwindMs` 分母改用實際計入段距離（迴圈會跳過 <1 m／>5 km 段）。
- **O4**：`calculateNormalizedPowerFromHistory` 移除 `filter` 複製，改單次迴圈同時過濾與累加。
- **O5**：`lib\track-point-quality.ts` 的 `trackPointDistanceM` 對 ≤1 km 走等距圓柱近似（誤差 < 0.1%），超過才回退 Haversine；`filterTrackPointBatch` 對已排序批次不再複製排序。
- **O6**：`formatSweatRate` 移除重複／不可達分支。**O7**：`smoothSpeedKmh` JSDoc 對齊預設 8 秒。
- **P2 標註**：`lib\auto-pause-fsm.ts`（`AutoPauseFSM` 零引用）、`lib\activity-estimation-calibration.ts`、`lib\tss-calc.ts` 的 `calculatePeriodStats`／`calculateAdaptiveFTP`／`getRecoveryRecommendation`、`lib\supply-loss-round.ts` 的 `calorieStartedAtMs`／`waterStartedAtMs`（只寫不讀）皆加 `@internal`，依 `systemPatterns.md` 第 3 條保留不刪除。
- 測試：新增 `tests\model-calculation-hardening.test.ts`（15 tests，含 B1 以 20 萬點證明舊寫法會拋 `RangeError`、O1 以 12×8 參數網格比對舊公式、O5 近似誤差 < 0.1%、B4 以 mock AsyncStorage／fetch 驗證節流語意）。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint **0 errors**／9 既有 warnings；全量 Vitest **4 failed／150 passed (154)、4 failed／668 passed (672)**＝既有基線 4 檔、0 回歸（+1 檔／+15 tests）；`expo export --platform web` → `Exported: dist`（1752 modules）。
- 版號同步：`app.config.ts`、`android\app\build.gradle`、`tests\expo-go-runtime-compat.test.ts`、`tests\android-device-compatibility-plugin.test.ts` → **1.0.126 / 10126**。
- 1.0.126 Release：`.tmp\build-apk-1.0.126.cmd`（需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`）→ `BUILD SUCCESSFUL in 6m 7s`／`GRADLE_EXIT=0`；凍結複核 `.tmp\build-apk-1.0.126-recheck.cmd` → `BUILD SUCCESSFUL in 1m 13s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`。
- APK：原位 `android\app\build\outputs\apk\release\app-release.apk`（**54,268,144 bytes**、SHA-256[:16] `f26963ab01e8a948`、mtime `2026-10-06T03:58:26.559Z`）；備份 `.tmp\app-release-1.0.126-arm.apk`（`PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.126-10126-arm-release.apk`（舊 1.0.125 已刪、`COPY OK`）。
- APK 驗證：`verify-apk-abi.cjs` 雙 ABI 各 26 個原生庫通過；`aapt2 dump badging` → `versionCode=10126`／`versionName=1.0.126`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`apkanalyzer dex code --class …LocationTaskServiceOptions$__Pika` → `INSTANCE` 與 `__pika$IntrospectionData` 均存在。
- 交付一致性：`.tmp\r38-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `f26963ab01e8a948`、`DISTINCT_SHA=1`，bundle 內兩個 R38 字串 `FOUND(utf16le)`（**Hermes 把非 ASCII 字串存成 UTF-16，比對時必須同時試 UTF-8 與 UTF-16LE**）；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`。
- 待實機驗收（由使用者安裝 APK）：①騎乘紀錄／匯入檔的功率與卡路里顯示正常②FTP 建議值不再偏高③補給／補水提醒節奏正常④模型更新（若有設定 manifest URL）不再停滯。
- ⚠️ 環境注意：本機 `adb devices` 上的 `emulator-5554` 與 `127.0.0.1:16384` 經 `ro.product.cpu.abi=x86_64` 判定為模擬器／雲手機，依 §6.1 **不得使用**；本輪全程未使用。

## 前次狀態（R37：1.0.125／10125 已建置及交付，待使用者實機驗收）
- **R37 定案：BG-4 與 BAL 無關。** 真因是 expo-location 的 `LocationTaskOptions`／`LocationTaskServiceOptions` 在 release 版失去 pika 內省資料（`$__Pika.INSTANCE` 被 R8 當成未使用而移除），`RecordTypeConverter` 退回 `ReflectionRecordConversionStrategy`，其 `property.javaField!!` 拋 `NullPointerException`，使 `Location.startLocationUpdatesAsync()` 100% 失敗。logcat 明確顯示 `foreground: granted`、`background: granted`、`AppState: active` 仍失敗。
- **R37 修正**：①`android/app/proguard-rules.pro` 新增 `-keep class **$__Pika { *; }` 等規則（**決定性**，dex 已驗證 `LocationTaskServiceOptions$__Pika.INSTANCE` 與 `__pika$IntrospectionData` 均保留）②`scripts/patch-expo-location-records.cjs`＋`postinstall` 為 `LocationTaskOptions` 補上游遺漏的 `@OptimizedRecord`（防禦性；本專案 expo-location 以 `local-maven-repo` 的預編譯 AAR 參與建置，故僅在原始碼編譯組態生效）③`lib/background-location.ts` 失敗時輸出 `nativeStackAndroid`、退避延長為 `[400, 1_200, 3_000]`、新增 `isBackgroundLocationTaskActive()` ④`app/(tabs)/map.tsx` 的 BG-4 改為非阻斷提示條＋8 秒自我修復＋每 5 秒檢查恢復後自動清除。
- **R37 觸控鎖**：`nextTouchGuardRelockDelayMs()`（`lib/live-ride-readings.ts`）＋`touchGuardLastInteractionAtRef`／`noteTouchGuardInteraction()`（`map.tsx`）→ 解鎖後操作中不計時，閒置逾時才重鎖。
- 版號同步：`app.config.ts`、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.125 / versionCode 10125**。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors（2 既有 warnings）；全量 Vitest **4 failed／149 passed (153)、4 failed／653 passed (657)**＝既有基線 4 檔、0 回歸。
- 1.0.125 Release：`.tmp/build-apk-1.0.125.cmd`（**需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`**，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）→ `BUILD SUCCESSFUL in 7m 28s`、`GRADLE_EXIT=0`；凍結複核 `.tmp/build-apk-1.0.125-recheck.cmd` → 49 秒、三個關鍵任務全 `UP-TO-DATE`。APK 原位 `android/app/build/outputs/apk/release/app-release.apk`（**54,266,796 bytes**、SHA-256[:16] `9ebe689612af63ec`）；備份 `.tmp/app-release-1.0.125-arm.apk`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.125-10125-arm-release.apk`（舊 1.0.124 已刪、`COPY OK`）；雙 ARM ABI、minSdk 24／targetSdk 36、V2 憑證 `51766319…` 通過。
- 待實機驗收（由使用者安裝 APK）：①不再出現「背景騎乘未啟用（BG-4）」阻斷視窗②背景定位通知持續③鎖定螢幕後軌跡仍連續④觸控鎖解鎖後持續操作不會被重鎖、停止操作約 3 秒才重新上鎖。若仍失敗，請提供 `adb logcat` 的 `BackgroundLocation`（含新增的 `native stack:` 行）與 `ExpoModulesCore` 片段。
- ⚠️ 環境注意：本機 `adb devices` 上的 `emulator-5554` 與 `127.0.0.1:16384` 經 `ro.product.cpu.abi=x86_64` 判定為模擬器／雲手機，依 §6.1 **不得使用**；本輪全程未使用。
- **BG-4 根因**：Android 16 (API 36) Moto G85，**BAL (Background Activity Launch) 甚至封鎖「使用者手勢」路徑**。權限對話框關閉後 Activity 正在 resume，此時 `startLocationUpdatesAsync({ foregroundService })` 被呼叫但 App 尚未完全進入 `active` 狀態 → 前景服務啟動失敗 → 重試 3 次後回傳 `start-error` (BG-4)。
- **R36 修正**（`lib/background-location.ts`）：在 `startBackgroundLocationTrackingInternal`（手動啟動路徑）加入 `canStartForegroundService()` 檢查，最多等待 2 秒（100ms × 20）讓 App 進入前景，若仍非 active 則優雅回傳 `start-error`。與既有 self-heal 路徑行為一致（R35 已加前景檢查）。
- 版號同步：`app.config.ts`、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.124 / versionCode 10124**。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 errors（2 既有 warnings）；全量 Vitest **4 failed／147 passed (151)、4 failed／635 passed (639)**＝既有基線 4 檔、0 回歸。
- 1.0.124 Release：`.tmp/build-apk-1.0.124.cmd`（`android` 內 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`，4 個 `PLAY_UPLOAD_*`、不跑 prebuild）→ `BUILD SUCCESSFUL in 52s`、`GRADLE_EXIT=0`。APK 原位 `android/app/build/outputs/apk/release/app-release.apk`（54,246,036 bytes、SHA-256[:16] `d60f59b2363d8d66`）；備份 `.tmp/app-release-1.0.124-arm.apk`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.124-10124-arm-release.apk`（舊 1.0.123 已刪、`COPY OK`）；雙 ARM ABI、minSdk 24／targetSdk 36、V2 憑證 `51766319…` 通過。
- 待實機驗收（由使用者安裝 APK）：①按「開始騎乘」先有 busy 回饋、地圖可操作 ②權限對話關閉後無權限視窗風暴 ③背景定位通知持續 ④騎乘中切背景／回前景、GPS 精度切換、低電量降級不閃退 ⑤若仍出現 BG-4 請提供 `adb logcat` 的 `BackgroundLocation`／`ForegroundService` 片段。
- 本輪根因（實機 logcat 複核 `.tmp\r32-moto-logcat.txt`，Moto G85／API 36）：`REQUEST_PERMISSIONS = 86`、`BAL_BLOCK = 3`、`GrantPermissionsActivity = 1968`。23:30:59～23:31:01 兩秒內 15＋ 次 `REQUEST_PERMISSIONS`（`BAL_ALLOW_VISIBLE_WINDOW`），23:31:12.847 出現 `ActivityTaskManager: Background activity launch blocked! ... callingUidHasVisibleActivity: false ... (BAL_BLOCK) result code=102` → 權限 Activity 風暴把 MainActivity 反覆 pause/resume 後，Android 14＋ 直接以 BAL 拆 Task（沒有 Java stacktrace）。
- R35 修正（`lib\background-location.ts`）：新增 `canStartForegroundService()`（`AppState.currentState === "active"`，讀取失敗回報 `[BackgroundLocation] AppState read failed` 且不阻斷）；`ensureBackgroundLocationTracking()` 自我修復先過同意閘門與前景檢查，且固定以 `allowPermissionRequest = false` 進 single-flight（避免「權限視窗→resume→再開權限視窗」迴圈）；`setBackgroundLocationTrackingMode()`（計時器／回前景等非手勢時機）只讀權限狀態，缺權限直接回報失敗，交由呼叫端自我修復與 UI 提示。
- 守衛測試：新增 `tests\background-tracking-consent-gate.test.ts`（8 tests，涵蓋同意閘門、單飛、前景檢查、揭露流程同步、模式切換不彈權限、正式開始仍由手勢驅動）；目標 12 檔／86 tests passed。版號同步 1.0.123／10123（`app.config.ts`、`android\app\build.gradle`、`expo-go-runtime-compat`、`android-device-compatibility-plugin`）。
- 驗證：`tsc --noEmit` 僅既有 4 錯；改動檔 ESLint 0 輸出；`expo export --platform web` 成功（1752 modules）；全量 Vitest **4 failed／147 passed (151)、4 failed／635 passed (639)**＝既有基線 4 檔、0 回歸。皆未啟動模擬器。
- 1.0.123 Release：`.tmp\build-apk-1.0.123.cmd`（`android\` 內 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`，4 個 `PLAY_UPLOAD_*`、不跑 prebuild）→ `BUILD SUCCESSFUL in 6m`、`GRADLE_EXIT=0`；原始碼凍結複核 `.tmp\build-apk-1.0.123-recheck.cmd` → 59 秒、`createBundleReleaseJsAndAssets`／`packageRelease`／`assembleRelease` 全 `UP-TO-DATE`。APK 原位 `android\app\build\outputs\apk\release\app-release.apk`（54,245,624 bytes、SHA-256[:16] `384bbdbe5af2f159`、mtime `2026-10-04T19:02:21.512Z`）；備份 `.tmp\app-release-1.0.123-arm.apk`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.123-10123-arm-release.apk`（舊 1.0.122 已刪、`COPY OK`）；雙 ARM ABI、minSdk 24／targetSdk 36、V2 憑證 `51766319…` 通過；`r35-delivery-check` 三份 sha256 相同（`DISTINCT_SHA=1`）且 bundle 內 R35 字串 FOUND；`r34-freshness` 顯示 `NEWER_THAN_APK=0`。
- 附帶清理：刪除落後的 relocate 備援 APK（`android\app\build-apk\...`＝1.0.118），防止原位被 Google Drive 同步程序搬走時誤交付舊產物。
- 待實機驗收（由使用者安裝 APK）：①按開始先有 busy 回饋、地圖可操作②騎乘中切背景／回前景、GPS 精度切換、低電量降級不得再閃權限視窗或閃退③背景定位通知持續④若重現請提供 `adb logcat` 的 `BAL_BLOCK`／`REQUEST_PERMISSIONS`／`BackgroundLocation` 片段。

- 更新時間：2026-10-04（**R31 → 1.0.120／10120 已建置及交付，待使用者實機驗收**）
- 使用者回報 1.0.119 問題仍在。深入查到按鍵 handler 雖先 `setIsBusy(true)`，但同一 JS call stack 立即執行 `onStart()` → `startRideInternal()` → `Location.hasServicesEnabledAsync()`／permission Native API；React 未必已 commit/paint busy UI，故仍可能按下即凍結。R30 的 `useTransition` pending 也會額外驅動大型根畫面。
- R31 修正：新增 `components/start-ride-button.tsx`（React.memo＋本地 busy state/ref）。press handler 現在**只**鎖重入並設 busy；React effect commit 後才 `InteractionManager.runAfterInteractions`，再等 `requestAnimationFrame` 才呼叫父層 `onStart()`；cleanup 取消未啟動 task/frame。`MapScreen` 移除 `isStarting`／`useTransition` pending，開始必要狀態一次提交；`startingRideRef` 保留防重入。
- 驗證：目標 5 檔 **37 passed**；本輪修改檔 ESLint 通過；Expo Web export 成功；全量 Vitest **4 個既有失敗檔／146 passed、4 failed／626 passed**；TSC 僅既有 4 個根目錄錯誤。未啟動模擬器，不聲稱實機問題已解決。
- 1.0.120 Release：最後 app source build 1m26s；凍結後複核 57s，Gradle bundle/package/assemble 全 `UP-TO-DATE`、`BUILD SUCCESSFUL`／`GRADLE_EXIT=0`。APK 原位 `android\app\build\outputs\apk\release\app-release.apk`，備份 `.tmp\app-release-1.0.120-arm.apk`，桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.120-10120-arm-release.apk`；54,243,616 bytes、SHA-256 前 16 碼 `cbf5bf2f6cc5545a`；雙 ARM ABI、minSdk 24／targetSdk 36、V2 簽章驗證通過；bundle 內 `StartRideButton`／`InteractionManager`／`requestAnimationFrame` 均 FOUND，桌面 `COPY OK`。
- 實機驗收待使用者：按開始時先看到按鈕 busy 視覺回饋且 UI 可操作，permission prompt 後才啟動；地圖跟隨、GPS、背景追蹤、結束騎乘正常。若仍卡，請提供 Android 版本/機型、卡住秒數與 logcat `StartRide_*`；下一步是 Android 原生 trace，不再只延長 JS timer。
- 建置：`.tmp\build-apk-1.0.120.cmd` 在 `android\` 執行 Gradle `assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`，4 個 `PLAY_UPLOAD_*`、不跑 prebuild；原位遭鎖才 relocate；備份 `.tmp\app-release-1.0.120-arm.apk`；ABI/badging/apksigner 後 `node scripts\copy-apk-to-worksheet.cjs 1.0.120 10120` → `COPY OK`。

- 更新時間：2026-10-04（**R31 → 1.0.120，開始按鈕隔離修正已實作；APK 建置進行中，尚待實機驗收**）
- 使用者確認 1.0.119 問題依舊。R30 雖將 Native API 移至 commit 後，但開始中的 `isStarting`、`useTransition` pending 仍在 7,600+ 行的 `MapScreen`；開始回饋本身仍使地圖整個 root 再 render 一次，transition 也可能帶來 pending render。本輪改用新元件 `components/start-ride-button.tsx`（`React.memo`，busy state 本地化）隔離按鈕回饋；MapScreen 移除 busy state／`useTransition`，開始必要 state 單次直接 batch。
- R31 繼續保留 R30 commit 計時 `StartRide_ReactCommit`、active commit 後才啟動的 Native API／延遲初始化與 sequence guard；重複點擊由 ref + 葉節點 disabled 狀態防護。
- 版號同步至 1.0.120／10120。目標測試 **5 files／37 passed**；改動檔 ESLint 通過；Web export 成功。TSC 仍 4 個既有錯誤，全量 Vitest 仍 4 個既有基線失敗／146 passed（630 tests：626 passed）。Gradle `.tmp\build-apk-1.0.120.cmd` 正在建置，log `.tmp\build-1.0.120.log`，不得假設 APK 已完成。
- 建置方法：在 `android\` 呼叫 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`，4 個 `PLAY_UPLOAD_*` 簽章變數；不跑 prebuild。原位 `android\app\build\outputs\apk\release\app-release.apk`；遭鎖才 relocate 到 `android\app\build-apk\outputs\apk\release\app-release.apk`；完成後備份 `.tmp\app-release-1.0.120-arm.apk`、驗證 ABI/badging/簽章，再 `node scripts\copy-apk-to-worksheet.cjs 1.0.120 10120` 交付。

- 更新時間：2026-10-04（**R30 → 1.0.119／10119 已建置交付，待實機驗收**）
- 本輪實機回報：1.0.118 按「開始騎乘」仍立即卡頓；R29 原探針量的是權限及延遲工作，**並未量到 React commit**，因此不能視為已定位根因。
- R30 修正 `app/(tabs)/map.tsx`：開始的 Ride state、地圖追蹤、定位追蹤模式、鏡頭模式與觸控鎖改在 `useTransition` 低優先序提交；`StartRide_ReactCommit` 以 `console.time/timeEnd` 量測從排程到 `state.status === "active"` commit 的時間。繁重初始化及所有 `Location.getLastKnownPositionAsync()`（含原本不等待的 R16 預取）改由 active commit 後的 effect 再交給 `InteractionManager.runAfterInteractions`；騎乘結束會使等待中的初始化失效／取消。此處確認到 R29 尚遺留一個 transition 前 Native API 呼叫，已移除。
- R30 移除啟動重設無條件空陣列／物件提交：live trail、grade、自訂補給與間隔提醒相同空值保留既有引用；保留補給 ref 清理語意。新增兩個 `ride-runtime-performance` 守衛；版號同步至 `app.config.ts`、Gradle 與兩個版號測試：1.0.119／10119。
- R30 驗證：最終目標測試 5 檔 **37 passed**；修改檔 ESLint 通過；Expo Web export 成功（1751 modules）；全量 Vitest **4 failed／146 passed、4 failed／626 passed**，失敗仍為既有基線 4 檔；`tsc --noEmit` 仍只有既有 `Database.ts`／`RideScreen.tsx` 4 個錯誤。全專案 ESLint 會掃到 `.expo-export-web` 編譯產物而報大量既有錯誤，修改檔單獨 lint 通過。
- Release 建置：`.tmp\build-apk-1.0.119.cmd` → `android\app\build\outputs\apk\release\app-release.apk`；最後一次 app source rebuild 1m19s（36 tasks executed），其後最終定案複核 50 秒、三個關鍵 Gradle task 全 `UP-TO-DATE`、`BUILD SUCCESSFUL`／`GRADLE_EXIT=0`。relocate 備援 `android\app\build-apk\outputs\apk\release\app-release.apk` 僅在原位鎖檔時使用；不跑 `expo prebuild`。
- 交付物：原位 APK、`.tmp\app-release-1.0.119-arm.apk` 與桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.119-10119-arm-release.apk`；54,241,968 bytes、SHA-256 前 16 碼 `fed669ae74198e0c`、arm64-v8a＋armeabi-v7a、minSdk 24／targetSdk 36、V2 簽章沿用既有上架金鑰；ABI、badging、簽章驗證通過，桌面複製 `COPY OK`。
- 待使用者實機驗收：安裝 1.0.119，按「開始騎乘」確認立即互動順暢、起始 UI／鏡頭／GPS 記錄和背景追蹤正常；logcat 查看 `StartRide_ReactCommit` 與 `StartRide_*` 時間。此處尚未實機驗證，不能預先宣稱問題解決。

## 本機建置路徑與方法（R30 實際產物）

- 原位 APK：`android\app\build\outputs\apk\release\app-release.apk`；relocate 備援：`android\app\build-apk\outputs\apk\release\app-release.apk`；`.tmp\app-release-1.0.119-arm.apk`；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.119-10119-arm-release.apk`。
- 使用 `.tmp\build-apk-1.0.119.cmd` 在 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`（4 個 `PLAY_UPLOAD_*` 簽章變數；不執行 `expo prebuild`）；log `.tmp\build-1.0.119.log`，最終 `GRADLE_EXIT=0`。
- 驗證 `verify-apk-abi.cjs`、`aapt2 dump badging`、`apksigner verify --print-certs`；最後執行 `node scripts\copy-apk-to-worksheet.cjs 1.0.119 10119`，要求 `COPY OK`。

- 更新時間：2026-10-04（**R29** → 「按下開始騎乘卡頓」以隔離排查法＋非同步優化修正，**已建置交付 1.0.118／10118，待實機驗收**）
- 當前子任務：**R29 全部完成（含建置、原始碼↔產物一致性複核與交付）**：同一支 `.tmp\build-apk-1.0.118-relocated.cmd` 跑 4 輪 → r1 `19m 22s`／r2 `5m`／r3 `1m 42s`（`createBundleReleaseJsAndAssets`＋`packageRelease` 實際執行＝現行交付物來源）／r4 `1m 23s` 三關鍵任務全 `UP-TO-DATE`（⇒ 交付 APK ＝現行原始碼產物）；`PROMOTE OK`、`verify-apk-abi` 通過、V2 憑證同 1.0.107～1.0.117；桌面 `工作表\bike_assistant-1.0.118-10118-arm-release.apk` **`COPY OK`**
- 交付物（1.0.118）：**`android\app\build\outputs\apk\release\app-release.apk`**（54,240,772 bytes、sha256 前 16 碼 `b9f7d1aada53c4c5`、mtime `2026-10-03T16:08:39Z`、arm64-v8a＋armeabi-v7a、minSdk 24／targetSdk 36）；備份 `.tmp\app-release-1.0.118-arm.apk`；建置腳本 `.tmp\build-apk-1.0.118-relocated.cmd`（log `.tmp\build-1.0.118.log`）與定案複核腳本 `.tmp\build-apk-1.0.118-r4-relocated.cmd`（log `.tmp\build-1.0.118-r4.log`）；驗證腳本 `.tmp\apk-verify-1.0.118.cmd`（輸出 `.tmp\apk-verify-1.0.118-final.out`）；一致性工具 `.tmp\r29-delivery-check.cjs`、`.tmp\r29-source-freshness.cjs`
- R29 根因：①R28 延遲區塊內**重複呼叫** `setMapRideActive(true)`／`selectLocationCameraMode("heading-up")`／`setTouchGuardEnabled(false)` → 二次全頁重繪 ②立即段鏡頭對準與 expo-location 首次定位回傳的 `animateCamera` **同幀互搶** ③沒有任何節點計時，無法量測
- R29 修正（全部在 `app/(tabs)/map.tsx`）：
  1. 立即段只做最輕量 State 更新；繁重初始化（背景狀態／背景定位 TaskManager＋WakeLock／位置與天氣預取／快照準備）維持在 `InteractionManager.runAfterInteractions`，並移除延遲區塊內的重複呼叫。
  2. `selectLocationCameraMode(nextMode, { deferRecenter: true })`：按下開始時**只切換模式、不下鏡頭命令**；新增 `RIDE_START_CAMERA_DELAY_MS = 500` 與 `scheduleRideStartCameraRecenter()`，500ms 後才 `recenterForLocationMode("heading-up")`。`rideStartCameraTimerRef` 於排程函式／`finalizeStopRide()`／卸載 Cleanup 共 3 處清除。
  3. 8 組效能探針：`StartRide_Permission`、`StartRide_Immediate`、`StartRide_Deferred_Total`、`_Sync`、`_Location`、`_Weather`、`_BackgroundState`、`_BackgroundTracking`（每輪騎乘各一次，logcat 可直接讀出 > 100ms 的節點）。
- R29 驗證數字：`tsc --noEmit` 僅既有 4 錯誤（`.tmp\tsc-1.0.118.log`）；改動檔 `eslint` `ESLINT_EXIT=0`（`.tmp\r29-lint-final2.log`）；目標測試 `map-heading-stability-ui`＋`ride-runtime-performance`＋`map-camera-throttle`＝**32 passed**（`.tmp\r29-targeted-final2.log`）；全專案 **4 failed／146 passed (150)、4 failed／624 passed (628)**＝既有 4 檔、**0 回歸**（`.tmp\vitest-1.0.118-full4.log`）；`expo export --platform web` → `Exported: dist`（1751 modules）。
- R29 測試同步：`tests/ride-runtime-performance.test.ts`（22 tests，含 3 個新 R29 守衛）；`tests/map-heading-stability-ui.test.ts` 第 3 個測試改為斷言 **R29 新契約**（`selectLocationCameraMode("heading-up", { deferRecenter: true });`、`if (!options?.deferRecenter) recenterForLocationMode(nextMode);`、`locationCameraModeRef.current = nextMode;`、`setLocationCameraMode(nextMode);`）——原本斷言立即段的舊字面（`locationCameraModeRef.current = "heading-up";`／`setLocationCameraMode("heading-up");`）在重構後已不存在 → 曾誤報 1 failed，已修正並全綠。
- 待使用者實機驗收（R29）：安裝 1.0.118 → 按「開始騎乘」：①按鈕立即回應 ②鏡頭不與定位互搶（不抖動）③logcat 可見 `StartRide_*` 節點耗時 ④背景定位／騎乘記錄照常 ⑤結束騎乘正常。
- 若仍卡（下一輪候選）：崩潰恢復快照增量化（`JSON.stringify` 整條軌跡 O(點數)，目前靠 `resolveRecoverySnapshotFlushDelayMs` 3s 起／每 750 點 +3s／上限 15s 節流＋備份 key 每 60s）；8,492 行的 `map.tsx` 每個 GPS 取樣仍整體重繪一次（破口清單見 `cline_docs/systemPatterns.md`）。

---
# 當前上下文（activeContext.md）

- 更新時間：2026-10-03（R28） → 修正「按下 Start 後 App 卡頓」：使用隔離排查法與非同步優化解決開始騎乘按鈕卡頓問題
- 當前子任務：**R28 靜態驗證完成：tsc/eslint/build 全綠（既有 4 tsc 錯誤、4 測試失敗基線不變），待使用者建置 APK 實機驗收**
- 修改內容：
  1. `app/(tabs)/map.tsx`：引入 `InteractionManager`，將 `startRideInternal` 中繁重的初始化工作包裝在 `InteractionManager.runAfterInteractions(async () => { ... })` 中延遲執行
  2. 立即執行：權限檢查、`dispatch({ type: "START" })`、`setMapRideActive(true)`、`selectLocationCameraMode("heading-up")`、`setTouchGuardEnabled(false)` - 讓 UI 先有回饋
  3. 延遲執行：autoLap 初始化、supply 追蹤器重置、動畫重置、R16 位置/天氣預取、背景狀態初始化、背景定位啟動、天氣計時器
- R27 全部完成（tsc/eslint/vitest 全綠，既有 4 失敗基線不變；APK `bike_assistant-1.0.117-10117-arm-release.apk` 已複製到 `C:\Users\YEE\Desktop\工作表`，SHA256 前16碼 `40bfd7d4cab58ba3`），待使用者實機驗收
- R26（＋R25）已合併建置交付 1.0.117／10117，等使用者實機驗收

---
# 當前上下文（activeContext.md）

- 更新時間：2026-10-02（**R26** → 智慧補給門檻納入**騎乘強度（上坡／下坡、速度）**，採**回顧式**：只用「剛結束那一輪」的時間加權平均坡度／速度／強度係數，在按下確認後重算**下一輪**門檻）
- 當前子任務：**R26（＋R25）已合併建置交付 1.0.117／10117，等使用者實機驗收**——`BUILD SUCCESSFUL in 6m 12s`／`GRADLE_EXIT=0`、`PROMOTE OK`、`verify-apk-abi` 通過、V2 憑證同 1.0.107～1.0.116；桌面 `工作表\bike_assistant-1.0.117-10117-arm-release.apk` **`COPY OK`**
- 交付物（1.0.117）：**`android\app\build\outputs\apk\release\app-release.apk`**（54,236,108 bytes、sha256 前 16 碼 `40bfd7d4cab58ba3`、arm64-v8a＋armeabi-v7a、mtime 2026-10-03T03:03:48Z）；備份 `.tmp\app-release-1.0.117-arm.apk`；建置腳本 `.tmp\build-apk-1.0.117-relocated.cmd`（log `.tmp\build-1.0.117.log`、驗證腳本 `.tmp\apk-verify-1.0.117.cmd`）
- 待驗收（R26，實機）：①連續爬坡 ≥5 分鐘後按「已補水」→ 下一輪水分門檻應變**大**；接著長下坡滑行後再按 → 應變**小** ②上坡途中**不要**按確認，儀表分母（本輪門檻）必須完全不動 ③騎乘 3 分鐘內按確認，門檻應與未加強度修正前一致（樣本 < 180 秒不修正）
- **R26 硬性不變式（使用者明示）**：本輪門檻一旦算完就**不可變動**，只有按下「已補給／已補水」後**下一輪**才重新計算。因此強度樣本只在 GPS 取樣累加（O(1)、不 setState、不寫背景），門檻只在輪邊界被重算。
- R26 新增／修改：`lib/supply-round-effort.ts`（新，純函式累加器＋摘要＋負荷）、`lib/smart-supply-plan.ts`（`SupplyPlanInput.roundEffort?`；能量門檻 `− effortLoad×34 + reliefLoad×24`；水分單次量 `+ effortLoad×0.12 − reliefLoad×0.08`）、`app/(tabs)/map.tsx`（`roundEffortRef`／`lastSupplyPlanInputRef`／`buildNextRoundSupplyPlan`／兩個確認處理器與 `refreshSmartWaterRound` 帶入重顧摘要／騎乘開始與儲存後歸零／還原時以背景累加器補上）、`lib/background-location.ts`（`smartRoundEffortAccumulator` 累加＋三處歸零＋輪邊界同步）、`lib/background-supply-state-guard.ts`（合併清單納入累加器）
- R26 方向語意：`effortLoad`（爬坡＋高速風阻）→ 能量門檻**下修**（較快補能量）、水分單次量**上修**（與「補水量＝汗率 × 小口間隔」既有科學模型同向）；`reliefLoad`（下坡滑行）→ 反向。
- R26 門檻仍受既有科學區間箝制：能量 160–280 kcal、水分 100–250 mL；樣本不足 180 秒（`MIN_ROUND_EFFORT_SEC`）時**兩個負荷皆 0**，門檻與加入本功能前逐位元相同（零回歸）。
- R26 測試：新增 `tests/supply-round-effort.test.ts`（5）；`smart-supply-plan`（+1）、`background-supply-state-guard`（+1）、`supply-loss-readout`（+1）。驗證數字：`npm test` **4 failed／146 passed (150)、4 failed／621 passed (625)**＝既有 4 檔、0 回歸。
- 上一輪（R25）：**R25 靜態驗證完成，尚未建置 APK**——補給全面改為「本輪流失量門檻制」（`lib/supply-loss-round.ts`、`components/supply-loss-text.tsx`，完全移除倒數／時間到期）。
- 更前一輪（R24 → 補給儀表由**倒數**改為**實際流失量**讀值；門檻每輪由天氣＋個人檔案（身高／體重／年齡／FTP）**科學重算**，並以**門檻達標**觸發補給彈窗）
- R24 新增／修改：`lib/supply-loss-readout.ts`（新）、`lib/smart-supply-countdown.ts`（本輪門檻鎖定）、`components/supply-countdown-text.tsx`（`lossText`／`lossHintText`）、`app/(tabs)/map.tsx`（觸發改門檻＋儀表讀值＋進度條改流失比例）、13 個 `core-ui.*.json`（+5 鍵）、`tests/supply-loss-readout.test.ts`（新，9 tests）
- R24 讀值語意：能量列「已消耗 X / Y kcal」、水分列「已流失 X / Y mL」＋「距門檻約 mm:ss」；X 取自騎乘狀態（`state.calories`／`state.sweatSinceLastRefill`，皆由既有科學模型逐 GPS 樣本累加），Y 為**該輪鎖定的門檻**（建立／重啟當下由 `createSupplyPlan` 依即時天氣＋個人負載推導，區間：能量 160–280 kcal、水 100–250 mL）
- R24 觸發語意：`流失量 ≥ 本輪門檻` **或** 舊倒數到期（取先到）→ 因此啃得比模型快時會提前彈窗；按「已補給／已補水」後歸零並重算下一輪門檻。背景還原（`seedSmartSupplyCountdownFromBackground`）沒有鎖定門檻時，改以當時最新計畫重算，不會無門檻亂彈
- R24 驗證數字：`tsc --noEmit` 僅既有 4 錯誤；改動檔 `eslint` 0 輸出；`npm test` **4 failed／146 passed (150)、4 failed／621 passed (625)**＝既有 4 檔、0 回歸；`expo export --platform web` → `Exported: dist`
- R24 刻意未動：倒數時長推導、背景通知排程／還原、確認後抑制窗口、`supply-modal.tsx` 文案與 TTS（避免動到已驗收的通知契約）
- 前一輪（R23）：**1.0.116／10116 已交付，等使用者實機驗收 1.0.116 APK**（安裝後按 Start → 導航長路線（>500 點）騎乘 10 分鐘 → 確認①不再「每幾秒卡一下」且不隨騎乘時間惡化②活躍軌跡（藍線）仍逐點成長③地圖跟隨／依行進方向旋轉正常④補給倒數文字與進度條正常⑤統計與活動記錄完整）。
- 交付物：**`android\app\build\outputs\apk\release\app-release.apk`**（54,232,844 bytes、sha256 前 16 碼 `77a742eecd93e78e`、arm64-v8a＋armeabi-v7a、V2 簽章同 1.0.107～1.0.115 上架金鑰 → 可直接覆蓋安裝）；備份 `.tmp\app-release-1.0.116-arm.apk`；**桌面副本 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.116-10116-arm-release.apk`**（§6.5，`COPY OK`）。
- 本輪結論（R23）：**「按下開始→卡頓且越騎越卡」的決定性機制在 WebView 端**——`components/leaflet-map.tsx` 的活躍軌跡每次取樣都對同一條 `L.polyline` 呼叫 `addLatLng()`，而 Leaflet 會對**整條** polyline 重新投影並重建 SVG path（O(總點數)），成本隨騎乘時間成長 → 完全對應「只有騎乘中才會、且越騎越卡」。
- 修正：活躍軌跡改為**固定 200 點分塊**（`TRAIL_CHUNK_SIZE`／`makeTrailLayer`／`appendLiveTrailSegments` 只把新點塞進最後一個未滿塊，滿塊才開新 polyline），單次追加成本上界固定；RN 端 3 處純顯示更新（`setIsOffRoute`＋`setCurrentPos`、`setLiveTrail`、`setCurrentGrade`）改包 `startTransition`。
- 已排除（唯讀讀碼查證）：GPS 回呼（`map.tsx:3212–4096`）內**沒有任何 `await`／每取樣 I/O**；唯一 `void`（:3288）受 `shouldResumeFromIdleMonitor` 保護；補給倒數 `syncSmartSupplyCountdown`（:980）只在物件身分改變才 `setState`、只在 8 欄位快照變更才寫背景／排通知 → **使用者提供的「補給彈窗 AppState 修復後才開始卡」線索無法在每取樣路徑上重現**（該路徑已是 O(1) 且零 I/O）。
- ⚠️ 未解阻礙（P0 量測）：`app/(tabs)/map.web.tsx` 只有 47 行佔位實作，`expo export --platform web` 不會走到 `map.tsx` 熱路徑 → 無法建立 web 修前／修後對照；**不假造數據**，本輪證據＝原始碼守衛測試＋Metro 模組數＋實機驗收。
- 建置走 relocate（`android\app\build-apk\...`）時，**一律先 `node .tmp/promote-apk-1.0.116.cjs 1.0.116`**（要看到 `PROMOTE OK`）再驗證與複製，否則會驗到原位殘留的舊版 APK。
- ⚠️ 已知陷阱：Gradle 建置中若用同一個終端再下其他指令，可能把建置終端關掉；本輪改用「`.tmp/launch-build-115.cmd`（`start /min` 完全脫離工具終端）＋唯讀診斷 `.tmp/build-status-115.cmd` 寫入 `.tmp/build-status-115.txt` 再用 `read_files`」追蹤進度。
- 同步風險仍在：`工作表` 與 `android/app/build/outputs/apk/release` 都曾被 Google Drive 同步程序動過（`.tmp.driveupload`）；本次交付前 `工作表` 內舊版 APK 已被清空、`build-apk/outputs/apk` 亦曾整批消失 → **交付前務必確認原位檔案存在且 sha256 與 `.tmp` 備份一致**。

## R20：使用者需求「按下開始後仍持續卡頓」（本輪）

- 使用者回報：安裝 R19（1.0.113）後**按下開始仍然很不穩定、很卡頓** → 重新唯讀讀碼定位，並排除 R19 的假設。
- 排除：`leaflet-rotate` 旋轉成本昂貴（`.tmp/leaflet-rotate-0.2.7.src.js` `setBearing`:868 只寫一個 CSS transform；rotate 事件唯一成本 `Renderer._update`:656 只重算 bounds）。
- 主因 1（WebView）：導航時 `passedPolyline` 每次取樣重送**整段**已通過路徑 → `passedLayer.setLatLngs()` 對數千點重新投影＋重建 SVG path。
  - 修正：`components/leaflet-map.tsx` 新增 `passedSyncRef`，改送 `appendPassedPolyline`（HTML 用 `passedLayer.addLatLng()` 追加）；清空／縮短時整段重送；`clearNavigationGraphics` 與 `ready` 時重設基準。
- 主因 2（RN/JS）：**每個取樣兩次整條 GPX 的 haversine 掃描**（`resolveNavigationCog` 與 `updateRouteProgress` 各自 `findNearestRoutePoint`）。
  - 修正：`lib/cog-navigation.ts` 新增 `findNearestRoutePoint(..., { hintIndex })` 視窗搜尋（±40 點），邊界／距離 >150m 自動退回完整掃描；`resolveNavigationCog` 轉傳 `hintIndex`；`map.tsx` 以 `nearestRouteIndexRef` 帶入兩個呼叫點。
- 次因：圖磚網格每次 move／rotate 重算 → 底圖改 `updateWhenIdle: true`、`updateInterval: 300`、`keepBuffer: 4`。
- 另修：`setBearing` 的 `setHeadingUpMode` 只在模式改變時送出（HTML 端 `headingUpMode` 原本只寫不讀）。
- 驗證：`tsc --noEmit` 僅既有 4 錯誤；改動 5 檔 eslint 無輸出；`npm test` → **4 failed / 143 passed (147)、4 failed / 594 passed (598)**（既有 4 失敗檔、0 回歸，本輪 +7 tests）；`BUILD SUCCESSFUL in 11m 30s`；`PROMOTE OK`；ABI／badging／apksigner 通過；§6.5 `COPY OK`。
- **仍未處理（若實機仍卡再說）**：8,450 行的 `map.tsx` 每個 GPS 取樣仍整體重繪一次（架構層，需把高頻讀數下沉到葉節點）；建議下一輪同時加入可開啟的效能 HUD 以量測 JS／WebView 影格。

## R19：使用者需求「按下開始後很不穩定、很卡頓」（前一輪）

- 使用者原話：**「APP按下開始前跟按下開始後整個順暢度明顯不一致，按下開始後APP很不穩定，很卡頓，請修正」**。
- 根因（唯讀讀碼，不是猜測）：按下 Start 後每個 GPS 取樣（`timeInterval 3000` + `distanceInterval 3`）都會成串發生五件事：
  1. `components/leaflet-map.tsx` `setCurrentPos` **remove + 重建**精度圈與定位標記，並自行啟動 0.5s `setView` 跟隨；
  2. `app/(tabs)/map.tsx` 同一次取樣又呼叫 `mapRef.current.animateCamera()`（0.6s 動畫）→ **兩個鏡頭動畫互相 cancel → 抖動**；
  3. 預設鏡頭模式 `heading-up` → 每個取樣 `map.setBearing()`（leaflet-rotate）→ 整張地圖（所有 pane／圖磚）重新旋轉（單價最高的操作）；
  4. 每個取樣重啟 2 個 `useNativeDriver: false` 進度條動畫（JS thread 每幀更新）；
  5. 崩潰恢復快照固定每 3 秒把**整段軌跡** `JSON.stringify` + AsyncStorage 寫入（成本隨騎乘長度線性成長）。
- 修正：
  - 新增純邏輯模組 **`lib/map-camera-throttle.ts`**（`shouldCommandCameraMove`：1.2s＋10m；`shouldCommandBearingChange`：≥8° 立即、否則 1.2s＋1°；`resolveBearingDeltaDeg` 最短角距）＋守衛測試 `tests/map-camera-throttle.test.ts`。
  - `map.tsx`：跟隨鏡頭與 COG 旋轉**只由節流器決定**（同一次取樣最多一個置中＋一個旋轉命令）；`handleMapRotateEnd` 以「回報角度 ≈ 剛套用角度（≤2°）」過濾程式旋轉殘影，避免騎乘中反覆停跟隨。
  - `map.tsx`：`calPct`／`waterPct` 變化 < 0.01 不重啟動畫，3 處 `setValue(0)` 同步重設目標 ref。
  - `lib/ride-recovery/ride-session-recovery.ts`：新增 `resolveRecoverySnapshotFlushDelayMs`（3s 起，每 750 點 +3s，上限 15s），`map.tsx` 改用它。
  - `components/leaflet-map.tsx`：標記／精度圈改 `setLatLng` 就地更新；**移除 WebView 自行跟隨**（`msg.follow`／`followUserRef`）；`animateCamera` 吃 RN 傳入的 duration 並加 `noMoveStart`。
- 驗證：改動檔 `eslint` EXIT 0；`tsc --noEmit` 僅既有 4 錯誤；全量測試 **4 failed / 143 passed (147)、4 failed / 587 passed (591)**（＝既有 4 失敗檔，0 回歸）；`expo export --platform web` → `Exported: dist`。
- 交付：`1.0.113／10113`（`app.config.ts` 三處＋`android/app/build.gradle` 兩處，本專案不跑 prebuild）；`BUILD SUCCESSFUL in 9m 21s`；`verify-apk-abi` 通過；§6.5 複製 `COPY OK`。

## 常規：APK 交付複製到桌面「工作表」（2026-10-02 新增，`.clinerules` §6.5）

- 使用者指示：**「以後建置出來的『APK 產物』，幫我複製一份到 `C:\Users\YEE\Desktop\工作表`」**。
- 執行方式（唯一核准）：`node scripts/copy-apk-to-worksheet.cjs` 或 `pnpm copy:apk-worksheet`（禁用 PowerShell `Copy-Item`）；檔名 `bike_assistant-<versionName>-<versionCode>-<abi>-release.apk`，輸出 `COPY OK`（bytes／sha256 一致）才算完成。
- 這是 §6.4「禁止在專案外新增檔案」的**唯一寫入例外**，且僅限 APK。
- 守衛測試：`tests/apk-worksheet-delivery.test.ts`（6 tests，含沙盒實跑，絕不觸及桌面）。

## R18：使用者需求「按下開始後，在背景執行中幫我持續繪製移動軌跡與紀錄」（本輪）

- 使用者原話：**「按下開始後，在背景執行中幫我持續繪製移動軌跡與紀錄」**（＝鎖屏／切到其他 App 時，軌跡與紀錄都不得中斷）。
- 先排除「不是設定問題」：以 `aapt2 dump xmltree` 檢查 1.0.111 APK，`expo.modules.location.services.LocationTaskService` 存在且 `foregroundServiceType=0x8`（location）、`TaskBroadcastReceiver` 存在；`app.config.ts` 的 `isAndroidBackgroundLocationEnabled`／`isAndroidForegroundServiceEnabled` 皆 true → 背景服務宣告正常。
- 三個真實缺口（唯讀讀碼定位）：
  1. **尾端遺失**：背景任務每 **5 秒**才合併寫入 `@bike_bg_track_points`，且回到前景後任務因 `executionInfo?.appState === "active"` 直接 return → 回前景「只讀一次」永遠拿不到最後一批未寫入的點。
  2. **背景移動被丟棄**：`TICK` 是 no-op（移動時間只由 `LOCATION_UPDATE` 的可信 GPS 時間差積分）；缺樣本看門狗（`map.tsx`）原本**沒有前景判斷**，若背景時前景回呼停止就會在背景 `dispatch PAUSE`，而回前景的合併點在 `status === "paused"` 下只會進 `route`、**不累計距離與移動時間**。
  3. **恢復快照不一致**：前景合併路徑原本沒有 `addTrackPoint(recoverySessionRef.current, …)`，可能用「缺背景段」的快照覆蓋背景任務寫入的完整會話。
- 修正：
  - 新增純邏輯模組 **`lib/background-trail-continuity.ts`**（`resolveBackgroundTrailMerge`／`hasMovingBackgroundActivity`／`shouldRunMissingSampleWatchdog`／`BACKGROUND_TRAIL_CATCH_UP_DELAYS_MS = [1_500, 6_000, 12_000]`）。
  - `map.tsx` 新增 **`drainBackgroundTrackPoints()`**（AppState 回復與尾端補抓共用）：品質檢核去重 → 若前景為 **automatic** 暫停且背景有可信移動（`intervalSec > 0`）先 `RESUME` → 併入 `liveTrail` 與 `LOCATION_UPDATE` → **同步 `addTrackPoint` + `queueRecoverySnapshot`**。
  - 回到前景後以 **1.5／6／12 秒**再補抓三次（`scheduleBackgroundTrailCatchUp`），結束騎乘與卸載時 `clearBackgroundTrailCatchUp()`。
  - 看門狗改呼叫 `shouldRunMissingSampleWatchdog({ isAppForeground: isAppForegroundRef.current, … })`：**App 不在前景時不以前景樣本自動暫停**（背景暫停判定交給背景任務 `advanceBackgroundAutoPause`）。
- 注意：`clearBackgroundTrailCatchUp` 與其 timer ref 必須宣告在 `finalizeStopRide` **之前**（deps 陣列在 render 期即被求值，否則 TDZ ReferenceError）。
- 交付：`1.0.112／10112`（`app.config.ts` 三處＋`android/app/build.gradle` 兩處，本專案不跑 prebuild）。
- 建置環境陷阱（本輪新解）：首次 `:app:packageRelease` 失敗 `Failed to clean up output files`（重跑 3 次無效），真因是**桌面 Google Drive（`GoogleDriveFS.exe`）持有 `android\app\build\outputs\apk\release\.tmp.driveupload`（空目錄）**；以 `.tmp/relocate-app-build.gradle`（init script）把 `:app` 的 `buildDir` 換到 `android/app/build-apk` 後 `BUILD SUCCESSFUL in 10m 31s`。`.tmp/build-apk-1.0.112-relocated.cmd` 為可重複執行的建置指令。

## R17：使用者回報「持續性卡頓、疑似補給／補水計時」

- 使用者原話重點：卡頓是**持續性**、不是按下 Start 的一次性延遲，且懷疑補給／補水計時。
- 根因：`map.tsx` 以 `setSmartSupplyCountdownNowMs(Date.now())` 每秒 setState。碼表 TICK（L2950-2975）本來就每秒讓地圖頁重繪；補給倒數等於**每秒第二次全頁重繪**（8000 行 JSX + Leaflet WebView）。
- 修正檔案：新增 `components/supply-countdown-text.tsx`；`app/(tabs)/map.tsx`（移除每秒 state／ticker、JSX 改用葉節點、到期檢查改計時器比 `Date.now()`、`syncSmartSupplyCountdown` 身分比對）；測試 `smart-supply-countdown-ui`、`ride-focus-experience`、`ride-runtime-performance`（+1 守衛）、`android-device-compatibility-plugin`（versionCode 10109→10110）。
- 全專案高頻計時器盤點結論（`.tmp/grep-timers.cjs`）：每秒來源只有兩個＝碼表 TICK 與補給倒數；GPS watcher 為 3 秒（`LOCATION_INTERVAL_SEC = 3`）、看門狗 1 秒只讀 ref、加速度計 2 Hz 只寫 ref。
- R19 已處理其中三項（2026-10-02）：進度條動畫改為目標值守衛；鏡頭命令（跟隨＋旋轉）改由 `lib/map-camera-throttle.ts` 節流、且 WebView 不再自行跟隨；崩潰恢復快照改為自適應節流。**仍未處理（若實機仍卡再評估）**：`passedPolyline` 導航時每次 `nearestIdx` 變更會重送整段路徑給 WebView；碼表 `TICK` 仍會 dispatch（reducer 回傳同一 state，React bail out，成本極低）；8,379 行地圖頁每個 GPS 取樣仍會整體重繪一次（架構層，需把高頻讀數下沉到葉節點）。

## R16 落地紀錄（2026-10-01，與 R17 併同交付 1.0.111）

- 使用者決策：**先把 R16「Start 非阻塞預取」做進去，再出 1.0.111 APK，一次驗收兩件事。**
- 磁碟複核（本輪開工前）：R16 從未落地——`startRideInternal()` 仍在 `dispatch({ type: "START" })` 前 await 位置（舊 L4129）與天氣（舊 L4133，上限 1.5 s）。
- 實作方式（兩階段，維持「首輪使用可信快取位置」語意）：
  1. 權限檢查後**先發出** `initialKnownLocationPromise = Location.getLastKnownPositionAsync({ maxAge: 2*60*1000, requiredAccuracy: 100 })` 但不等待，並記下 `rideStartSequence = rideStartSequenceRef.current`。
  2. 同步完成所有重設、`dispatch({ type: "START", hydrationThresholdMl })`、`setMapRideActive(true)`、`syncSmartSupplyCountdown(null)`（清上一趟倒數）等 → 畫面立即進入騎乘中。
  3. 之後才 `await initialKnownLocationPromise` → 每個等待點都檢查 `rideStartSequenceRef.current !== rideStartSequence` 就 `return`（騎乘已結束）；再以 `if (!smartSupplyCountdownRef.current)` 包住首輪計畫與倒數，避免覆蓋等待期間 GPS 用實測位置建立的倒數。
- `finalizeStopRide()` 於 `dispatch({ type: "STOP" })` 後 `rideStartSequenceRef.current += 1`。

## 1.0.111 交付（本輪產物，R16＋R17）

- 版號：`app.config.ts` 1.0.111／10111（含 `runtimeVersion`）＋ `android/app/build.gradle` versionCode 10111／versionName "1.0.111"（**不跑 prebuild，兩處都要改**）。
- APK：`android\app\build\outputs\apk\release\app-release.apk`（54,221,224 bytes、sha256 前 16 碼 `5ee9e926aaeb34de`）；備份 `.tmp\app-release-1.0.111-arm.apk`。
- 建置：`.tmp\build-apk-1.0.111.cmd`（`assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`＋4 個簽章環境變數）→ **BUILD SUCCESSFUL**。
- ⚠️ 環境陷阱（本輪新增）：`android\app\build\outputs\apk\release` 位於桌面同步範圍，同步程序會持有句柄 → Gradle 偶發 `Failed to clean up output files for task ':app:packageRelease'`（`rmdir` 該目錄會得到「檔案正由另一個程序使用」）。**對策：只重跑 `gradlew :app:packageRelease`（前面任務已 UP-TO-DATE，約 1 分鐘），成功後再跑一次 `assembleRelease` 確認 `BUILD SUCCESSFUL`；並用 `.tmp/copy-apk.cjs` 立刻備份 APK 到 `.tmp/`。**
- 交付前檢查工具：`.tmp/apk-verify-1.0.111.cmd`（備份＋hash、`scripts/verify-apk-abi.cjs`、`aapt2 dump badging`、`apksigner verify --print-certs`）、`.tmp/bundle-freshness.cjs`（證明 APK 內 JS bundle 比原始碼新）。

## 歷史根因（R11／R12 定案）

1. **R11**：`startBackgroundLocationTrackingWithDiagnostics` 只要拿不到「一律允許」就直接 return `background-permission-denied`，完全不啟動前景服務 → 使用者明明只給「使用時允許」也被報「背景騎乘未啟用」。另 expo-location 原生在 Activity 尚未回前景時會拋 `ForegroundServiceStartNotAllowedException`（expo#24760／#26783／#49424），舊版零重試、零自我修復，且失敗訊息只在 `__DEV__` 輸出。
2. **R12**：回前景的智慧補給恢復用「牆鐘經過秒數 vs 碼表起點」比較（`backgroundElapsedSec >= startedElapsedSec + durationSec`），只要中途有暫停就會提前判定到期；再加上背景 `smartXxxCountdownDueAtMs` 未被當成權威、間隔提醒背景用牆鐘而前景用碼表，造成「倒數還在跑就彈窗」。

## 修改檔案

- `lib/background-supply-recovery.ts`：新增 `resolveSmartSupplyDueAtMs`、`isSmartSupplyReminderDue`、`resolveSmartSupplyReminderRestore`（保留舊 `shouldRestoreBackgroundSuppleReminder`）。
- `lib/background-location.ts`：`BackgroundTrackingStartResult` 新增 `backgroundPermissionGranted`／`recoveredByRetry`；新增 `BACKGROUND_TRACKING_FAILURE_CODES`、`startLocationUpdatesWithRetry`、`ensureBackgroundLocationTracking`、`clearBackgroundSupplyIntervalPending`；`setBackgroundLocationTrackingMode` 背景權限非致命；時間型間隔全面改用 `state.movingTimeSec`。
- `app/(tabs)/map.tsx`：失敗提示附診斷碼且成功時不提示；回前景呼叫 `ensureBackgroundLocationTracking` 並改用權威到期判定 + 清除未到期殘留旗標；間隔提醒恢復加前景到期閘；新增 90 秒自我修復看門狗；GPS 精度與電量路徑加 ensure。
- `tests/`：新增 `supply-reminder-due-gate.test.ts`、`background-tracking-self-heal.test.ts`；更新 `background-tracking-start-diagnostics.test.ts`、`smart-supply-countdown-ui.test.ts`。
- `app.config.ts`：1.0.107／10107。

## 目前狀態

- tsc：4 個既有錯誤（不變）。全量測試：4 failed / 134 passed (138)，失敗集合與基準一致（0 回歸）。
- arm release APK 已建置、簽章驗證通過、已安裝於 3 台裝置。
- 待完成：x86_64 變體建置 → 模擬器啟動驗證（因三台裝置皆 x86_64／SDK 32，arm-only APK 無法執行）。

## 臨時變數與注意事項

- 一律 `--node-linker=hoisted`；清 node_modules 用 `cmd /c rmdir /s /q`。
- Gradle 一律 `--no-daemon`；`cmd set "CI=true"` 不可有尾隨空白。
- `expo prebuild --clean` 會刪除 `android/`（含 local.properties、release.keystore、注入的 signingConfigs）→ 已備份於 `.tmp/local.properties.bak`、`.tmp/release.keystore.bak`，每次都要還原並重跑 `scripts/android-release-signing.cjs`。
- 簽署腳本需要 4 個環境變數（PLAY_UPLOAD_KEYSTORE_PATH／_KEYSTORE_PASSWORD／_KEY_ALIAS／_KEY_PASSWORD，值皆 bikeassistant2024／release-key），且 **gradle 執行時也要有同一組環境變數**（`System.getenv` 於設定階段讀取）。
- 本機工具：JDK `C:/Program Files/Microsoft/jdk-17.0.20.101-hotspot`、SDK `C:/Users/YEE/AppData/Local/Android/Sdk`、build-tools 37.0.0（aapt2／apksigner）、platform-tools（adb）。
- 三台連線裝置（127.0.0.1:16384、127.0.0.1:7555、emulator-5554）皆為 **x86_64 / SDK 32** 模擬器，arm-only APK 會 install Success 但啟動即 FATAL（缺 libreactnative.so）。
- 測試檔勿用 inline `type` import（vitest/acorn 會拋 `Expected 'from', got 'typeOf'`）。
- `c:\Users\YEE\Desktop\BIKE` 是損毀的扁平副本，所有作業一律以 `c:\Users\YEE\Desktop\bike_assistant` 為準。

## 規範變更（2026-09-30）

- 本 repo 新增 `.clinerules`（原本完全不存在），重點為 §6：**嚴禁本機模擬器**、**嚴禁 PowerShell 操作檔案**。
- **與既有流程的衝突點（需注意）**：本檔下方「三台連線裝置皆為 x86_64 / SDK 32 模擬器」的舊驗證方式，**今後不得再使用**。後續 UI／權限／背景定位驗收，一律改為「建置 APK → 由使用者自行安裝到自己的手機」。
- Agent 端仍可執行（免模擬器）：`npx tsc --noEmit`、`npx eslint .`、`npx vitest run --pool=forks --maxWorkers=1 --minWorkers=1`、`npx expo export`，以及 Gradle `assembleRelease` 產出 APK；`adb install` 不得用於模擬器。
- 檔案異動一律用 `editor` 工具（含 `old_text`/`new_text` 局部替換），讀取用 `read_files`；`cmd` 指令僅限唯讀或建置類，且以 `cmd /c "..."` 包裝並用 `&&` 串接。
- **§6.4 專案資料夾邊界**：本資料夾（`C:\Users\YEE\Desktop\bike_assistant`）為唯一專案根目錄；**嚴禁在此外新增任何檔案**（桌面、`C:\`、`%TEMP%`、`BIKE`／`bike_assistant_src`／`BIKE_restored` 等副本）。新增檔案一律放 `cline_docs/`、`scripts/`、`.tmp/`、`tests/`。
- **待決（未執行）**：使用者要求整併 4 個資料夾並刪除多餘檔案；因涉及 `robocopy`／`move`／`rd` 等寫入指令與不可逆刪除，依 §6.3 尚待使用者同意，目前僅完成唯讀盤點。

## 資料夾整併（2026-09-30，使用者已核准方案 3）

- 使用者裁決：**回收證據檔 + 刪除全部三個多餘資料夾**（`bike_assistant_src`、`BIKE_restored`、`BIKE`）。
- 已完成：證據檔回收至 `bike_assistant\.tmp\legacy-snapshots\{BIKE_restored,BIKE}\`（479 + 478 檔，robocopy 失敗 0）。
- 進行中：刪除三個多餘資料夾。`bike_assistant_src`、`BIKE_restored` 已刪除成功（EXIT=0）；`BIKE` 內容已全部清空（0 檔／0 位元組），空目錄因是 VS Code 工作區＋目前工作目錄（CWD）而被鎖定（嘗試 1 直接 `rd`、嘗試 2 `.tmp\purge-bike.cmd` 脫離 CWD 後延遲刪除皆失敗）→ 依 §6.3 上報，不自行執行第 3 種（重新命名）以免工作區立即失效。
- **急件**：請把 VS Code 工作區切換到 `C:\Users\YEE\Desktop\bike_assistant`。目前工作區 `BIKE` 已被清空，該處的 `.clinerules`／`cline_docs` **已不存在**，未切換前 Cline 是「無規範」狀態；切換後即可刪除空的 `BIKE` 目錄完成整併。
- ⚠️ 刪除 `BIKE` 後，**VS Code 工作區必須切換到 `C:\Users\YEE\Desktop\bike_assistant`**，否則 Cline 會載入不到 `.clinerules`／`cline_docs`。
- 核心 repo 全程未覆寫任何既有檔案（僅新增 `.clinerules`、`cline_docs/*`、`.tmp/legacy-snapshots/*`）。


---

## R14 四項需求完成（2026-10-01）

- 當前子任務：**R14-1～R14-4 全部完成**（實機驗收待使用者）。依使用者指示，`cline_docs/plan.md` 已於結案時清空（完成記錄與證據改存於 `progress.md`「R14 修正完成」段）。
- R14-1（Android 16 不相容）：根因是 `expo-image-picker` 連結進來的 `android.permission.CAMERA` 使最終 APK 帶有 `uses-feature android.hardware.camera`（required=true）。以新 plugin `plugins/with-android-device-compatibility.cjs` 移除權限＋16 項硬體標 `required="false"`；實測 badging 已無 CAMERA／全部 `uses-feature-not-required`。
- R14-2（GPX 路徑不完全）：`lib/gpx-parser.ts` `parseGpx` 改為 `mergeGpxSegments`，不再只留最長 `<trkseg>`。
- R14-3（LINE／飛騎匯入）：分享 filter 放行 `*/*`；`GpxShareActivity.kt` 原生端先把 content:// 複製到 `cacheDir/gpx-inbox/` 再以 `file://` 轉派。修改 plugin 後務必執行 `node scripts/sync-gpx-share-activity.cjs` 同步原生檔（本專案不跑 prebuild）。
- R14-4（補給彈窗）：`suppressSupplyUntilNextRound`（確認後抑制到本輪新到期時間，含間隔提醒）＋`seedSmartSupplyCountdownFromBackground`（行程重建沿用背景 `dueAtMs`，不重開新一輪）。
- 版本：**1.0.109 / versionCode 10109**（`app.config.ts` 與 `android/app/build.gradle` 兩處都要改）。
- 最終產物：`android/app/build/outputs/apk/release/app-release.apk`（54.2 MB、16 KB 對齊、v2 簽章）。
- 建置指令（4 個簽章環境變數缺一不可，且值後不可有空白）：
  `cd /d C:\Users\YEE\Desktop\bike_assistant\android` → `set CI=true& set PLAY_UPLOAD_KEYSTORE_PATH=...\android\app\release.keystore& set PLAY_UPLOAD_KEYSTORE_PASSWORD=bikeassistant2024& set PLAY_UPLOAD_KEY_ALIAS=release-key& set PLAY_UPLOAD_KEY_PASSWORD=bikeassistant2024& gradlew.bat assembleRelease --no-daemon`
- 工具補充：`node scripts/find-in-file.mjs <檔案> <regex...>` 可穩定搜尋（PowerShell 會吃掉巢狀引號、`findstr` 遇中文會「寫入錯誤」；含 `(tabs)` 的路徑請先 `cd` 進目錄再用裸檔名）。

---

## R15 現況（2026-10-01）

- 當前子任務：**R15 三項修正已完成並通過靜態驗證**（規劃見 `cline_docs/plan.md` R15；完成紀錄見 `progress.md`）。
- 已完成：①觸控鎖無法解鎖（`lib/touch-guard.ts` + `map.tsx`：`resolveTouchGuardTouchCount`／`isSingleTouchLongPressEvent`，缺 `touches` 視為 1 觸點、接受原生 onLongPress 作為解鎖證明）②按 Start 後停在「暫停」（`lib/idle-auto-pause.ts` + `map.tsx` 起跑 GPS 寬限與設定化 `stillForSeconds`）③閃退根因＝**APK ABI 選錯**（x86_64-only APK 裝在 arm64／MuMu native bridge；`.tmp/crash-perf.log` 的 `couldn't find DSO to load: libreactnative.so`）。
- 新增工具：`scripts/verify-apk-abi.cjs` → `pnpm verify:apk-abi <apk> [--require-abi=arm64-v8a] [--quiet]`（純讀不寫檔）。**交付 APK 前必跑**。
- 版本：**1.0.110／10110**（`app.config.ts` 與 `android/app/build.gradle` 兩處；`tests/expo-go-runtime-compat.test.ts` 已同步）。
- 驗證：全量 `Test Files 4 failed ／ 140 passed (144)`、`Tests 4 failed ／ 558 passed (562)`（＝既有 4 檔，0 回歸）；`tsc --noEmit` 4 個既有錯誤；本次改動檔 `eslint` EXIT 0（ESLINT_CLEAN）；`expo export --platform web` → `Exported: dist`（1744 modules）。
- **交付物（已產出）**：`android\app\build\outputs\apk\release\app-release.apk`（1.0.110／10110、54,219,928 bytes、arm64-v8a + armeabi-v7a、V2 簽章 `CN=BikeAssistant`；備份 `.tmp\app-release-1.0.110-arm.apk`）。建置 `BUILD SUCCESSFUL in 11m 12s`；`verify:apk-abi --require-abi=arm64-v8a` 通過；badging 無 CAMERA 權限、16 項 `uses-feature-not-required`。
- **待使用者**：安裝該 APK 到手機驗收三項修正；若仍閃退，請以 `adb logcat -b crash -d` 取回手機端 FATAL（Agent 端不得啟動模擬器，§6.1）。
- 輸出過濾工具：`.tmp/vitest-summary.mjs`、`.tmp/tsc-summary.mjs`（把 `node node_modules/<tool>/...` 的輸出接進去即可，避免 ANSI 碼與超長輸出）。

