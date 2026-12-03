# 系統架構與專案樣式（bike_assistant）

## 效能治理流程（R122/R123 固化，.clinerules §7.7）

- **每輪收尾順序**：§7.1 驗證 → §7.2 建置 → §7.3 交付 → §7.4 plan 清空 → §7.5 記憶庫 → §7.6 優化＋技術債 → **§7.7 效能瓶頸盤點**。
- **§7.7 執行合約（12 點，R126 起含「免確認」第三次明示）**：只讀審計優先（不改程式碼、先找 P0、不過早優化）→ 十項量測指標（冷啟動／首屏／FPS／卡頓率／ANR／記憶體峰值／背景 CPU／耗電／網路請求數／包大小；不能量測先加最小埋點或基準測試）→ 八大類逐一盤點 → 九項重點檢查（主執行緒阻塞／背景輪詢／喚醒鎖／定位感測器／圖片快取／列表虛擬化／啟動初始化／記憶體泄漏／網路快取與重試）→ 六種專項場景（低端機／省電模式／弱網／冷啟動／首頁滑動／前後台切換）→ 影響×成本×風險排序（P0 優先）→ 最小改動修復（不一次重構、不引入新依賴、功能與 UI 一致）→ 每項七要素（問題證據／修改摘要／影響範圍／風險／預期收益／測試方式／回滾方式）→ **免確認直接修復並每步驗證 → 修復後直接建置交付（版號 bump＋三變體六任務＋APK/zip/AAB 交付＋凍結複核，同樣免確認；使用者明示 2026-11-25 第三次）** → 交付優化前後對比 → 每次都檢查（無新增也要回報）。
- **要素版本演進**：五要素（R122）→ 七要素（R123）。


## R120 契約（1.0.198）——爬坡／下坡方向對稱狀態機＋結算分段複盤

- **爬坡與下坡共用同一條方向狀態機（`lib/climb-pro.ts`）**：`gradeThresholds(direction)` 依方向取門檻（`ascent`：開啟 `CLIMB_MIN_GRADE_PCT = 3`／結束 `CLIMB_END_GRADE_PCT = 1`；`descent`：開啟 `CLIMB_DESCENT_MIN_GRADE_PCT = -3`／結束 `CLIMB_DESCENT_END_GRADE_PCT = -1`）；`buildDirectionalSegment` 依方向決定 `ascentM`（ascent）或 `descentM`（descent，取下降量正值）與平均坡度條件（ascent：`>= CLIMB_MIN_AVERAGE_GRADE_PCT`；descent：`<= -CLIMB_MIN_AVERAGE_GRADE_PCT`）；`detectDirectionalSegments<T>` 共用「開啟 → 結束門檻需持續 `CLIMB_END_HOLD_M = 150` m」狀態機。公開 API：`detectClimbs(profile, minScore?)`／`detectDescents(profile, minScore?)`（預設 minScore 皆為 `CLIMB_SENSITIVITY_THRESHOLDS.medium`）。**新增第三個方向（如側風）時必須沿用此結構，不得複製狀態機。**
- **下坡分數與爬坡同尺度**：`score = 長度(m) × |平均坡度(%)|`（下坡的 `averageGradePct` 為負值，取絕對值計分）；分級沿用 `CLIMB_CATEGORY_SCORES`（Cat4 8000～HC 64000）。因此下坡段與爬坡段可直接比較難度。
- **結算分段複盤鏈（R120 新增，與分段成就同契約）**：`saveRecord` → `buildClimbProfileFromRoute(state.route)` → `detectClimbs(profile, CLIMB_SENSITIVITY_THRESHOLDS.all)`／`detectDescents(...)` → 寫入 `RideRecord.climbs`／`descents`。**沒有符合門檻的段落時維持 `undefined`**（不寫空陣列）；純同步計算、無 I/O，任何意外只 `reportRecoverableIssue`，不得讓「儲存騎乘」整體失敗（守衛：`tests/climb-pro.test.ts`）。
- **`buildClimbProfileFromRoute` 的軌跡→剖面規則**：`ClimbRoutePoint`（`latitude`／`longitude`／`altitude: number | null`）；距離以 Haversine 逐點累加（非有限座標回 0；`clampHaversineTerm` 夾制避免 `Math.sqrt(1-a)` 的 NaN，R41 契約）；海拔缺值沿用前一點（`buildClimbProfile` 既有行為）；**`segmentStart` 不中斷累計**——結算複盤看的是整趟海拔輪廓，背景中斷的縫隙由 `CLIMB_GRADE_WINDOW_M = 100` 的坡度窗平滑吸收。距離非遞增的點（重複座標）由 `buildClimbProfile` 略過。
- **結算複盤用 all 靈敏度（1500）而非設定值的 medium（3500）**：歷史複盤要能看到每一段符合 Garmin 三條件的坡；即時橫幅仍依使用者設定（`settings.climbProSensitivity`）。兩者語意不同，不可混用。
- **`RideRecord.climbs`／`descents` 必須在 `ride-record-normalizer` 正規化保留**（`Array.isArray(source.climbs) ? source.climbs : undefined`）；舊紀錄無此欄位時回 `undefined`，不得回填空陣列（會讓所有舊紀錄在詳情頁多出空表格）。
- **詳情頁複盤表格**：`app/ride-detail.tsx` 在坡度分布區塊後渲染，條件為 `record.climbs?.length || record.descents?.length`；欄位＝長度 km／爬升（或下降）m／平均坡度 %／分級；i18n 鍵在基礎語系檔（`zh-TW.json`／`en-US.json`）的 `detail` 區塊（R109 教訓：`detail.*` 不在 13 個 core-ui 檔）。

## R119 契約（1.0.197）——即時坡度抗跳點＋ClimbPro 對標 Garmin

- **即時坡度估計鏈（`lib/live-grade.ts`）**：`map.tsx`（前景）與 `background-location.ts`（背景）共用同一條鏈——50 m 距離滾動窗 → **MAD 海拔離群剔除** → 最小平方迴歸 → ±30% 夾制；視窗 <30 m 不輸出（呼叫端保留上一個值，不得歸零）；20 秒無新樣本重設視窗。**MAD 三常數必須一起調**：`LIVE_GRADE_OUTLIER_MIN_SAMPLES = 5`（少於此值不剔除，3–4 個樣本無法可靠區分中位數與離群）、`LIVE_GRADE_OUTLIER_MAD_FACTOR = 3`（穩健統計常用值）、`LIVE_GRADE_OUTLIER_MIN_M = 2`（**絕對下限不可省**：平坦時 MAD≈0，沒有下限會把整窗微小抖動剔光）。
- **坡度顯示精度契約（R80＋R119）**：儀表板坡度 2 位小數；上游 `map.tsx` 以 `Math.round(grade * 100) / 100` 保留精度，`lib/live-grade.ts` 不做預捨入（顯示端加小數前確認上游沒捨入）。
- **ClimbPro 分數尺度（R119 起對標 Garmin）**：`score = 長度(m) × 平均坡度(%)`；`CLIMB_SENSITIVITY_THRESHOLDS` = all 1500／medium 3500（預設）／high 8000；`CLIMB_CATEGORY_SCORES` = Cat4 8000／Cat3 16000／Cat2 32000／Cat1 48000／HC 64000。**Garmin 三條件**：長度 ≥500 m（`CLIMB_MIN_LENGTH_M`）、平均坡度 ≥3%（`CLIMB_MIN_AVERAGE_GRADE_PCT`）、分數超過靈敏度門檻；本專案另加爬升 ≥30 m（`CLIMB_MIN_ASCENT_M`）。
- **⚠️ 尺度一致性鐵則（R108＋R119 兩次實戰）**：`CLIMB_SENSITIVITY_THRESHOLDS` 與 `CLIMB_CATEGORY_SCORES` 必須同尺度。R108 曾因 1500/3500/8000 搭配 km×% 尺度（差 100 倍）使爬坡偵測全失效；R119 統一改為 Garmin 的 m×% 尺度後門檻為 1500/3500/8000、分級為 8000~64000。**改任何一個就必須同步另一個與所有測試斷言。**
- **爬坡 UI 消費者一律透過 `CLIMB_SENSITIVITY_THRESHOLDS` 取值**（`climb-pro-banner`／`climb-pro-modal`／`climb-pro-preview`／`ride-insight-panel`），不在元件內硬編分數門檻；取樣節奏常數（`CLIMB_PROFILE_SAMPLE_M = 20`／`CLIMB_DETECT_INTERVAL_M = 200`／`CLIMB_PROFILE_MAX_POINTS = 3000`）集中於 `components/ride-insight-panel.tsx` 並共用。
- **ClimbPro 自動彈出**：`shouldAutoShowClimbModal`（距起點 ≤`CLIMB_MODAL_TRIGGER_M = 400` m）＋同一座山只彈一次（以起點距離識別）；越過起點自動關閉，橫幅接手即時資訊。

## R117 契約（1.0.195）——本機持久化配額是一等公民

- **AsyncStorage 的 Android SQLite 資料庫預設上限只有 6MB**（`node_modules/@react-native-async-storage/async-storage/android/config.gradle` 的 `getDatabaseSize()`），可由 rootProject 屬性 `AsyncStorage_db_size_in_MB` 覆寫（本專案設為 **100**，宣告於 `android/gradle.properties`）。驗證方式：讀 `node_modules/@react-native-async-storage/async-storage/android/build/generated/source/buildConfig/**/BuildConfig.java` 的 `AsyncStorage_db_size`。
- **任何「本機持久化」寫入失敗都必須讓使用者可感知**：`reportRecoverableIssue` 在 release 是 no-op，因此只靠它會形成「沉默失敗」——使用者看到的是「紀錄消失」而非錯誤。騎乘紀錄（`saveRecord`）因此具備兩段式韌性：先重試，重試前 `clearRideSessionSnapshotKeys()` 釋放兩個最大的可捨棄鍵。
- **崩潰恢復快照的備份鍵必須緊湊**：`buildCompactBackupSession`（等距抽稀至 `RECOVERY_BACKUP_MAX_TRACK_POINTS = 2000`、保留首尾、統計不變）。備份只服務「主鍵損毀」的救援，不應為此每次序列化兩份完整軌跡。
- **降雨自動上鎖是保護機制，不是偏好**：`shouldAutoLockTouchGuardForRain` 只要求 `isRideActive && !currentlyLocked && isRainy`，不讀取 `settings.touchGuardEnabled`。同一場雨只鎖一次（`rainAutoLockAppliedRef`），解鎖一律由使用者長按完成。
- **背景持續記錄的電池最佳化引導**：`lib/background-recording-guard.ts` 的 `shouldPromptBatteryOptimization`（僅 Android、每個 App 版本一次）；開始騎乘時由 `map.tsx` 經 `batteryOptimizationPromptRef`（render 鏡像，因 `startRideInternal` 的依賴陣列不含該 callback）呼叫，並以 `IntentLauncher.ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS` 開啟系統設定。
- **外部 GPX 匯入有雙保險**：R115 的 `app/+native-intent.ts` 攔截（router 層）＋R117 的 `ExternalGpxReceiver` 在匯入前 `router.replace(EXTERNAL_GPX_FALLBACK_PATH)`（業務層）。任一路徑失效都不會讓使用者看到 `+not-found`。

## R116 契約（1.0.195）——下一個路口轉彎指示器

- **轉彎偵測完全重用 `lib/cog-navigation.ts` 的 `findNextRouteTurn`**（R87 起，已用於岔路語音與調暗喚醒放大）；`lib/turn-indicator.ts` 只負責「RouteTurn → 顯示狀態」與距離格式化（`formatTurnDistance`：<1km 用公尺、否則 0.1km）。
- **`components/turn-indicator-banner.tsx` 是 `React.memo` 純呈現葉節點**：無 state、無 `setInterval`、`pointerEvents="none"`；轉彎資料由主畫面以 props 傳入。**zIndex 必須高於精簡導航覆蓋層（9999）**——精簡模式也要看得到（現為 10001）。
- **主畫面以 ref 去重**：方向變化或距離變化 ≥5m 才 `setTurnIndicator`；精簡模式時 `topOffset = insets.top + 170`（避開覆蓋層的剩餘距離區塊），否則 `insets.top + 8`。課表浮動卡片改為動態讓位 `insets.top + 8 + (turnIndicator ? 56 : 0)`。

## R115 契約（1.0.193）——外部 GPX 系統意圖的 router 攔截

- **`app/+native-intent.ts` 是 expo-router 處理系統傳入 URL 的官方擴充點**（特殊檔案，不會被當路由——見 `node_modules/expo-router/build/getRoutesCore.js` 忽略清單）。它匯出的 `redirectSystemPath({ path, initial })` 回傳值會**取代** router 要導航的 URL；回傳 falsy 則完全不導航。冷啟動（`initial: true`，`getLinkingConfig.js` 的 `getInitialURL`）與 App 已在前景時的 url 事件（`initial: false`，`link/linking.js` 的 `subscribe`）都會經過。
- **外部 GPX URI（`content://`、`file://`）一律改寫為根路徑 `/`**（純邏輯在 `lib/external-gpx-route-redirect.ts` 的 `redirectSystemPath`）：這些 URI 是「開啟方式」傳入的 GPX，永遠不是 App 路由，不攔截就會閃一下 `+not-found`（「找不到網頁」）。App 自身 scheme（`manus20260617://`）與 https 連結**必須原樣返回**，避免影響未來的深層連結。
- **攔截不影響匯入流程**：`app/_layout.tsx` 的 `ExternalGpxReceiver` 直接訂閱 RN `Linking`（`getInitialURL()`＋`url` 事件），取得的是**未改寫的原始 URI**；匯入成功後仍由它 `router.replace("/navigate")`。兩條路徑並行，互不依賴。
- **守衛**：`tests/external-gpx-route-redirect.test.ts`（純函式四面向＋`app/+native-intent.ts` 重新匯出守衛＋根佈局 receiver 接線守衛）。
- **不可依賴 `useLinking` 的 `filter` 選項**：`useLinking.native.js` 雖有 `filter`，但 expo-router 未對外開放——唯一入口是 `+native-intent`。
## §7.6 完成後優化＋技術債處理契約（使用者明示 2026-10-29）

- **每輪交付完成後必須自動執行一次優化＋技術債處理**（`.clinerules` §7.6），不需使用者提醒。
- **磁碟**：`node scripts/cleanup-build-artifacts.cjs --keep=<當輪 log/cmd/驗證腳本>`（`pnpm cleanup`）——清理 `android/app/build/intermediates`（Gradle 快取）＋ `.tmp` 白名單制；**前提：當輪產物已交付（COPY OK）**；`outputs` 不清。
- **程式碼**：ESLint 0/0、死碼判定用 `search_codebase`（嚴禁 findstr）、新常數與既有尺度一致。
- **技術債分級處置**：型別債（隱式 any 清零）／死碼債（App＋測試皆無引用才可刪；刻意保留者以守衛測試固化）／結構債（低耦合可抽離、高耦合記錄待辦）／依賴債（未使用依賴移除）；低風險當輪修復、高風險記錄待辦；每輪報告列出「技術債清單現況」。
- **效能契約**：新 UI 為 memo 葉節點、無自帶 setInterval、高頻讀數只在葉節點訂閱。
- **範圍紀律**：優化與技術債處理不得引入行為變更；結構性重構記錄為待辦，不在收尾輪強行執行。
- **回報**：當輪報告列出優化項目＋量化結果＋技術債清單現況；無項目時明確記錄「本輪無優化／技術債項目」。

## R108 契約（1.0.186）——推力比（功率體重比 W/kg）

- **推力比計算一律走 `lib/power-to-weight.ts` 純函式**：`calculatePowerToWeightWkg`（體重夾 20–250 kg、功率 0–3000 W，無效回 `null`）、`resolveFtpWkg`、`formatPowerToWeightWkg`（`null` → `--`）。UI 不得自行寫 `power / weight` 除法（守衛：`tests/power-to-weight.test.ts`）。
- **能力等級量表（Garmin 式，FTP W/kg）**：未訓練 <2／初學 2–3／中階 3–4／進階 4–5／精英 5–6／職業級 ≥6；i18n 鍵 `settingsDetail.levelUntrained`～`levelPro`（13 語系）＋`settingsDetail.ftpWkg` 模板。
- **儀表板欄位契約**：新增 `NormalFieldKey`（`navigation-dashboard-defaults.ts`）必須同步五處——型別聯集、`DEFAULT_NAVIGATION_FIELD_ORDER`、`NormalModeFields`／`SimplifiedModeFields`（settings-context）、`DashMetric` 的 switch case（ride-dashboard-panel）、設定頁 `FIELD_LABELS`＋`SIMP_FIELD_LABELS`＋`simplified-nav-overlay` 的 `DEFAULT_FIELDS`。**漏任何一處都會是空白格或 tsc 錯誤**（前 session 即漏了 switch case 與 FIELD_LABELS）。
- **`@/lib/ride-context` 的 `useRideLiveReadings()` 欄位名是 `currentPower`／`currentSpeed`／`currentAltitude`**；`@/components/ride-live-readings` 的同名 hook 才是 `power`／`speed`／`altitude`——兩者不可混用。
- **物件字面量賦值給含聯集型別欄位的介面時必須加上下文型別註記**（`const next: AppSettings = {...}`），否則字面量型別被拓寬為 `string` 導致 TS2345。
- **新常數必須與既有尺度一致**：`CLIMB_SENSITIVITY_THRESHOLDS`（all=1500／medium=3500／high=8000）與 `CLIMB_CATEGORY_SCORES`（Cat4=8000～HC=64000）同為「長度 m × 平均坡度 %」尺度（R119 起直接對標 Garmin ClimbPro 官方公式；R108 時期的 1500/3500/8000 搭配 km×% 尺度差 100 倍曾使爬坡偵測全失效）。Garmin 三條件：長度 ≥500 m（`CLIMB_MIN_LENGTH_M`）、平均坡度 ≥3%（`CLIMB_MIN_AVERAGE_GRADE_PCT`）、分數超過靈敏度門檻；本專案另加爬升 ≥30 m（`CLIMB_MIN_ASCENT_M`）防護。
- **`gradle.properties` heap 已提高至 4096m**（AAB bundletool 打包在 2048m 會 OOM）；六任務一次建置若中斷，free／subscription APK 可能殘留舊版——交付前必須以 badging 驗證三變體版號。

## R95 契約（1.0.178）——前景自動暫停／背景連續記錄混合模式

- **前景自動暫停僅在 App 位於前台時生效**：`map.tsx` 的 GPS 低速暫停／速度恢復一律以 `isAppForegroundRef.current &&` 閘門；缺樣本看門狗經 `shouldRunMissingSampleWatchdog`（內建前景閘門）。App 在背景時前景 GPS 樣本不得觸發暫停／恢復——R92 的背景中斷根因就是背景稀疏樣本誤觸自動暫停。守衛：`tests/r95-foreground-auto-pause-hybrid.test.ts`、`tests/ride-focus-experience.test.ts`、`tests/idle-auto-pause.test.ts`。
- **背景任務永遠不自動暫停**：`background-location.ts` 維持 R92——`statisticsIntervalSec = rawStatisticsIntervalSec`（時間永遠累積）、不得呼叫 `advanceBackgroundAutoPause`；`hasReliableMovement` 漂移閘門保留。守衛：`tests/background-auto-pause.test.ts`。
- **背景→前景接軌**：`drainBackgroundTrackPoints` 的「前景為 automatic 暫停且背景有可信移動 → 先 RESUME 再套用批次」必須保留（手動暫停不得被自動恢復）。守衛：`tests/background-trail-continuity.test.ts`。
- **自動恢復的同一個樣本必須進入統計**：統計閘門為 `currentState.status !== "active" && !resumedFromAutomaticPause`。守衛：`tests/moving-time-gps-integrity.test.ts`、`tests/navigation-ride-lifecycle-isolation.test.ts`。
- **idle_monitor 省電低頻取樣不還原**：`map.tsx` 不得引用 `IDLE_MONITOR_*` 常數與 `idleAutoPauseSeconds`；`idleAutoPauseEnabled` 是前景自動暫停總開關（`settings-context` interface＋預設值＋設定頁 ToggleRow）。
- **還原舊程式碼的方法**：git 歷史只到 R69（2de2344）——R70 之後的輪次都在工作樹；還原被移除的區塊時先 `git show 2de2344:<file>` 確認該區塊在 R69 的形狀（R70～R91 的重構可能已改名周邊接線，需逐塊比對）。

## R94 契約（1.0.177）——功率計算的環境因素

- **空氣密度必須帶實際氣壓**：`calcAirDensity(tempC, humidityPct, pressurePa)` 第三參數為 Open-Meteo `surface_pressure`（hPa×100）；前景（`map.tsx` 的 `updateWeather`／`resolveInitialWeather`）、背景任務（`background-location.ts` 的 `environment.pressurePa`）、導航頁（`navigate.tsx`）都必須傳入；不傳參數時回退 101325（向後相容）。守衛：`tests/power-environment-hardening.test.ts`、`tests/air-density-consistency.test.ts`。
- **體感溫度只影響功率指導，不改虛擬功率物理模型**：熱應力經 `resolveHeatStressPowerFactor`（≤30°C → 1；30–40°C 線性 → 0.9）下修 `resolvePowerGuide` 的配速基準與體力上限；`gradeDemandW`（維持速度的物理需求）不乘熱係數；`ride-insight-panel` 必須把 `apparentTemperatureC` 傳入。虛擬功率（`calculatePower`）的空氣密度用**實際溫度＋濕度＋氣壓**（物理正確），不得改用體感溫度。
- **順逆風／坡度接線不得回歸**：每個 GPS 樣本經 `getHeadwindMs(heading, windDir, windSpeed)` 與平滑坡度帶入 `calculatePower`（前景與背景任務兩條路徑都要）。

## R93 契約（1.0.176）——風向顯示只有順風／逆風二分類

- **風向顯示不得出現方位與側風**：`lib/weather-service.ts` 不得再定義 `getCompassLabel`／`COMPASS_LABELS`／`windIntensityI18nKey`；`getRelativeWindInfo` 的 label 只有「逆風 X km/h」（`headwindKmh >= 0`，icon `arrow.up`）與「順風 X km/h」（`< 0`，icon `arrow.down`）兩種；`getAbsoluteWindLabel` 簽名為單參數（風速）、回傳不含方位。`components/weather-strip.tsx` 不得引用 `windIntensityI18nKey`（風強文字已移除，顏色著色保留）；`app/(tabs)/navigate.tsx` 不得引用 `getCompassLabel`（無路線 fallback 顯示風速）。守衛：`tests/weather-wind-label.test.ts`、`tests/weather-refresh-policy.test.ts`、`tests/air-density-consistency.test.ts`。
- **`dashboard.windLight`／`windModerate`／`windStrong` i18n 鍵保留**：語系檔全量 import 會打包進 bundle，鍵存在但無 UI 引用屬預期——移除證據是「`左側風`／`右側風` 從 bundle 消失」＋原始碼守衛測試。

## R92 契約（1.0.175）——自動暫停已移除

- **騎乘計時不得因靜止自動暫停**：前景（`map.tsx`）與背景（`background-location.ts`）的自動暫停狀態機已全數移除——`map.tsx` 不得出現 `PAUSE` with `source: "automatic"`、`shouldRunMissingSampleWatchdog`、`resumedFromAutomaticPause`、`AUTO_PAUSE_RESUME_THRESHOLD`、`autoPauseEnabledForSport`；`background-location.ts` 不得呼叫 `advanceBackgroundAutoPause`。**暫停一律由使用者手動操作**（`handlePause`／`handleResume`）（守衛：9 個測試檔的 R92 斷言）。
- **背景任務時間永遠累積**：`statisticsIntervalSec = rawStatisticsIntervalSec`——App 在背景期間移動時間不得凍結（修正「背景執行時中斷紀錄與軌跡」）；`hasReliableMovement` 仍作為 GPS 漂移閘門（不可信樣本不寫入距離與軌跡，`isStationary` 過濾保留）。
- **靜止顯示歸零保留**：`shouldZeroLiveRideReadings`（速度＋位移判定）與 `normalizeAutoPauseSpeedKmh` 保留——靜止時即時速度／功率歸零、GPS 漂移不寫入統計，但**不暫停計時**。
- **lib 純函式保留**：`advanceBackgroundAutoPause`／`shouldRunMissingSampleWatchdog`／`shouldAutoPauseOnMissingSamples`／`shouldEnterIdleMonitor`／`shouldResumeFromIdleMonitor` 連同單元測試保留（未被 App 呼叫）——bundle 內出現這些字串屬預期，**移除證據是原始碼守衛測試，不是 bundle 標記**。
- **設定不得殘留**：`idleAutoPauseEnabled`／`idleAutoPauseSeconds` 已從 settings-context 與設定頁移除，不得重新加入。

## R91 契約（1.0.174）——路線建立入口

- **釘選的「路線建立」只負責跳轉**：`map.tsx` 的 `handleOpenRouteBuilder` 一律 `router.push("/navigate")`——**不得**在地圖頁重建路線建立 UI（R87 的 `RouteBuilderModal` 已刪除，備份 `.tmp/r91-removed-route-builder-modal/`）。
- **路線建立的主要功能在 `/route-builder` 頁**：入口在 `navigate.tsx` 快速動作區（與匯入 GPX 並排，`router.push("/route-builder")`）；功能頁必須具備途經點管理／地址搜尋／加入目前位置／建立路線／命名儲存／已儲存清單／前往導航，且包 `KeyboardAvoidingView`＋`keyboardShouldPersistTaps="handled"`（守衛：`tests/r87-pin-route-builder-navigation.test.ts` 的 R91 區塊）。
- **`leaflet-map` 不得殘留 routeWaypoints**：R87 的 `routeWaypoints` prop／`setRouteWaypoints` 訊息／`route-waypoint-marker` 已隨 modal 移除——不得重新加入（守衛：同上）。

## R90 契約（1.0.173）——底部抽屜 Modal 鍵盤避讓

- **含 TextInput 的底部抽屜 Modal 必須包 `KeyboardAvoidingView`**：Android 15/16（targetSdk 36 邊緣到邊）下 RN 透明 Modal 的 Dialog 視窗**不會**因鍵盤自動調整高度（adjustResize 對 Dialog 無效）——沒有 KeyboardAvoidingView 時輸入法會蓋住整個抽屜。慣例：`<KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">` 直接包在 `<Modal>` 內、backdrop 之外（與 `ride-summary-modal.tsx`／`route-builder-modal.tsx`／workouts 編輯器一致）。
- **抽屜內 ScrollView 必須 `keyboardShouldPersistTaps="handled"`**：鍵盤開啟時點「搜尋／加入／建立」等按鈕第一下直接生效，不被鍵盤吃掉（守衛：`tests/r90-keyboard-modal-resilience.test.ts`）。

## R89 契約（1.0.172）——九項功能邏輯優化

- **偏離重新規劃一律先詢問**：`OFF_ROUTE_REROUTE_TRIGGER_MS = 30_000`＋`OFF_ROUTE_REROUTE_DISPLACEMENT_M = 80`（`map.tsx`）；每次偏離事件只問一次（`reroutePromptShownRef`）；確認後 `handleRerouteFromOffRoute` 以「目前位置 → 原導航路線終點」重抓 `fetchBikeRoute`，經 `startPinnedNavigationRoute(route, msg, { replaceExisting: true })` **直接替換所有導航圖層**（不經「清除先前導航路徑？」確認）；回到路線上／新騎乘開始／新路線生效都必須重置 `offRouteSinceMsRef`／`offRouteAnchorRef`／`reroutePromptShownRef`／`arrivalConfirmCountRef`（守衛：`tests/r89-navigation-enhancements.test.ts`）。
- **GPS 回呼不得直接閉包晚期 callback**：watch effect 的依賴陣列不含 `handleRerouteFromOffRoute`／`finalizeStopRide`／`checkRainProximity`——一律經 render 鏡像 ref（`handleRerouteFromOffRouteRef`／`finalizeStopRideRef`／`checkRainProximityRef`）呼叫最新版；`updateWeather` 依賴為空陣列，同規則。
- **即時分段只負責顯示**：`lib/live-segment-tracker.ts` 純函式（起點／終點半徑判定＋PR 配速差）；`components/live-segment-banner.tsx` 必須是 memo 葉節點、自行訂閱 `useRideLiveReadings()`、**不得 setInterval**、`pointerEvents: "none"`（不攔地圖觸控）；正式成績一律由結算時 `buildRideSegmentAchievements` 寫入（R51 契約不變）。
- **DEM 海拔修正失敗必須退回 GPS**：`lib/elevation-correction.ts` 任何失敗（離線／逾時／API 錯誤／<20 點）回 `null`；`saveRecord` 套用後以 `record.elevationSource = "dem"` 標記來源（`"gps"` 為預設）；不得讓「儲存騎乘」整體失敗（守衛：`tests/elevation-correction.test.ts`）。
- **跑步訓練負荷走 rTSS**：`sportType === "running"` 的紀錄在 `saveRecord` 以 `calculateRunningTSS`（IF＝閾值配速÷實際配速）覆寫 tss／IF；閾值配速由 `RideCalculationProfile.thresholdPaceSecPerKm` 傳入（`map.tsx` 結算帶 `settings.thresholdPaceSecPerKm`）；非法輸入（含 NaN）一律回 0（守衛：`tests/running-tss.test.ts`）。
- **自訂課表儲存前必經正規化**：`lib/custom-workouts.ts` 的 CRUD 一律重用 `normalizeStructuredWorkouts`；`app/workouts.tsx` 編輯器儲存前以 `normalizeStructuredWorkouts([draft])` 驗證（空步驟／非法時長會被過濾為 0 步 → 拒絕儲存）；跑步課表不開放 `%FTP` 目標（`targetTypesForSport`）。
- **降雨／抵達語音一律走獨立函式**：`speakRainAlert`／`speakArrivalAlert`（`map.tsx` 不得出現 `speakNavigationGuidance`，R45 契約不變）；降雨提醒 ≤`RAIN_ALERT_MAX_MINUTES`（45 分）且冷卻 `RAIN_ALERT_COOLDOWN_MS`（15 分）；抵達須連續 `ARRIVAL_CONFIRM_SAMPLES`（3）筆定位在 `ARRIVAL_RADIUS_M`（30m）內。
- **課表時間軸位移**：`ActiveWorkoutSession.offsetSec`（跳到下一步＝+remaining、延長＝−`WORKOUT_EXTEND_STEP_SEC`、下限 −24h）；進度與語音一律以 `live.elapsed + offsetSec` 計算；調整經 `adjustActiveWorkoutOffset` 持久化（守衛：`tests/workout-session-offset.test.ts`）。
- **i18n audit 允許符號清單有限**：`scripts/audit-visible-jsx-i18n.mjs` 只允許 `×✓▶✕‹›·•–—←+●＋,\/☰` 等符號——`↑`／`↓` 會被擋，排序按鈕一律走 i18n 鍵（`workouts.moveUp`／`moveDown`）。

## 路線建立與已儲存路線契約（R63，1.0.147）

- **途經點名稱**：`RouteWaypoint.label: string`（`lib/route-builder.ts`）。
  - 由 `createRouteWaypoint({ ..., label })` 經 `normalizeWaypointLabel` 正規化（trim、上限 `ROUTE_WAYPOINT_LABEL_MAX_LENGTH = 80`）。
  - **UI 顯示規則**：`waypoint.label || t("routeBuilder.waypointLabel", { index })` —— 有使用者輸入的地址／地標就顯示它，空字串才退回「第 N 點」。
  - 地址搜尋加入時 `label = 使用者輸入的查詢字串`；「加入目前位置」時 `label = t("routeBuilder.currentLocationLabel")`。
- **已儲存路線**：`lib/saved-routes.ts`（`SAVED_ROUTES_STORAGE_KEY = "@bike_saved_routes"`，**本機 AsyncStorage**，不上傳）。
  - `SavedRoute` 同時保存 `waypoints`（供編輯）與 `gpx`（供離線直接導航）。
  - `createSavedRoute` 對空名稱／不可用幾何（`points.length < 2`）回 `null`；`normalizeSavedRoutes` 略過壞資料並套用 `SAVED_ROUTE_MAX_COUNT = 30`。
  - `upsertSavedRoute` 依 `id` 比對：新增置頂、更新保留 `createdAtMs`。
  - `findSavedRouteByName` 忽略大小寫與前後空白 → 同名儲存視為**更新**（沿用既有 `id`）。
- **`app/route-builder.tsx` 的三個已儲存路線動作**：載入（恢復 waypoints ＋ 名稱，需重新建立）／導航（直接用已存 `gpx`，不需連線）／刪除。

## 地址搜尋覆蓋層契約（R63，1.0.147）

- **`components/pin-address-overlay.tsx` 不再有「最近搜尋」清單**（使用者回報會擋住地圖）。
  - 保留 `candidates`（按下搜尋後才出現的候選結果），移除 `recentSearches` prop 與其區塊。
  - `lib/address-search-history.ts` 已移除 `loadRecentAddressSearches`／`saveRecentAddressSearches`／`mergeRecentAddressSearches`／`MAX_RECENT_ADDRESS_SEARCHES`／`RECENT_ADDRESS_SEARCHES_KEY`；**只保留 `RecentAddressSearch` 型別與 `formatNavigationDataFreshness`**（後者仍被 `components/pin-location-card.tsx` 使用）。
  - ⚠️ 守衛測試 `tests/address-navigation-enhancements.test.ts` 已改為斷言「**不得**出現 `recentSearches`／`loadRecentAddressSearches`／`saveRecentAddressSearches`」。

## 課表執行契約（R60 建立、R65 地圖上方浮動、R66 跑步課表、R67 配速目標）

- **課表工作階段持久化在 `lib/workout-session.ts`**（`WORKOUT_SESSION_STORAGE_KEY = "@bike_active_workout"`）。
  - `loadActiveWorkout()` 對壞資料（非 JSON／缺 `workout`／無有效步驟）一律回 `null`，**不拋錯**。
  - `saveActiveWorkout()` 覆寫既有值（同一時間只有一個課表）；`clearActiveWorkout()` 於騎乘結束呼叫。
- **課表分自行車與跑步兩組**（`lib/workout-builder.ts`）。
  - `StructuredWorkout.sport: WorkoutSport`（`"cycling" | "running"`）；`normalizeWorkoutSport` 對未知值回 `"cycling"`（**向後相容舊資料**）。
  - `WORKOUT_TEMPLATES`（自行車 5 個，`targetType: "power"`，%FTP）／`RUNNING_WORKOUT_TEMPLATES`（跑步 5 個，`targetType: "pace"`）／`ALL_WORKOUT_TEMPLATES`（兩組合併）。
  - `app/workouts.tsx` 以 `WORKOUT_TEMPLATES.map(renderTemplate)` ＋ `RUNNING_WORKOUT_TEMPLATES.map(renderTemplate)` 分組顯示（`renderTemplate` 為 `useCallback`）。
- **R67：三種目標類型**（`WorkoutTargetType`）。
  | 類型 | `targetValue` 語意 | 範圍 | 容差 | 需要設定 |
  | --- | --- | --- | --- | --- |
  | `power` | %FTP | 0.4–1.5 | ±5% | FTP |
  | `rpe` | 自覺強度 | 1–10 | 0 | 無 |
  | `pace` | **閾值配速倍數** | 0.85–1.4 | ±3% | 閾值配速 |
  - **配速倍數方向**：1.0 = 閾值配速；**1.25 = 比閾值慢 25%**（輕鬆跑）；**0.92 = 比閾值快 8%**（間歇）。數字越大越慢。
  - `resolveWorkoutTargetPaceSecPerKm(step, thresholdPaceSecPerKm)` → `{ min, max }`（秒/公里）；`min` 為較快、`max` 為較慢。非配速目標或閾值非法回 `null`。
  - `formatPaceSecPerKm(secPerKm)` → `"5:30"`；非法值回 `"--:--"`。
  - `normalizeThresholdPaceSecPerKm` 夾在 `THRESHOLD_PACE_MIN_SEC_PER_KM = 150`（2:30）～`THRESHOLD_PACE_MAX_SEC_PER_KM = 600`（10:00）；預設 `DEFAULT_THRESHOLD_PACE_SEC_PER_KM = 300`（5:00）。
  - **設定欄位**：`settings.thresholdPaceSecPerKm`（`lib/settings-context.tsx`）；設定頁以「**分/公里**」輸入（`openEdit` 的 `thresholdPaceSecPerKm` 分支會 `× 60` 換算為秒並夾制）。
- **R65：課表進度浮動在「地圖上方」**（`styles.workoutOverlayWrap`，`components/map-styles.ts`）。
  - 位置：`position: absolute`、`left: 16`、`right: 76`（**避開右側工具列**，與 `pinAddressOverlay` 同寬）、`top: insets.top + 8`、`zIndex: 35`（高於 `toolBar` 的 30、低於 `pinAddressOverlay` 的 40）。
  - 顯示條件：`activeWorkout && !pinSelectMode`（**釘選模式時讓位**，避免與 `PinAddressOverlay` 重疊）。
  - ⚠️ **不要再把它放回 `RideDashboardPanel` 的 children**：那會讓它只在展開底部面板時才看得到（使用者回報不易使用）。
  - 浮動卡片需要陰影（`elevation: 6` ＋ iOS `shadow*`），否則會與地圖底圖混淆。
- **`components/workout-progress-panel.tsx` 是葉節點**：`React.memo`、**自行訂閱 `useRideLiveReadings()`**、**無 `setInterval`**。主畫面只傳 `workout`／`ftpW`／`thresholdPaceSecPerKm`／`ttsEnabled`。
- **功率提示純函式在 `lib/workout-builder.ts`**：`resolveWorkoutPowerCue(currentPowerW, targetPowerW)` ＋ `WORKOUT_POWER_TOLERANCE_W = 10`。
  - 低於下限 − 10 W → `speed-up`；高於上限 ＋ 10 W → `slow-down`；區間內 → `on-target`（畫面靜默、不播報）；無目標／無效功率 → `unknown`。
  - **配速／RPE 目標沒有即時提示**（`targetPowerW` 為 `null` → `unknown` → 顯示「依體感調整」）。
- **課表語音必須用 `speakWorkoutStep`**（`lib/feedback-service.ts`），**不可用 `speakNavigationGuidance`**：`tests/map-heading-stability-ui.test.ts` 守衛 `map.tsx` 不得出現導航轉向語音。
- **`lib/` 內一律用相對路徑 import**（`./release-safe-log`、`./workout-builder`），**不可用 `@/`**：`vitest.config.ts` 沒有 alias 設定，只有 `import type` 會被型別抹除而不報錯。

## 課表語音指南契約（R68）

- **純邏輯在 `lib/workout-voice-guide.ts`**（依 §4.1 畫面與邏輯分離）；畫面只負責把事件轉成語音。
- **五種語音事件**：
  | 事件 | 時機 | 頻率 |
  | --- | --- | --- |
  | `start` | 課表開始 | 一次 |
  | `step` | 步驟切換 | 每步驟一次 |
  | `countdown` | 步驟剩 `WORKOUT_COUNTDOWN_SEC`（10）秒 | 每步驟一次 |
  | `cue` | 偏離目標持續 `WORKOUT_CUE_MIN_DURATION_SEC`（20）秒 | 同方向冷卻 `WORKOUT_CUE_COOLDOWN_SEC`（60）秒 |
  | `complete` | 課表完成 | 一次 |
- **`resolveWorkoutVoiceEvents(input)` 是純函式**：回傳 `{ events, state }`，**不修改傳入的 `state`**（測試有斷言）。
- **狀態 `WorkoutVoiceGuideState`**：`announcedStart`／`announcedStepIndex`／`announcedCountdownStepIndex`／`cueDirection`／`cueSinceSec`／`lastCueAnnouncedAtSec`／`announcedComplete`。
- **配速提示**：`speedKmhToPaceSecPerKm(speedKmh)`（< 1 km/h 回 `null`）＋ `resolveWorkoutPaceCue(currentPace, targetPace)`；容差 `WORKOUT_PACE_CUE_TOLERANCE_SEC_PER_KM`（15 秒/公里）。**配速數值越大越慢**，因此「超過上限 + 容差」＝太慢（`speed-up`）。
- **提示優先序**：功率目標優先（`progress.targetPowerW` 存在時用 `resolveWorkoutPowerCue`），其次配速目標。
- **畫面提示與語音共用同一個 `cue`**（`WorkoutProgressPanel` 內計算一次）。
- **語音一律走 `speakWorkoutStep`**（`lib/feedback-service.ts`），**不可用 `speakNavigationGuidance`**（`tests/map-heading-stability-ui.test.ts` 守衛）。
- **`ttsEnabled` 為 false 時仍會推進狀態**（避免開啟語音後補播舊事件），只是不呼叫 `speakWorkoutStep`。
- i18n：`workouts.voiceStart`／`voiceStepChange`／`voiceCountdown`／`voiceComplete`；提示文字重用 `workouts.cueSpeedUp`／`cueSlowDown`。
- **R69：跑步（配速）語音專用文字**。
  - **TTS 對 `"5:38"` 會唸成「五點三八」**，因此語音**不可**直接用 `formatPaceSecPerKm`；必須用 `splitPaceSecPerKm(secPerKm)` → `{ minutes, seconds }`，再以 i18n 組「5 分 38 秒」。
  - `workouts.voicePaceValue`（`{{minutes}} 分 {{seconds}} 秒`）＋ `workouts.voicePaceTarget`（`每公里 {{min}} 到 {{max}}`）。
  - 配速目標的偏離提示用 `workouts.voicePaceSpeedUp`（「配速太慢，請加速」）／`voicePaceSlowDown`（「配速太快，請放慢」）；功率目標仍用 `workouts.cueSpeedUp`／`cueSlowDown`。
  - **畫面顯示仍用 `formatPaceSecPerKm`**（視覺上「5:38」很清楚），只有語音走 `splitPaceSecPerKm`。

## 摔車偵測（R61 加入、R64 移除）

- **R64 已完整移除**（使用者要求刪除「偵測到可能的事故」功能）。
- 移除清單：`lib/incident-detection.ts`、`components/incident-alert-banner.tsx`、`tests/incident-detection.test.ts`、`tests/incident-detection-ui.test.ts`；`map.tsx` 的加速度計 100 ms 訂閱／`confirming` 節拍／`handleIncident*`／警示橫幅；`settings-context.tsx` 的 `incidentDetectionEnabled`／`emergencyContactPhone`；`settings.tsx` 的「摔車偵測」區塊；`map-styles.ts` 的 `incidentBannerWrap`；13 個語系檔的 `incident` 區塊與 `settingsDetail` 5 鍵。
- 備份位置：`.tmp/r64-removed-incident-detection/`（不上版控）。
- ⚠️ **自動暫停的 500 ms 加速度計訂閱仍保留**（`sportTrackingPolicy.autoPause.requiresStillness`），那是獨立功能，不受本次移除影響。

## 紀錄頁版面契約（R59，1.0.146）

- **`app/(tabs)/history.tsx` 是單一捲動容器**：`FlatList` ＋ `ListHeaderComponent`（`listHeader` 變數，含標題列／搜尋欄／運動篩選／入口格／統計面板）＋ `ListEmptyComponent`。
  - ⚠️ **不要把 header 內容移回 FlatList 之外**：原本的寫法讓統計面板展開時日曆下方被 tab bar 遮住且無法捲動（使用者回報的截斷問題）。
  - `emptyState` 必須用 `paddingVertical`（**不可用 `flex:1`**，在 FlatList 內不會撐開）。
- **入口格為 3 欄**（`entryGrid` ＋ `entryTile`，`flexBasis:"31%"`、`minHeight:44`）；5 個入口排成 3+2。
- **搜尋欄與運動篩選在入口格之前**（常用功能優先）。
- **`app/(tabs)/navigate.tsx` 的「快速動作」區**（`quickActions`／`quickAction`，`minHeight:112`）合併了「路線建立」與「匯入 GPX」。
  - ⚠️ RTL 鏡像由「開始導航」按鈕的 `flexDirection: isRTL ? "row-reverse" : "row"` 負責（原 chevron 已移除）；`tests/i18n-rtl-layout-resilience.test.ts` 已同步此契約。

## 未實作項目（需後端或原生模組）

- **BLE 感測器**（心率／踏頻／功率計）：需 `expo prebuild`（會刪除 `android/`，須還原 `local.properties`／`release.keystore`／signingConfigs），風險高，尚未執行。
- **團騎即時位置與車對車訊息**：`lib/group-ride.ts` 已提供資料模型與 `GroupRideTransport` 介面，但需 relay 伺服器才能實際運作。
- **Google Play Console 上傳／內容分級／送審**：需使用者本人帳號操作；Agent 僅能產出 AAB。

## `map.tsx` 抽離契約（R55／R56／R57，1.0.143～1.0.145）

- **樣式表已抽離到 `components/map-styles.ts`**（`export const styles`，880 行）。該檔自行以 `Dimensions.get("window")` 取得 `SCREEN_W`，**不依賴主題 `colors`**（全部為靜態樣式）。
  - 新增 `map.tsx` 樣式時請寫在 `components/map-styles.ts`，不要寫回 `map.tsx`。
- **已抽離的呈現元件**（皆為 `React.memo` 純呈現，副作用留在畫面層）：
  | 元件 | 負責區塊 | 畫面層回呼 |
  | --- | --- | --- |
  | `components/map-toolbar.tsx` | 右側工具列 | `handleToolbarPinPress`／`handleToolbarTouchGuardPressIn`／`handleToolbarClearNavigationLayers` |
  | `components/sport-picker-modal.tsx` | 運動選擇器 Modal | `handleSelectSportType` |
  | `components/pin-location-card.tsx` | 釘選地點卡片 | `handlePinClose`／`handlePinCalculateRoute`／`handlePinStartNavigation` |
  | `components/touch-guard-overlay.tsx` | 觸控鎖遮罩（含成功提示） | `handleTouchGuardUserInteraction`／`beginTouchGuardHoldProgress`／`resetTouchGuardHoldProgress`／`completeTouchGuardUnlock` |
  | `components/simplified-nav-overlay-live.tsx` | 精簡導航覆蓋層即時讀數葉節點 | —（自行訂閱 `useRideLiveReadings`） |
  | `components/ride-recovery-banner.tsx` | 崩潰恢復橫幅 | `handleRecoveryResume`／`handleRecoveryDiscard` |
  | `components/weather-strip.tsx` | 天氣列 | —（自行計算風強） |
  | `components/ride-control-buttons.tsx` | 控制按鈕 ＋ 展開提示 | `handleStart`／`handlePause`／`handleResume`／`handleStop`／`togglePanel` |
  | `components/pin-address-overlay.tsx` | 釘選地址搜尋覆蓋層 | `handleResolvePinAddress`／`selectPinAddressDestination` |
  | `components/poi-info-card.tsx` | POI 資訊卡 | `handlePoiPinDestination` |
  | `components/supply-alert-modal.tsx` | 補給提醒 Modal 容器（含 props 計算） | `handleConfirmCustomSupply`／`handleConfirmIntervalSupply`／`handleSnoozeSupply` 等 |
- **新增這些區塊的功能時**：狀態與副作用留在 `map.tsx`，只把呈現與回呼傳入。
- **GPS 處理器（約 969 行）刻意不抽離**：涉及 20+ ref/state，抽離需傳遞大量 props 且對執行效能無幫助（僅減少行數），風險／效益比極差。
- **`haversineDistance` 已存在於 `lib/power-calc.ts`**（含 `clampHaversineTerm` 防護）：**勿重複定義**，直接用 `import { haversineDistance } from "@/lib/power-calc"`。
- **`windIntensityI18nKey` 在 `lib/weather-service.ts`**（與 `getWindIntensity` 同檔）。
- **測試注意**：檢查 `map.tsx` 樣式／已抽離區塊的守衛測試需改讀對應新檔（R55 同步 9 檔、R56 同步 7 檔、R57 同步 14 檔）。
- **`map.tsx` 目前約 6,069 行**（R55 前為 7,964 行）。

## 高頻讀數葉節點契約（R52／R53，1.0.140／1.0.141）

- **`useRideLiveReadings()` 只可在葉節點呼叫**。它回傳的物件在 `elapsed`／`distance`／`calories`／`sweatSinceLastRefill` 等高頻欄位變更時就會更新（騎乘中約每秒一次）；若在 `MapScreen` 這種 8,500 行的主畫面頂層呼叫，會讓整個畫面每秒重繪。
- **`MapScreen` 已完全不再呼叫 `useRideLiveReadings()`（R53 完成）**。高頻讀數只由四個葉節點訂閱：
  | 葉節點 | 負責區塊 |
  | --- | --- |
  | `components/ride-dashboard-panel.tsx` | 收縮六格 ＋ 展開溢位格 ＋ 摘要列（並在內部推導 `avgSpeed`／`sportSpeedKmh`／`sportVam`／`sportGapPace`／`sportDashboardMetrics`／`expandedPanelData`） |
  | `components/supply-progress-panel.tsx` | 卡路里／自訂補給品／水分三條進度條 |
  | `SimplifiedNavOverlayLive`（`map.tsx` 內） | 精簡導航覆蓋層的均速（未顯示時直接回傳 `null`，連訂閱都不建立） |
  | `components/ride-insight-panel.tsx` | 體力／功率指導／ClimbPro |
- **`RideDashboardPanel` 以 `children` 插槽保留視覺順序**：溢位格 → 摘要列 → 補給進度 → 騎乘洞察。新增展開區內容時，把它放進 `children` 即可，不要改動面板內部順序。
- **`useRideLiveReadings` 的來源固定為 `@/lib/ride-context`**（回傳原始 context 值，`route` 為 `LocationPoint[]`）。`@/components/ride-live-readings` 的版本同樣回傳原始 `LocationPoint[]`（R53 起不再逐點複製）。
- **葉節點必須是 `memo(...)` 且不得自帶 `setInterval(`**（守衛測試 `tests/ride-dashboard-panel.test.ts`、`tests/supply-loss-dashboard-ui.test.ts`、`tests/ride-runtime-performance.test.ts` 會檢查）。
- **儀表格的資料形狀用 `DashboardMetricState`**（`components/ride-dashboard-panel.tsx` 匯出），**不得再用 `state: any`**；所有被解引用的欄位都要有安全預設值。
- **`tests/ride-dashboard-panel.test.ts` 以切片斷言 `MapScreen` 本體**（`mapSource.slice(indexOf("export default function MapScreen()"), indexOf("// ─── 樣式"))`），因為主畫面之外仍有刻意保留的葉節點會呼叫 `useRideLiveReadings()`。

## 紀錄頁版面契約（R52，1.0.140）

- **`useRideLiveReadings()` 只可在葉節點呼叫**。它回傳的物件在 `elapsed`／`distance`／`calories`／`sweatSinceLastRefill` 等高頻欄位變更時就會更新（騎乘中約每秒一次）；若在 `MapScreen` 這種 8,500 行的主畫面頂層呼叫，會讓整個畫面每秒重繪。
- **`components/supply-progress-panel.tsx` 是補給進度區塊的唯一擁有者**：卡路里進度條、自訂補給品進度條、水分進度條三段都在此，且**自行訂閱高頻讀數**。`map.tsx` 只傳入與 `live` 無關的 props（`settings`、門檻值、倒數秒數、兩個 tracker ref、`Animated` 插值、`customSupplyAlerts`、確認回呼）。
- **`waterBarColor` 由葉節點內部計算**（`sweatCurrent / sweatTarget` 分級：<50% `#4FC3F7`、<80% `#F59E0B`、其餘 `#EF4444`），主畫面不再持有 `sweatCurrent`。
- **`useRideLiveReadings` 的來源固定為 `@/lib/ride-context`**（回傳原始 context 值，`route` 為 `LocationPoint[]`）。`@/components/ride-live-readings` 的版本同樣回傳原始 `LocationPoint[]`（R53 起不再逐點複製）。
- **葉節點必須是 `memo(...)` 且不得自帶 `setInterval(`**（守衛測試 `tests/ride-dashboard-panel.test.ts`、`tests/supply-loss-dashboard-ui.test.ts`、`tests/ride-runtime-performance.test.ts` 會檢查）。
- **R53 已完成**：`MapScreen` 不再呼叫 `useRideLiveReadings()`；儀表板由 `components/ride-dashboard-panel.tsx` 承接。

## 紀錄頁版面契約（R52，1.0.140）

- **入口一律走模組常數 `HISTORY_ENTRIES`**（`route`／`icon`／`labelKey`），JSX 只負責呈現；新增入口只需加一筆，不要複製整段 `Pressable`。
- **入口為兩欄格狀**（`entryGrid`／`entryTile`／`entryTileLabel`）：`minHeight: 44`（最小可點擊尺寸）、`flexBasis: "47%"`。**不得改回滿版列**（五條滿版列會佔掉首屏約 300 px）。
- **`recordCard` 的 `padding: 14`／`borderRadius: 14`／`borderWidth: 1` 不可變動**（`tests/readability-contrast-ui.test.ts` 有字串斷言）。
- 卡片標題列用 `cardTitleRow` 讓路線名稱與運動徽章同列。

## 分段契約（R51，1.0.139）

- **分段完全本機**：`lib/segments.ts` 的 `loadRideSegments`／`saveRideSegments` 走 AsyncStorage（`@bike_ride_segments`）。**沒有伺服器、沒有公開排行榜、不與他人比較**。
- **判定半徑夾在 15–200 m**（`SEGMENT_MIN_RADIUS_M`／`SEGMENT_MAX_RADIUS_M`，預設 40）；**起終點直線距離至少 200 m**（`SEGMENT_MIN_LENGTH_M`），否則 `createRideSegment` 回 `null`。
- **只有正向通過才判定**：先找到進入起點半徑的點，再從其後找進入終點半徑的點；反向通過回 `null`。時間差非有限、非遞增或超過 `SEGMENT_MAX_ELAPSED_SEC`（6 小時）一律視為未完成。
- **`RideRecord.segmentAchievements` 由 `lib/ride-context.tsx` 的 `saveRecord` 寫入**：`loadRideSegments()` → `buildRideSegmentAchievements()`。**分段清單為空或無通過時維持 `undefined`**（不寫空陣列）；讀取失敗只 `reportRecoverableIssue`，不得讓「儲存騎乘」整體失敗。
- **PR 比對走 `buildSegmentBestTimes`**（由既有紀錄的 `segmentAchievements[].time` 解析），首次通過即為 PR。
- **時間格式固定 `mm:ss`／`h:mm:ss`**（`formatSegmentTime`／`parseSegmentTimeToSec` 互為反函式）。

## 結構化課表契約（R51，1.0.139）

- **目標值語意**：`targetType = "power"` 時 `targetValue` 為 %FTP（夾 0.4–1.5）；`"rpe"` 時為 1–10。實際瓦數一律由 `resolveWorkoutTargetPowerW(step, ftpW)` 換算，**不得在畫面硬編**。
- **步驟時長夾在 30 秒–3 小時**（`WORKOUT_MIN_STEP_SEC`／`WORKOUT_MAX_STEP_SEC`）；**步數上限 40**（`WORKOUT_MAX_STEPS`）。
- **`resolveWorkoutStepProgress(workout, elapsedSec, ftpW)` 是唯一的進度入口**：超過總時長時回最後一步且 `isComplete = true`；空課表回 `null`。
- **`WORKOUT_TEMPLATES` 是內建本機範本**（recovery／endurance／tempo／threshold／vo2max），語意對應 `lib/training-load.ts` 的 `AdaptiveWorkoutType`；**不是任何第三方課表資料庫的複製品**。

## 多點路線契約（R50，1.0.138）

- **Brouter 原生支援多點**：`lonlats=lon1,lat1|lon2,lat2|…`（`buildBrouterLonLats`）；OSRM 以 `;` 串接（`buildOsrmCoordinates`）。**不得逐段串接多次請求**（會放大公開端點限流風險）。
- **`fetchBikeRouteViaWaypoints(waypoints, preferCycleway)` 是唯一的多點入口**：少於 2 點直接回 `null`（不發請求）；候選選擇規則與兩點版本共用 `selectBikeRouteCandidate`，不得另寫一套。
- **端點吸附檢查一律走 `hasUsableRouteWaypoints`**（首尾都必須在 `MAX_ENDPOINT_SNAP_DISTANCE_M` 內）。
- **`RouteResult.elevations` 只有 Brouter 提供**（GeoJSON 座標第 3 分量）；OSRM 為 `undefined`。`buildGpxRouteFromResult` 在缺少海拔時**不偽造**爬升統計（`totalAscent`／`totalDescent` 為 0、`elevationProfile` 為空）。
- **途經點上限 10、相鄰點距離 < 20 m 視為重複**（`ROUTE_BUILDER_MAX_WAYPOINTS`／`ROUTE_BUILDER_MIN_LEG_M`）；`appendRouteWaypoint` 在超限或過近時回傳原內容（不變更輸入陣列）。

## 離線地圖契約（R50，1.0.138）

- **只做被動快取**：`components/leaflet-map.tsx` 的 `CachedTileLayer` 在使用者實際瀏覽時才把圖磚寫入 IndexedDB（`bike-assistant-tiles`／`tiles`）。**嚴禁批量預下載**（違反 OSM 圖磚使用政策）。
- **容量上限 `TILE_CACHE_MAX_ENTRIES = 3000`**，超過時 `pruneTileCache` 依寫入時間淘汰最舊 25%。
- **IndexedDB 不可用時必須安全回退**（`resolve(null)` → 直接連網），不得阻斷地圖。
- **`createTile` 的 `done` 只能被呼叫一次**（`finished` 旗標）；blob URL 在 `onload` 後 `URL.revokeObjectURL` 釋放。
- **清空快取走訊息通道**：`{ type: 'clearTileCache' }` → `clearTileCache()`。

## 目標與挑戰契約（R49，1.0.137）

- **目標週期一律以本機時區計算**：`lib/ride-goals.ts` 的 `resolveGoalPeriodRange`（week = 本週一 00:00 → 下週一；month = 本月 1 日 → 下月 1 日；year = 本年 1/1 → 次年 1/1）。不得改用 UTC 日界。
- **目標值單位固定**：distance = km、duration = 小時、elevation = m、count = 次。`resolveGoalMetricValue` 是唯一的換算入口；新增指標時必須同步 `GOAL_TARGET_LIMITS`、`goalMetricUnit`、`METRIC_I18N_KEY`。
- **目標完全本機**：`loadRideGoals`／`saveRideGoals` 走 AsyncStorage（`@bike_ride_goals`），**不連網、不與他人比較**。`GOAL_PRESETS` 只是本機里程碑，不是社群挑戰。
- **`createRideGoal` 的 `id` 由呼叫端提供**（純函式不得使用隨機來源）；頁面以 `Date.now().toString(36) + Math.random().toString(36).slice(2, 10)` 產生。

## 裝備追蹤契約（R49，1.0.137）

- **裝備與紀錄的關聯靠名稱比對**：`lib/gear-store.ts` 的 `gearMatchKey`（trim ＋ 壓縮空白 ＋ 轉小寫）比對 `RideRecord.equipment`。**既有自由文字紀錄不需遷移**；改名會斷開關聯，這是刻意的（避免誤配）。
- **累計里程 = `initialDistanceM` ＋ 歸屬紀錄距離**；保養基準 = `lastMaintenanceDistanceM`（未保養過視為 0）。`markGearMaintained` 會把基準設為當下總里程。
- **保養間隔 0 = 關閉提醒**；非 0 時夾在 `GEAR_MAINTENANCE_MIN_KM`（100）～`GEAR_MAINTENANCE_MAX_KM`（20000）。
- **裝備完全本機**：`loadGearItems`／`saveGearItems` 走 AsyncStorage（`@bike_gear_items`）。

## 新頁面註冊契約（R49，1.0.137）

- 新增頁面必須在 `app/_layout.tsx` 的 `<Stack>` 內註冊 `<Stack.Screen name="<route>" options={{ headerShown: false }} />`，並在 `app/(tabs)/history.tsx` 以 `styles.trainingEntry` 樣式加入口按鈕。
- **`components/ui/icon-symbol.tsx` 的 `MAPPING` 是封閉集合**（`IconSymbolName = keyof typeof MAPPING`）：使用新圖示名稱前必須先加入映射，否則 TypeScript 會報錯。未映射的名稱在執行期會退回 `more-horiz`。

## 圖表契約（R48，1.0.136）

- **座標計算一律走 `lib/chart-scale.ts`**：`resolveChartScale`（Y 軸範圍，空序列回 `fallback`、平坦序列以 ±10% 展開、`includeZero` 納入 0）、`normalizeChartValue`／`normalizeChartSeries`（夾在 [0,1]，非有限值回 `null` 代表斷點）、`buildChartPoints`（反轉 y 軸）、`buildChartPath`（`null` 處另起 `M`）、`buildGridRatios`、`chartValueAtRatio`。元件不得自行寫座標數學。
- **`components/line-chart.tsx` 是唯一的通用折線圖**：以 `react-native-svg` 繪製、`onLayout` 取寬、`React.memo` 葉節點。新增折線圖請複用它，不要另寫一套。
- **`components/power-curve-chart.tsx` 沿用「純 View 直方圖」模式**（與 `components/climb-profile-chart.tsx` 一致），不新增繪圖依賴。
- **`lib/chart-scale.ts` 的聚合必須用 `lib/numeric-aggregate.ts`**：`tests/numeric-aggregate.test.ts` 掃描整個 `lib/`，禁止 `Math.max(...values)`／`Math.min(...values)`。

## 逐日聚合契約（R48，1.0.136）

- **日期鍵一律是「本機時區當日 00:00」**：`lib/ride-history-index.ts` 的 `startOfLocalDayMs` 與 `lib/local-activity-insights.ts` 的連續騎乘天數算法一致。不得改用 UTC 日界，否則跨時區會出現「同一天被拆成兩天」。
- **`buildDailyRideAggregates` 會安全略過非有限日期與非有限數值**：單筆壞資料不得污染整條序列。
- **移動時間一律走 `lib/activity-stats.ts` 的 `resolveRecordMovingTimeSec`**：`lib/ride-history-index.ts` 與 `lib/power-curve.ts` 都 import 它，不得各自重寫。
- **訓練負荷輸入一律走 `toTrainingLoadInput`**：`lib/training-load.ts` 的 `calculateTrainingLoad` 只吃 `{ dayStartMs, tss }`。

## 功率曲線契約（R48，1.0.136）

- **`lib/power-curve.ts` 與 `lib/local-activity-insights.ts` 共用同一套滑動窗口法**：取樣間隔由「移動時間 ÷ 取樣數」推得，窗口超過可用點數時**該時距不產生結果**（不偽造資料）。
- **跨活動合併取各時距最大值並保留來源**（`rideId`／`rideDateMs`）；同值時保留較早出現者。
- **預設時距 `POWER_CURVE_DURATIONS_SEC` = 1／5／15／30／60／120／300／600／1200／3600 秒**；新增時距請改這個常數，不要在呼叫端硬編。

## 訓練分析頁契約（R48，1.0.136）

- **路由**：`app/training-analysis.tsx`，於 `app/_layout.tsx` 註冊 `<Stack.Screen name="training-analysis" options={{ headerShown: false }} />`；入口在 `app/(tabs)/history.tsx` 標題列下方（`styles.trainingEntry`）。
- **i18n 命名空間**：`training.*`（13 個 `core-ui.*.json`）。新增字串必須同步 13 個語系，否則 `tests/jest/visible-jsx-i18n-audit.test.ts` 與 `tests/jest/zh-terminology-guard.test.ts` 會失敗。
- **狀態／課表型別的 i18n 對照表**在 `app/training-analysis.tsx` 的 `STATUS_I18N_KEY`／`WORKOUT_I18N_KEY`；新增 `TrainingStatus`／`AdaptiveWorkoutType` 成員時必須同步補鍵。

## 數值聚合契約（R41，1.0.129）

- **禁止 `Math.max(...arr)`／`Math.min(...arr)`**：JS 引擎對函式參數個數有上限（實測 Node 22／V8 在 20 萬元素時拋 `RangeError`），而本專案的軌跡、海拔、功率與座標陣列長度沒有上限。一律改用 `lib/numeric-aggregate.ts` 的 `maxOf`／`minOf`（回 `number | undefined`）或 `maxOfOr`／`minOfOr`（帶回退值）。`tests/numeric-aggregate.test.ts` 以「去除註解後掃描整個 `lib/`」為守衛。
- **`maxOf`／`minOf` 的語意**：空陣列或全部非有限值回 `undefined`（**不是** `-Infinity`／`Infinity`），`NaN`／`Infinity` 一律略過。需要固定值時用 `maxOfOr`／`minOfOr`，讓回退值在呼叫端顯式可見。
- **`getRouteStats` 為單次迴圈**：`lib/ride-context.tsx` 不再 `filter` + 多次 `map` + 展開運算子；新增欄位時請在同一個 `for` 迴圈內累加。

## 球面距離契約（R41，1.0.129）

- **Haversine 中間項必須夾制**：`Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))` 的 `a` 在浮點誤差下可能略大於 1，`Math.sqrt(1 - a)` 會得到 `NaN` 並污染距離、坡度、功率與分段統計。所有實作一律先過 `lib/geo-distance.ts` 的 `clampHaversineTerm`（夾在 [0,1]、非有限值視為 0）。
- **`lib/background-location.ts` 例外**：`bgHaversine` 依「背景任務自足、不 import 其他模組」原則**不引入** `geo-distance`，改內聯 `Number.isFinite(a) ? Math.min(1, Math.max(0, a)) : 0`。新增背景端距離計算時請沿用同一寫法。
- **目前 10 個 Haversine 實作**：`power-calc.ts`、`track-point-quality.ts`、`ride-splits.ts`、`activity-analysis-data.ts`、`cog-navigation.ts`、`ride-record-normalizer.ts`、`elevation-bands.ts`、`fit-export.ts`、`gpx-optimizer.ts`、`route-service.ts`（＋`background-location.ts` 內聯版）。`tests/geo-distance-edge.test.ts` 以「`Math.sqrt(1 - X)` 的 X 只能是 `term`／`clamped`」為守衛。

## 物理模型邊界契約（R41，1.0.129）

- **空氣密度公式必須先夾溫度**：`power-calc.ts` 的 `calcAirDensity`（Magnus 分母 `237.3 + tempC`）與 `gpx-parser.ts` 的 `airDensity`（`273.15 + tempC`）在極端溫度會除以零 → `Infinity` → `NaN`。兩者都先把溫度夾到 −60～60 °C（濕度 0～100 %），非有限值回 20 °C／60 %。

## 卸載清理契約（R41，1.0.129）

- **`app/(tabs)/map.tsx` 的卸載 cleanup 必須涵蓋**：`locationSubRef`、`weatherTimerRef`、`backgroundTrackingRetryTimerRef`、`autoRecenterTimerRef`、`rideStartCameraTimerRef`、防誤觸鎖 4 個計時器（`touchGuardHoldTimerRef`／`touchGuardHoldSafetyTimerRef`／`touchGuardInitialLockTimerRef`／`touchGuardRelockTimerRef`）、`supplyItemsTrackerRef` 內每個 tracker 的 `dismissTimeoutId`／`repeatIntervalId`，以及 `clearBackgroundTrailCatchUp()`。
- **`screenMountedRef` 是唯一的「已卸載」旗標**：天氣輪詢與 BG-4 的 8 秒重試都必須在非同步回呼前後檢查它，避免卸載後回寫 state 或呼叫原生 API。
- **卸載時只清計時器，不動補給狀態**：不得在 unmount 呼叫 `clearAllActiveSupplyReminders()`（它會 `setBackgroundSupplyReminderEnabled(false)`，等於離開地圖頁就關掉背景補給提醒）。
- `tests/map-timer-cleanup.test.ts` 以原始碼契約掃描為守衛。

## 靜默失敗契約（R41，1.0.129）

- **會造成功能靜默失效的 `catch {}` 必須改走 `reportRecoverableIssue`**：`lib/feedback-service.ts`（通知頻道建立、補給通知、多語系重建、騎乘常駐通知）與 `lib/background-location.ts`（背景補給狀態寫入、重設補給提醒、智慧通道、自動計圈、檢查點交接、個人設定、環境摘要、停止背景狀態）。
- **`reportRecoverableIssue` 只在 `__DEV__` 輸出**（`lib/release-safe-log.ts`），release 為 no-op，因此不會造成 log 洪水；高頻路徑（震動、TTS）維持靜默是刻意的。

## 本機儲存防呆契約（R41，1.0.129）

- **`lib/ride-context.tsx` 的紀錄讀取一律走 `parseStoredRecords`**：非 JSON、非陣列、被截斷的內容一律回空清單。`saveRecord`／`updateRecordName`／`updateRideActivity` 都必須用它，不得直接 `JSON.parse` 儲存字串。
- **`saveRecord` 的 AsyncStorage 讀寫包 try/catch**：記憶體中的紀錄已由 `dispatch({ type: "ADD_RECORD" })` 寫入，本機儲存失敗只回報，不得讓「儲存騎乘」整體失敗。
- **`lib/settings-context.tsx` 的設定讀取必須有 `.catch`**：解析失敗沿用預設值並回報 `[Settings] 讀取本機設定失敗`。

## 背景追蹤連續性契約（R40，1.0.128）

- **背景任務不得在背景 stop／start 前景服務任務**：`lib\background-location.ts` 的 `TaskManager.defineTask` 本體內**禁止**出現 `Location.stopLocationUpdatesAsync(`／`Location.startLocationUpdatesAsync(`。expo-location 原生 `LocationModule.kt` 在 `!AppForegroundedSingleton.isForegrounded && options.foregroundService != null` 會直接拋 `ForegroundServiceStartNotAllowedException`；先 stop 再 start 會讓任務永久消失（`tests\background-tracking-continuity.test.ts` 以此為守衛）。
- **省電監測（`idle_monitor`）恢復移動時只標記模式**：偵測到重新移動時設 `state.trackingMode = "full"` 並持久化，本筆樣本直接以 full 模式記錄（`resumedFromIdleMonitor` → `const segmentStart = acceptedSegmentStart || resumedFromIdleMonitor;` 另起軌跡分段）；恢復門檻一律走 `shouldResumeFromIdleMonitor(speedKmh, movementM)`（`lib\idle-auto-pause.ts`），不得在背景任務內硬編 `3`／`18`。
- **回到前景必須以 full 選項重建任務**：`app\(tabs)\map.tsx` 的 AppState handler 在 `bgState?.trackingMode === "full"` 且前景為 `idle_monitor` 時，除 `RESUME` 外要呼叫 `setBackgroundLocationTrackingMode(gpsAccuracy, "full")`，否則任務會一直停在 15 秒／18 公尺的低頻取樣。
- **模式切換失敗不得留下已停止的任務**：`setBackgroundLocationTrackingMode()` 先 stop 再 start，若 start 失敗必須以 `previousMode`／`previousAccuracy` 盡力重建並回寫 `BG_STATE_KEY`（log 標記 `Tracking mode restore failed`）。
- **TaskManager 任務必須在 App 啟動即定義**：`app\_layout.tsx` 頂層 `import … from "@/lib/background-location"` 不可移除（行程被系統重啟時才會有任務可執行）。

## 路線選擇契約（R40，1.0.128）

- **Brouter 暫時性失敗必須退避重試**：`lib\route-service.ts` 的 `fetchBrouterRouteOnce` 回傳 `{ route, retryable }`；HTTP 錯誤／逾時／網路錯誤＝`retryable: true`，查無路線／端點吸附過遠＝`false`。`fetchBrouterRoute` 以 `BROUTER_MAX_ATTEMPTS = 2`、`BROUTER_RETRY_DELAY_MS = 700` 重試一次。**公開端點 403 限流會讓「自行車道優先」靜默失效並退回 OSRM（一般道路）**，這是「內湖→新莊走台北橋」的主因之一。
- **號誌探針只在會影響決策時才抓**：`shouldProbeRoadSignals(cyclewayRoute, roadRoute)` 為純函式（距離比 > 1.3，或距離比 > 1.1 且時間比 > 1.2）；`fetchBikeRoute` 先併行取 trekking ＋ OSRM，只有 `shouldProbeRoadSignals` 為 true 才再打一次 fastbike。改動 `selectBikeRouteCandidate` 的門檻時，必須同步 `shouldProbeRoadSignals`，否則行為會與有探針時不一致。
- **路線偏好仍是自行車道優先**：`app\(tabs)\map.tsx` 的 `preferCycleway = true` 為既定行為；實測「內湖→新莊」自行車道候選 17.7～20 km（部分端點過華江橋）、一般道路候選 15.2～17.8 km（過台北橋），距離比 1.02～1.16 未達 1.3 門檻，因此正常情況應選自行車道候選。

## 通知與提示契約（R39，1.0.127）

- **BG-4（`start-error`）不得顯示任何提示視窗**：`app\(tabs)\map.tsx` 只保留 8 秒後的靜默 `ensureBackgroundLocationTracking`；BG-3（真的缺少系統權限）才顯示「前往系統設定」Alert。新增背景定位失敗處理時，**不得**再引入提示條／Alert（使用者明確要求刪除）。
- **騎乘常駐通知**：`lib\feedback-service.ts` 的 `showRidingNotification()` 必須使用 `sticky: true`（原生 `Notification.Builder.setOngoing(true)`，使用者無法滑掉）＋`autoDismiss: false`＋固定 `identifier: RIDING_NOTIFICATION_ID`（`bike-assistant-riding-status`），並在 `finalizeStopRide()` 以 `cancelRidingNotification()` 移除。**expo-location 的前景服務通知沒有 `setOngoing(true)`**（`LocationTaskService.buildServiceNotification()`），Android 14+ 可被滑掉，因此不可只依賴它。
- **Android 通知頻道只能由 trigger 指定**：`ArgumentsNotificationContentBuilder` 不讀 `content.channelId`；必須寫 `trigger: { channelId: "<channelId>" }`（JS 端 `parseTrigger` → `{ type: "channel" }` → 原生 `ChannelAwareTrigger`）。`content.channelId` 只會被忽略（既有 `showSupplyNotification` 仍沿用舊寫法，屬既有行為）。
- **補給通知 category 依 kind 選擇**：`lib\supply-notification-action-model.ts` 的純函式 `resolveSupplyNotificationCategory(kind)`（water／custom-water／interval-water-* → `SUPPLY_WATER_NOTIFICATION_CATEGORY`，其餘 → `SUPPLY_NOTIFICATION_CATEGORY`）。前景、snooze 與背景任務都必須走這個函式，不可硬寫 category。
- **背景可直接完成補給／補水**：`configureSupplyNotificationActions()` 註冊的兩個 category，其 snooze／confirm 按鈕都必須帶 `options: { opensAppToForeground: false }`（原生 `ExpoNotificationCategoriesModule` 的 `Options.opensAppToForeground` 預設 true）。設 false 後 `ExpoHandlingDelegate.handleNotificationResponse` 不會呼叫 `openAppToForeground`，改由 JS listener 執行 `onConfirm`（`acknowledgeBackgroundSupplyReminder`／`acknowledgeBackgroundSupplyInterval`）並佇列動作；`onOpen` 只在 `action.action === "open"`（點通知本體）時觸發。
- **通知文案一律走 `exportTranslation`**：新增通知字串時，`lib\i18n\export-localization.ts` 的 `LOCALIZED_TERMS` 必須補齊 13 語系（`zh-TW`／`en-US` 例外，走 `lib\i18n\locales\*.json`），否則 i18next 會回傳 key 本身。

## 模型計算層契約（R38，1.0.126）

- **禁止對大型陣列使用展開運算子**：`Math.max(...arr)`／`Math.min(...arr)` 在 20 萬點即拋 `RangeError`（本機 Node 實測 100,000 OK／200,000 失敗；Hermes 上限更低）。功率序列、軌跡、歷史紀錄一律用單次迴圈或 `reduce` 求極值。
- **功率序列的取樣間距一律以「移動時間」推估**：`powerHistory` 只涵蓋移動中的樣本，`record.duration` 含暫停。任何以 `duration / samples.length` 推導視窗長度的地方（如 `lib\ftp-recommendation.ts` 的 20 分鐘視窗）都必須改用 `movingTime ?? duration - totalPausedSec`。
- **統計函式不得回傳 `NaN`**：任何「除以樣本數」或「除以總數」的地方都要先判斷分母 > 0（例：`lib\tss-calc.ts` 的 `calculatePeriodStats` 在 `ifValues` 為空時回 0）。
- **模型版本格式**：`YYYY.MM.DD`，可選 `.N` 序號與 `-rN` 修訂號（內建為 `2026.08.24-r3`）。比較一律走 `lib\model-update-contract.ts` 的 `isModelVersionNewer`（內部 `parseModelVersion` 轉成 [年,月,日,序號,修訂號]）。**新增版本字串時務必確認 `VERSION_PATTERN` 能吃下**，否則 `isModelVersionNewer` 會靜默回 false（R38 前的實際狀況：遠端模型更新從未生效）。
- **模型更新的節流只記「成功取得回應」**：`lib\model-update-service.ts` 的 `lastCheckAt` 必須在 `response.ok` 之後才寫入，否則一次離線／逾時會讓更新停滯 7 天。所有可恢復錯誤一律 `reportRecoverableIssue("[ModelUpdate] …", error)`，禁止空 `catch {}`。
- **個人化校正必須與主模型共用同一組輸入**：`lib\supply-calibration.ts` 的汗率校正基準身高必須來自個人檔案（`riderHeightCm`，預設 `DEFAULT_CALIBRATION_RIDER_HEIGHT_CM = 175`），不可硬編碼，否則校正倍率會與 `calculateSweatLoss` 的 BSA 不一致。
- **MET 坡度加成**：`lib\power-calc.ts` 的 `estimateMETFromSpeed` 為「每 1% 坡度 +3%、上限 +50%」（`1 + Math.min(0.5, gradePct * 0.03)`，僅 `gradePct > 2` 生效）。
- **功率公式的三角函式等價改寫**：`calculatePower` 以 `sinθ = t/√(1+t²)`、`cosθ = 1/√(1+t²)`（`t = grade/100`）取代 `Math.atan` + `Math.cos` + `Math.sin`；改動時必須以 `tests\model-calculation-hardening.test.ts` 的參數網格與舊實作逐點比對。
- **軌跡距離**：`lib\track-point-quality.ts` 的 `trackPointDistanceM` 對 ≤1 km 走等距圓柱近似（相對誤差 < 0.1%），超過才回退 Haversine；`filterTrackPointBatch` 對已排序批次直接沿用原陣列（不得改動呼叫端陣列）。
- **交付一致性檢查的編碼陷阱**：Hermes 把含非 ASCII 的字串存成 **UTF-16**，用 `bundle.toString("utf8").includes(marker)` 檢查中文標記會誤判 `MISSING`；必須同時比對 `Buffer.from(marker, "utf8")` 與 `Buffer.from(marker, "utf16le")`（見 `.tmp\r38-delivery-check.cjs`）。
- **死碼處理原則**：`lib\auto-pause-fsm.ts`（`AutoPauseFSM`）、`lib\activity-estimation-calibration.ts`、`lib\tss-calc.ts` 的 `calculatePeriodStats`／`calculateAdaptiveFTP`／`getRecoveryRecommendation`、`lib\supply-loss-round.ts` 的 `calorieStartedAtMs`／`waterStartedAtMs` 目前皆無呼叫端，已標 `@internal` 保留（依第 3 條「門面移除、底層保留」），**不得直接刪除**。

## 背景定位啟動契約（R35，Android 14＋ BAL）

- **所有前景服務啟動都必須來自使用者手勢，或至少確認 App 位於前景**：`startLocationUpdatesAsync({ foregroundService })` 會走 Android started-service API；非前景啟動會被判為 background activity launch（`BAL_BLOCK`）並可能使 Task 被系統拆除。
- `lib\background-location.ts` 提供唯一守衛 `canStartForegroundService()`（`AppState.currentState === "active"`）。新增任何背景啟動入口時，**必須**先過此守衛，再加上 `backgroundLocationConsentAccepted` 同意閘門。
- 分層規則：
  - 使用者手勢路徑（Start 按鈕 → `startBackgroundLocationTrackingWithDiagnostics`）：可請求權限。
  - 自我修復路徑（`ensureBackgroundLocationTracking`，由回前景／精度切換／低電量降級／崩潰恢復觸發）：**不得**請求權限，且必須共用 single-flight Promise。
  - 模式切換（`setBackgroundLocationTrackingMode`）：只讀 `getForegroundPermissionsAsync()`，缺權限直接回報失敗，交由 UI 提示。
- 症狀對照：實機 logcat 若出現連續 `REQUEST_PERMISSIONS`／`GrantPermissionsActivity` 與 `ActivityTaskManager ... (BAL_BLOCK) result code=102`，代表有未受守衛保護的啟動路徑；守衛測試見 `tests\background-tracking-consent-gate.test.ts`。

## 技術組成

- **前端**：Expo SDK 57 / React Native 0.86.3 / React 19.2.3 / expo-router（`app/` 扁平路由，`app/(tabs)/` 為分頁）、NativeWind 4 + Tailwind 3、i18next（`lib/i18n/`）、React Native Web（`npm run build` = `expo export --platform web`）。
- **原生**：`plugins/*.cjs` config plugin（`with-remove-boot-completed-receivers.cjs`、`with-android-release-optimization.cjs`），`app.config.ts` 設定 `targetSdkVersion 36` / `minSdkVersion 24`、release 啟用 R8。
- **後端依賴**：無自建伺服器；路線服務直接呼叫外部 API（Brouter `trekking`／`fastbike`、OSRM `routed-bike`、OpenStreetMap Overpass）。
- **測試**：Vitest 2.1.9（`vitest.config.ts` 排除 `tests/jest/**`）；`jest.config.cjs` 為歷史遺留，勿混用。
- **套件管理器**：pnpm（`.npmrc` = `node-linker=hoisted`；`pnpm-lock.yaml` 不入版控，repo 內有 `yarn.lock`）；CI 用 pnpm 9.12.0 + Node 22。

## 檔案結構（真實專案）

```
app/            路由與畫面（_layout.tsx 為根佈局，含 ExternalGpxReceiver）
app/(tabs)/     map.tsx（~5,300 行，主地圖/騎乘邏輯）、settings.tsx、navigate.tsx、index.tsx
components/     leaflet-map.tsx、supply-modal.tsx 等 UI
lib/            純邏輯層（background-location.ts ~1,800 行、route-service.ts、gpx-parser.ts、settings-context.tsx、poi-layer.ts、i18n/）
hooks/ types/ constants/
tests/          150 個 *.test.ts（含大量原始碼掃描守衛測試）
plugins/        Expo config plugin（*.cjs）
references/     docs 與歷史報告
```

## 本專案慣用樣式（修改時務必遵循）

1. **設定遷移範式**：`lib/settings-context.tsx` 以 `xxxSchemaVersion` 欄位 + `migrateXxx(value, schemaVersion?)` 純函式處理舊資料升級；只有「值等於舊預設且版本號過期」才覆寫，使用者手動選擇一律保留。匯出的 `*_SCHEMA_VERSION` 常數**必須宣告在 `DEFAULT_SETTINGS` 之後**（`const` TDZ），物件內使用字面值。
2. **單位與界線**：所有秒數/距離都在 `lib/settings-context.tsx` 定義 `DEFAULT_SETTINGS` 與 `Math.min/max` 邊界；UI 只負責呈現與呼叫 `updateSettings`。
3. **慣例：門面移除、底層保留** —— 使用者可見入口與觸發路徑移除，純邏輯模組保留並標 `@internal`，以降低回歸風險。
4. **錯誤處理**：可恢復錯誤一律 `reportRecoverableIssue("[Module] ...", e)`（`lib/release-safe-log.ts`），不可靜默忽略。
5. **型別**：`tsconfig.json` 為 `strict: true`，禁用 `any`（例外為既有的 `JSON.parse` 結果）；新增 API 需顯式 `type`/`interface`。
6. **外部路由服務**：`RouteResult` 以 `distanceM`／`durationSec`／`steps` 為核心；候選路由一律併行抓取（`Promise.all`）再用純函式決策，決策函式必須可單獨單元測試。

7. **背景追蹤（R11）**：`startBackgroundLocationTrackingWithDiagnostics` 為啟動唯一入口，回傳 `{ ok, failure?, alreadyTracking, backgroundPermissionGranted, recoveredByRetry? }`；缺少「一律允許」**不是**失敗條件（Android 允許前景啟動的 location 型 FGS 在背景定位），只有 `foreground-permission-denied` 才是硬性拒絕。啟動以 `startLocationUpdatesWithRetry` 退避重試（400ms／1200ms），失敗碼由 `BACKGROUND_TRACKING_FAILURE_CODES` 轉成 BG-1..BG-4 顯示給使用者。`ensureBackgroundLocationTracking()` 為自我修復入口（只在 `bgState.isRiding` 且任務未執行時補啟動），呼叫點：AppState 回前景、GPS 精度切換、低電量升降級、騎乘中 90 秒看門狗。
8. **補給提醒時間單一真相（R12）**：一切「是否到期」判定都必須用**絕對時間**。智慧倒數以前景 `SmartSupplyCountdown.*DueAtMs` 為權威（`lib/background-supply-recovery.ts` 的 `resolveSmartSupplyReminderRestore`／`isSmartSupplyReminderDue`／`resolveSmartSupplyDueAtMs`），背景 `smartXxxCountdownDueAtMs` 僅在前景無倒數（行程重建）時接手，最後才退回舊版欄位。間隔提醒的時間型基準一律用**碼表秒數**（背景 `state.movingTimeSec`、前景 `stateRef.current.elapsed`），嚴禁混用 `Date.now() - rideStartedAt` 的牆鐘秒數（會把暫停時間算進去而提前觸發）。
9. **測試檔必須用 `import type` 分開寫**：vitest 以 acorn/rollup 解析，`import { a, type B } from "..."` 這種 inline type 修飾會拋 `Expected 'from', got 'typeOf'`。原始碼（經 babel/metro）可用，但測試檔請寫 `import type { B } from "..."` 或改用原始碼掃描斷言。
10. **背景→前景軌跡接軌（R18）**：背景（鎖屏／切到其他 App）的紀錄來源是 `lib/background-location.ts` 的 TaskManager 任務；它每 **5 秒**才合併寫入 `@bike_bg_track_points`，且回到前景後任務因 `executionInfo?.appState === "active"` 不再執行。因此「回前景只讀一次」必然漏掉尾端 → 一律走 `map.tsx` 的 `drainBackgroundTrackPoints()`（純邏輯在 `lib/background-trail-continuity.ts`），並在回到前景後依 `BACKGROUND_TRAIL_CATCH_UP_DELAYS_MS`（1.5／6／12 秒）再補抓。三條鐵則：
    - (a) 背景批次內 `intervalSec > 0` 代表背景確實有累計移動；若前景是 **automatic** 暫停，必須先 `RESUME` 再套用該批點（reducer 在 `status === "paused"` 只寫 `route`、不累計距離與移動時間）。手動暫停不得被自動恢復。
    - (b) 缺樣本看門狗只在 `isAppForeground` 時生效（`shouldRunMissingSampleWatchdog`），背景暫停判定交給 `advanceBackgroundAutoPause`。
    - (c) 供 `finalizeStopRide` 使用的 ref／callback 必須宣告在它**之前**：`useCallback` 的 deps 陣列在 render 期就會被求值，晚宣告會 TDZ `ReferenceError`。
11. **APK 交付複製（§6.5，2026-10-02 起）**：每次 release 建置產出 APK 後，一律執行 `node scripts/copy-apk-to-worksheet.cjs`（或 `pnpm copy:apk-worksheet`）把產物複製一份到 `C:\Users\YEE\Desktop\工作表`，檔名含版號（`bike_assistant-<versionName>-<versionCode>-<abi>-release.apk`，不覆蓋舊版）。這是 `.clinerules` §6.4 專案邊界的**唯一寫入例外**，因此**不得**用 PowerShell `Copy-Item` 繞過（§6.2），一律走 Node 腳本；腳本會自行比對來源／目的地的 bytes 與 sha256，出現 `COPY MISMATCH` 即視為失敗。腳本預設來源是 Gradle 原位 `android/app/build/outputs/apk/release/app-release.apk`（退回 `build-apk` 時會印提醒），守衛測試 `tests/apk-worksheet-delivery.test.ts` 以 `.tmp/` 沙盒驗證，**測試絕不寫入桌面**。

12. **騎乘中鏡頭／高頻更新節流（R19）**：按下 Start 後的流暢度瓶頸幾乎都在「每個 GPS 取樣都做一次重活」。三條鐵則：
    - (a) **鏡頭命令單一來源**：跟隨置中與 COG 旋轉一律先過 `lib/map-camera-throttle.ts`（`shouldCommandCameraMove`：1.2s＋10m；`shouldCommandBearingChange`：≥8° 立即、否則 1.2s＋1°），且 `components/leaflet-map.tsx` 的 `setCurrentPos` **只更新標記、不移動鏡頭**。RN 與 WebView 各啟動一個動畫只會互相 cancel（按下開始後抖動的主因）。
    - (b) **WebView 圖層就地更新**：定位標記／精度圈一律 `setLatLng`／`setRadius`，嚴禁每次取樣 `map.removeLayer` + 重建；`animateCamera` 的 `duration` 由 RN 傳入並夾在 0.2–0.6 秒。
    - (c) **成本隨時間成長的寫入要自適應**：崩潰恢復快照用 `resolveRecoverySnapshotFlushDelayMs(pointCount)`（3s 起、每 750 點 +3s、上限 15s）。同理 `Animated.timing(..., { useNativeDriver: false })` 必須以「目標值是否真的改變」守衛，且在 `setValue(0)` 時同步重設目標 ref（否則守衛與實際值不同步，進度條會卡在舊值）。
    - 判讀技巧：`heading-up` 會讓 `map.setBearing()` 每次取樣旋轉整張 leaflet-rotate 地圖，是單價最高的操作；`map.on('moveend')` 也會因「程式置中」而觸發（`loadPoiMarkersForBounds` 已用 `shouldRefreshPoiForBounds` 擋掉重複查詢）。
13. **APK 建置路徑與版號驗證（R19 補充）**：若因同步鎖檔使用 `-I .tmp/relocate-app-build.gradle`（`:app` 的 `buildDir` 改到 `android/app/build-apk`），**原位 `android/app/build/outputs/apk/release/app-release.apk` 可能仍是上一版**；`.tmp/copy-apk.cjs` 以原位優先，會驗到舊檔。正確順序：build → `node .tmp/promote-apk-<version>.cjs <version>`（推廣到原位＋`.tmp` 備份、印 `PROMOTE OK`）→ `.tmp/apk-verify-<version>.cmd`（ABI／badging／簽章）→ `node scripts/copy-apk-to-worksheet.cjs <version> <code>`（`COPY OK`）。確認新版的方法：`aapt2 dump badging` 的 `versionCode`／`versionName` 與 APK 的 mtime／bytes。
    - 建置啟動方式（R22）：長達 11 分鐘的 Gradle 不要綁在工具終端上跑，用 `.tmp/launch-build-<version>.cmd`（`start "build" /min cmd /c ...` 完全脫離）＋ `.tmp/build-status-<version>.cmd`（唯讀：`tasklist` ＋ `check-build-log.cjs` 收尾）輪詢，並把 Gradle 輸出重導到 `.tmp/build-<version>.log`。**判斷「修正是否真的進到 APK」用 Metro 的模組數**：log 內的 `Android Bundled ... (N modules)`，新增一個 `lib/` 模組時 N 會 +1（R20 2217 → R22 2218）。
14. **補給／補水倒數的熱路徑（R21／R22，實機卡頓反覆回歸的區域）**：這是「按下開始後卡頓」被回報三次的地方，三條鐵則：
    - (a) **倒數文字**：R52 起倒數顯示已由 `components/supply-progress-panel.tsx`（memo 葉節點，自行訂閱 `useRideLiveReadings()`）承接；原 `components/supply-countdown-text.tsx` 已移除（守衛 `tests/supply-loss-dashboard-ui.test.ts` 斷言 map.tsx 不得再含 `SupplyCountdownText`）。`map.tsx` 不得再持有任何「每秒 state」，否則地圖頁會每秒重繪兩次。
    - (b) **進度條**：嚴禁用 `Animated.timing(..., { useNativeDriver: false })` 由 GPS 回呼驅動（每個取樣都會重啟 500 ms × 60 fps 的 JS 動畫）。一律 `setValue`，且**推送值要先量化**：`resolveSupplyProgressUpdate(lastRef, next)`（`lib/supply-progress.ts`，0.5% 一格），未跨格回傳 `null` 就不得 `setValue`；`setValue(0)` 的每個重設點都要同步把 `last*TargetRef` 歸零。`calorieWidth`／`waterWidth` 的 `interpolate()` 必須 `useMemo`（否則每次 render 都會新建 Animated 節點並重掛監聽器）。
    - (c) **不要在 GPS 回呼裡做「已經有計時器在做」的事**：`triggerIntervalSupplyReminder()` 只由 `setInterval(..., 10_000)` 驅動；`syncSmartSupplyCountdown` 必須以身分比對擋掉重複 `setState`；`setActiveSupplyPlan` 必須以 `createSupplyPlanSignature` 比對內容。
    - 判讀技巧：「補給倒數是不是卡頓主因」要用兩層檢查：①有沒有每秒 state（看 `map.tsx` 有幾個 `setInterval` 會 setState）②有沒有每取樣動畫／每取樣重複計算。目前每秒只有碼表 `TICK`（reducer 直接 `return state`，不會重繪）與 `checkDue`（未到期 0 setState）。
15. **活躍軌跡與高頻顯示更新（R23，「按下開始後越騎越卡」的定案）**：
    - (a) **WebView 活躍軌跡必須分塊追加**：Leaflet 的 `polyline.addLatLng()` 會對**整條** polyline 重新投影並重建 SVG path（O(總點數)）。因此 `components/leaflet-map.tsx` 的活躍軌跡一律以「固定 `TRAIL_CHUNK_SIZE = 200` 點一塊」保存（`makeTrailLayer`），`appendLiveTrailSegments` 只把新點塞進**最後一個未滿分塊**，滿塊才建立新 polyline。**嚴禁**對單一長 polyline 連續 `addLatLng`，也不得每取樣用 `setLatLngs(全量)` 追蹤。
    - (b) **純顯示更新包 `startTransition`**：`map.tsx` 的 `setCurrentPos`／`setLiveTrail`／`setCurrentGrade`／`setIsOffRoute` 這類「每取樣、只影響顯示」的 setState 必須包在 `startTransition`（目前恰好 3 處，由 `tests/ride-runtime-performance.test.ts` 守衛），讓相機命令與輸入處理優先通過。
    - (c) **要判斷「每取樣有沒有偷偷做事」，用兩個唯讀手段**：①在 GPS 回呼行號區間（`map.tsx:3212–4096`）搜 `await`／`void `／`AsyncStorage`／`snapshot`（目前應為零 I/O；唯一 `void` 是受 `shouldResumeFromIdleMonitor` 保護的背景模式切換）②對每個「會把資訊同步去背景」的函式確認它有守衛：`syncSmartSupplyCountdown` 以身分比對、`setActiveSupplyPlan` 用 `createSupplyPlanSignature`、`queueRecoverySnapshot` 用 `resolveRecoverySnapshotFlushDelayMs` 自適應節流。**不要把「有呼叫」直接當成「有成本」**。
    - 判讀技巧：Leaflet 端「只有騎乘中才會卡」且「越騎越卡」幾乎必然是**對全量資料重複投影／重建**（`addLatLng`／`setLatLngs`）；RN 端對應症狀則是每取樣新建陣列或物件打穿 `React.memo`。

16. **補給門檻與騎乘強度（R26：門檻鎖定不變式）**：使用者明示不變式——**本輪門檻一旦算完就不可變動**，只有按下「已補給／已補水」後**下一輪**才重新計算。因此：
    - (a) **強度只能餵在輪邊界**：能量 kcal／水分 mL 門檻由 `lib/smart-supply-plan.ts` 的 `createSupplyPlan` 推導，強度以可選欄位 `SupplyPlanInput.roundEffort`（`RoundEffortSummary`）傳入；**只有** `createSupplyLossRound`／`restartSupplyLossRound`（即確認補給、確認補水、通道開啟、首輪）能提供它。騎乘中的 GPS 回呼一律 `currentRound ?? createSupplyLossRound(...)`，**不得**用即時坡度／速度改寫本輪門檻。
    - (b) **樣本以時間加權累加、只放在 ref**：`lib/supply-round-effort.ts`（純函式、O(1)）的 `accumulateRoundEffort` 只在通過移動判定的樣本呼叫，並存於 `map.tsx` 的 `roundEffortRef`（**不 setState、不寫背景**）。樣本不足 `MIN_ROUND_EFFORT_SEC`（180 秒）時 `resolveRoundEffortSummary` 回 `null` → 兩個負荷皆 0 → 門檻與加入強度修正前**逐位元相同**（零回歸的關鍵設計）。
    - (c) **方向語意**：`effortLoad`（爬坡 `grade/8` 權重 0.62 ＋ 高速 `(v−22)/18` 權重 0.38）→ 能量門檻**下修**（`−34 kcal`）、水分單次量**上修**（`+0.12`，與「補水量＝汗率 × 小口間隔」既有模型同向）；`reliefLoad`（下坡滑行＝負坡度 × 仍有一定速度）→ 反向（`+24 kcal`／`−0.08`）。三者一律再夾回既有科學區間（能量 160–280 kcal、水 100–250 mL）。
    - (d) **持久化與競態**：背景 `smartRoundEffortAccumulator` 只累加（`lib/background-location.ts`），與流失量在 `acknowledgeBackgroundSupplyReminder`／通道切換／提醒開關三處同步歸零；`lib/background-supply-state-guard.ts` 的合併清單必須包含它，否則舊批次會把新視窗蓋回舊樣本；回到前景且前景沒有本輪時以 `normalizeRoundEffortAccumulator` 還原（壞資料一律退化為空）。

17. **按下「開始騎乘」的即時回饋（R29：卡頓隔離排查法）**：
    - (a) **立即段只允許最輕量 State 更新**：`startRideInternal` 進入 `InteractionManager.runAfterInteractions` 之前，只能有 `dispatch({type:"START"})`、`setMapRideActive(true)`、定位模式切換、觸控鎖與鏡頭排程；`initBackgroundState`／`startBackgroundLocationTrackingWithDiagnostics`／位置與天氣預取一律留在延遲區塊，且**不得**在延遲區塊重複呼叫立即段已做的 setter（否則觸發第二次全頁重繪）。
    - (b) **切模式與動鏡頭要分開**：`selectLocationCameraMode(nextMode, { deferRecenter })` 的第二參數可只切模式、不下鏡頭命令。按下開始時用 `selectLocationCameraMode("heading-up", { deferRecenter: true })`，鏡頭改由 `scheduleRideStartCameraRecenter()` 在 `RIDE_START_CAMERA_DELAY_MS = 500` 後 `recenterForLocationMode("heading-up")`，避免與 expo-location 首次定位回傳的鏡頭命令同幀互搶（兩個動畫會互相 cancel）。計時器存於 `rideStartCameraTimerRef`，`finalizeStopRide()`、卸載 Cleanup effect 與排程函式本身共 3 處清除。
    - (c) **8 組探針**：`console.time/timeEnd` 標籤固定為 `StartRide_Permission`、`StartRide_Immediate`、`StartRide_Deferred_Total`、`StartRide_Deferred_Sync`、`_Location`、`_Weather`、`_BackgroundState`、`_BackgroundTracking`，每輪騎乘各輸出一次，實機可由 logcat／Metro 直接判讀哪一段 > 100ms。維護時請以 `tests/ride-runtime-performance.test.ts` 為守衛（標籤數量與立即／延遲段界線都以原始碼掃描斷言）。
    - 判讀技巧：**不要憑感覺猜瓶頸**。先用探針把「按下 → UI 有回饋」切成可量測節點；若立即段仍慢，先懷疑「立即段偷偷 await／重複 setState」，再懷疑鏡頭命令與定位回傳互相 cancel（同幀兩個 `animateCamera`），最後才懷疑 render 成本。

18. **定案複核：用 Gradle `UP-TO-DATE` 證明「交付 APK ＝ 現行原始碼」（R29 落地）**：改動定案（原始碼凍結）後，再跑一次同一支 `assembleRelease`（`.tmp/build-apk-<ver>-r4-relocated.cmd`）：
    - (a) 若 `:app:createBundleReleaseJsAndAssets`、`:app:packageRelease`、`:app:assembleRelease` **全部 `UP-TO-DATE`**，代表 Gradle 記錄的輸入雜湊與現行原始碼完全相同 ⇒ 目前這顆 APK 就是現行程式碼的產物（免重建、免重新交付）；任一任務不是 `UP-TO-DATE` 就必須重新 promote／驗證／交付。
    - (b) 輔助證據：`.tmp/r29-delivery-check.cjs`（原位／relocated／`.tmp` 備份／桌面四份 sha256 相同 `DISTINCT_SHA=1`，且解開 `assets/index.android.bundle` 後可查到本輪專屬字串）、`.tmp/r29-source-freshness.cjs`（`NEWER_THAN_APK=0`）。
    - (c) `tests/` 不進入 App bundle：建置後才修改測試檔不會使已交付的 APK 失效；反之，**app code 一旦再改就必須重跑同一支 build 並重新交付**。
    - 判讀技巧：多輪建置的 log 要保留並以 `-r2`／`-r3`／`-r4` 區分（同一支腳本內容），必要時用 `node .tmp/r29-task-grep.cjs <log> ":app:createBundleReleaseJsAndAssets" ":app:packageRelease"` 直接比對任務狀態，避免把「上一輪的 APK」誤當本輪產物。

19. **開始騎乘 commit 優先序與量測（R30；修正 R29 未量到畫面提交的缺口）**：1.0.118 實機仍回報按下 Start 立即卡頓，故「重複 setter／鏡頭互搶就是根因」不可再視為已證實；R29 的 `console.time` 未量 React commit。本輪契約：
    - (a) START、`mapRideActive`、相機模式、觸控鎖透過 `useTransition` 排低優先序，按鈕忙碌狀態需合併 `isStarting || isRideStartTransitionPending`，防止 transition 尚未提交時重複點擊。
    - (b) 在開始回呼記錄 `StartRide_ReactCommit`，只有 `state.status` commit 為 `active` 的 effect 才 `console.timeEnd`；**不得**只以 setter 呼叫 duration 冒充 React render/commit duration。實機 logcat / Metro 數值是判讀新證據。
    - (c) `pendingRideStartInitializationRef` 持有非同步初始化 callback；只在 active commit 後由 effect 交給 `InteractionManager.runAfterInteractions`，避免互動排程執行時間早於畫面 commit。**所有** `Location.getLastKnownPositionAsync()`（包含不等待的預取）都必須在此 callback 內，transition 前不呼叫 Native API。task cleanup 取消排程，callback 入口與每個 await 後仍比對 `rideStartSequenceRef`；停止騎乘清除 pending callback。
    - (d) 啟動重設空的 liveTrail、grade、補給 alert 時回傳既有 state 引用（空值 no-op），並同步 refs；避免沒有資料變更卻新建陣列／物件造成 React subtree 重繪。以 `tests/ride-runtime-performance.test.ts` 守衛此契約。
    - (e) 靜態守衛與 bundle 字串不能代替實機驗收；若實機仍卡，先讀 `StartRide_ReactCommit` 與各 deferred 節點數值，再依量測查明 component render、Native API 或 WebView 的真正瓶頸，不再預設根因。

20. **Start 按鍵與 Native 權限呼叫必須跨過 UI commit（R31；修正實機仍卡）**：1.0.119 實機仍回報卡頓。R30 雖把 `isStarting` 移出 MapScreen，但按鈕的 event handler 在 `setIsBusy(true)` 同一 JS call stack 立即呼叫 `onStart()`；`startRideInternal` 先呼叫 `Location.hasServicesEnabledAsync()`／permission API。React 尚未 commit / paint busy feedback 時，Native bridge 已啟動，按鈕仍可能看似瞬間凍結。契約：
    - (a) `components/start-ride-button.tsx` 是 `React.memo` 葉節點，busy state／重入 ref 均留在元件內；press handler 僅同步鎖定＋`setIsBusy(true)`，不可直接執行 `onStart()`。
    - (b) `useEffect` 確認 busy state 已 commit 後才 `InteractionManager.runAfterInteractions`，再跨一個 `requestAnimationFrame` 呼叫 `onStart()`；cleanup 必須取消尚未執行的 task／frame。使用者先看到開始中回饋，permission/location Native API 不得與 press 同 call stack。
    - (c) `MapScreen` 不得持有 `isStarting`／`useTransition` pending 等純按鈕狀態；開始必要 Ride/追蹤/模式 state 一次同步 batch。保留 `startingRideRef` 作父層防重入保險。
    - (d) 以 `tests/ride-runtime-performance.test.ts` 守衛元件 `memo`、busy local state、InteractionManager＋下一 frame、press callback 無 `onStart()`，以及 MapScreen 無 busy state/transition。
    - (e) 測試與 bundle 不是實機驗收；1.0.120 實機驗收要觀察按下後可見 busy 狀態是否先出現、UI 能否立即滑動，再觀察 permission prompt；若仍卡，下一步把權限預檢移出 button press path／分析 Android 原生 trace，不再只調 InteractionManager 延遲時間。

21. **R31 最新 Release 建置與交付**：版本 1.0.120／10120；`.tmp/build-apk-1.0.120.cmd` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`，4 個 `PLAY_UPLOAD_*`；不跑 `expo prebuild`。最後 source build 1m26s，隨後凍結複核 57s，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`，`BUILD SUCCESSFUL`／`GRADLE_EXIT=0`。原位 APK `android/app/build/outputs/apk/release/app-release.apk`；備份 `.tmp/app-release-1.0.120-arm.apk`；54,243,616 bytes，sha256 前 16 碼 `cbf5bf2f6cc5545a`；ABI 雙 ARM、minSdk 24／targetSdk 36、V2 上架簽章驗證通過；Hermes bundle markers `StartRideButton`／`InteractionManager`／`requestAnimationFrame` 均 FOUND；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.120-10120-arm-release.apk` → `COPY OK`。實機結果待使用者。

npx tsc --noEmit                                        # 型別檢查（預期只剩 4 個既有殘留檔錯誤）
npx vitest run <keyword> --reporter=basic                # 單一模組（輸出請重導向到檔案再讀）
npx vitest run --pool=forks --maxWorkers=1 --minWorkers=1 # 全專案（即 npm test）
git stash push -u                                        # 需要證明「失敗是否為既有」時
```

## 已知既有問題（不是本次改動造成）

- `npx tsc --noEmit` 固定 4 個錯誤，全部來自根目錄殘留檔：`Database.ts`（缺 `expo-sqlite`）、`RideScreen.tsx`（缺 `react-native-maps`、`react-native-uuid`、`useSystemBrightnessAsync` 已更名）。
- 全專案測試固定 4 個失敗檔（已用原始 HEAD `git stash` 重現）：`readability-contrast-ui`、`app-health-guardrails`、`activity-replay-and-local-markers`、`settings-reset-ui`。
- 已於 R29 排除的非既有失敗（守衛與新契約不同步）：`tests/map-heading-stability-ui.test.ts` 第 3 個測試原本斷言立即段的字面 `locationCameraModeRef.current = "heading-up";`／`setLocationCameraMode("heading-up");`（另一輪還曾斷言 `selectLocationCameraMode("heading-up")`）。R29 把立即段改走 `selectLocationCameraMode("heading-up", { deferRecenter: true })`（ref／state 由該 helper 內部的 `locationCameraModeRef.current = nextMode;`／`setLocationCameraMode(nextMode);` 更新）後，這些舊字面已不存在 → 誤報 1 failed。**修正方式：改為斷言新契約**（完整呼叫字串＋`if (!options?.deferRecenter) recenterForLocationMode(nextMode);`＋helper 內的 `nextMode` 賦值），而不是放寬成前綴比對。**教訓：原始碼掃描型守衛在「同一 API 增加可選參數」「行為搬到 helper 內」時一定會誤報，改動呼叫端與 helper 後務必同步 `tests/` 內的同名字面。**
- 建置輸出目錄與桌面同步（2026-10-02 已解除）：1.0.112 首次建置時，桌面 Google Drive（`GoogleDriveFS.exe`）在 `android/app/build/outputs/apk/release` 內留下並持有空目錄 `.tmp.driveupload`，導致 Gradle `:app:packageRelease` 拋 `Failed to clean up output files for task ':app:packageRelease'`（重跑無效）。當時的暫時解法是 init script `.tmp/relocate-app-build.gradle` 把 `:app` 的 `buildDir` 換成 `android/app/build-apk`。**使用者已解除雲端同步 → 預設輸出目錄恢復可寫**（`.tmp/restore-apk-to-default-dir.cjs` 探測通過、APK 已還原至 `android/app/build/outputs/apk/release/app-release.apk`），一般建置請直接用 `.tmp/build-apk-1.0.112.cmd` 這條（不加 `-I`）；`.tmp/relocate-app-build.gradle` 僅在同步程序又開始鎖檔時作為備援。**但 2026-10-02 09:0x 又觀察到原位 `app-release.apk` 消失（只剩 `output-metadata.json`／`baselineProfiles`，目錄 mtime 08:43），且 `工作表` 內多出一份 07:18 的同尺寸副本 → 交付前務必先確認原位檔案存在，缺少時先跑 `node .tmp/restore-apk-to-default-dir.cjs <version>` 還原，再執行 §6.5 的複製。**
