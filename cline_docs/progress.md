# 進度紀錄（progress.md）

- 更新時間：2026-12-02（**R135：優化空間盤點＋根目錄清理（零程式碼變更，不觸發建置）**）

## DONE（R135：優化空間盤點＋根目錄清理——零程式碼變更）

- 磁碟盤點（`.tmp/r121-audit-disk.cjs`）：intermediates 已清／`.tmp` 0 MB（13 檔工具白名單）／`outputs` 1,167.8 MB（§7.6 規則保留，下輪建置覆寫）／node_modules 6.8 GB（不可動）／`android/.gradle` 62.7 MB（小，留）／`dist` 4.9 MB（`npm start` web 伺服器用，留）。
- 死碼查證（`search_codebase`）：`nativewind-env.d.ts`／`global.css`／`tailwind.config.js`／`theme.config.js`（＋d.ts）／`eas.json` 皆為**活碼**（`app/_layout.tsx`、`metro.config.js`、`babel.config.js`、`tsconfig.json`、`lib/theme-provider.tsx`、`lib/_core/theme.ts`、`tests/readability-contrast-ui.test.ts` 引用），不可刪。
- 清理（`.tmp/r135-cleanup-root.cjs` → `CLEANUP_OK=1`）：刪除根目錄殘渣 3 檔（`=`、`dot_results.txt`、`test_results.txt`，皆 0 bytes）；根目錄 428.1 MB `智慧單車騎乘助手功能清單與設計要點.zip` 與 `references/` 副本大小一致 → 刪除根目錄副本＝**釋放 428.1 MB**；`ROOT_CLEAN_OK=1`。
- 結論：常規優化（型別債／死碼／效能 P0/P1）已於 R133/R134 收斂（tsc 0 錯／ESLint 0-0／254 檔 1500 tests 0 failed）；剩餘＝map.tsx 5,840 行生命週期抽離（**緩辦已固化**）＋需使用者決策（BLE prebuild 專輪／影片好友後端／Play 上傳 1.0.205 AAB／實機驗收）。
- 本輪性質：零程式碼變更、不 bump 版號、不觸發建置交付（R130 慣例）。
- 更新時間：2026-12-02（**R134：§7.7 效能瓶頸盤點——TICK 路徑 memo 子元件 props 身分穩定化＋1.0.205/10205 三變體建置交付**）

## DONE（R134：效能盤點＋props 身分穩定化＋1.0.205 三變體建置交付）

| 項目 | 內容 |
| --- | --- |
| 接手需求 | 使用者指名「效能修復全程自動（審計→排序→修復→每步驗證→建置交付），不需使用者確認（保留最小改動契約）」；map.tsx 生命週期抽離維持緩辦、settings／ride-detail／background-location 已於 R132 收斂 |
| 只讀審計 | `.tmp/r134-audit.cjs`＋`r134-audit2.cjs`＋`r134-deep*.cjs` 五支彙整腳本一次輸出：檔案規模 top20／計時器平衡（setInterval 13／clearInterval 22 無失衡）／10 個訂閱葉節點 100% memo 合規／FlatList 視窗化齊全／展開運算子 6 處命中**全為註解**（0 產品碼殘留）／lib fetch 9 處全有逾時／`findNextRouteTurn` 有 250m 上限＝O(window)／eta-banner 的 AsyncStorage 載入 deps=`[isActive]`（偽陽性）／segments effect deps=`[state.records]`（低頻）／GPS handler 熱路徑輕量／paid APK 57,659,596／bundle 5,982KB（before 基線） |
| 審計結論 | **八大類＋九項重點＋六場景全數盤點，無新增 P0/P1 瓶頸**；唯一可修 P2＝每秒 TICK dispatch 使 MapScreen 每秒重協調，而 `handlePause`／`handleConfirmCustomSupply` deps 含 `state.elapsed`（每秒重建）＋3 個內聯箭頭 props——打破 RideControlButtons／SupplyAlertModal／SportPickerModal 三個 memo 子元件身分，使其每秒空轉重渲染 |
| P2 修復（5 編輯點） | 冪等腳本 `.tmp/r134-props-identity.cjs`（7 個替換恰好一次、括號平衡驗證、`R134_PROPS_OK=1`）：①`handlePause` 改 `stateRef.current.elapsed`＋deps `[dispatch]` ②`handleConfirmCustomSupply` body 兩處改 `stateRef.current.*`＋deps `[]` ③④⑤`onOpenSportPicker`／`onTogglePanel`／`onClose` 內聯箭頭改具名 `useCallback`（handleOpenSportPicker／handleTogglePanel／handleCloseSportPicker）——全部零行為變更等價替換 |
| 新增守衛 | `tests/r134-props-identity.test.ts`（4 tests）：state.elapsed deps 禁令＋具名 useCallback 契約＋三消費者 memo 契約 |
| 驗證 | `tsc --noEmit` **0 錯**（TSC_EXIT=0）；改動檔 ESLint **0 errors**（LINT_EXIT=0）；全專案 ESLint **0 errors 0 warnings**；新守衛 **4 passed**；版號測試 **6 passed**；全量 Vitest **254 檔／1500 tests 0 failed**（R133 為 253/1496；+1 檔 +4 tests 即本輪守衛）；web export 完成（dist mtime 2026-12-02T03:58Z） |
| 版號 | 1.0.204/10204 → **1.0.205/10205**（`.tmp/r134-version.cjs` 六檔 **12 處全套用**、`VERSION_SYNC_OK=1`、無殘留） |
| 建置 | `.tmp/r134-build.cmd`（分離啟動 `.tmp/r134-launch.cmd`）→ 六任務 `BUILD SUCCESSFUL in 29m 55s`、**GRADLE_EXIT=0**（883 任務：193 executed／690 up-to-date；log `.tmp/build-1.0.205.log`） |
| 產物驗證 | `.tmp/r108-verify-apks.cjs` → **`VERIFY_ALL_OK=1`**（三變體 1.0.205/10205／LABEL／ABI arm64-v8a＋armeabi-v7a／APK V2 `51766319dfd24ed0`／AAB jarsigner＋SHA1 `1C:8E:BA:...`）；pika ×3 **`PIKA_GUARD_OK=1`** |
| 產物 bytes | paid APK **57,659,644**（`6f41fa7b0b3bee76`）／free **57,659,648**（`c6c21199b083b12e`）／subscription **57,659,664**（`097dbb92d18f3dc9`）；AAB 51,902,505（`7cd0d0ca42ff00ae`）／51,902,514（`aa968f880ccda140`）／51,902,584（`2cbfefe2dc216674`） |
| 凍結複核 | `.tmp/r134-recheck.cmd` → **`BUILD SUCCESSFUL in 3m 21s`**、GRADLE_EXIT=0、912 UP-TO-DATE、六關鍵打包任務全 `UP-TO-DATE` ⇒ 交付產物＝現行原始碼 |
| 交付（D:\工作表） | **APK COPY OK ×3**（先刪 1.0.204 三檔）＋**ZIP OK ×3**（26,735,788／26,735,567／26,735,408 bytes；LINE Keep 由使用者手動上傳）＋**AAB COPY OK ×3**（先刪舊 AAB） |
| §7.6 清理 | `cleanup-build-artifacts.cjs` 釋放 **3,705.5 MB**（intermediates 3,705.3 MB＋.tmp 非白名單，保留 11 白名單） |
| §0.4 失誤檢討（本輪 **5 次**觸發 §1.6，最嚴重輪次） | ①plan.md 重複寫入 6 份（重複展開 editor）②③④審計／建置等待／.clinerules 編輯三批重複展開（40+ 副本，其中 .clinerules 實際重複插入 11 份）⑤`node -e "..."` 引號被 PowerShell 吃掉（§1.6 地雷清單第一條重犯）。**根因**＝回應生成時同一呼叫區塊被複製貼上，且「中斷」報告不等於「未執行」（多個副本實際落地）。**防再犯已固化**：`.clinerules` §1.6 **R134 增補**（送出前逐條清點／同檔多編輯點＝1 腳本／editor 上限 3 且不同檔／中斷後單一彙整驗證／長時任務中限 1 等待＋2 實質呼叫）；.clinerules 重複 11 份以冪等腳本 `.tmp/r134-rules-dedup.cjs` 去重為 1 份（`DEDUP_OK=1`） |
| 效能瓶頸盤點現況 | **無新增瓶頸**；既有待辦：TICK 每秒 dispatch → MapScreen 每秒重協調（結構性，葉節點已 memo、本輪 props 身分已穩定化，完全移除需實機量測埋點再評估）；map.tsx 生命週期區塊抽離（緩辦、契約已固化） |
| 待實機驗收（由使用者安裝 APK） | ①騎乘中控制按鈕／補給提醒 Modal／運動選擇器行為完全不變（純結構優化）②三變體安裝與既有功能回歸 |

## DONE（R133：生命週期區塊處理＋1.0.204 三變體建置交付）

| 項目 | 內容 |
| --- | --- |
| 接手需求 | 使用者指名處理「剩餘＝map.tsx 生命週期耦合區塊（高風險緩辦，已記錄）」＋§7.7 免確認全流程（審計→排序→修復→每步驗證→建置交付） |
| 只讀審計 | `.tmp/r133-audit.cjs`：map.tsx 5,825 行／50 useEffect／141 useRef／11 setInterval（clearInterval 19 配對充足）／AppState ×2（remove ×4）／**熱路徑複製 0 殘留**／components timer 契約全合規／useRideLiveReadings 訂閱 10 葉節點（map.tsx 不訂閱）。深讀 watchdog（L3452 每秒 O(1) 純函式）／AppState 進背景（L1067）／回前景（L4904，低頻）／drain/catch-up（L4323/L4895）／cleanup（L5201 全鏈身分穩定） |
| 審計結論 | **生命週期區塊無新增效能瓶頸**（低頻／O(1)／清理齊全）；其「抽離」屬結構債而非效能修復——依 §7.7 最小改動契約維持緩辦，並以守衛測試固化位置契約（`tests/r133-type-debt.test.ts` 生命週期區塊必須保留於 map.tsx 的斷言） |
| 真實修復（P0） | **R129 抵達語音誤植 bug**：`lib/use-gps-handler.ts` L785 `settings.voiceGuidanceEnabled`（AppSettings 無此欄位，any 掩蓋）→ runtime 傳 undefined 使 R89 抵達語音**自 R129 起靜默失效**；改為 `settings.ttsEnabled`（與其他 speak* 一致，恢復 R89 意圖） |
| 真實修復（P1 型別債清零） | **8 檔 54 處 any → 具名型別**（全部編譯期等價替換、零行為變更）：map.tsx ×3（`SupplyItem`／`SupplyPlan`／`triggerValue ?? +∞` 與原 NaN 比較行為等價）、`lib/use-gps-handler.ts` ×40（Props 介面 10 處＋Refs 介面 31 處全數具名化——`AppSettings`／`RideState`／`RideAction`／`RideSession`／`RideTrackPoint`／`TrackQualityPoint`／`SupplyPlan`／`SupplyCountdownRound`／`SupplyItem`／`LiveElevationFilterState`／`SupplyIntervalTracker`／`RoundEffortAccumulator`／`SmartPowerSavingManager`／`LeafletMapHandle`／`WeatherData`／`Location.LocationObject`＋新增 `type LiveTrailPoint`／`type SupplyItemTracker`；冪等腳本 `.tmp/r133-refs-types.cjs`＋part2，`APPLIED=39／REFS_TYPES_OK=1`）、navigate.tsx ×4＋ride-summary-modal.tsx ×2（`ThemeColorPalette`，R110 慣例）、ride-session-recovery.ts ×2（`navigationTarget?: RideSession["navigationTarget"]`＋`validateRideSession(unknown)`＋narrowing）、route-service.ts ×4（`OsrmStep` 最小介面）、src/globals.d.ts ×3（`unknown`）；**ride-context.tsx `type RideAction` → `export type RideAction`**（hook 介面依賴） |
| 順帶修復 | `tests/map-timer-cleanup.test.ts` 移除 R132 遺留的未使用 `backgroundSource`（ESLint warning 清零） |
| 新增守衛 | `tests/r133-type-debt.test.ts`（11 tests）：7 檔型別位置 any 清零＋GPS handler 介面具名型別契約＋ride-context 匯出 RideAction＋生命週期區塊位置契約＋抵達語音 ttsEnabled 防回歸 |
| 驗證 | `tsc --noEmit` **0 錯**（39 個型別替換全相容）；`npx eslint .` **0 errors 0 warnings**；`r133-type-audit` **TOTAL_BAD=0**；目標測試 **17 passed**（r133 11＋版號 6）；全量 Vitest **253 檔／1496 tests 0 failed**（R132 為 252/1485；+1 檔 +11 tests 即本輪守衛）；`expo export --platform web` → `Exported: dist` |
| 版號 | 1.0.203/10203 → **1.0.204/10204**（六檔 14 處 `VERSION_SYNC_OK=1`；版號測試 6 passed） |
| 建置 | `.tmp/r133-build.cmd`（分離啟動）→ 六任務 `BUILD SUCCESSFUL in 15m 21s`、`GRADLE_EXIT=0` |
| 產物驗證 | `.tmp/r108-verify-apks.cjs` → **`VERIFY_ALL_OK=1`**（三變體 1.0.204/10204／LABEL／ABI arm64-v8a＋armeabi-v7a／APK V2 `51766319dfd24ed0`／AAB jarsigner＋SHA1 `1C:8E:BA:...`）；pika ×3 **`PIKA_GUARD_OK=1`** |
| 產物 bytes | paid APK **57,659,596**（`ef7d68baad1b044b`）／free **57,659,600**（`534d0b3ce639f139`）／subscription **57,659,616**（`99da009757f47346`）；AAB 51,902,573（`2993efcb17e58b26`）／51,902,589（`aff625102e319e2b`）／51,902,658（`4b591c79e0761072`） |
| 凍結複核 | `.tmp/r133-recheck.cmd` → **`BUILD SUCCESSFUL in 1m 8s`**、`GRADLE_EXIT=0`、六關鍵任務（createBundle×3／package×3／assemble×3）**全 `UP-TO-DATE`**（909 UP-TO-DATE）⇒ 交付產物＝現行原始碼 |
| 交付（D:\工作表） | **APK COPY OK ×3**（先刪 1.0.203 三檔）＋**ZIP OK ×3**（26,735,632／26,735,441／26,735,283 bytes；LINE Keep 由使用者手動上傳）＋**AAB COPY OK ×3** |
| §7.6 清理 | `cleanup-build-artifacts.cjs` 釋放 **3,705.4 MB**（intermediates 3,705.3 MB＋.tmp 非白名單，保留 6 白名單） |
| §7.7 效能盤點現況 | **無新增瓶頸**；葉節點 memo 契約 100% 合規；熱路徑複製 0；map.tsx 生命週期耦合區塊＝**已處理（審計證實無效能瓶頸＋契約固化）**，結構抽離維持緩辦（量化依據：watchdog 每秒 O(1)／AppState 低頻／drain 回前景才跑——抽離無使用者可感知收益、守衛測試遷移風險高） |
| 技術債現況 | **已處理**：型別債清零（54 處 any，§3.1 全產品碼合規）＋抵達語音 bug＋map-timer-cleanup 遺留 warning。**剩餘（既有待辦）**：map.tsx 生命週期區塊結構抽離（緩辦、契約已固化）——settings.tsx／ride-detail.tsx／background-location.ts 已於 R132 收斂 |
| §0.4 失誤檢討（本輪 2 次觸發 §1.6） | ①修復批次工具呼叫重複展開 5 次（editor／run_commands）——實害一次（ride-context.tsx `export export` 語法錯誤，已修）；②wait-build 腳本 `timeout /t 15`＋execSync 拋錯後原參數重發多次。**根因**＝回應撰寫時對落地狀態不確定以重發代替驗證（§1.6 R129 第 1 條重犯）＋守候腳本等待實作錯誤。**防再犯已固化**：`.clinerules` §1.6 **R133 增補**（同回應同參數呼叫 ≤1、批次修改後必單一彙整驗證、同檔編輯合併單次呼叫、守候等待禁用 timeout／execSync 改 ping）——**R132 檢討當時未固化進 .clinerules，本輪補固化** |
| 待實機驗收 | ①抵達目的地時語音播報恢復正常（R129 起失效，本輪修復）②自訂補給品距離觸發行為不變 ③三變體安裝與既有功能回歸 |

## DONE（R132：結構債抽離＋1.0.203 三變體建置交付）

| 項目 | 內容 |
| --- | --- |
| 接手狀態 | 上一 session 完成 `lib/background-state.ts`（步驟 5）與 `hooks/use-power-saving-settings.ts` 建立但未驗證接線；本輪先以 `.tmp/r132-resume-check6.cjs` 彙整驗證落地狀態（解構含 `resetPowerSavingSettings`、舊 manager import／ref／state 全移除、tsc 0 錯） |
| 步驟 3（settings hook） | 接線確認完整（settings.tsx 3,840→3,799 行）；`settings-update-throttle` **5 passed** |
| 步驟 4（ride-detail 抽離） | 新增 `components/ride-detail-parts.tsx`（226 行）：`ActivitySummaryHeader`／`CoreActivitySummaryGrid`／`DetailCell`＋`detailStyles`＋`partsStyles`（8 個專屬樣式 key 值完全一致）；ride-detail.tsx **3,900→3,697 行（−203）**；孤兒 import 清理（`translatedDetailLabel`／`formatPaceFromKmh`／`type SportType`）；工具 `.tmp/r132-part-extract.cjs`（寫回前 18 項驗證：括號平衡、舊定義移除、JSX×2 保留） |
| 步驟 4 守衛同步 | `activity-media.test.ts`（定義斷言→import＋新檔；`t("detail.summary")` 改讀新檔）、`ride-detail-jsx-safety.test.ts`（核心摘要格四字串改讀新檔）；目標 5 檔 **33 tests 全過** |
| 步驟 6 全量驗證 | `tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**（清除步驟 5 遺留的孤兒 `backgroundSource` 宣告）；全量 Vitest **252 檔／1485 tests 0 failed**；`expo export --platform web` → `Exported: dist` |
| 全量修復過程 | 首輪全量 3 failed（皆為步驟 3／5 抽離的守衛歸屬遺留）：`settings-reset-ui`（`powerSavingManagerRef`→`await resetPowerSavingSettings()`）、`map-timer-cleanup`（8 個背景狀態同步斷言改讀 `lib/background-state.ts`）、`background-tracking-self-heal`（`state.isRiding = false` 改讀 background-state.ts）——以冪等 Node 腳本（`.tmp/r132-guards-fix*.cjs`，寫回前驗證）同步後全量重跑 **0 failed** |
| 版號 | 1.0.202/10202 → **1.0.203/10203**（六檔 `VERSION_SYNC_OK=1`：app.config ×3＋package.json＋build.gradle ×2＋兩個版號測試＋r108-verify 斷言；版號測試 6 passed） |
| 建置 | `.tmp/r132-build.cmd`（分離啟動）→ 六任務（assemble×3＋bundle×3）`BUILD SUCCESSFUL in 25m 12s`、`GRADLE_EXIT=0`、747 UP-TO-DATE（log `.tmp/build-1.0.203.log`） |
| 產物驗證 | `.tmp/r108-verify-apks.cjs` → **`VERIFY_ALL_OK=1`**（三變體 PACKAGE／VERSION 1.0.203/10203／LABEL／ABI arm64-v8a＋armeabi-v7a／APK V2 `51766319dfd24ed0`／AAB jarsigner＋SHA1 `1C:8E:BA:...`）；pika ×3 **`PIKA_GUARD_OK=1`** |
| 產物 bytes | paid APK **57,659,672**（`b42e714f8cd6e8ff`）／free **57,659,676**（`2b73156733cfff3e`）／subscription **57,659,692**（`aae22a7f826abf12`）；AAB 51,902,428（`baa96b716a2c05f8`）／51,902,437（`6ac461dec1c9989f`）／51,902,505（`e1b781aa2e18fb40`） |
| 凍結複核 | `.tmp/r132-recheck.cmd` → **`BUILD SUCCESSFUL in 2m 2s`**、六關鍵任務（assemble×3＋bundle×3）**全 `UP-TO-DATE`** ⇒ 交付產物＝現行原始碼 |
| 交付（D:\工作表） | **APK COPY OK ×3**（先刪 1.0.202 三檔）＋**ZIP OK ×3**（26,735,757／26,735,608／26,735,410 bytes；LINE Keep 由使用者手動上傳）＋**AAB COPY OK ×3** |
| §7.6 清理 | `cleanup-build-artifacts.cjs` 釋放 **4,019.4 MB**（intermediates 3,705.3 MB＋.tmp 非白名單） |
| §0.4 失誤檢討（本輪 4 次觸發 §1.6） | ①回應生成時把同一工具呼叫重複展開（editor 19 連發／read_files 數十連發×2／editor 測試編輯重複×2）→ **全部為安全失敗或已落地重複檢查**，實害僅一次（activity-media 第一個 it 內 `const partsSource` 被插入 2 次，以 `.tmp/r132-am-fix3.cjs` 正規化為各 it 一個）；**根因**＝回應撰寫時對「編輯是否已生效」不確定時以重發代替驗證，違反 §1.6 R129 第 1 條；**防再犯**（已於本輪後半徹底執行並固化習慣）：不確定落地狀態→先寫 Node 彙整腳本驗證（單一 run_commands）；批次修改一律 Node 冪等腳本（寫回前驗證＋防重複計數）；每回應同一工具＋相同參數呼叫 **≤1 個** |
| 效能瓶頸盤點現況 | **無新增瓶頸**；既有待辦（`map.tsx` GPS 處理器已是 hook、剩餘生命週期耦合區塊高風險緩辦）；settings.tsx 3,799 行／ride-detail.tsx 3,697 行／background-location.ts 1,715 行（原 2,219）——三檔抽離後均顯著收斂 |
| 待實機驗收 | ①設定頁「自動省電」區塊（超時輸入／重設全部）行為不變 ②騎乘詳情頁摘要標題／核心六格／統計格顯示不變 ③三變體安裝與既有功能回歸 |

## DONE（R131：§7.7 全流程＋1.0.202 三變體建置交付）

| 項目 | 內容 |
| --- | --- |
| 審計（只讀） | `.tmp/r131-audit.cjs`＋`r131-verify2.cjs` 一次輸出：檔案大小 top14／15 種 pattern／葉節點 timer 契約／useRideLiveReadings 訂閱點／FlatList 視窗化／fetch 逾時／熱路徑複製／嵌套 for 粗掃／web 產物。**八大類＋九項重點檢查＋六種專項場景全數盤點** |
| 審計結論 | **P0 無新增瓶頸**：TICK 已於 R21/R22 解決（ride-context 註解固化「不能再用牆鐘 timer」＝R124 該項待辦過時）；展開運算子產品碼 **0 殘留**（命中全為註解與定值參數用法，R124 修復完整）；FlatList 視窗化齊全；lib/ fetch 全有逾時（AbortController 12 處）；監聽器全 `subscription.remove()`；GPS handler 熱路徑僅 `slice(-20)`／小視窗 filter＝O(window)；葉節點訂閱架構完整；decimateRoute 已 O(n)（R41）；六場景（低端機／省電／弱網／冷啟動／首頁滑動／前後台）全健康 |
| P3 修復（唯一項） | `components/live-clock-text.tsx` 葉節點補 **React.memo**（§7.6 效能契約合規；props 皆模組級常數身分穩定，父層重繪時整棵跳過）；守衛同步 `tests/ride-runtime-performance.test.ts` +1 斷言（目標測試 37 passed） |
| 記錄債修正 | `cline_docs/systemPatterns.md` L484 過時條文改寫（`supply-countdown-text.tsx` 已由 R52 `SupplyProgressPanel` 取代；守衛 `supply-loss-dashboard-ui` 斷言 map.tsx 不得再含 SupplyCountdownText） |
| 驗證 | `tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **252 檔／1485 tests 0 failed**；版號測試 6 passed |
| 版號 | 1.0.201/10201 → **1.0.202/10202**（versionName ×3＋versionCode 五處＝`VERSIONCODE_FIX_DONE=6`；工具 `.tmp/r131-version.cjs`＋`r131-fix-code.cjs`） |
| §0.4 規則固化 ×2 | ①建置腳本沿用文件舊路徑 `C:\Users\YEE\Desktop\bike_assistant`（已不存在，實為 **`D:\bike_assistant`**）→ cd 靜默失敗＋keystore 404（`validateSigningPaidRelease FAILED`）→ 已修腳本＋**`.clinerules` §6.4 改為「以當前 session 工作目錄為準」**；②單一回應連發數百次相同輪詢觸發中斷 → **`.clinerules` §1.6 R131 增補**（同步守候腳本＝單次 run_commands 自帶輪詢最多 270s／每回應至多 1 次等待且穿插實質工作／啟動後 30 秒內必確認 log 建立） |
| 建置 | `.tmp/r131-launch-build.cmd`（分離啟動）→ 六任務（assemble×3＋bundle×3）`BUILD SUCCESSFUL in 15m 42s`、`GRADLE_EXIT=0`（883 任務：114 executed／769 up-to-date；log `.tmp/build-1.0.202.log`） |
| 產物驗證 | `.tmp/r108-verify-apks.cjs`（版號斷言 10202）→ **`VERIFY_ALL_OK=1`**（三變體 PACKAGE／VERSION 1.0.202/10202／LABEL／ABI arm64-v8a＋armeabi-v7a／APK V2 `51766319dfd24ed0`／AAB jarsigner＋SHA1 `1C:8E:BA:...`）；pika ×3 **`PIKA_GUARD_OK=1`** |
| 產物 bytes | paid APK **57,656,708**（`188bb32f1620e622`）／free **57,656,708**（`22f1fa5f8dad91b1`）／subscription **57,656,728**（`45f4a54028c7a2e6`）；AAB 51,901,337（`98d138886a5c56ea`）／51,901,360（`996542a0428da34c`）／51,901,420（`f95f50aa92d4000d`） |
| 凍結複核 | `.tmp/r131-recheck.cmd` → **`BUILD SUCCESSFUL in 1m 6s`**、34 executed／849 up-to-date、六關鍵任務全 `UP-TO-DATE` ⇒ 交付產物＝現行原始碼 |
| 交付（D:\工作表） | **APK COPY OK ×3**（先刪 1.0.201 三檔）＋**ZIP OK ×3**（26,735,506／26,735,365／26,735,351 bytes；LINE Keep 由使用者手動上傳）＋**AAB COPY OK ×3**；`.tmp` 備份 PROMOTE OK 6/6 |
| §7.6 清理 | `cleanup-build-artifacts.cjs` 釋放 **3,726.4 MB**（intermediates 3,705.2 MB＋.tmp 非白名單，保留 21 白名單檔） |
| 技術債現況 | 已處理：根目錄舊測試殘留 `vitest_json.json` 刪除（R129 修復前的 70 failed 過時輸出）；systemPatterns 過時條文改寫。剩餘（既有待辦）：settings.tsx（3,840 行）／ride-detail.tsx（3,900 行）／background-location.ts（2,219 行）結構抽離＝專輪待辦 |
| 效能盤點現況 | **無新增瓶頸**；既有待辦 3 項（上列結構債）；葉節點 memo 契約現已 100% 合規（live-clock-text 為最後一個未 memo 的計時葉節點） |
| 待實機驗收 | ①地圖頁天氣列時鐘正常每秒更新（行為不變，純結構優化）②三變體安裝與既有功能回歸 |

## DONE（R130：剩餘待辦盤點——零程式碼變更的文件輪）

| 項目 | 內容 |
| --- | --- |
| 盤點 | `.tmp/r130-todo-scan.cjs` → **105 項未勾選**；`.tmp/r130-verify.cjs`／`r130-verify2.cjs` 逐組查證 |
| 高光時刻 ×2（L1006/L1039） | **補勾（重複項）**——宿主 `app/relive.tsx` 已不存在（v2.56 時代重構至 ride-detail）；等價三要素 FOUND：`audit.bestSpeed`（最高時速）／`maxElevation`（最高海拔）／`climbSegments` 爬坡複盤（陡坡挑戰）；與 L1049 已勾項重複 |
| POI 持續顯示 ×3（L1666-1668） | **補勾（重複項）**——L2974 已修復同一問題（進行中騎乘／匯入 GPX／釘選目標的 POI 圖層）；`components/poi-info-card.tsx` 存在且 map.tsx 接線 |
| 權限 Phase 4/5 ×2（L1546-1547） | **補勾（等價實作）**——`settings.tsx:2433` 已掛 `<RidePermissionReadiness />`（權限狀態區塊＝Phase 4；`AppState.addEventListener("change")` 回前景刷新＝Phase 5）；`tests/ride-permission-readiness.test.ts`＋13 語系 `permissions.*` 守衛齊全 |
| 感測器配對虛假狀態 ×1（L653） | **結案**——`lib/sensor-data-manager.ts` 不存在（死碼清理已移除）、map/settings 無引用、BLE 全系列歸檔——虛假配對狀態無宿主 |
| 剩餘 97 項 | BLE 34／影片後端 6／好友後端 8／原生橋接 12＝歸檔（需 prebuild／後端）；實機驗收 11＝§6.1 使用者執行；Play Console／Data Safety／隱私權頁 20+＝使用者帳號端與外部部署 |
| 本輪性質 | 文件盤點輪——**零程式碼變更、不觸發建置**；基線不變（tsc 0 錯／ESLint 0-0／Vitest 252 檔 1485 tests；交付版 1.0.201/10201） |
| 工具 | `.tmp/r130-todo-scan.cjs`／`r130-verify.cjs`／`r130-verify2.cjs`／`r130-todo-apply.cjs`（寫回前後驗證：`CHECK_DELTA_OK=1`，105→97 精確 −8） |

## DONE（R129：GPS 處理器抽離收尾＋1.0.201 三變體建置＋交付）

| 項目 | 內容 |
| --- | --- |
| 接手狀態 | 上一 session 已完成 `lib/use-gps-handler.ts`（~1,306 行）抽離＋map.tsx 接線，但 40 個守衛測試失敗（斷言歸屬 map→hook）＋6 處功能遺失＋ESLint 60 warnings |
| 功能還原（map.tsx） | ①pin 導航開始補回 `setPinRouteInfo(null)` ②`handleResolvePinAddress` 2 個 `Alert.alert` → `setPinAddressNotice`（R86）③updateWeather 補回降雨檢查 `checkRainProximityRef.current?.(lat, lon)`（R89）④`environmentLoad: 0` → `current.currentEnvironmentLoad`（R82） |
| 功能還原（hook） | 跟隨鏡頭命令移除 `zoom: 17`（R81）；轉彎放大改 `TURN_ZOOM_BOOST`（原硬編 18） |
| 測試同步 | ~26 個守衛測試檔斷言改指向 hook（`refs.` 前綴）或正確層（watchdog／偏離重置／降雨主體留 map.tsx）；rain-forecast 同步 `?.` |
| ESLint 清理（59→0） | 死檔 `lib/use-ride-lifecycle.ts` 移除（備份 `.tmp/r129-removed/`）；hook unused imports／解構清理（介面欄位保留）；`Array<T>` → `T[]`；空介面 → `type UseGpsHandlerReturn = Record<string, never>`；background-location 死碼 2 行；group-ride-session 重複 import 合併；16 個測試檔 unused 變數；turn-indicator 斷言改 ref 寫入模式 |
| 驗證 | `tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **252 檔／1485 tests 0 failed**；版號測試 2 檔 6 tests 全過 |
| 版號 | 1.0.200/10200 → **1.0.201/10201**（app.config ×3＋package.json＋build.gradle ×2＋兩個版號測試＋r108-verify 腳本） |
| §0.4 規則固化 | `.clinerules` §1.6 增補 R129 三條硬性檢查點（①結果遺失先驗證落地 ②無輸出先讀 log 本身 ③批次腳本一次到位） |
| §7.6 清理 | intermediates 0 MB（上輪已清）＋.tmp 白名單 87 項 0.6 MB |
| 建置 | `.tmp/r129-build.cmd`（分離啟動）→ 六任務 → **BUILD SUCCESSFUL in 14m 10s、GRADLE_EXIT=0** |
| 產物驗證 | `r108-verify-apks.cjs` → **VERIFY_ALL_OK=1**（三變體套件／1.0.201/10201／LABEL／ABI／V2 簽章 `51766319dfd24ed0...`／AAB SHA1 `1C:8E:BA:...`）；pika **PIKA_GUARD_OK=1 ×3** |
| 產物 bytes | paid APK **57,656,652**（`06be37ca25023498`）／free **57,656,656**（`27850f3433881459`）／subscription **57,656,672**（`f954c171a2db8388`）；AAB 51,901,301（`196a5f110376d43b`）／51,901,299（`425c68ae07d066fd`）／51,901,367（`f483ac9e72dfab87`） |
| 交付（D:\工作表） | **APK COPY OK ×3**（舊 1.0.200 已清理）＋**ZIP OK ×3**（26,735,692／26,735,522／26,735,508 bytes；LINE Keep 由使用者手動上傳）＋**AAB COPY OK ×3** |
| 凍結複核 | `.tmp/r129-recheck.cmd` → **BUILD SUCCESSFUL in 1m 9s、GRADLE_EXIT=0**，六關鍵任務（assemble×3＋bundle×3）**全 UP-TO-DATE** ⇒ 交付產物＝現行原始碼 |
| §7.7 效能盤點 | 本輪完成 R128 P0 結構重構第一部分（GPS 處理器 ~1,300 行自 map.tsx 抽離，map 5,822 行）；**本輪無新增瓶頸**；剩餘結構債（settings.tsx／background-location.ts／map.tsx 生命週期）列待辦 |
| 待實機驗收 | ①GPS 軌跡／儀表／坡度／轉彎指示 ②釘選搜尋提示在畫面上方 ③降雨語音 ④補給補水坡度帶入 ⑤手勢縮放不復位 |

## DONE（R127：熱門路線功能 1.0.200／10200 三變體建置＋交付）

| 項目 | 內容 |
| --- | --- |
| **需求** | 熱門路線搜尋（Overpass／TDX／自訂 URL 三來源）、設定頁三欄輸入、導航頁搜尋與載入、13 語系 i18n、測試守衛 |
| **版號同步** | 1.0.199/10199 → **1.0.200/10200**（六處：`app.config.ts` version/versionCode/runtimeVersion、`package.json`、`android/app/build.gradle` ×2、兩個版號測試） |
| **驗證** | `tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **251 檔／1465 tests 0 failed**；`expo export --platform web` → `Exported: dist` |
| **建置** | `.tmp/r127-launch-build.cmd`（分離啟動）→ 六任務（`assemble*/bundle*` ×3 變體）；log `.tmp/build-1.0.200.log`：**`BUILD SUCCESSFUL in 2m 17s`、883 任務：34 executed／849 up-to-date、`GRADLE_EXIT=0`** |
| **產物驗證** | `.tmp/r127-verify-apks.cjs` → **`VERIFY_ALL_OK=1`**：三變體 PACKAGE／VERSION 1.0.200/10200／LABEL／ABI（arm64-v8a＋armeabi-v7a 各 26 原生庫）／V2 簽章 `51766319dfd24ed0...`／pika `PIKA_GUARD_OK=1` |
| **產物 bytes** | paid APK **57,650,052**（`3982a3b0e81cd6a4`）／free **57,650,056**（`c38bfafe8b11692f`）／subscription **57,650,072**（`1e12872f722fb650`）；AAB paid **51,894,768**（`70177b91202a75f7`）／free **51,894,765**（`adf950318e5cb1e4`）／subscription **51,894,850**（`066dbd0b303ea889`） |
| **凍結複核** | `.tmp/r127-recheck.cmd` → **`GRADLE_EXIT=0`、2m 17s、883 任務：34 executed／849 up-to-date、12 個關鍵打包任務全部 `UP-TO-DATE`** ⇒ 交付產物＝現行原始碼產物 |
| **交付** | **APK COPY OK ×3**（先刪舊 1.0.199）：`D:\\工作表\\bike_assistant-1.0.200-10200-arm-release.apk`＋`-free-`＋`-subscription-`；**ZIP OK ×3**（26,732,240／26,732,221／26,732,446 bytes；LINE Keep 由使用者手動上傳）；**AAB COPY OK ×3** |
| **§7.6 清理** | `cleanup-build-artifacts.cjs` → **intermediates 3705.1 MB 釋放**；.tmp 白名單制清理（保留 6 檔） |
| **§7.7 效能瓶頸盤點** | 只讀審計完成 → **P3 已修復**（展開運算子由 R124 修復、守衛通過）、**P2 已修復**（history.tsx + climb-pro-preview.tsx 加 `initialNumToRender`/`windowSize`）、**P1 為假陽性**（專案用 `subscription.remove()` 正確清理）、**P0 記錄待辦**（map.tsx 結構重構高風險） |
| **§7.7 前後對比** | P2：climb-pro-preview FlatList 首屏渲染 100% → 6 項（`initialNumToRender={6}`）；P3：產品碼 0 殘留展開運算子（守衛通過）；P1：監聽器全數 `subscription.remove()` 清理 |
| **待實機驗收** | ①導航頁熱門路線搜尋（單車/登山切換、名稱搜尋、結果列表、載入導航）②設定頁三欄 TDX ClientId/Secret、自訂網址輸入③匯入路線後 GPX 正確預覽與導航 |

- 更新時間：2026-11-25（**R126：效能修復免確認＋修復後直接建置規則固化（§7.7 第三次明示；文件與規則輪）**）

## DONE（R126：§7.7 免確認規則固化）

| 項目 | 內容 |
| --- | --- |
| `.clinerules` §7.7 第 1 點 | 「審計結果經使用者確認後才動工」→「審計後**直接依排序修復，不需使用者確認**（第三次明示）」 |
| `.clinerules` §7.7 第 9 點 | 「確認後再修改、每步驗證」→「**直接修改、每步驟證、修復後直接建置（免確認）**」：審計排序後直接動工；每步驗證；**修復完成後直接進入建置交付**（版號 bump＋三變體六任務＋驗證＋APK/zip/AAB 交付＋凍結複核，同樣免確認）；保留第 7 點限制（不引入行為/UI 變更；必須變更行為時停下來說明） |
| `.clinerules` §7.7 標題 | 加註「＋同日第三次明示『修復免確認、修復後直接建置』」 |
| `.clinerules` §0.3／§7 表格 | 摘要 ⑥ 與 7.7 列同步「免確認直接修復→修復後直接建置交付」＋「免確認直接修復、每步驗證，修復後直接建置交付」（表格列首編輯因 old_text 筆誤「步驟證」失敗一次，已以檔案實際文字重試成功） |
| 效果 | 從下輪起：只讀審計→排序→**直接修復**→每步驗證→**直接建置交付**，全程不需使用者確認（除非修復需要行為變更） |
| 驗證 | 讀回 §7.7 標題／第 1／9 點、§0.3、§7 表格；舊「經使用者確認後才動工」與舊表格「確認後再修改並每步驟證」文字已全部移除（ALL_OLD_GONE=true）；5 項新規則關鍵字全命中 |

## DONE（R125：三變體建置＋交付）

| 項目 | 內容 |
| --- | --- |
| 版號同步 | 1.0.198/10198 → **1.0.199/10199**（六處：`app.config.ts` version/versionCode/runtimeVersion、`package.json`、`android/app/build.gradle` ×2、兩個版號測試、`.tmp/r108-verify-apks.cjs`；工具 `.tmp/r125-version.cjs` 寫回前後驗證 → **VERSION_SYNC_OK=1**） |
| 版號測試 | `expo-go-runtime-compat`＋`android-device-compatibility-plugin` → **2 檔／6 tests 全過** |
| 建置 | `.tmp/r125-build.cmd`（分離啟動 `.tmp/r125-launch-build.cmd` 的 `start /min`）→ 六任務（`assemble*/bundle*` ×3 變體）；log `.tmp/build-1.0.199.log`：**`BUILD SUCCESSFUL in 37m 53s`、883 任務：193 executed／690 up-to-date、`GRADLE_EXIT=0`**；`createBundle*ReleaseJsAndAssets` ×3 **EXECUTED**（R124 修復確實進 bundle） |
| 產物驗證 | `.tmp/r125-verify.cjs` → **`VERIFY_ALL_OK=1`**：三變體 PACKAGE／VERSION 1.0.199/10199／LABEL／ABI（arm64-v8a＋armeabi-v7a 各 26 原生庫）／V2 簽章 `51766319dfd24ed0...`／pika `PIKA_GUARD_OK=1`／AAB jarsigner＋SHA1 `1C:8E:BA:...` 全 OK |
| 產物 bytes | paid APK **57,618,532**（`2a536f3c1a34bb84`）／free **57,618,536**（`19099cf2f3727bfc`）／subscription **57,618,552**（`bfac5825591afde5`）；AAB 51,879,843／51,879,855／51,879,945（`1ebf5cd9fcc720ea`／`2487cdcf8d2761df`／`3dde2dad21e62e13`） |
| 凍結複核 | `.tmp/r125-recheck.cmd` → **`GRADLE_EXIT=0`、1m 6s、883 任務：37 executed／846 up-to-date、12 個關鍵打包任務全部 `UP-TO-DATE`** ⇒ 交付產物＝現行原始碼產物 |
| 交付 | **APK COPY OK ×3**（先刪舊 1.0.198）：`D:\工作表\bike_assistant-1.0.199-10199-arm-release.apk`＋`-free-`＋`-subscription-`；**ZIP OK ×3**（26,714,808／26,714,795／26,714,928 bytes；LINE Keep 由使用者手動上傳）；**AAB COPY OK ×3** |
| §7.6 清理 | `cleanup-build-artifacts.cjs` → **intermediates 3,704.4 MB 釋放**；.tmp 白名單清理因輸出檔自鎖 EPERM 中止（不重試，避免誤刪） |
| 待實機驗收 | ①導航頁匯入大型 GPX（數萬點）不再崩潰、路線預覽正常 ②詳情頁開啟超長騎乘紀錄（12 小時級）不崩潰 ③歷史列表滑動順暢 ④坡度剖面／速度曲線圖正常 |

## DONE（R124：§7.7 首輪審計＋修復）

| 項目 | 內容 |
| --- | --- |
| 審計（只讀） | `.tmp/r124-audit-a.cjs` 一次輸出：檔案大小 top14／24 種 pattern 計數／計時器與監聽器平衡／FlatList 參數／產物 stat。**八大類＋九項重點檢查全數盤點**；量測：APK 54.95 MB×3／AAB 49.48 MB×3／web bundle 4,880 KB |
| P0-1（導航頁崩潰風險） | `app/(tabs)/navigate.tsx`：`RoutePreview`（非 memo 子元件，render body 對**無上限的 GPX 點陣列**）`Math.min/max(...lats/lons)` 4 處＋`renderElevationChart` 剖面 3 處 → **改 `minOf()/maxOf()`**（`lib/numeric-aggregate` 單次迴圈，零配置、無參數上限）。R41 已實測 spread 超限拋 RangeError；守衛原本只掃 `lib/` 故漏掉 |
| P1-1 | `app/ride-detail.tsx:905`：`Math.max(...activityEstimatePowerHistory)` → `maxOf(...) ?? 0`（功率序列長度隨騎乘時長成長） |
| P2-1 | `components/activity-elevation-chart.tsx` L32/35、`speed-curve-chart.tsx` L130/131 → 同法替換（後者語意等價：`Math.min(minOf(v) ?? +∞, 0)`） |
| P2-2 | `app/(tabs)/history.tsx` FlatList 加 `initialNumToRender={12}`／`windowSize={7}`（100 筆內，UI 不變） |
| 守衛擴大 | `tests/numeric-aggregate.test.ts`：掃描範圍由「lib 頂層」→「**lib／app／components 遞迴**（.ts/.tsx，排除測試檔）」；offender 回報改相對路徑 |
| 修復原則 | 全部為**等價替換／渲染視窗參數**——零行為變更、零新依賴、UI 完全一致 |
| 驗證 | `tsc --noEmit` 0 錯；`npx eslint .` 0 errors；目標測試 numeric-aggregate 11 passed；**全量 Vitest 251 檔／1465 tests 0 failed**；守衛預檢 `OFFENDERS=[]` |
| 工具教訓 | §1.6 觸發（連續相同 run_commands）→ 收斂為**單一彙整驗證腳本** `.tmp/r124-verify-all.cjs`（一次輸出全部檢查），後續輪次沿用此模式 |

- **前後對比**（§7.7 第 10 點）：
  - 崩潰風險：`Math.min(...lats)` 對大 GPX（>引擎參數上限）**會拋 RangeError → 導航頁崩潰**；修後 maxOf 無上限（10 萬點單元測試案例既有）。
  - 渲染期配置：RoutePreview 每次渲染 **4×N 陣列複製 → 0 份**（N=路線點數；1 萬點路線每次渲染省 4 萬個元素複製）。
  - 歷史列表：首屏渲染筆數 100 → 12（`initialNumToRender`），捲動視窗 21 屏 → 7 屏（`windowSize`）。
  - 包大小：APK/AAB/web bundle 與修復前持平（等價替換）。

## DONE（R123：§7.7 七條執行細則固化）

| 項目 | 內容 |
| --- | --- |
| `.clinerules` §7.7 擴充 | 七條執行細則（使用者明示 2026-11-25）融入，條目 6 → 12：①**執行順序**＝只讀效能審計、不改程式碼、先找 P0、不過早優化 ②**量測指標**＝冷啟動／首屏／FPS／卡頓率／ANR／記憶體峰值／背景 CPU／耗電／網路請求數／包大小；不能量測先加**最小埋點或基準測試** ③八大類保留 ④**九項重點檢查**＝主執行緒阻塞／背景輪詢／喚醒鎖／定位感測器／圖片快取／列表虛擬化／啟動初始化／記憶體泄漏／網路快取與重試 ⑤**六種專項場景**＝低端機／省電模式／弱網／冷啟動／首頁滑動／前後台切換 ⑥排序＝P0 優先 ⑦**修復原則**＝最小改動、不一次重構、不引入新依賴、功能與 UI 一致 ⑧五要素升級**七要素**（問題證據／修改摘要／影響範圍／風險／預期收益／測試方式／回滾方式） ⑨確認後再修改每步驗證 ⑩**前後對比**（不得以「應該變快」帶過） ⑪每次都檢查 ⑫範圍紀律 |
| `.clinerules` §7 表格 | 收尾流程表 7.7 列同步細則關鍵詞（只讀審計／P0／九項重點檢查／六場景／最小改動／七要素／前後對比） |
| 驗證 | 讀回 §7.7（12 點結構）、§0.3、§7 表格三處內容正確；§8 結構完好 |
| 記憶庫 | progress.md（R122＋R123）／activeContext.md（R122＋R123 合併狀態）已更新 |

- 本輪為**文件與規則輪**：僅改 `.clinerules` 與記憶庫，無程式碼變更 → 不改版號、不建置、不交付 APK；**效能瓶頸盤點：本輪無程式變更，無新增瓶頸**；技術債無新增。

## DONE（R122：§7.7 效能瓶頸分析規則固化）

| 項目 | 內容 |
| --- | --- |
| `.clinerules` §7.7 | 新增「效能瓶頸分析（每輪必做）」完整章節（使用者明示 2026-11-25）：八大檢查面向（啟動慢／卡頓掉幀／記憶體高／CPU 耗電發熱／背景任務／主執行緒阻塞／圖片與列表／網路 IO）逐一盤點；按**影響×成本×風險**排序；每項必附五要素（**證據／改法／預期收益／驗證／回滾**）；**確認後再修改並每步驗證**；每次都檢查（無新增瓶頸也要回報，不得略過） |
| `.clinerules` §0.3 | 通用強制規範摘要補 ⑥效能瓶頸盤點（指向 §7.7）；報告要求新增「效能瓶頸盤點現況（新增／待辦／無新增）」 |
| `.clinerules` §7 表格 | 收尾流程表新增 7.7 列（與 §7.6 同為每輪必做、不需使用者提醒） |
| 驗證 | 檔案 1,959 → 1,984 行；8 項關鍵字檢查全 FOUND；三處（§0.3／§7 表格／§7.7）讀回內容正確；§8 結構完好 |
| 記憶庫 | progress.md／activeContext.md 已更新 |

- 本輪為**文件與規則輪**：僅改 `.clinerules`（+25 行）與記憶庫，無程式碼變更 → 不改版號、不建置、不交付 APK；**效能瓶頸盤點：本輪無程式變更，無新增瓶頸**；技術債無新增。

## DONE（R121：§0.4 規則固化＋todo.md 二次盤點）

| 項目 | 內容 |
| --- | --- |
| `.clinerules` §0.4 | 新增「行為失誤檢討必須固化進規則」通用條款（使用者明示 2026-11-24）：修復後必須檢討根因並把防再犯規則寫入 `.clinerules`；含 R121 兩條新規則（editor 單次 ≤6,000 字元拆檔／plan.md 禁預標 DONE） |
| todo.md 二次盤點 | R120 後剩餘 175 項 → **勾選 60 項「已完成」＋結案 29 項（含 1 使用者取消）＋3 區塊歸檔標註**；`APPLIED=89 ARCHIVE_BLOCKS=3 UNCHECKED_NOW=86` |
| 剩餘 86 項如實保留 | BLE／感測器 34、影片後端 6、好友後端 6、實機驗收 14、帳號端 23、權限面板部分取代 2、WorkManager 歸檔 1、高光時刻 2 |
| 驗證 | 重掃 `TOTAL_UNCHECKED=86`（175−89 精確符合）；3 歸檔註記＋R121 段 FOUND；`npx tsc --noEmit` 0 錯 |
| 記憶庫 | plan.md 重置為空表格（R120 收尾格式）、activeContext／progress 已更新 |

- 本輪為**文件與規則輪**：無 `.ts`／`.tsx` 程式碼變更 → 不改版號、不建置、不交付 APK（無新產物）；磁碟優化無可清理項（R120 剛清 3,781 MB，本輪僅新增 5 個小腳本 <20KB）；技術債無新增。

## DONE（R120：todo 盤點＋爬坡／下坡分段複盤，1.0.198／10198）

| 項目 | 內容 |
| --- | --- |
| **需求** | 完成 `todo.md` 所有代辦：盤點 199 項未勾選待辦並實作可完成的項目；接續 R119 補上 Garmin ClimbPro 尚未對標的功能（下坡偵測、爬坡複盤） |
| **待辦盤點** | `.tmp/r120-todo-scan.cjs` 掃出 **199 項**頂層未勾選；分類為「已完成未回勾 ~60／需後端 ~25／需 BLE prebuild ~30／使用者取消 7／需實機驗收 ~15／帳號端操作 ~10」；`todo.md` 檔頂新增 R120 盤點結論表與「已補勾證據」表；`.tmp/r120-todo-check.cjs` 批次**勾選 18 項**（有直接程式碼證據）＋**結案 6 項**（使用者取消的 Play 截圖系列），剩餘 175 項保留未勾選並註明原因（不假完成） |
| **下坡偵測（R120 新增）** | `lib/climb-pro.ts` 重構為**方向對稱狀態機**：新增 `CLIMB_DESCENT_MIN_GRADE_PCT = -3`／`CLIMB_DESCENT_END_GRADE_PCT = -1`、`DescentSegment` 介面、`gradeThresholds`／`buildDirectionalSegment`／`detectDirectionalSegments`（爬坡與下坡共用同一條狀態機，僅門檻符號相反，避免程式碼重複）；匯出 `detectClimbs`（ascent）與 `detectDescents`（descent，分數＝長度 m × 平均坡度**絕對值**，與爬坡同尺度） |
| **爬坡複盤（R120 新增）** | `lib/climb-pro.ts` 新增 `buildClimbProfileFromRoute`（軌跡→剖面：Haversine 逐點累計距離＋海拔缺值沿用前一點＋`clampHaversineTerm` 夾制）；`RideRecord.climbs`／`descents` 新欄位；`saveRecord` 偵測寫入（**all 靈敏度 1500**、無符合段落時維持 `undefined`、純同步計算失敗只回報不阻擋儲存）；`ride-record-normalizer` 正規化保留；`app/ride-detail.tsx` 新增複盤表格（爬坡／下坡兩張表：長度、爬升／下降、平均坡度、分級） |
| **i18n** | `lib/i18n/locales/zh-TW.json`／`en-US.json` 的 `detail` 區塊新增 9 鍵（`climbSegments`／`descentSegments`／`climbSegmentsHint`／`climbIndex`／`climbLength`／`climbAscent`／`climbDescent`／`climbAvgGrade`／`climbCategory`） |
| **測試** | `tests/climb-pro.test.ts` 新增 3 tests（下坡段偵測、同剖面爬坡＋下坡互不干擾、平均坡度不足 −3% 的長下坡不算）＝ **12 tests 全過** |
| **版號同步** | 1.0.197／10197 → **1.0.198／10198**（六處：`app.config.ts` ×3、`package.json`、`android/app/build.gradle` ×2、兩個版號測試、`.tmp/r108-verify-apks.cjs`；工具 `.tmp/r120-version.cjs`，共 12 處替換） |
| **驗證** | `tsc --noEmit` **0 錯**；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **251 檔／1465 tests 0 failed**（R119 為 1462；+3 為本輪新增下坡測試）；`expo export --platform web` → `Exported: dist` |
| **建置** | `.tmp\r120-launch-build.cmd`（分離啟動 `.tmp\r120-build.cmd`）→ 六任務（`assemblePaidRelease assembleFreeRelease assembleSubscriptionRelease bundlePaidRelease bundleFreeRelease bundleSubscriptionRelease`）；log `.tmp\build-1.0.198.log`：**`BUILD SUCCESSFUL in 15m`**、末行 `GRADLE_EXIT=0`（883 tasks：193 executed／690 up-to-date） |
| **產物（1.0.198／10198，全部 V2 憑證 `51766319dfd24ed0...`／AAB SHA1 `1C:8E:BA:...`）** | paid APK **57,618,640 bytes**（sha256[:16] `504c1ac15c19663c`）／AAB 51,879,995（`763eee15d3ff5d56`）；free APK **57,618,644**（`ee75328c868acc3f`）／AAB 51,879,992（`f09e0d4bc2032801`）；subscription APK **57,618,660**（`8fc5b129848f877a`）／AAB 51,880,070（`1475b09b1c59dc37`） |
| **驗證工具** | `.tmp\r108-verify-apks.cjs`（版號斷言 10198）→ **`VERIFY_ALL_OK=1`**（三變體套件名／版號 1.0.198／10198／label／ABI arm64-v8a＋armeabi-v7a／APK 簽章／AAB jarsigner＋SHA1 全對）；`.tmp\r55-pika-check.cjs` ×3 → **`PIKA_GUARD_OK=1`**（`LocationTaskServiceOptions$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 均 FOUND，BG-4 防護未回歸） |
| **凍結複核** | `.tmp\r120-recheck.cmd` → `BUILD SUCCESSFUL in 1m 15s`、`GRADLE_EXIT=0`（883 tasks：37 executed／**846 up-to-date**；三變體 `package*Release`／`assemble*Release`／`bundle*Release` 全 `UP-TO-DATE`）⇒ **交付產物 ＝ 現行原始碼產物** |
| **交付** | `copy-apk-to-worksheet.cjs 1.0.198 10198` → **COPY OK ×3**（先刪 1.0.197 舊 APK）；`compress-apk-for-line-keep.cjs` → **ZIP OK ×3**（26,714,994／26,714,964／26,715,070 bytes，先刪舊 zip）；`copy-aab-to-worksheet.cjs` → **COPY OK ×3**（先刪 1.0.197 舊 AAB） |
| **§7.6 優化** | `cleanup-build-artifacts.cjs` → `INTERMEDIATES_REMOVED=3704.4 MB`（Gradle 快取，下次建置自動重建）。⚠️ `.tmp` 第二階段清理因腳本嘗試刪除**自己正在寫入的 log 檔**而 EPERM（腳本邊界情況，非本輪造成；intermediates 已成功釋放） |

### R120 建置結果

- APK 原位：`android\app\build\outputs\apk\paid\release\app-paid-release.apk`（free／subscription 同構）；AAB 原位：`android\app\build\outputs\bundle\paidRelease\app-paid-release.aab`（§9.3 路徑）。
- 專案內備份與桌面交付：`D:\工作表\bike_assistant-1.0.198-10198-arm-release.apk`、`bike_assistant-free-...`、`bike_assistant-subscription-...`；**LINE Keep zip** `bike_assistant-1.0.198-10198-release.zip` 等三份（§6.6；上傳 Keep 由使用者手動完成）；AAB `bike_assistant-1.0.198-10198-release.aab` 等三份（供 Play 上傳，§8.63 金鑰規則不變）。
- 落地證據：本輪純邏輯與資料欄位新增，**無新增使用者可見 UI 字串需額外標記**（`detail.climbSegments` 等 9 鍵在基礎語系檔，隨 bundle 打包；斷裂防護由 `tests/climb-pro.test.ts` 的 12 tests＋凍結複核 `UP-TO-DATE` 保證）。
- 待實機驗收（由使用者安裝 APK 完成）：①結算後詳情頁出現「爬坡分段／下坡分段」表（長度、爬升／下降、平均坡度、分級）②下坡段與爬坡段互不干擾③舊紀錄（無 climbs／descents 欄位）不出現空表格。

- 更新時間：2026-11-24（**R119：坡度偵測強化＋Garmin ClimbPro 對標＋§1.6 迴圈防護規則（1.0.197／10197）**）

## DONE（R119：坡度偵測強化＋Garmin ClimbPro 對標＋工具迴圈防護規則，1.0.197／10197）

| 項目 | 內容 |
| --- | --- |
| **需求** | ①「以後不要再出現 Cline ran into 6 errors in a row…／Detected 5 consecutive identical calls to `run_commands`；幫我加入 CLINE 規則」②「坡度偵測不準確 請修正」③提供 Garmin ClimbPro／自動爬升完整說明，要求對標 |
| **R118 遺留修復** | 上一輪 `lib/live-grade.ts` 已完成並接線 map／background，版號也同步了 `app.config.ts`／`package.json`／兩個版號測試（1.0.196），但 **`android/app/build.gradle` 漏同步（仍 10195）且從未建置交付**（plan.md 卻標 DONE）——本輪一次性拉到 1.0.197／10197 五處全同步並建置交付 |
| **規則（§1.6）** | `.clinerules` 新增 **§1.6 Tool-Call Loop Guard**：同一工具＋相同參數最多連續 2 次，第 3 次前必須換策略（editor 寫 `.cjs` 腳本／換 `read_files`／`search_codebase`／拆小指令／`cmd /c` 明確包裝）；明列四項本機 PowerShell 引號地雷（`node -e "..."`、`cmd /c "... | findstr"`、`$_`、`head`）；連續 3 次不同策略仍失敗即停止並依 §1.3 回報；長時建置與 log 輪詢的既定做法 |
| **坡度強化（根因）** | `lib/live-grade.ts` 加入 **MAD 海拔離群剔除**（`rejectAltitudeOutliers`＋`medianOf`）：50 m 距離窗內的真實高度差只有約 4 m（8% 坡），單一 ±10 m 的 GPS 垂直跳點就足以把坡度從 8% 拉成 20% 以上——這是「儀表板坡度偶爾暴衝」的主因。門檻：樣本 ≥5、k=3、絕對下限 2 m（平坦時 MAD≈0，沒有絕對下限會把整窗剔光）；剔除後剩 <2 筆則退回普通最小平方 |
| **坡度文件修正** | `map.tsx` 兩處過時註解「距離窗（40 m）＋7 點海拔平滑」→「距離窗（50 m）＋最小平方迴歸（迴歸前 MAD 剔除）」——實際常數從來就是 50 m，且 7 點平滑屬於 `live-elevation-filter`（爬升累計用），不是坡度估計器 |
| **Garmin 對標** | `lib/climb-pro.ts` 分數公式由「長度 km × 坡度 %」改為 **Garmin 官方公式「長度 m × 坡度 %」**；門檻 `CLIMB_SENSITIVITY_THRESHOLDS` 8/16/32 → **1500/3500/8000**；分級 `CLIMB_CATEGORY_SCORES` Cat4 16～HC 80 → **Cat4 8000～HC 64000**；新增 `CLIMB_MIN_AVERAGE_GRADE_PCT = 3`（Garmin 三條件之一的「平均坡度 3% 以上」）。原門檻比 Garmin 寬鬆約 5 倍（Cat4 相當於 Garmin 1600 vs 8000）＝過多小坡被當爬坡、分級偏鬆 |
| **同步** | `settings-context.tsx` 靈敏度註解（1500/3500/8000）、`tests/climb-pro.test.ts`（分級斷言改 Garmin 尺度＋新增公式等價與平均坡度排除 2 tests）、`tests/live-grade.test.ts`（+3 tests：MAD 常數尺度／單一跳點不暴衝／樣本不足不剔除）、`cline_docs/systemPatterns.md` 尺度條文 |
| **驗證** | `tsc --noEmit` **0 錯**；改動檔 ESLint **0 errors 0 warnings**；全量 Vitest **251 檔／1462 tests 0 failed**（R117 為 250／1446；+1 檔／+16 tests）；`expo export --platform web` → `Exported: dist` |
| **建置** | `.tmp\r119-launch-build.cmd`（分離啟動）→ 六任務 `BUILD SUCCESSFUL in 14m 58s`、`GRADLE_EXIT=0`（log `.tmp\build-1.0.197.log`；883 tasks：193 executed／690 up-to-date） |
| **產物（1.0.197／10197，V2 憑證 `51766319dfd24ed0...`／AAB SHA1 `1C:8E:BA:...`）** | paid APK 57,608,616（`a9e74f9b284cc19f`）／AAB 51,877,360（`d4eb221db7c2372e`）；free APK 57,608,616（`a6d61249a8c592f4`）／AAB 51,877,353（`dc67967e2f4dbd19`）；subscription APK 57,608,632（`c636ddabe10a5b9c`）／AAB 51,877,432（`cc2d4e700b764365`） |
| **驗證工具** | `.tmp\r108-verify-apks.cjs`（版號斷言已更新 10197）→ **`VERIFY_ALL_OK=1`**；pika ×3 `PIKA_GUARD_OK=1`（BG-4 防護未回歸） |
| **交付** | APK **COPY OK ×3**＋zip **ZIP OK ×3**（26,713,180／26,713,145／26,713,303 bytes）＋AAB **COPY OK ×3**（舊 1.0.195 已清理） |
| **未實作（誠實記錄）** | Garmin ClimbPro 的「下坡開關」（Edge 專屬，手機價值低）與「爬坡分段複盤」（需活動後分段儲存）列為待辦；自動爬升（Auto Climb）的「垂直速度／模式切換速度」細調未加入設定頁 |

- 更新時間：2026-11-22（**R117：背景持續記錄根因修復＋雨水誤觸＋轉彎指示交付（1.0.195／10195）**）

## DONE（R117：背景持續記錄根因修復＋雨水誤觸＋轉彎指示交付，1.0.195／10195）

| 項目 | 內容 |
| --- | --- |
| **需求** | 使用者七項：①背景／鎖屏記錄持續（對標 Strava）②雨水誤觸畫面 ③永遠可後台記錄 ④長騎乘後閃退且紀錄消失 ⑤路線分析頁體感溫度＋四季穿搭建議 ⑥LINE GPX 匯入前閃「找不到網頁」 ⑦精簡／正常模式顯示下一個路口轉彎方向 |
| **根因（重大發現）** | **AsyncStorage 的 Android SQLite 資料庫預設上限只有 6MB**（`node_modules/@react-native-async-storage/async-storage/android/config.gradle` 的 `getDatabaseSize()`）。本 App 的騎乘紀錄（`@bike_records`，上限 100 筆、每筆含完整軌跡約 15–20MB）＋崩潰恢復快照（主鍵＋備份鍵各一份完整 session）＋背景軌跡快取（`BG_TRACK_KEY`）很容易超過 6MB；**超過之後所有 AsyncStorage 寫入都拋錯**，而 `saveRecord`／背景快取／恢復快照的 catch 只呼叫 `reportRecoverableIssue`（release 為 no-op）→ 背景軌跡不落盤（關螢幕就中斷）、恢復快照不落盤（閃退後救不回來）、騎乘紀錄儲存失敗（「剛才的騎乘紀錄直接消失」）。**這一個根因同時解釋了使用者的①③④三項回報** |
| **修法 1（根因）** | `android/gradle.properties` 新增 `AsyncStorage_db_size_in_MB=100`。已驗證生效：library 產生的 `BuildConfig.java` → `AsyncStorage_db_size = 100L`（即 `100L * 1024L * 1024L`） |
| **修法 2（韌性）** | `lib/ride-context.tsx` 的 `saveRecord`：寫入失敗時先 `clearRideSessionSnapshotKeys()`（清除兩個最大的可捨棄鍵）再重試一次，並以 `record.id` 去重避免重複寫入；仍失敗才回報 |
| **修法 3（降低峰值）** | `lib/ride-recovery/ride-session-recovery.ts` 新增 `buildCompactBackupSession`（等距抽稀至 `RECOVERY_BACKUP_MAX_TRACK_POINTS = 2000`，保留首尾點，統計不變）；備份鍵改存緊湊 session——原本每次寫入都要序列化兩份完整軌跡 |
| **修法 4（雨水誤觸）** | `lib/touch-guard.ts` 的 `shouldAutoLockTouchGuardForRain` **移除 `touchGuardSettingEnabled` 依賴**——降雨防誤觸是保護機制而非偏好，先前要求設定開啟使得關閉該設定的使用者在雨中仍然誤觸 |
| **修法 5（對標 Strava）** | 新增 `lib/background-recording-guard.ts`（`shouldPromptBatteryOptimization`＋旗標讀寫）；`map.tsx` 開始騎乘時引導使用者把電池設為「不受限制」（每個 App 版本一次，`IntentLauncher.ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS`） |
| **修法 6（GPX 雙保險）** | `app/_layout.tsx` 的 `ExternalGpxReceiver` 在匯入前先 `router.replace(EXTERNAL_GPX_FALLBACK_PATH)`——即使 router 因任何原因落到 `+not-found` 也會在同一幀被修正（R115 的 `+native-intent.ts` 攔截仍保留） |
| **第 7 項（轉彎指示）** | R116 程式碼前次 session 已完成但**未建置交付**（`lib/turn-indicator.ts`＋`components/turn-indicator-banner.tsx`＋map 接線＋13 語系 `nav.turnDistanceKm`／`turnDistanceM`＋`tests/turn-indicator.test.ts`），本輪一併驗證並建置交付 |
| **第 5 項（體感／穿搭）** | R114 已實作（`navigate.tsx` 體感恆顯示＋`lib/clothing-advisor.ts` 七級分級＋13 語系 `clothing` 16 鍵）；本輪 bundle 驗證 `dashboard.feelsLike`／`clothing.rainGear` 仍 FOUND，無回歸 |
| **i18n** | 13 個 `core-ui.*.json` 的 dashboard 區塊新增 `batteryOptTitle`／`batteryOptBody`／`batteryOptGo`／`batteryOptLater`（工具 `.tmp/r117-add-i18n.cjs`，錨點用 `feelsLike`，寫回前後驗證既有鍵未丟） |
| **測試** | 新增 `tests/r117-background-recording-hardening.test.ts`（17 tests：gradle 屬性守衛／備份抽稀三面向／電池引導純函式／原始碼接線／13 語系）；更新 `tests/r114-rain-autolock-and-recovery.test.ts`（移除設定依賴）、`tests/ride-context-aggregate.test.ts`（parseStoredRecords 呼叫端 4→5）、`tests/climb-pro-banner.test.ts`（R116 動態讓位） |
| **驗證** | `tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **250 檔／1446 tests 0 failed**；`expo export --platform web` → `Exported: dist` |
| **建置** | `.tmp\r117-launch-build.cmd`（分離啟動）→ 六任務 `BUILD SUCCESSFUL in 14m 49s`、`GRADLE_EXIT=0`（log `.tmp\build-1.0.195.log`） |
| **凍結複核** | `.tmp\r117-recheck.cmd` → `BUILD SUCCESSFUL in 2m 17s`；`package*Release`／`assemble*Release`／`bundle*Release` **全部 UP-TO-DATE**（909 個 UP-TO-DATE 任務）⇒ 交付產物 ＝ 現行原始碼；交付前後 bytes 完全相同 |
| **產物（1.0.195／10195，全部 V2 憑證 `51766319dfd24ed0...`／AAB SHA1 `1C:8E:BA:...`）** | paid APK 57,606,320（`4cf89b50b58b2265`）／AAB 51,876,482（`e2c74c99caf6587f`）；free APK 57,606,320（`1b142b1943abc6e2`）／AAB 51,876,490（`d0d9d46f141b5b74`）；subscription APK 57,606,336（`a8eae2a3e5031d2e`）／AAB 51,876,569（`c248be71b3ee54b9`） |
| **驗證工具** | `.tmp\r108-verify-apks.cjs`（版號斷言 10195）→ **`VERIFY_ALL_OK=1`**；pika ×3 `PIKA_GUARD_OK=1`；`.tmp\r117-ascheck4.cjs` → `AsyncStorage_db_size = 100L`；`.tmp\r117-bundle-check.cjs` → R117／R116／R115／R114 標記全 FOUND，歷史移除項全 ABSENT |
| **交付** | APK COPY OK ×3＋zip ZIP OK ×3（26,712,749／26,712,696／26,712,908 bytes）＋AAB COPY OK ×3（舊 1.0.193 已清理） |
| **§7.6 優化** | `cleanup-build-artifacts.cjs` 釋放 **3,781.1 MB**（intermediates 3,704.1 MB＋.tmp 非白名單） |
| **待實機驗收** | ①長時間騎乘（>1 小時）後結算，紀錄確實存入歷史不再消失 ②鎖屏騎乘軌跡連續、解鎖後補抓完整 ③雨天騎乘畫面自動上鎖（即使設定頁關閉防誤觸）④開始騎乘時出現電池最佳化引導（每版本一次）⑤LINE 點 GPX 不再出現「找不到網頁」⑥導航中上方顯示下一個路口轉彎方向與距離 |

- 更新時間：2026-11-22（**R115：外部 GPX 匯入前閃「找不到網頁」修正（1.0.193／10193）**）

## DONE（R115：外部 GPX 匯入前閃「找不到網頁」修正，1.0.193／10193）

| 項目 | 內容 |
| --- | --- |
| **需求** | 從 LINE 點 GPX 用本 APP 開啟時，匯入成功畫面跳出前會先顯示「找不到網頁」（實際已匯入成功） |
| **根因** | expo-router 把 VIEW intent 傳入的 `content://`／`file://` URI 當深層連結解析，未匹配路由而落到 `+not-found`；隨後 ExternalGpxReceiver 才完成匯入並導航 |
| **修法** | 新增 `app/+native-intent.ts`（重新匯出 `redirectSystemPath`，純邏輯 `lib/external-gpx-route-redirect.ts`）——外部 GPX URI 改寫為根路徑 `/`，router 停在首頁；App scheme 與 https 原樣返回；匯入流程不變（receiver 直接訂閱 RN Linking 取得原始 URI） |
| **驗證** | tsc 0 錯；ESLint 0 errors 0 warnings；全量 Vitest **248 檔／1425 tests 0 failed**（+1 檔 +4 tests 為本輪新增測試） |
| **建置** | `.tmp\build-apk-1.0.193.cmd`（分離啟動）→ 六任務 `BUILD SUCCESSFUL in 13m 47s`、`GRADLE_EXIT=0` |
| **產物** | paid APK 57,597,868（`493d74075e85e1d3`）／AAB 51,871,547（`77d614f4b071ad11`）；free APK 57,597,872（`3c632b74ffc9600e`）／AAB 51,871,534（`93a259c6c6b041cf`）；subscription APK 57,597,888（`f5ee3640eff78cd8`）／AAB 51,871,623（`b7e44b92ec79f4b0`）；`VERIFY_ALL_OK=1`；pika ×3 `PIKA_GUARD_OK=1` |
| **交付** | APK COPY OK ×3＋zip ZIP OK ×3（26,708,180／26,708,061／26,708,373 bytes）＋AAB COPY OK ×3（舊 1.0.192 已清理） |
| **§7.6 優化** | `cleanup-build-artifacts.cjs` 釋放 **3,704.1 MB** |
| **待實機驗收** | ①LINE 點 GPX 開啟不再出現「找不到網頁」②檔案管理員開啟方式正常 ③App 內手動匯入不受影響 |
- 更新時間：2026-11-21（**R114：背景記錄可靠性＋雨水誤觸防護＋體感穿搭建議（1.0.192／10192）**）

## DONE（R114：背景記錄可靠性＋雨水誤觸防護＋體感穿搭建議，1.0.192／10192）

| 項目 | 內容 |
| --- | --- |
| **需求** | ①背景／鎖屏記錄持續（對標 Strava）②雨水誤觸畫面 ③路線分析頁體感溫度＋四季／寒流穿搭建議 |
| **改動** | map.tsx 進背景強制 flush 恢復快照；`isRainyWeatherCode`＋`shouldAutoLockTouchGuardForRain`＋降雨自動上鎖；navigate.tsx 體感恆顯示＋穿搭卡；新增 `lib/clothing-advisor.ts`；13 語系 `clothing` 16 鍵；版號 1.0.192／10192 五處同步 |
| **驗證** | tsc 0 錯；ESLint 0 errors 0 warnings（修復 eta-pacing-store 既有 warning）；全量 Vitest **247 檔／1421 tests 0 failed** |
| **建置** | `.tmp\build-apk-1.0.192.cmd`（分離啟動）→ 六任務 `BUILD SUCCESSFUL in 15m 54s`、`GRADLE_EXIT=0` |
| **產物** | paid APK 57,592,820（`46049ea0085fafe3`）／AAB 51,870,882（`56ef3010d92a0968`）；free APK 57,592,824（`a3fd6bb0028385bd`）／AAB 51,870,894（`d15f6d24dd6cc8dc`）；subscription APK 57,592,840（`324d5baabcb60416`）／AAB 51,870,959（`82ab2e514b00e02a`）；`VERIFY_ALL_OK=1`；pika ×3 `PIKA_GUARD_OK=1` |
| **交付** | APK COPY OK ×3＋zip ZIP OK ×3（26,707,347／26,707,233／26,707,988 bytes）＋AAB COPY OK ×3（舊 1.0.191 已清理） |
| **§7.6 優化** | `cleanup-build-artifacts.cjs` 釋放 **3,703.9 MB**（intermediates＋.tmp 非白名單） |
| **待實機驗收** | ①鎖屏長騎後解鎖軌跡／紀錄連續、閃退可恢復 ②雨天自動上鎖不誤觸 ③體感恆顯示＋穿搭卡四季文案 |


- 更新時間：2026-11-09（**R113 → Play 上傳版號 bump 二連（1.0.191／10191）**）

## DONE（R113：Play 上傳版號 bump 1.0.191／10191）

| 項目 | 內容 |
| --- | --- |
| **背景** | 10190 上傳當下即被占用（送審雖因廣告 ID 宣告失敗，代碼已燒掉）→ bump 1.0.191／10191 |
| **改動** | 版號 bump（五處同步＋verify 腳本斷言）；程式邏輯零改動 |
| **驗證** | 版號測試 6 passed；tsc 0 錯；`VERIFY_ALL_OK=1`；pika ×3 `PIKA_GUARD_OK=1` |
| **建置** | `.tmp\build-apk-1.0.191.cmd`（分離啟動）→ 六任務 `BUILD SUCCESSFUL`、`GRADLE_EXIT=0` |
| **產物** | paid APK 57,571,612（`816ef2a431e9ad23`）／AAB 51,861,415（`98d940376b58e1ee`）；free APK 57,571,616（`c9ddd251d24b4548`）／AAB 51,861,409（`84e513f8d70f41cf`）；subscription APK 57,571,632（`cc8438c7be12b774`）／AAB 51,861,485（`7a5c450fc9db21a7`） |
| **交付** | APK COPY OK ×3＋zip ZIP OK ×3＋AAB COPY OK ×3（舊 1.0.190 已清理） |
| **廣告 ID 宣告** | 付費版／訂閱版＝否（SDK 有閘門從不初始化；Play 發布時自動移除 AD_ID 權限）；免費版＝是＋用途「廣告或行銷」；AAB manifest 含 AD_ID 已驗證 |
| **待使用者** | 捨棄 10189 舊待審變更 → 新正式版上傳 10191 AAB → 100% 送審 |

## DONE（R112：Play 上傳版號 bump 1.0.190／10190）

| 項目 | 內容 |
| --- | --- |
| **背景** | Play 正式版：①版本內無 AAB（錯誤「無法移除所有正式發布階段 APK／AAB」＋裝置 −100% 警告同因）②10189 已被占用（上傳嘗試即占用） |
| **改動** | 版號 bump 1.0.190／10190（五處同步：app.config.ts ×3／package.json／build.gradle／兩個版號測試）；程式邏輯零改動 |
| **驗證** | 版號測試 6 passed；tsc 0 錯；`VERIFY_ALL_OK=1`；pika ×3 `PIKA_GUARD_OK=1` |
| **建置** | `.tmp\build-apk-1.0.190.cmd`（分離啟動）→ 六任務 `BUILD SUCCESSFUL in 27m 51s`、`GRADLE_EXIT=0` |
| **產物** | paid APK 57,571,612（`dcf70dc247082097`）／AAB 51,861,408（`3d43780d38fc321c`）；free APK 57,571,616（`acc9d3e7b45a45e4`）／AAB 51,861,406（`098f6a7bf857b50d`）；subscription APK 57,571,632（`ead53d9b1357079f`）／AAB 51,861,471（`7d99724773a7242d`） |
| **交付** | APK COPY OK ×3＋zip ZIP OK ×3＋AAB COPY OK ×3（舊 1.0.189 已清理） |
| **後續** | 10190 上傳當下被占用 → 見 R113 |

## DONE（R111：ETA 配速表 P0+P1+P2＋團騎＋relay 伺服器）

| 項目 | 內容 |
| --- | --- |
| **需求** | 使用者 2026-11-03：「都幫我做，並且加入後端 relay 服務」——①團騎 APP 功能清單 ②手動目標 ETA 配速表＋超前／落後監控＋滾動修正（P0+P1+P2 全套） |
| **Phase 1 ETA** | `lib/eta-pacing.ts`（706 行純邏輯：目標/預測 ETA、超前落後、追趕速度、五種滾動修正模式＋防抖＋鎖定、三種修正範圍、修正歷史＋復原、順序與可行性檢查）＋`lib/eta-pacing-store.ts`（AsyncStorage）＋`components/eta-pacing-banner.tsx`（memo 葉節點橫幅：ETA 並列＋差值色＋語音冷卻＋修正建議 Alert）＋`app/eta-plan.tsx`（編輯頁）＋`lib/feedback-service.ts` 的 `speakEtaStatus`（獨立函式） |
| **Phase 2 relay** | `server/relay-core.mjs`（純邏輯：房間／成員過期／速率限制／閒置回收）＋`server/index.mjs`（node:http＋ws：WS 轉發、REST 快照、**唯讀追蹤頁 `/track/:code`**）＋`server/package.json`＋`server/README.md`（LAN／雲端部署說明） |
| **Phase 3 團騎** | `lib/group-ride.ts` 擴充（role／kind:sos）＋`lib/group-ride-transport-ws.ts`（RN WebSocket transport，編解碼純函式可測）＋`lib/group-ride-session-store.ts`＋`lib/use-group-ride-session.ts`（hook）＋`app/group-ride.tsx`（建立/加入房間、成員＋角色、聊天、SOS、唯讀連結分享）＋`leaflet-map.tsx` 的 `groupMembers` prop＋`map.tsx` publish/markers 接線＋settings 新增 `groupRideRelayUrl`／`groupRideDisplayName` |
| **i18n** | 13 語系各新增 `eta` 62 鍵＋`groupRide` 40 鍵（工具 `.tmp/r111-add-eta-i18n.cjs`／`r111-add-groupride-i18n.cjs`，寫回前後驗證） |
| **測試** | 新增 6 檔 102 tests（eta-pacing 18／eta-pacing-store 7／eta-pacing-ui 19／relay-core 11／group-ride-transport-ws 5／group-ride-ui 21）；既有 group-ride 8 tests 相容 |
| **驗證** | tsc 0 錯；ESLint 0/0；全量 Vitest **245 檔／1409 tests 0 failed**（+6 檔／+81 tests）；web export OK |
| **建置** | `.tmp/build-apk-1.0.189.cmd`（分離啟動）→ 六任務 `BUILD SUCCESSFUL in 14m 29s`、`GRADLE_EXIT=0`；凍結複核 1m6s 六任務全 `UP-TO-DATE` |
| **產物** | paid APK 57,571,612（`0e78e4c9a281b694`）／AAB 51,861,396（`234a680da05b967c`）；free APK 57,571,616／AAB 51,861,400；subscription APK 57,571,632／AAB 51,861,474——全部 1.0.189／10189 |
| **防護** | `VERIFY_ALL_OK=1`（套件名／版號／label／ABI／V2 簽章／AAB SHA1 全對）；pika ×3 `PIKA_GUARD_OK=1` |
| **交付** | 桌面 9 檔：APK COPY OK ×3＋zip ZIP OK ×3（26,694,496／26,694,441／26,695,022 bytes）＋AAB COPY OK ×3（舊 1.0.188 已清理） |
| **§7.6 優化** | `cleanup-build-artifacts.cjs` 釋放 **3,708.6 MB** |
| **待辦（誠實記錄）** | 語音對講 PTT（需 WebRTC）；摔車偵測→全隊警報（R64 已移除，待使用者確認）；衛星通訊／停車位地圖／俱樂部排行榜／活動發現（需帳號系統）；離畫面指向箭頭；**relay 部署由使用者執行**（`server/README.md`） |

| 項目 | 證據 |
| --- | --- |
| **settings.tsx 抽離** | 新增 `components/settings-controls.tsx`（390 行）：SectionHeader／SettingsCategory／Divider／NumberRow／TextRow／ToggleRow ＋ `settingsControlStyles`（15 樣式，值與原檔一致）；settings.tsx **4,076 → 3,742 行（−334）**；**修復 6 處 `colors: any`（§3.1 違規）→ `ThemeColorPalette`**；移除未使用的 `IconSymbolName` import |
| **根目錄清理** | `tsc_output.txt` 刪除；`智慧單車騎乘助手功能清單與設計要點.zip` 搬移失敗（Google Drive 同步鎖定 EPERM）——**保留根目錄並記錄**，不強求 |
| **死碼盤點** | `lib/background-auto-pause.ts` 判定為**刻意保留（非死碼）**：map.tsx 使用 `normalizeAutoPauseSpeedKmh`／`resolveAutoPauseResumeThresholdKmh`（R95 前景自動暫停）＋3 個測試檔以 `advanceBackgroundAutoPause` 做規格對齊（背景任務本身已不呼叫——R92 契約）；守衛測試固化此判定 |
| **測試** | 新增 `tests/r110-tech-debt.test.ts`（5 tests）；同步 `tests/font-scale-accessibility-ui.test.ts`（rowRight／rowValue 斷言改讀新檔） |
| **驗證** | tsc 0 錯；ESLint 0/0；全量 Vitest **239 檔／1328 tests 0 failed**；web export `WEB_EXIT=0`；`VERIFY_ALL_OK=1`；pika ×3 `PIKA_GUARD_OK=1`；凍結複核 1m24s 全 UP-TO-DATE |
| **建置** | `.tmp/build-apk-1.0.188.cmd`（分離啟動）→ 六任務 `BUILD SUCCESSFUL in 18m 56s`、`GRADLE_EXIT=0` |
| **產物** | paid APK 57,481,732（`23ca035f38154796`）／AAB 51,821,707（`ea4246956c4bf6ab`）；free APK 57,481,736／AAB 51,821,709；subscription APK 57,481,752／AAB 51,821,784——全部 1.0.188／10188 |
| **交付** | 桌面 9 檔：APK COPY OK ×3＋zip ZIP OK ×3＋AAB COPY OK ×3（舊 1.0.187 已清理） |
| **§7.6 優化** | `cleanup-build-artifacts.cjs` 釋放 **3,702.0 MB**（intermediates 3,701.5 MB＋.tmp 暫存） |
| **規則** | `.clinerules` §8.74 紀錄 |

## DONE（§7.6 完成後優化規則＋首次執行）

| 項目 | 證據 |
| --- | --- |
| **規則** | `.clinerules` §7 表格新增 7.6 列＋新增 §7.6 完整條文（磁碟／程式碼／效能契約／範圍紀律／回報五項） |
| **工具** | 新增 `scripts/cleanup-build-artifacts.cjs`（`pnpm cleanup`，支援 `--keep=` 白名單）——之後每輪重用 |
| **首次執行** | 釋放 **3,701.8 MB**（R109 建置重建的 intermediates 3,701.4 MB＋.tmp 暫存）；ESLint 0/0；交付測試 6 passed |

## DONE（R109：磁碟清理＋推力比延伸＋ClimbPro 自動彈出＋map.tsx 抽離）

| 項目 | 證據 |
| --- | --- |
| **A 磁碟清理** | `.tmp/r109-disk-cleanup.cjs`：.tmp 白名單制清除 849 檔 **770.9 MB**＋`android/app/build/intermediates` **5,666.3 MB** ＝ 釋放約 **6.4 GB** |
| **C1a 詳情頁推力比** | `CoreActivitySummaryGrid` 新增 `riderWeightKg` prop（`calculationProfile.riderWeightKg ?? settings.weight`）＋「平均推力比」格（兩處呼叫端）；進階面板新增 DetailCell；`DETAIL_LABEL_KEYS` 補 `平均推力比` |
| **C1b 功率曲線 W/kg** | `training-analysis.tsx` 功率曲線表格新增 W/kg 欄（`calculatePowerToWeightWkg(point.watts, settings.weight)`） |
| **C1c 目標頁推力比卡** | `goals.tsx` 年度統計新增「FTP 推力比」＋「能力等級」兩卡（與設定頁同一套推導：自動估算 FTP 優先）；**語意決策**：FTP W/kg 是當前靜態值，不硬塞進「期間累積」的目標模型 |
| **C2 ClimbProModal** | 新增 `components/climb-pro-modal.tsx`（memo 葉節點）：距前方爬坡起點 ≤400 m 自動彈出完整預覽（分級／統計＋ClimbProPreview 剖面圖）；**同一座山只彈出一次**（`shouldAutoShowClimbModal` 純函式，`lib/climb-pro.ts` 新增 `CLIMB_MODAL_TRIGGER_M`）；越過起點自動關閉（橫幅接手） |
| **B map.tsx 抽離** | 新增 `lib/use-background-tracking-maintenance.ts`：GPS 精度即時切換／90 秒自我修復／電量低自動降級三效果抽離（行為不變）；map.tsx 6,905 → 約 6,810 行並移除 `expo-battery`／`Platform`／`GpsAccuracyLevel`／`setBackgroundLocationTrackingMode` import；**GPS 處理器維持不抽離**（20+ ref/state，風險／效益比極差——既有契約） |
| **i18n** | core-ui 13 語系 ×5 鍵（`training.powerCurveWkg`／`goals.ftpWkg`／`goals.ftpLevel`／`insight.climbModalHint`／`insight.climbModalClose`）＋基礎語系檔（zh-TW/en-US）`detail.avgPowerToWeight`（工具 `.tmp/r109-add-i18n.cjs`，寫回前驗證） |
| **測試** | 新增 `tests/r109-optimizations.test.ts`（13 tests）；同步 3 個守衛測試（`background-tracking-self-heal`／`background-tracking-continuity`／`background-tracking-consent-gate` 斷言改讀新 hook 檔） |
| **驗證** | tsc 0 錯；ESLint 0/0；全量 Vitest **238 檔／1323 tests 0 failed**；web export `WEB_EXIT=0`；`VERIFY_ALL_OK=1`；pika ×3 `PIKA_GUARD_OK=1`；凍結複核 1m22s 全 UP-TO-DATE |
| **建置** | `.tmp/build-apk-1.0.187.cmd`（分離啟動）→ 六任務 `BUILD SUCCESSFUL in 28m 55s`、`GRADLE_EXIT=0`（heap 4096m 下六任務一次建置成功） |
| **產物** | paid APK 57,480,476（`52bb84eae325c2ba`）／AAB 51,821,530（`ad83a3969d371b6d`）；free APK 57,480,476（`3fd7ff061f381fb3`）／AAB 51,821,527（`8f4bfbea63ac6d8c`）；subscription APK 57,480,492（`d7253c981b40c625`）／AAB 51,821,601（`5629ead360418cdf`）——全部 1.0.187／10187 |
| **交付** | 桌面 9 檔：APK COPY OK ×3＋zip ZIP OK ×3（26,653,303／26,653,265／26,653,568）＋AAB COPY OK ×3（舊 1.0.186 已清理） |
| **規則** | `.clinerules` §8.73 紀錄 |

## DONE（R108：推力比 W/kg 功能＋前 session 破損狀態修復）

| 項目 | 證據 |
| --- | --- |
| **需求** | 使用者提供 Garmin「推力比」說明，要求加入功能（即時 W/kg 欄位＋FTP W/kg＋能力等級） |
| **新模組** | `lib/power-to-weight.ts`：`calculatePowerToWeightWkg`（體重夾 20–250 kg、功率 0–3000 W）、`resolveFtpWkg`、`resolvePowerToWeightLevel`（未訓練 <2／初學 2–3／中階 3–4／進階 4–5／精英 5–6／職業級 ≥6＋色碼）、`formatPowerToWeightWkg` |
| **儀表板** | `ride-dashboard-panel.tsx` 的 `DashMetric` 新增 `case "showPowerToWeight"`（`weightKg` prop＝`settings.weight`；未騎乘顯示 `--`）——**修復前 session 缺漏**（欄位已定義但 switch 無 case＝空白格） |
| **設定頁** | `FIELD_LABELS`／`SIMP_FIELD_LABELS` 補 `showPowerToWeight`；「App 估算」區塊新增「FTP 推力比：X.XX W/kg（等級）」 |
| **i18n** | 13 語系 `settingsDetail` 新增 `ftpWkg`＋`levelUntrained`～`levelPro` 6 鍵 |
| **前 session 修復** | tsc 6 錯全修：`live.power`→`live.currentPower`、`simplified-nav-overlay` DEFAULT_FIELDS 補欄位、`settings-context` `next` 補 `: AppSettings` 上下文型別、`route-builder` 移除未用 hook/import、`climb-pro-preview` renderItem 內 useMemo（Rules of Hooks）改直接計算、`map.tsx` 移除半成品 ClimbProModal 引用 |
| **嚴重 bug 修復** | `lib/climb-pro.ts` 的 `CLIMB_SENSITIVITY_THRESHOLDS`（1500/3500/8000）與分數尺度（km×%，Cat4=16）差 100 倍→預設門檻 3500 使爬坡偵測全失效（10 測試失敗）→修正為 all=8／medium=16／high=32 |
| **測試** | 新增 `tests/power-to-weight.test.ts`（12 tests：純函式＋原始碼守衛＋13 語系 i18n 守衛） |
| **驗證** | tsc 0 錯；ESLint 0/0；全量 Vitest **237 檔／1310 tests 0 failed**；web export `WEB_EXIT=0`；`.tmp/r108-verify-apks.cjs` → **VERIFY_ALL_OK=1**；pika ×3 `PIKA_GUARD_OK=1`；凍結複核 1m1s 全 UP-TO-DATE |
| **建置** | 首次六任務在 `:app:packagePaidReleaseBundle` Java heap space 失敗（22m23s）→ `gradle.properties` heap 2048m→4096m 後分兩段重跑成功 |
| **產物** | paid APK 57,475,376（`7ebc0ff2b0641905`）／AAB 51,819,185（`b700d186587530ec`）；free APK 57,475,380（`81f38d393f6d21d2`）／AAB 51,819,181（`659414608f519050`）；subscription APK 57,475,396（`84ebd768ddac0699`）／AAB 51,819,258（`8a98ee62d4165c03`）——全部 1.0.186／10186 |
| **交付** | 桌面 9 檔：APK COPY OK ×3＋zip ZIP OK ×3（26,649,562／26,649,529／26,649,478）＋AAB COPY OK ×3 |
| **規則** | `.clinerules` §8.72 紀錄 |

## DONE（R107：正式 AdMob ID 替換）

| 項目 | 證據 |
| --- | --- |
| **需求** | 使用者提供 AdMob 正式 ID（App ID＋橫幅／插頁／獎勵／原生四單元 ID），替換 R106 的 Google 官方測試 ID |
| **替換** | `lib/app-variant.ts`（5 常數）、`plugins/with-android-app-variants.cjs`（`ADMOB_TEST_APPLICATION_ID` → `ADMOB_APPLICATION_ID`）、`android/app/src/main/AndroidManifest.xml`（APPLICATION_ID meta-data）——三處同步 |
| **測試** | `tests/ads-placement.test.ts` +1（三處必須含正式 ID、不得殘留 `3940256099942544`）；`tests/with-android-app-variants-plugin.test.ts` 同步改名引用；版號同步 5 檔（1.0.185／10185） |
| **驗證** | tsc 0 錯；ESLint 0/0；全量 Vitest **236 檔／1298 tests 0 failed**；web export `WEB_EXIT=0`；`.tmp/r107-verify-apks.cjs` → **VERIFY_ALL_OK=1**（含 `ADMOB_APP_ID=PROD OK` ×3）；pika ×3 `PIKA_GUARD_OK=1`；凍結複核 1m5s 全 UP-TO-DATE |
| **建置** | 六任務 → `BUILD SUCCESSFUL in 29m 12s`；paid APK 57,457,952（`93079ebcd5810e34`）／free 57,457,956（`92c60d2c6a93cc44`）／subscription 57,457,972（`3fb5bac57e77dfe4`）；AAB ×3（`3e2911a4b00b60af`／`e98ddc92f0f4ac61`／`ef745e75a626f932`） |
| **交付** | **COPY OK ×3**（APK）＋**ZIP OK ×3**（26,645,329／26,645,360／26,645,498）＋**COPY OK ×3**（AAB）——舊 1.0.184 已清理 |
| **提醒** | 新 AdMob 單元需數小時～數天開始投放；**絕不可自己點擊廣告** |

## DONE（R106：四種廣告格式＋無廣告獎勵）

| 項目 | 證據 |
| --- | --- |
| **需求** | 使用者要求免費版在合適位置插入橫幅／插頁／獎勵影片／原生四種廣告 |
| **插入位置** | 橫幅＝分頁頂部；插頁＝騎乘結束結算視窗關閉後（15 分冷卻、絕不在騎乘中）；獎勵＝設定頁「看影片→1小時無廣告」；原生＝歷史頁第三筆記錄前（含「廣告」標示） |
| **程式** | `lib/app-variant.ts`（+3 測試 ID＋2 常數）、`lib/ad-free-store.ts`（新）、`lib/interstitial-ad.ts`＋`.web.ts`（新）、`components/native-ad-card.tsx`＋`.web.ts`（新）、`components/rewarded-ad-card.tsx`＋`.web.ts`（新）、`ad-banner.tsx`（無廣告時段隱藏）、map/settings/history 三插入點、i18n 13 語系 `ads` 6 鍵 |
| **驗證** | tsc 0 錯；ESLint 0/0；全量 Vitest **236 檔／1297 tests 0 failed**；web export `WEB_EXIT=0`；`.tmp/r106-verify-apks.cjs` → **VERIFY_ALL_OK=1**；pika ×3 FOUND；凍結複核 1m12s 全 UP-TO-DATE |
| **建置** | 六任務 → `BUILD SUCCESSFUL in 25m 19s`；paid APK 57,457,840（`66086b9ac64d85f6`）／free 57,457,840（`81376b94f083257e`）／subscription 57,457,860（`ed466e5ecb3d88da`）；AAB ×3（`3166fa76cadc0408`／`1b65656db2b77c69`／`482bb60d4d051a1a`） |
| **交付** | **COPY OK ×3**（APK）＋**ZIP OK ×3**（26,645,586／26,645,659／26,645,872）＋**COPY OK ×3**（AAB） |
| **測試** | 新增 `tests/ads-placement.test.ts`（8）＋`tests/ad-free-store.test.ts`（4）；更新 `app-variant-gating`（橫幅無廣告閘門） |
| **待辦** | 使用者提供 AdMob 正式 ID（App ID＋四單元 ID）後替換 `lib/app-variant.ts`＋manifest；新單元需數小時～數天開始投放；不可自己點廣告 |

## DONE（R105：三種付費模式變體＋三個獨立 APK／AAB＋規則改寫）

| 項目 | 證據 |
| --- | --- |
| **需求** | 使用者明示：三種付費模式（免費版／一次付費版／訂閱版）共用同一套程式碼，分開打包成三個獨立的 AAB 與 APK，寫入 CLINE 規則 |
| **變體** | `paid`（一次付費版＝原 standard 改名，基底套件，無廣告）／`free`（免費版＝原 ad 廣告版，`.free` 後綴，有廣告）／`subscription`（訂閱版，`.subscription` 後綴，無廣告） |
| **JS 判定** | `lib/app-variant.ts`：`resolveAppVariant`／`resolveIsFreeVariant`（取代 `lib/ad-config.ts`，備份於 `.tmp/r105-removed/`）；廣告只在 free 顯示 |
| **腳本** | `copy-apk-to-worksheet.cjs`／`compress-apk-for-line-keep.cjs` 三變體化；**新增 `copy-aab-to-worksheet.cjs`**（AAB ×3 交付，`pnpm copy:aab-worksheet`）；CI workflows ×3 更新 |
| **驗證** | tsc 0 錯；ESLint 0/0；全量 Vitest **234 檔／1285 tests 0 failed**；web export `WEB_EXIT=0`；`.tmp/r105-verify-apks.cjs` → **VERIFY_ALL_OK=1**；pika ×3 FOUND；凍結複核六任務全 UP-TO-DATE |
| **建置** | 六任務一次建置（3 assemble＋3 bundle）→ `BUILD SUCCESSFUL in 16m 57s` |
| **產物** | paid APK 57,443,204（`1e4fe41c1ecc9c15`）／AAB 51,801,788（`da420cf98151fd24`）；free APK 57,443,208（`d718d6411d50502a`）／AAB 51,801,792（`ab278fa1a5a4f82b`）；subscription APK 57,443,224（`07e0c29641bd300d`）／AAB 51,801,872（`c9fbfaa088a9e919`）——全部 1.0.183／10183、V2 憑證 `51766319dfd24ed0...`／AAB SHA1 `1C:8E:BA:...` |
| **交付** | **COPY OK ×3**（APK）＋**ZIP OK ×3**（26,637,399／26,637,473／26,637,781 bytes）＋**COPY OK ×3**（AAB）——桌面共 9 個交付檔 |
| **規則** | `.clinerules` **§9 三變體工作流**（9.1 定義／9.2 廣告閘門／9.3 一起修一起打包＝3 APK＋3 AAB／9.4 取捨）＋§8.69 紀錄＋§6.5／§6.6 註記 |
| **坑** | AGP 的 AAB 輸出是 `bundle\<variant><BuildType>\`（如 `paidRelease`），與 APK 的 `apk\<variant>\release\` 不同（已修正腳本與 CI） |

## DONE（R104：雙變體 standard／ad ＋ AdMob ＋ 規則寫入——已被 R105 取代）

| 項目 | 證據 |
| --- | --- |
| **需求** | 使用者明示：另開廣告版 APP（不與原版衝突）、每次功能修正兩個一起修並打包、寫入 CLINE 規則 |
| **架構** | Gradle product flavors：`standard`（`com.jason123453021.bikeassistant`）＋`ad`（`...bikeassistant.ad`＝可並存安裝）；`app_name` 由 flavor resValue 提供；config plugin `plugins/with-android-app-variants.cjs`（prebuild 安全）＋現行 android 手動同步 |
| **廣告** | `react-native-google-mobile-ads@17.3.1`＋Google 測試 ID（`lib/ad-config.ts`）；僅 ad 變體初始化（`resolveIsAdVariant`）；web stub `ad-banner.web.tsx` |
| **腳本** | `copy-apk-to-worksheet.cjs`／`compress-apk-for-line-keep.cjs` 雙變體化（預設兩個都交付）；CI workflows ×3 改 `assembleStandardRelease assembleAdRelease`／`bundleStandardRelease` |
| **驗證** | tsc 0 錯；ESLint 0/0；全量 Vitest **234 檔／1284 tests 0 failed**；web export `WEB_EXIT=0`；`.tmp/r104-verify-apks.cjs` → **VERIFY_ALL_OK=1**；pika 兩變體 FOUND；凍結複核 1m49s 全 UP-TO-DATE |
| **建置** | `BUILD SUCCESSFUL in 13m 46s`；standard **57,442,712 bytes**（`82823590cf784f39`）／ad **57,442,732 bytes**（`9b6061b530614019`）；兩者 1.0.182／10182、arm64-v8a＋armeabi-v7a、V2 憑證 `51766319dfd24ed0...` |
| **交付** | `COPY OK ×2`：`bike_assistant-1.0.182-10182-arm-release.apk`＋`bike_assistant-ad-1.0.182-10182-arm-release.apk`；`ZIP OK ×2`（26,636,601／26,636,364 bytes） |
| **規則** | `.clinerules` **§9 雙變體工作流**（9.1 定義／9.2 廣告閘門／9.3 一起修一起打包／9.4 取捨）＋§8.68 紀錄＋§6.5／§6.6 註記 |
| **環境陷阱** | pnpm 12 無視 `node-linker=hoisted` → `pnpm install --config.node-linker=hoisted`＋重跑 expo-location 補丁＋清 Gradle 快取；AdMob manifest 需 `tools:replace`；v17 `LARGE_ANCHORED_ADAPTIVE_BANNER` |

## DONE（R103：版號 bump 1.0.181／10181 ＋ Play 上傳 AAB）

| 項目 | 證據 |
| --- | --- |
| **需求** | Play 回報「版本代碼 10180 已經使用過了」——R102 的 1.0.180／10180 AAB 上傳嘗試又占用該 versionCode，需再換新代碼重建 |
| **版號同步** | 1.0.180／10180 → **1.0.181／10181**（`app.config.ts` version／versionCode／runtimeVersion、`package.json`、`android\app\build.gradle`、`tests\expo-go-runtime-compat.test.ts`、`tests\android-device-compatibility-plugin.test.ts`）；程式邏輯零改動 |
| **驗證** | 版號測試 2 檔 **6 passed**；`tsc --noEmit` **0 錯**；改動檔 ESLint **0 errors** |
| **建置** | `.tmp\build-aab-1.0.181.cmd`（分離啟動）→ `BUILD SUCCESSFUL in 5m 29s`、`GRADLE_EXIT=0`；`BuildConfig.java` → `VERSION_CODE = 10181`／`VERSION_NAME = "1.0.181"` |
| **簽章** | `jarsigner -verify` → `jar verified.`；`keytool -printcert -jarfile` → SHA1 **`1C:8E:BA:07:B7:52:A9:01:88:10:77:A5:FD:EF:5F:6E:F6:B2:53:22`** ✓（Play 期望的原始憑證） |
| **交付** | **47,166,866 bytes**、SHA-256[:16] `aaee44ef9b666c1a`；桌面 **`C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.181-10181-release.aab`**（`COPY OK`，三份雜湊一致） |
| **上傳** | 上傳 **1.0.181-10181** 的 AAB（不要再傳 1.0.179／1.0.180）；⚠️ R99 上傳金鑰重設**核准前**上傳仍會被拒 |

## DONE（R102：版號 bump 1.0.180／10180 ＋ Play 上傳 AAB——10180 亦被占用，已被 R103 取代）

| 項目 | 證據 |
| --- | --- |
| **需求** | Play 回報「版本代碼 10179 已經使用過了」——R101 的 1.0.179／10179 AAB 上傳嘗試已占用該 versionCode，需換新代碼重建 |
| **版號同步** | 1.0.179／10179 → **1.0.180／10180**（`app.config.ts` version／versionCode／runtimeVersion、`package.json`、`android\app\build.gradle`、`tests\expo-go-runtime-compat.test.ts`、`tests\android-device-compatibility-plugin.test.ts`）；程式邏輯零改動 |
| **驗證** | 版號測試 2 檔 **6 passed**；`tsc --noEmit` **0 錯**；改動檔 ESLint **0 errors** |
| **建置** | `.tmp\build-aab-1.0.180.cmd`（分離啟動）→ `BUILD SUCCESSFUL in 12m 1s`、`GRADLE_EXIT=0`；`BuildConfig.java` → `VERSION_CODE = 10180`／`VERSION_NAME = "1.0.180"` |
| **簽章** | `jarsigner -verify` → `jar verified.`；`keytool -printcert -jarfile` → SHA1 **`1C:8E:BA:07:B7:52:A9:01:88:10:77:A5:FD:EF:5F:6E:F6:B2:53:22`** ✓（Play 期望的原始憑證） |
| **交付** | **47,166,868 bytes**、SHA-256[:16] `a79d320d4dee6a5b`；桌面 **`C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.180-10180-release.aab`**（`COPY OK`，三份雜湊一致） |
| **上傳** | 上傳 **1.0.180-10180** 的 AAB（不要再傳 1.0.179-10179）；⚠️ R99 上傳金鑰重設**核准前**上傳仍會被拒 |

## DONE（R99：上傳金鑰重設用 .pem 產出）

| 項目 | 證據 |
| --- | --- |
| **需求** | 使用者決定走 Google「上傳金鑰重設」流程，需上傳新上傳金鑰的公開憑證 `.pem` |
| **金鑰選擇** | 新上傳金鑰＝**本機 `release.keystore`**（指紋 `1C:8E:BA:...`）——私鑰在本機（未來所有 AAB 都能用它簽）、歷來所有版本都是它簽的；重設核准後本機建置的 AAB 即為官方相容的上傳產物 |
| **產出** | `keytool -exportcert -rfc`（JDK 17）→ `.tmp\upload_key_cert.pem`（1,302 bytes、SHA-256[:16] `383e153d24815fd2`、PEM 格式 BEGIN/END CERTIFICATE ✓） |
| **指紋驗證** | `keytool -printcert -file` → SHA1 **`1C:8E:BA:07:B7:52:A9:01:88:10:77:A5:FD:EF:5F:6E:F6:B2:53:22`** ✓＝本機金鑰＝Play 現有 APK 的原始憑證 |
| **交付** | **`C:\Users\YEE\Desktop\工作表\bike-assistant-upload-key-cert.pem`**（`COPY OK`，雜湊一致；使用者明示要求的 Play 流程產物交付） |
| **重設後流程** | ①Google 核准重設（可能需數天）→ 註冊上傳金鑰變更為 `1C:8E:BA:...` ②之後上傳本機建置的 AAB（如 `bike_assistant-1.0.178-10178-release.aab`，47,164,641 bytes）即會被接受 ③Play 以 App Signing 金鑰重新簽署分發——現有使用者更新不受影響 ④**重設期間**（核准前）上傳仍會被拒——需等核准 |

## DONE（R98：二次被拒釐清）

| 項目 | 證據 |
| --- | --- |
| **使用者問題** | 「還是一樣，你要不要改成這個上傳金鑰憑證？」（Play App Signing 頁顯示上傳金鑰憑證 SHA1 `C2:CE:...`、SHA256 `0A:1C:53:F5:...`） |
| **回答：不用也不能** | ①Play 的錯誤**明確要求** `1C:8E:BA:...`（現有 APK 的憑證）＝本機 `release.keystore`＝我們交付的 AAB 的簽章 ②`C2:CE:...` 的**私鑰不在本機**（Downloads／Documents／桌面全搜過，無 `play-upload.jks`）——只存在 GitHub Secrets（寫入後無法讀回），本機無法用它簽署 ③兩次被拒訊息都說「上傳的指紋＝C2:CE:...」＝**兩次上傳的都是 CI artifact，不是本機 AAB**（本機 AAB 已驗證指紋 1C:8E:BA，若上傳它，錯誤訊息不可能顯示 C2:CE:...） |
| **正解** | 上傳 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.178-10178-release.aab`（**大小必須 47,164,641 bytes**——用大小即可驗證是不是正確檔案；若檔名是 `app-release.aab` 或從 GitHub Actions zip 解出＝錯的檔案） |
| **App Signing 頁面疑義** | Play 顯示的上傳金鑰（C2:CE:...）＝GitHub Secrets 的 CI 金鑰（某次 App Signing 註冊時登記的）。但錯誤訊息證明使用者正在上傳的 App 條目**要求原始憑證 1C:8E:BA**——請使用者確認：①查看簽署頁與上傳版本是否為**同一個 App 條目**（`com.jason123453021.bikeassistant`）②貼出「應用程式簽署金鑰憑證」（非上傳金鑰）的指紋以判別狀態 |
| **若 Play 要求完成 App Signing 註冊（首次上傳 AAB 會強制）** | 選「從 Java 金鑰存放區匯出及上傳金鑰」：用本機 `release.keystore`（alias `release-key`／密碼 `bikeassistant2024`）執行 Play 提供的 pepk 指令 → App Signing 金鑰＝1C:8E:BA（與現有安裝一致）；上傳金鑰也建議登記**同一把本機金鑰**（之後本機 AAB 永遠相容） |

## DONE（R97：Play 簽章不符診斷）

| 項目 | 證據 |
| --- | --- |
| **問題** | Play 拒絕上傳：「現有 APK 指紋 SHA1 `1C:8E:BA:...`；上傳的 APK 指紋 SHA1 `C2:CE:C4:AD:...`」——兩者不同 |
| **診斷 1** | `keytool -list` 本機 `android\app\release.keystore`（alias `release-key`）→ **SHA1 `1C:8E:BA:07:B7:52:A9:01:88:10:77:A5:FD:EF:5F:6E:F6:B2:53:22`＝Play 期望的指紋**（SHA256 `51:76:63:19:...`＝歷來所有交付 APK 的 V2 簽章）——**本機金鑰就是 Play 上那個 App 的原始金鑰** |
| **診斷 2** | `keytool -printcert -jarfile` 本機建置的 AAB（原位＝工作表副本，sha256 `3c213b0a4e2d24d0`）→ **SHA1 `1C:8E:BA:...`＝符合 Play 期望** ✓ |
| **診斷 3** | 全桌面／下載資料夾搜尋：只有本機建置的 4 個 AAB（全部同一把金鑰）；**`C2:CE:...` 的檔案不在本機** |
| **根因** | `.github\workflows\google-play-aab.yml` 用 **GitHub Secrets 的 `PLAY_UPLOAD_KEYSTORE_BASE64`**（還原成 `play-upload.jks`）簽 AAB——**與本機 `release.keystore` 是不同的金鑰**。被拒的檔案＝CI artifact（`bike-assistant-google-play-aab`），不是本機交付的 AAB |
| **解法** | **上傳正確檔案**：`C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.178-10178-release.aab`（47,164,641 bytes、SHA-256[:16] `3c213b0a4e2d24d0`、簽章 SHA1 `1C:8E:BA:...`＝Play 期望） |
| **後續建議** | ①未來若要用 CI 產 AAB，必須先把 GitHub Secret `PLAY_UPLOAD_KEYSTORE_BASE64` 換成本機 `release.keystore` 的 base64（密碼／alias 同步換），否則 CI artifact 永遠會被 Play 拒絕 ②或者一律上傳本機建置的 AAB ③**嚴禁**把兩把金鑰搞混——Play App 一旦與某把上傳金鑰綁定，更新必須同一把（除非走 Google 的 upload key reset） |

## DONE（R96：最後健檢＋Play 上傳 AAB）

| 項目 | 證據 |
| --- | --- |
| **健檢** | `tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **231 passed (231)**、**1267 passed (1267)** ＝ **0 failed**；git 工作樂狀態符合預期（R70～R95 未提交變更）；原始碼與已交付 APK 同源（R95 凍結複核 `UP-TO-DATE`） |
| **AAB 建置** | `.tmp\build-aab-1.0.178.cmd`：`gradlew bundleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`＋4 個 `PLAY_UPLOAD_*` 簽章環境變數；`BUILD SUCCESSFUL in 1m`／`GRADLE_EXIT=0`（JS bundle 重用 APK 建置的 UP-TO-DATE 產物＝與交付 APK 同源） |
| **AAB 驗證** | `jarsigner -verify`（JDK 17）exit 0——**Signed by `CN=BikeAssistant, OU=Mobile, O=BikeAssistant, L=Taipei, ST=Taiwan, C=TW`**（Play 上傳金鑰；Play 上傳後會以 App Signing 金鑰重新簽署）；版號來自同一 `build.gradle`（versionCode 10178／versionName 1.0.178，與 APK badging 一致） |
| **AAB 交付** | **47,164,641 bytes**、SHA-256[:16] `3c213b0a4e2d24d0`；原位 `android\app\build\outputs\bundle\release\app-release.aab`＋`.tmp\app-release-1.0.178.aab` 備份＋**桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.178-10178-release.aab`**（`COPY OK`，三份雜湊一致；使用者明示要求的 Play 上傳產物交付） |
| **Play 上傳注意** | ①AAB 由 Play App Signing 重新簽署（上傳金鑰僅供驗證來源）②versionCode 10178 必須高於 Play Console 現有版本 ③targetSdk 36／minSdk 24 符合 2026 年 Play 政策 ④首次上傳需在 Play Console 完成「App Signing 設定」（選「由 Google 管理簽章金鑰」並匯入或沿用） |

## DONE（R95：前景自動暫停還原／背景連續記錄混合契約）

| 項目 | 證據 |
| --- | --- |
| **需求** | 「還原 app 位於前台時整個自動暫停邏輯運作，但背景任務不自動暫停，避免背景執行時中斷紀錄與軌跡」——混合模式：前台有自動暫停、背景永遠連續記錄 |
| **還原方法** | git 歷史只到 R69（2de2344），但 **R69 的 map.tsx 包含完整自動暫停原始碼**（R70～R91 未動過這些區塊）——以 `git show 2de2344` 精確還原而非憑記憶重建；lib 純函式（`idle-auto-pause.ts`／`background-auto-pause.ts`／`background-trail-continuity.ts`）與 `ride-context` 的 `autoPausedSec` 會計在 R92 被刻意保留 |
| **前景還原** | ①GPS 低速自動暫停／速度恢復（5 點速度平滑、低速累積達 `policy.stillForSeconds` → `PAUSE automatic`；恢復閾值 `resolveAutoPauseResumeThresholdKmh`＋可信位移）②缺樣本看門狗（1 秒輪詢，經 `shouldRunMissingSampleWatchdog` 內建前景閘門）③加速度計 500ms 靜止判定（`requiresStillness` 運動）④登山「建議暫停」提示⑤品質閘門拒絕樣本的高速恢復⑥`resumedFromAutomaticPause` 統計閘門 |
| **關鍵設計（防 R92 根因復發）** | 暫停與恢復**一律以 `isAppForegroundRef` 閘門**——R92 的背景中斷根因之一就是「背景稀疏樣本誤觸自動暫停」；App 在背景時前景 GPS 樣本不觸發暫停／恢復，紀錄由背景任務連續擁有 |
| **背景維持 R92** | `background-location.ts` 不動——`statisticsIntervalSec = rawStatisticsIntervalSec`（時間永遠累積）、無 `advanceBackgroundAutoPause`；`drainBackgroundTrackPoints` 既有的「automatic 暫停＋背景有移動 → RESUME」保留（回前景自動接軌） |
| **設定** | `idleAutoPauseEnabled`（開關）還原為前景自動暫停總閘門；**`idleAutoPauseSeconds` 不還原**——其原始消費者是 idle_monitor 省電監測（見下），還原沒有消費者的設定是不誠實的設計 |
| **不還原（誠實記錄）** | idle_monitor 省電低頻取樣——屬電池最佳化而非自動暫停本體，且其 AppState／背景互動正是背景中斷風險來源；背景快照 autoPause 同步／`SET_AUTO_PAUSED_SECONDS` 亦不還原（背景不自動暫停＝無同步需求） |
| **測試** | 新增 `tests/r95-foreground-auto-pause-hybrid.test.ts`（6 tests：混合契約）；改寫 6 個 R92 守衛為 R95 契約（idle-auto-pause／background-trail-continuity／lap-settings／moving-time-gps-integrity／navigation-ride-lifecycle／ride-focus-experience）；3 個 R92 守衛不需改（background-auto-pause／background-tracking-continuity／settings-update-throttle——其斷言在混合契約下仍成立） |
| **驗證** | `tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **231 passed (231)**、**1267 passed (1267)** ＝ **0 failed**（R94 為 230／1261；+1 檔／+6 tests）；web export `WEB_EXIT=0` |
| **建置** | `BUILD SUCCESSFUL in 5m 33s`／`GRADLE_EXIT=0`；凍結複核 45s 三關鍵任務全 `UP-TO-DATE` |
| **APK** | **54,601,652 bytes**、SHA-256[:16] `2441cad7b0aa7a94`、1.0.178／10178、V2 簽章一致、`PIKA_GUARD_OK=1` |
| **交付** | 三份副本 `DISTINCT_SHA=1`、**`RESTORED_OK=1`**（`shouldRunMissingSampleWatchdog` FOUND——匯入函式名落地證據；其餘識別字被 Hermes 壓縮屬預期，落地證據＝守衛測試＋凍結複核）、`KEPT_OK=1`、`STILL_REMOVED_OK=1`；`COPY OK`＋`ZIP OK`（24,406,293 bytes） |

## DONE（R94：功率計算環境因素強化）

| 項目 | 證據 |
| --- | --- |
| **需求** | 「順逆風上坡下坡體感溫度會影響瓦數，請加強偵測與計算」——盤點後確認：順逆風（每 GPS 樣本 `getHeadwindMs`）與坡度（平滑後 `gradePct`）**已正確接線**；兩個真實缺口：①`calcAirDensity` 硬編海平面氣壓 101325 Pa（高海拔高估空氣阻力功率）②體感溫度未進入功率指導 |
| **修法 ①氣壓** | `lib/weather-service.ts`：Open-Meteo 抓 `surface_pressure`（current＋hourly）→ `WeatherData.pressurePa`／`WeatherForecastHour.pressurePa`（hPa×100，缺值 101325）；`lib/power-calc.ts`：`calcAirDensity(tempC, humidityPct, pressurePa = 101325)`——實際氣壓進乾空氣分壓（夾 60000–108000 Pa；不傳參數行為不變＝向後相容）；接線：`map.tsx`（updateWeather／resolveInitialWeather／背景環境快照×2）、`background-location.ts`（背景任務功率）、`navigate.tsx`（顯示用空氣密度） |
| **修法 ②熱應力** | `lib/power-guide.ts`：新增 `resolveHeatStressPowerFactor`（體感 ≤30°C → 1.0；30–40°C 線性衰減到 0.9；≥40°C → 0.9；null/NaN → 1.0）——下修**配速基準與體力上限**（熱應力降低可持續功率）；坡度物理需求（gradeDemandW）不乘（維持速度的物理功率不受熱影響）；`PowerGuideResult.heatStressFactor` 帶出係數；`ride-insight-panel.tsx` 新增 `apparentTemperatureC` prop（`map.tsx` 傳 `weather?.apparentTemperature ?? null`） |
| **測試** | 新增 `tests/power-environment-hardening.test.ts`（6 tests：氣壓→密度→功率純函式＋熱應力邊界＋下修＋4 條原始碼守衛）；`tests/air-density-consistency.test.ts` 守衛同步（三參數斷言） |
| **驗證** | `tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **230 passed (230)**、**1261 passed (1261)** ＝ **0 failed**（R93 為 229／1255；+1 檔／+6 tests）；web export `WEB_EXIT=0` |
| **建置** | `BUILD SUCCESSFUL in 5m 51s`／`GRADLE_EXIT=0`；凍結複核 44s 三關鍵任務全 `UP-TO-DATE` |
| **APK** | **54,587,316 bytes**、SHA-256[:16] `3242ea2989a00c6e`、1.0.177／10177、V2 簽章一致、`PIKA_GUARD_OK=1` |
| **交付** | 三份副本 `DISTINCT_SHA=1`、**`ADDED_OK=1`**（`surface_pressure` FOUND——URL 字面常數落地證據）、`KEPT_OK=1`、`STILL_REMOVED_OK=1`（含 R93 風向標記）；`COPY OK`＋`ZIP OK`（24,398,356 bytes） |

## DONE（R93：風向顯示簡化為順風／逆風二分類）

| 項目 | 證據 |
| --- | --- |
| **需求** | 「不要顯示東北西南風和風大風什麼的，我只需要顯示順風與逆風」——移除八方方位（東北風等）、側風分類（左／右側風）、風強文字（微風／和風／強風） |
| **修法** | `lib/weather-service.ts`：`getRelativeWindInfo` 改二分類（`headwindKmh >= 0` → 逆風／`< 0` → 順風；icon 僅 `arrow.up`／`arrow.down`）；`getAbsoluteWindLabel` 移除方位（只顯示風速，簽名改單參數）；移除 `getCompassLabel`／`COMPASS_LABELS`／`windIntensityI18nKey`（無消費者）。`components/weather-strip.tsx`：移除風強文字 Text（保留強度顏色著色）。`app/(tabs)/navigate.tsx`：風向格 fallback 改風速（移除「° 方位」）。`components/map-styles.ts`：移除 `weatherIntensity` 樣式 |
| **保留** | `getWindIntensity`（顏色著色用）／`RelativeWindInfo.intensity`／`dashboard.windLight` 等 i18n 鍵（語系檔保留、無 UI 引用） |
| **測試** | `tests/weather-wind-label.test.ts` 重寫（6→5 tests：二分類＋無方位）；`tests/weather-refresh-policy.test.ts`／`tests/air-density-consistency.test.ts` 守衛同步（改否定斷言） |
| **驗證** | `tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **229 passed (229)**、**1255 passed (1255)** ＝ **0 failed**（−1 test＝移除的 8 方位測試）；web export `WEB_EXIT=0` |
| **建置** | `BUILD SUCCESSFUL in 5m 1s`／`GRADLE_EXIT=0`；凍結複核 44s 三關鍵任務全 `UP-TO-DATE` |
| **APK** | **54,586,424 bytes**、SHA-256[:16] `e6c078c7be0144bc`、1.0.176／10176、V2 簽章一致、`PIKA_GUARD_OK=1` |
| **交付** | 三份副本 `DISTINCT_SHA=1`、**`REMOVED_OK=1`**（`左側風`／`右側風` 已從 bundle 消失）、`KEPT_OK=1`（`順風`／`逆風` FOUND）、`STILL_REMOVED_OK=1`；`COPY OK`＋`ZIP OK`（24,398,545 bytes） |

## DONE（R92：移除自動暫停＋背景中斷修正）

| 項目 | 證據 |
| --- | --- |
| **根因** | 前景 GPS 稀疏樣本低速 → `PAUSE automatic`（計時凍結）；背景任務 `advanceBackgroundAutoPause` 低速 8 秒 → `movingTimeIncrementSec` 歸零＋`isStationary` 排除出軌跡 → **背景執行時中斷紀錄與軌跡** |
| **前景移除** | `map.tsx`：GPS 低速自動暫停／恢復塊、缺樣本看門狗、加速度計靜止判定、idle_monitor 效應與分支、bg 快照 autoPause 欄位、SET_AUTO_PAUSED_SECONDS 同步、全部殘留 imports/refs |
| **背景移除** | `background-location.ts`：`advanceBackgroundAutoPause` 呼叫與累積——`statisticsIntervalSec = rawStatisticsIntervalSec`（時間永遠累積）；`isReliablyMoving = hasReliableMovement`（漂移閘門保留） |
| **設定移除** | `settings-context.tsx`＋`settings.tsx`：`idleAutoPauseEnabled`／`idleAutoPauseSeconds`（開關＋規則說明＋秒數輸入框＋草稿 state） |
| **保留** | 手動暫停／繼續按鈕、總暫停時間會計、`recordedDuringPause`、`shouldZeroLiveRideReadings`（漂移歸零）、`normalizeAutoPauseSpeedKmh`、lib 純函式與其單元測試 |
| **測試同步** | 9 檔守衛改寫為 R92 契約（「自動暫停不得再出現」）：background-auto-pause／background-tracking-continuity／background-trail-continuity／idle-auto-pause／lap-settings-and-accordion／moving-time-gps-integrity／navigation-ride-lifecycle-isolation／ride-focus-experience／settings-update-throttle |
| **驗證** | `tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **229 檔／1256 tests 全通過**（0 failed）；web export `Exported: dist` |
| **建置** | `.tmp/build-apk-1.0.175.cmd`（分離啟動）：`BUILD SUCCESSFUL in 5m 28s`／`GRADLE_EXIT=0`；凍結複核 47s 三任務全 `UP-TO-DATE` |
| **產物** | 原位 APK＝**54,587,448 bytes**（比 1.0.174 少 17,024 bytes，符合移除）、SHA-256[:16] `619de56c8e5d54fd`；備份 `.tmp/app-release-1.0.175-arm.apk`（`PROMOTE OK`）；`versionCode 10175`／`versionName 1.0.175`；V2 憑證 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| **防護** | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1` |
| **交付** | `COPY OK`（先刪 1.0.174）；§6.6 `ZIP OK`（24,399,206 bytes）；`.tmp/r92-delivery-check.cjs` → 三份 `DISTINCT_SHA=1`、**`REMOVED_OK=1`**（App 層自動暫停字串已從 bundle 消失）、`KEPT_OK=1`、`STILL_REMOVED_OK=1`、`ZIP_PRESENT=1` |

## DONE（R91：路線建立入口重構）

| 項目 | 證據 |
| --- | --- |
| **釘選只跳轉** | `map.tsx` 的 `handleOpenRouteBuilder` 改為 `router.push("/navigate")`；移除 `RouteBuilderModal` JSX＋7 個 state＋5 個 handler＋相關 imports |
| **路線頁入口** | `navigate.tsx` 快速動作區加回「路線建立」按鈕（與匯入 GPX 並排）→ `router.push("/route-builder")`；重用 `routeBuilder.entry`／`entryHint` i18n |
| **主要功能頁** | R50/R63 既有的 `/route-builder` 頁（途經點管理／地址搜尋／加入目前位置／建立路線／命名儲存／已儲存清單／前往導航）；本輪補 `KeyboardAvoidingView`＋`keyboardShouldPersistTaps="handled"` |
| **leaflet 清理** | 移除 `routeWaypoints` prop／解構／`routeWaypointsLayer`／`setRouteWaypoints` effect＋WebView case（R87 途經點編號 marker 隨 modal 移除） |
| **刪除檔案** | `components/route-builder-modal.tsx`（備份 `.tmp/r91-removed-route-builder-modal/`） |
| **測試同步** | `r87-pin-route-builder-navigation.test.ts` 需求 12 重寫為 R91 契約（4 tests）；`r90-keyboard-modal-resilience.test.ts` 改指 `app/route-builder.tsx` |
| **驗證** | `tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **229 檔／1256 tests 全通過**（R90 為 229／1255）；web export `Exported: dist` |
| **建置** | `.tmp/build-apk-1.0.174.cmd`（分離啟動）：`BUILD SUCCESSFUL in 7m 31s`／`GRADLE_EXIT=0`；凍結複核 1m 11s 三任務全 `UP-TO-DATE` |
| **產物** | 原位 APK＝**54,604,472 bytes**（比 1.0.173 少 11,520 bytes，符合移除 modal）、SHA-256[:16] `505a29609ed8a1f1`；備份 `.tmp/app-release-1.0.174-arm.apk`（`PROMOTE OK`）；`versionCode 10174`／`versionName 1.0.174`；V2 憑證 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| **防護** | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1` |
| **交付** | `COPY OK`（先刪 1.0.173）；§6.6 `ZIP OK`（24,407,797 bytes）；`.tmp/r91-delivery-check.cjs` → 三份 `DISTINCT_SHA=1`、**`REMOVED_OK=1`**（`setRouteWaypoints`／`route-waypoint-marker` 已消失）、`KEPT_OK=1`、`STILL_REMOVED_OK=1`、`ZIP_PRESENT=1` |

## DONE（R90：彈窗鍵盤遮蓋修正）

| 項目 | 證據 |
| --- | --- |
| **根因** | RN 透明 Modal（底部抽屜）在 Android 15/16（targetSdk 36 邊緣到邊）下，鍵盤彈出時 Dialog 視窗不會自動調整 → 輸入法蓋住整個彈出畫面 |
| **route-builder-modal** | Modal 內包 `<KeyboardAvoidingView behavior="padding">`（鍵盤彈出時抽屜推到鍵盤上方）＋ScrollView `keyboardShouldPersistTaps="handled"`（鍵盤開啟時可直接點按鈕） |
| **workouts 編輯器** | 自訂課表編輯器 Modal 相同結構、相同問題，一併修正（同 KeyboardAvoidingView 包裹） |
| **測試** | 新增 `tests/r90-keyboard-modal-resilience.test.ts`（2 tests） |
| **驗證** | `tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **229 檔／1255 tests 全通過**（R89 為 228／1253）；web export `Exported: dist` |
| **建置** | `.tmp/build-apk-1.0.173.cmd`（分離啟動）：`BUILD SUCCESSFUL in 7m 46s`／`GRADLE_EXIT=0`；凍結複核 1m 1s 三任務全 `UP-TO-DATE` |
| **產物** | 原位 APK＝**54,615,992 bytes**、SHA-256[:16] `6bb759345850f575`；備份 `.tmp/app-release-1.0.173-arm.apk`（`PROMOTE OK`）；`versionCode 10173`／`versionName 1.0.173`；arm64-v8a＋armeabi-v7a；V2 憑證 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| **防護** | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1` |
| **交付** | `COPY OK`；§6.6 `ZIP OK`（24,411,806 bytes）；`.tmp/r90-delivery-check.cjs` → 三份 `DISTINCT_SHA=1`、`KEPT_OK=1`（11 個既有標記全 FOUND——UI 修正無新字串，落地證據＝守衛測試＋凍結複核，R76 慣例）、`STILL_REMOVED_OK=1`、`ZIP_PRESENT=1` |

## DONE（R89：九項功能邏輯優化）

| 項目 | 證據 |
| --- | --- |
| **①偏離重新規劃** | `map.tsx`：`OFF_ROUTE_REROUTE_TRIGGER_MS = 30_000`＋`OFF_ROUTE_REROUTE_DISPLACEMENT_M = 80`；持續偏離達門檻 → 彈窗詢問（`reroutePromptShownRef` 每次偏離只問一次）→ `handleRerouteFromOffRoute`（目前位置→原路線終點 `fetchBikeRoute`）→ `startPinnedNavigationRoute(..., { replaceExisting: true })` 直接替換圖層；GPS 回呼經 `handleRerouteFromOffRouteRef`／`finalizeStopRideRef` render 鏡像 |
| **②即時分段計時** | 新增 `lib/live-segment-tracker.ts`（4 純函式）＋`components/live-segment-banner.tsx`（memo 葉節點、無 setInterval、`pointerEvents: "none"`）；`map.tsx` 以 `loadRideSegments()`＋`buildSegmentBestTimes(state.records)` 接線，爬坡橫幅下方 +72 讓位 |
| **③DEM 海拔修正** | 新增 `lib/elevation-correction.ts`（抽稀 ≤100 點 → Open-Meteo Elevation → 內插 → 重算；失敗回 null 退 GPS）；`ride-context.tsx` `saveRecord` 套用＋`record.elevationSource = "dem"` |
| **④跑步 rTSS** | `lib/tss-calc.ts` `calculateRunningTSS`（IF＝閾值配速÷實際配速）；`saveRecord` 對 running 以 `effectiveTraining` 覆寫 tss／IF；`RideCalculationProfile.thresholdPaceSecPerKm` 由 `map.tsx` 結算帶入 |
| **⑤自訂課表** | 新增 `lib/custom-workouts.ts`（CRUD 上限 20）；`app/workouts.tsx` 自訂區塊＋底部抽屜編輯器（步驟新增／排序／移除／類型循環切換；跑步不開放 %FTP） |
| **⑥降雨臨近警示** | `lib/weather-service.ts` `fetchRainForecast`（minutely_15×8）＋`resolveRainAlertMinutes`；`map.tsx` `checkRainProximityRef` 鏡像（≤45 分有雨 → `speakRainAlert`＋15 分冷卻） |
| **⑦汗率校正** | **既有功能確認已完整接線**（`sweatRateCalibrationMultiplier`＋`deriveAutomaticSweatCalibration`→`updateSettings`）——本輪僅驗證記錄，無程式改動 |
| **⑧抵達提示** | `map.tsx`：連續 3 筆定位在終點 30m 內 → `speakArrivalAlert`＋彈窗（結束並儲存／繼續騎乘）；`arrivedRef` 防重複 |
| **⑨課表中途調整** | `lib/workout-session.ts` `offsetSec`＋`adjustActiveWorkoutOffset`（跳過＝+remaining、延長＝−300、下限 −24h）；面板進度改 `live.elapsed + offsetSec`＋「跳到下一步／延長 5 分」按鈕 |
| **i18n** | 13 語系新增 `nav` 12 鍵、`segments` 6 鍵、`workouts` 21 鍵（`.tmp/r89-add-i18n.cjs`＋`r89-add-i18n2.cjs`；⚠️ `↑`／`↓` 不在 i18n audit 允許清單 → 改 `workouts.moveUp`／`moveDown`） |
| **測試** | 新增 7 檔 40 tests：`elevation-correction`(7)、`live-segment-tracker`(4)、`custom-workouts`(4)、`workout-session-offset`(5)、`running-tss`(6)、`rain-forecast`(4)、`r89-navigation-enhancements`(10) |
| **驗證** | `tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **228 檔／1253 tests 全通過**（R88 為 221／1213）；web export `Exported: dist` |
| **建置** | `.tmp/build-apk-1.0.172.cmd`（分離啟動）：`BUILD SUCCESSFUL in 7m 9s`／`GRADLE_EXIT=0`；凍結複核 1m 38s 三任務全 `UP-TO-DATE` |
| **產物** | 原位 APK＝**54,615,856 bytes**、SHA-256[:16] `ae4f1d21868d3635`；備份 `.tmp/app-release-1.0.172-arm.apk`（`PROMOTE OK`）；`versionCode 10172`／`versionName 1.0.172`；arm64-v8a＋armeabi-v7a；V2 憑證 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| **防護** | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1` |
| **交付** | `COPY OK`（先刪舊版 1.0.171）；§6.6 `ZIP OK`（24,411,783 bytes）；`.tmp/r89-delivery-check.cjs` → 三份 `DISTINCT_SHA=1`、**`ADDED_OK=1`**（10 個 R89 標記全 FOUND）、`STILL_REMOVED_OK=1`、`KEPT_OK=1`、`ZIP_PRESENT=1` |

## DONE（R88：優化輪）

| 項目 | 證據 |
| --- | --- |
| **磁碟優化** | `.tmp/r88-disk-cleanup.cjs` 釋放 **2,031.7 MB**（Gradle intermediates 1,145.6 MB＋舊 APK 備份 17 檔 884.3 MB＋舊 log/cmd 115 檔 1.9 MB；保留 1.0.170 全部產物） |
| **熟悉度加權** | 新增 `lib/route-familiarity.ts`（`buildFamiliarCells`：最近 20 筆、~27m 網格、每 4 點抽 1；`routeFamiliarityRatio`；`FAMILIARITY_SWITCH_RATIO = 0.15`）；`route-service.ts` 的 `selectBikeRouteCandidate` 新增可選 `familiarCells`——門檻內且 `durationRatio >= 1` 時，一般道路熟悉度顯著較高（≥0.15）改走之；「更快繞路」與門檻外行為完全不變；`fetchBikeRoute`／`fetchBikeRouteViaWaypoints` 透傳；`map.tsx` 以 `useMemo` 建立並傳入兩個規劃入口 |
| **測試** | 新增 `tests/route-familiarity.test.ts` 6 tests（網格化、抽稀與上限、比例邊界、候選選擇、熟悉度不覆蓋更快候選、原始碼守衛） |
| **驗證** | `tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **221 passed (221)**、**1213 passed (1213)** ＝ **0 failed**（R87 為 220／1207；+1 檔／+6 tests）；`expo export --platform web` → `WEB_EXIT=0` |
| **建置** | `.tmp/build-apk-1.0.171.cmd`（分離啟動）：`BUILD SUCCESSFUL in 6m 18s`／`GRADLE_EXIT=0`；凍結複核 56s 三任務全 `UP-TO-DATE` |
| **產物** | 原位 APK＝**54,571,452 bytes**、SHA-256[:16] `83a3bb7e6d14e69b`；備份 `.tmp/app-release-1.0.171-arm.apk`（`PROMOTE OK`）；`versionCode 10171`／`versionName 1.0.171`；arm64-v8a＋armeabi-v7a；V2 憑證 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| **防護** | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1` |
| **交付** | `COPY OK`（先刪舊版 1.0.170）；§6.6 `ZIP OK`（24,390,540 bytes）；`.tmp/r85-delivery-check.cjs` → 三份 `DISTINCT_SHA=1`、`KEPT_OK=1`（10 個既有標記全 FOUND）、`ZIP_PRESENT=1` |
| **範圍決策** | `[...state.route, point]` 熱路徑複製不做（React reducer 不可變性本質）；`map.tsx`／`settings.tsx`／`background-location.ts` 結構抽離與 WebView 訊息合併列為後續輪次 |

## DONE（R87：需求 12／13／14）

| 項目 | 證據 |
| --- | --- |
| **需求 12** | `navigate.tsx` 移除路線建立入口；`PinAddressOverlay` 新增 `onOpenRouteBuilder` 按鈕；新增 `components/route-builder-modal.tsx`（底部抽屜，地圖仍可見）；`leaflet-map.tsx` 新增 `routeWaypoints` prop＋`setRouteWaypoints` 訊息（編號黃點 marker）；`map.tsx` 接線（`fetchBikeRouteViaWaypoints`、結果重用 `pinRouteInfo`＋`pinnedLocation`、導航重用 `handlePinStartNavigation`） |
| **需求 13** | `CYCLEWAY_MAX_DETOUR_RATIO` 1.3→1.15；`isMaterialDetour` ＝「距離比 >1.15 且 durationRatio ≥ 1（沒有換到更快）」——繞路必須有時間效益；同步 `shouldProbeRoadSignals` 與 `route-service`／`route-cycleway-signals` 測試；熱門度（Brouter 無自訂權重）列為後續待辦 |
| **需求 14** | `feedback-service.ts` 新增 `speakTurnAlert`／`speakOffRouteAlert`（獨立函式）；`map.tsx` 導航分支：`findNextRouteTurn` ≤50m 語音（per-turn 去重）、≤100m `wakeUp()`＋zoom 18、過彎恢復 `DEFAULT_FOLLOW_ZOOM`；偏離：語音＋彈窗（「本次騎乘暫停偏離提醒」）＋30s 冷卻＋新騎乘重置；13 語系 `nav` 區塊 6 鍵；`map-heading-stability-ui` 守衛更新 |
| **測試** | 新增 `tests/r87-pin-route-builder-navigation.test.ts` 11 tests；更新 `tests/route-cycleway-signals.test.ts`（門檻同步＋更快繞路案例）、`tests/map-heading-stability-ui.test.ts` |
| **驗證** | `tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **220 passed (220)**、**1207 passed (1207)** ＝ **0 failed**（R86 為 219／1196；+1 檔／+11 tests）；`expo export --platform web` → `WEB_EXIT=0` |
| **建置** | `.tmp/build-apk-1.0.170.cmd`（分離啟動）：`BUILD SUCCESSFUL in 6m 2s`／`GRADLE_EXIT=0`；凍結複核 56s 三任務全 `UP-TO-DATE` |
| **產物** | 原位 APK＝**54,566,256 bytes**、SHA-256[:16] `cdcf00f079fe0c11`；備份 `.tmp/app-release-1.0.170-arm.apk`（`PROMOTE OK`）；`versionCode 10170`／`versionName 1.0.170`；arm64-v8a＋armeabi-v7a；V2 憑證 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| **防護** | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1` |
| **交付** | `COPY OK`（先刪舊版 1.0.169）；§6.6 `ZIP OK`（24,389,213 bytes）；`.tmp/r85-delivery-check.cjs` → 三份 `DISTINCT_SHA=1`、**`ADDED_OK=1`**（`setRouteWaypoints`／`nav.offRouteSuppress`／`nav.turnRight`／`本次騎乘暫停偏離提醒` 全 FOUND）、`STILL_REMOVED_OK=1`、`KEPT_OK=1`、`ZIP_PRESENT=1` |

## DONE（R86：釘選導航體驗）

| 項目 | 證據 |
| --- | --- |
| **需求** | ①體感溫度（已完成於 1.0.168，bundle 標記全 FOUND）②釘選導航：搜尋彈窗放畫面上方（不要中間）、顯示釘選後會出現的黃點、按下計算路線後出現沿途軌跡 |
| **黃點預覽** | `components/leaflet-map.tsx` 新增 `pinnedDestination` prop＋`setPinnedDestination` 訊息（黃點 `#FFD60A` 20px，與中心圖釘同款）；`map.tsx` 傳 `pinnedDestination={showPinCard ? pinnedLocation : null}`——地址搜尋／地圖長按／POI 設為導航點選定後黃點持續顯示，關卡片自動移除 |
| **沿途軌跡** | `leaflet-map.tsx` 新增 `pinRoutePolyline` prop＋`setPinRoutePolyline` 訊息（紅 `#FF3B30` weight 5）；`map.tsx` 的 `pinRoutePolyline` useMemo 綁定 `pinRouteInfo`；`handlePinCalculateRoute` 成功後 `fitToCoordinates`（edgePadding top 140／bottom 220 避開上下 overlay）讓全程軌跡可見；`handlePinStartNavigation` 清 `pinRouteInfo`（導航開始讓位給正式導航圖層） |
| **彈窗在上方** | `handleResolvePinAddress` 的兩個 `Alert.alert`（置中系統對話框）改為 `setPinAddressNotice`（上方 overlay 內顯示）——搜尋流程全程在畫面上方；`PinAddressOverlay` 本就固定 `top: insetsTop + 10` |
| **測試** | 新增 `tests/pin-navigation-preview.test.ts` 5 tests（leaflet 訊息與 props、map 接線、fitToCoordinates、導航開始清預覽、搜尋流程無 Alert） |
| **驗證** | `tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **219 passed (219)**、**1196 passed (1196)** ＝ **0 failed**（R85 為 218／1191；+1 檔／+5 tests）；`expo export --platform web` → `WEB_EXIT=0` |
| **建置** | `.tmp/build-apk-1.0.169.cmd`（分離啟動 `.tmp/r86-launch-build.cmd`）：`BUILD SUCCESSFUL in 5m 44s`／`GRADLE_EXIT=0`；凍結複核 `.tmp/build-apk-1.0.169-recheck.cmd`：45s 三任務全 `UP-TO-DATE` |
| **產物** | 原位 APK＝**54,549,032 bytes**、SHA-256[:16] `033b6137bcbe2569`；備份 `.tmp/app-release-1.0.169-arm.apk`（`PROMOTE OK`）；`versionCode 10169`／`versionName 1.0.169`；arm64-v8a＋armeabi-v8a；V2 憑證 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| **防護** | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1` |
| **交付** | `COPY OK`（先刪舊版 1.0.168）；§6.6 `ZIP OK`（24,381,932 bytes）；`.tmp/r85-delivery-check.cjs` → 三份 `DISTINCT_SHA=1`、**`ADDED_OK=1`**（`setPinnedDestination`／`setPinRoutePolyline` FOUND(utf8)）、`STILL_REMOVED_OK=1`、`KEPT_OK=1`、`ZIP_PRESENT=1` |

## DONE（R85：歷史數據對標 Strava）

| 項目 | 證據 |
| --- | --- |
| **需求** | 同一條路，結算數據與 Strava 差異過大（移動時間 00:55、均速 7823.7 km/h、平均功率 26,672W）；偵測與紀錄邏輯對標 Strava |
| **根因** | 鎖屏後前景 watch 被 OS 節流成數分鐘一筆 → `resolveStatisticsIntervalSec` 的 30 秒上限把長區間整段歸零 → 三個時間累積器（前景 reducer／背景任務／recovery session）全部塌縮成 55 秒，而距離／爬升／卡路里／功率作功照常累積 → 帳本脫鉤；`buildStoredActivityStatistics` 再以塌縮移動時間當功率分母 → 26,672W |
| **核心修法** | `lib/activity-statistics.ts` 新增 `resolveMovingGapIntervalSec`（長區間由位移速度判定：≥25m、2–110 km/h → 計入，cap 1800s；對標 Strava「區間是否計時由移動速度判定，不由取樣間隔長短判定」） |
| **接線** | `app/(tabs)/map.tsx`（前景 `statisticsIntervalSec` 放寬）、`lib/background-location.ts`（背景 `rawStatisticsIntervalSec` 放寬）、`lib/ride-recovery/ride-session-recovery.ts`（`totalTime` 移除 30s 硬上限） |
| **歷史修復** | `lib/ride-record-normalizer.ts`：`calculateRouteMovingTime`／`deriveEstimatedPowerHistory` 長區間放寬＋`declaredMovingTimeCollapsed` 修復路徑（routeMovingTime ≥ declared×2 且軌跡覆蓋合理 → 採用重建）＋`averageSpeedKmh` 夾 120；`lib/ride-detail-helpers.ts`：功率分母改「機械功 ÷ 紀錄平均功率」反推 |
| **測試** | 新增 `tests/strava-moving-time-alignment.test.ts` 10 tests（純函式邊界＋稀疏軌跡重建＋塌縮修復＋26,672W 暴衝修正＋4 條原始碼接線守衛）；既有 `moving-time-gps-integrity`／`ride-detail-helpers`／`ride-record-normalizer`／`strava-alignment-regression`／`activity-statistics` 全相容 |
| **驗證** | `tsc --noEmit` **0 錯**；ESLint **0 errors 0 warnings**；全量 Vitest **218 passed (218)**、**1191 passed (1191)** ＝ **0 failed**（R84 為 216／1172；+2 檔／+19 tests）；`expo export --platform web` → `WEB_EXIT=0` |
| **建置** | `.tmp/build-apk-1.0.168.cmd`（分離啟動 `.tmp/r85-launch-build.cmd`）：`BUILD SUCCESSFUL in 1m 25s`／`GRADLE_EXIT=0`；凍結複核 `.tmp/build-apk-1.0.168-recheck.cmd`：45s，`createBundleReleaseJsAndAssets`／`packageRelease`／`assembleRelease` 全 `UP-TO-DATE` |
| **產物** | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,545,868 bytes**、SHA-256[:16] `04a5573b87106fce`；備份 `.tmp/app-release-1.0.168-arm.apk`（`PROMOTE OK`）；`versionCode 10168`／`versionName 1.0.168`；arm64-v8a＋armeabi-v7a；V2 憑證 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| **防護** | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1`（BG-4 未回歸） |
| **交付** | `node scripts/copy-apk-to-worksheet.cjs 1.0.168 10168` → 先刪舊版 1.0.167，再複製 → `COPY OK`；§6.6 `node scripts/compress-apk-for-line-keep.cjs 1.0.168 10168` → `ZIP OK`（24,381,167 bytes）；`.tmp/r85-delivery-check.cjs` → 三份 `DISTINCT_SHA=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`、`ZIP_PRESENT=1` |
| **說明** | 距離 −3%／爬升 −22% 的剩餘差異屬資料源（稀疏取樣＋GPS 海拔 vs Strava 氣壓計／DEM 修正），時間帳修復後由背景任務密集取樣自然收斂；卡路里公式未動 |

## DONE（R84：ClimbPro 爬坡橫幅）

| 項目 | 證據 |
| --- | --- |
| **需求** | 自動偵測熱門山路，並於地圖上方顯示跟 GARMIN 一樣的坡度與山路剩餘爬升與距離 |
| **演算法** | 完全重用 `lib/climb-pro.ts`（R44 起）：海拔 5 點平滑 → 100 m 滾動坡度 → 3% 開啟／1% 結束 → ≥500 m 且 ≥30 m 爬升 → 分級 HC／1／2／3／4；`resolveActiveClimb`／`resolveUpcomingClimbInfo`；**無需預先匯入路線**（即時軌跡即可偵測） |
| **新元件** | `components/climb-pro-banner.tsx`：`React.memo` 葉節點，自行訂閱 `useRideLiveReadings()`、自帶剖面累積（20 m 取樣／200 m 重偵測／3000 點上限，重用 RideInsightPanel 常數）；進行中爬坡＝分級徽章＋剩餘距離＋剩餘坡度＋**剩餘爬升**＋進度條；前方爬坡＝預告；無爬坡回 null |
| **接線** | `app/(tabs)/map.tsx`：課表浮動卡片之後渲染 `<ClimbProBanner />`；課表作用中時 `topOffset = insets.top + 8 + 96` 讓位 |
| **i18n** | 13 個 `core-ui.*.json` 各新增 `insight.climbRemainingAscent`（工具 `.tmp/r84-add-climb-i18n.cjs`；⚠️ 首版 regex 誤刪 `climbRemaining`，`.tmp/r84-fix-climb-remaining.cjs` 補回——插入式腳本寫回前必須驗證既有鍵仍在） |
| **測試** | 新增 `tests/climb-pro-banner.test.ts` 5 tests（葉節點契約、重用純函式、Garmin 欄位、地圖上方渲染與讓位、13 語系鍵齊全） |
| **驗證** | `tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **216 passed (216)**、**1172 passed (1172)** ＝ **0 failed**（R83 為 215／1167；+1 檔／+5 tests）；`expo export --platform web` → `WEB_EXIT=0` |
| **建置** | `.tmp/build-apk-1.0.167.cmd`（分離啟動）：`BUILD SUCCESSFUL in 5m 9s`／`GRADLE_EXIT=0`；凍結複核 `BUILD SUCCESSFUL in 48s` 三關鍵任務全 `UP-TO-DATE` |
| **APK 產物** | 原位＝**54,543,464 bytes**、SHA-256[:16] `589372eb7bd8dbb0`；`aapt2` 版號 1.0.167／10167、雙 ABI、V2 簽章 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`PIKA_GUARD_OK=1` |
| **交付一致性** | `.tmp/r84-delivery-check.cjs` → 三份皆 `589372eb7bd8dbb0`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（`insight.climbRemainingAscent` FOUND(utf8)、`剩餘爬升` FOUND(utf16le)）、**`STILL_REMOVED_OK=1`**、**`KEPT_OK=1`**、`ZIP_PRESENT=1` |
| **交付** | 1.0.167／10167；桌面 `bike_assistant-1.0.167-10167-arm-release.apk`（`COPY OK`，舊 1.0.166 已刪）；LINE Keep zip `bike_assistant-1.0.167-10167-release.zip`（24,378,796 bytes，`ZIP OK`） |

## DONE（R83：移除即時體力）

| 項目 | 證據 |
| --- | --- |
| **需求** | 及時體力功能請刪除 |
| **刪除檔案** | `lib/stamina-model.ts`、`tests/stamina-model.test.ts`（備份 `.tmp/r83-removed-stamina/`） |
| **數學基礎搬移** | `sustainablePowerForDurationW`＋`estimateWPrimeJ`（含 W′ 夾制常數）自 stamina-model 搬入 `lib/power-guide.ts`——功率指導與路線功率規劃（保留功能）仍需要；語意與原實作完全一致 |
| **面板還原** | `components/ride-insight-panel.tsx` 移除體力 imports／STAMINA_LEVEL_COLORS／stamina state+ref／每秒體力推進／體力顯示 JSX；功率指導 tick 簡化為獨立運作；route-power-plan 的 wBalJ 改傳 `wPrimeJ`（以完整 W′ 規劃） |
| **設定還原** | `lib/settings-context.tsx` 移除 `staminaEnabled`（interface＋DEFAULT＋normalize）；保留 `criticalPowerW`/`wPrimeJ`（功率規劃參數） |
| **i18n 還原** | 13 個 `core-ui.*.json` 移除 `insight.staminaLabel`/`staminaRemaining`（insight 11 → 9 鍵；工具 `.tmp/r83-strip-stamina-i18n.cjs`，13/13 OK） |
| **測試** | `tests/ride-insight-i18n.test.ts` 改斷言「不得殘留體力鍵」；`tests/power-guide.test.ts` +2 tests（搬入函式）＝ 9 tests |
| **保留未動** | 功率指導、路線功率規劃、ClimbPro、適應性訓練、criticalPowerW/wPrimeJ 設定 |
| **驗證** | `tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **215 passed (215)**、**1167 passed (1167)** ＝ **0 failed**（R82 為 216／1175；−1 檔／−8 tests 正是移除的測試，power-guide +2）；`expo export --platform web` → `WEB_EXIT=0` |
| **建置** | `.tmp/build-apk-1.0.166.cmd`（分離啟動）：`BUILD SUCCESSFUL in 5m 15s`／`GRADLE_EXIT=0`；凍結複核三關鍵任務全 `UP-TO-DATE` |
| **APK 產物** | 原位＝**54,539,732 bytes**（比 1.0.165 少 3,608 bytes，符合移除）、SHA-256[:16] `a98bf83bf7f7dca5`；`aapt2` 版號 1.0.166／10166、雙 ABI、V2 簽章 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`PIKA_GUARD_OK=1` |
| **交付一致性** | `.tmp/r83-delivery-check.cjs` → 三份皆 `a98bf83bf7f7dca5`、`DISTINCT_SHA=1`、**`REMOVED_OK=1`**（`即時體力`/`insight.staminaLabel`/`insight.staminaRemaining` 全 ABSENT）、**`KEPT_OK=1`**（功率指導/爬坡/路線功率標記全 FOUND）、`ZIP_PRESENT=1` |
| **交付** | 1.0.166／10166；桌面 `bike_assistant-1.0.166-10166-arm-release.apk`（`COPY OK`，舊 1.0.165 已刪）；LINE Keep zip `bike_assistant-1.0.166-10166-release.zip`（24,376,686 bytes，`ZIP OK`） |

## DONE（R82：補水補給計算模型盤點與缺口補齊）

| 項目 | 證據 |
| --- | --- |
| **需求** | 風向與坡度會影響瓦數，瓦數會影響能量流失與水分流失，請盤點所有因素計算模型，帶入補水補給邏輯 |
| **盤點** | 風向→逆風分量、坡度＋逆風→瓦數、瓦數→能量／水分流失、背景每樣本計畫、輪邊界重算——**皆已正確接線**；前景 GPS 樣本 `supplyPlanInput` **漏帶 `gradePct`**（補水負荷坡度權重 0.12 永遠拿到 0）；fallback 與確認補水過渡計畫**硬編 `environmentLoad: 0`**（state 未存環境負荷） |
| **R82-1 修法** | `lib/ride-context.tsx`：`RideState` 新增 `currentEnvironmentLoad`；`SWEAT_UPDATE` 新增 `environmentLoad?`（夾制 [0,1] 存入 state） |
| **R82-2 修法** | `map.tsx`：GPS 樣本 `supplyPlanInput` 加 `gradePct: grade`（**主修**）；`SWEAT_UPDATE` dispatch 帶 `environmentLoad`；fallback 改用實際天氣／坡度／環境負荷；確認補水過渡計畫改用 `state.currentEnvironmentLoad` |
| **測試** | 新增 `tests/supply-factor-wiring.test.ts` 5 tests（坡度／環境負荷對補水倒數與建議量的純函式驗證＋原始碼守衛） |
| **驗證** | `tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **216 passed (216)**、**1175 passed (1175)** ＝ **0 failed**（R81 為 215／1170；+1 檔／+5 tests 為本輪新增）；`expo export --platform web` → `WEB_EXIT=0` |
| **建置** | `.tmp/build-apk-1.0.165.cmd`（分離啟動 `.tmp/r82-launch-build.cmd`）：`BUILD SUCCESSFUL in 5m 9s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.165.log`） |
| **APK 產物** | 原位＝**54,543,340 bytes**、SHA-256[:16] `3c7b616ac6e81565`；備份 `.tmp/app-release-1.0.165-arm.apk`（`PROMOTE OK`）；`aapt2` 版號 1.0.165／10165、雙 ABI、V2 簽章 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`PIKA_GUARD_OK=1` |
| **交付一致性** | `.tmp/r82-delivery-check.cjs` → 三份皆 `3c7b616ac6e81565`、`DISTINCT_SHA=1`、`KEPT_OK=1`（純邏輯修正無新字串；落地證據＝守衛測試＋凍結複核）、`ZIP_PRESENT=1` |
| **交付** | 1.0.165／10165；桌面 `bike_assistant-1.0.165-10165-arm-release.apk`（`COPY OK`，舊 1.0.164 已刪）；LINE Keep zip `bike_assistant-1.0.165-10165-release.zip`（24,379,891 bytes，`ZIP OK`） |

## DONE（R81：手勢縮放保留）

| 項目 | 證據 |
| --- | --- |
| **需求** | 用戶若用手勢放大縮小時，系統自動回到原位請不要把地圖縮放還原，保持用戶原有的縮放大小，除非用戶按下指北車頭朝前按鈕，才返回預設大小 |
| **根因** | GPS 跟隨鏡頭命令每次都帶 `zoom: 17`——使用者捏合縮放後，下一個通過節流（1.2 秒＋10m）的 GPS 樣本就把縮放動畫回 17；Leaflet 端 `animateCamera` 不帶 zoom 時本來就保持目前縮放（`msg.zoom \|\| map.getZoom()`） |
| **R81-1 修法** | GPS 跟隨命令移除 `zoom: 17`（只置中）；新增 `DEFAULT_FOLLOW_ZOOM = 17` 常數 |
| **R81-2 修法** | `recenterForLocationMode` 新增 `options?: { resetZoom?: boolean }`；`selectLocationCameraMode` 傳遞 `resetZoom`；`cycleLocationCameraMode`（指北／車頭朝前按鈕）唯一帶 `{ resetZoom: true }`；`scheduleAutoRecenter`／`scheduleRideStartCameraRecenter`／導航開始不重設縮放 |
| **測試** | 新增 `tests/map-zoom-preservation.test.ts` 4 tests；同步 `tests/map-heading-stability-ui.test.ts` 斷言 |
| **驗證** | `tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **215 passed (215)**、**1170 passed (1170)** ＝ **0 failed**（R80 為 214／1166；+1 檔／+4 tests 為本輪新增）；`expo export --platform web` → `WEB_EXIT=0` |
| **建置** | `.tmp/build-apk-1.0.164.cmd`（分離啟動 `.tmp/r81-launch-build.cmd`）：`BUILD SUCCESSFUL in 5m 13s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.164.log`） |
| **APK 產物** | 原位＝**54,543,100 bytes**、SHA-256[:16] `4995773019dc9d7f`；備份 `.tmp/app-release-1.0.164-arm.apk`（`PROMOTE OK`）；`aapt2` 版號 1.0.164／10164、雙 ABI、V2 簽章 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`PIKA_GUARD_OK=1` |
| **交付一致性** | `.tmp/r81-delivery-check.cjs` → 三份皆 `4995773019dc9d7f`、`DISTINCT_SHA=1`、`KEPT_OK=1`（純邏輯修正無新字串；落地證據＝守衛測試＋凍結複核）、`ZIP_PRESENT=1` |
| **交付** | 1.0.164／10164；桌面 `bike_assistant-1.0.164-10164-arm-release.apk`（`COPY OK`，舊 1.0.163 已刪）；LINE Keep zip `bike_assistant-1.0.164-10164-release.zip`（24,379,110 bytes，`ZIP OK`） |

## DONE（R80：儀表板數值精度提升）

| 項目 | 證據 |
| --- | --- |
| **需求** | 儀表板的各項實時顯示的數值精度請再更準確一點：速度、距離、目前坡度、功率與總爬升 |
| **顯示精度** | 速度 1→2 位小數、距離 2→3 位小數（1 m 解析度）、坡度 1→2 位小數、功率整數→1 位小數、總爬升整數→1 位小數 |
| **上游去預捨入** | `map.tsx` 坡度 `Math.round(smoothed*10)/10` → `Math.round(smoothed*100)/100`（功率計算 gradePct 同步受惠）；功率 `Math.round(avg)` → `Math.round(avg*10)/10`（同時修正解鎖後背景浮點功率顯示一長串小數的既有瑕疵） |
| **同步範圍** | `ride-dashboard-panel.tsx`（六格／溢位格／摘要列）、`lib/sport-metrics.ts` `buildSportDashboardMetrics`（騎乘速度 2 位、距離 3 位、登山坡度 2 位、登山／越野跑爬升 1 位）、`simplified-nav-overlay.tsx`（距離 3 位、坡度 2 位、功率 1 位、爬升 1 位） |
| **測試** | 新增 `tests/dashboard-precision.test.ts` 5 tests；同步 `tests/weather-refresh-policy.test.ts` 功率顯示斷言 |
| **驗證** | `tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **214 passed (214)**、**1166 passed (1166)** ＝ **0 failed**（R79 為 213／1161；+1 檔／+5 tests 為本輪新增）；`expo export --platform web` → `WEB_EXIT=0` |
| **建置** | `.tmp/build-apk-1.0.163.cmd`（分離啟動 `.tmp/r80-launch-build.cmd`）：`BUILD SUCCESSFUL in 6m 10s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.163.log`） |
| **APK 產物** | 原位＝**54,542,940 bytes**、SHA-256[:16] `991f604bb93dea94`；備份 `.tmp/app-release-1.0.163-arm.apk`（`PROMOTE OK`）；`aapt2` 版號 1.0.163／10163、雙 ABI、V2 簽章 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`PIKA_GUARD_OK=1` |
| **交付一致性** | `.tmp/r80-delivery-check.cjs` → 三份皆 `991f604bb93dea94`、`DISTINCT_SHA=1`、`KEPT_OK=1`（顯示精度輪無新字串；落地證據＝守衛測試＋凍結複核）、`ZIP_PRESENT=1` |
| **交付** | 1.0.163／10163；桌面 `bike_assistant-1.0.163-10163-arm-release.apk`（`COPY OK`，舊 1.0.162 已刪）；LINE Keep zip `bike_assistant-1.0.163-10163-release.zip`（24,379,565 bytes，`ZIP OK`） |

## DONE（R79：鎖屏軌跡斷點修正）

| 項目 | 證據 |
| --- | --- |
| **需求** | APP 於鎖定螢幕時，軌跡會有斷點的情況，請改善 |
| **根因 1（主因）** | 鎖屏後前景 `watchPositionAsync` 被 Android 節流成稀疏交付（數分鐘一筆）；前景 handler 照常寫入 → 每筆間隔 ≥75 秒被品質閘門強制 `segmentStart`＝孤立點斷點；且回前景補抓時，背景任務密集記錄的點因 `ts ≤ 前景錨點`（stale-timestamp 去重）被整批丟棄 → 密集背景軌跡被稀疏前景點擠掉 |
| **根因 2（次因）** | 解鎖首筆前景樣本與 `drainBackgroundTrackPoints()` 競態——以鎖屏前錨點判定 → elapsed ≥75 秒 → 強制分段 → 背景／前景軌跡邊界斷點 |
| **R79-1 修法** | `map.tsx` 新增 `foregroundTrailHoldRef`；前景 GPS 回呼加閘門：騎乘中＋已同意背景追蹤＋（App 在背景或補抓未完成）→ 只更新看門狗基準、不寫入軌跡（背景期間紀錄由背景任務擁有） |
| **R79-2 修法** | AppState 進背景分支設 true；`drainBackgroundTrackPoints` 的 `finally` 清 false（補抓完成或失敗都解除）；`startRideInternal` 同步段與 `finalizeStopRide` 重置 |
| **測試** | 新增 `tests/foreground-trail-background-gate.test.ts` 4 tests（閘門存在且更新看門狗基準、進背景設 true、drain finally 清、開始／結束重置） |
| **驗證** | `tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **213 passed (213)**、**1161 passed (1161)** ＝ **0 failed**（R78 為 212／1157；+1 檔／+4 tests 為本輪新增）；`expo export --platform web` → `WEB_EXIT=0` |
| **建置** | `.tmp/build-apk-1.0.162.cmd`（分離啟動 `.tmp/r79-launch-build.cmd`）：`GRADLE_EXIT=0`（log `.tmp/build-1.0.162.log`） |
| **APK 產物** | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,543,004 bytes**、SHA-256[:16] `ef4dadda3cf21778`；備份 `.tmp/app-release-1.0.162-arm.apk`（`PROMOTE OK`）；`aapt2` 版號 1.0.162／10162、雙 ABI、V2 簽章 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`PIKA_GUARD_OK=1` |
| **交付一致性** | `.tmp/r79-delivery-check.cjs` → 三份皆 `ef4dadda3cf21778`、`DISTINCT_SHA=1`、`KEPT_OK=1`（本輪純邏輯修正無新字串；識別字被 Hermes 壓縮，落地證據＝守衛測試＋凍結複核）、`ZIP_PRESENT=1` |
| **交付** | 1.0.162／10162，APK 54,543,004 bytes；桌面 `bike_assistant-1.0.162-10162-arm-release.apk`（`COPY OK`，舊 1.0.161 已刪）；LINE Keep zip `bike_assistant-1.0.162-10162-release.zip`（24,379,096 bytes，`ZIP OK`） |

## DONE（R78：軌跡開頭切西瓜修正）

| 項目 | 證據 |
| --- | --- |
| **需求** | 一開始的導航路徑會切西瓜，請改善（經澄清＝開始騎乘後，軌跡開頭是一條直線穿過建物/河川） |
| **根因** | 冷啟動 GPS 第一個定位常為「精度合格（≤30m）但位置錯誤」的跳點；`evaluateTrackPoint(null, 首點)` 只檢查精度就接受 → 跳點成為軌跡起點 → 與下一個正確定位以合理速度（≤110km/h）直線連接＝切西瓜。既有 75 秒分段門檻擋不住（間隔僅 3–15 秒） |
| **R78-1 修法** | `lib/track-point-quality.ts` 新增 `TRACK_START_CONFIRM_RADIUS_M = 60` 與純函式 `evaluateTrackPointWithStartConfirmation`：首個可信樣本暫存為候選（不寫入軌跡）→ 下一樣本在 60m 內才確認；超出半徑以新樣本取代候選；duplicate 視為確認；時間戳回退暫不確認；reason 新增 `start-pending`／`start-jump` |
| **R78-2 修法** | `app/(tabs)/map.tsx` 新增 `pendingStartTrackPointRef`；GPS 回呼決策改經 wrapper（錨點 null 時進入確認模式，確認後與 `evaluateTrackPoint` 行為完全一致）；`startRideInternal` 同步段與 `finalizeStopRide` 重置 pending |
| **測試** | `tests/track-point-quality.test.ts` 10 tests（+7）；`tests/ride-start-location-readiness.test.ts` 守衛同步（R76 斷言改 wrapper 版本＋同步段重置 pending） |
| **驗證** | `tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **212 passed (212)**、**1157 passed (1157)** ＝ **0 failed**（R77 為 1150；+7 為本輪新增）；`expo export --platform web` → `WEB_EXIT=0` |
| **建置** | `.tmp/build-apk-1.0.161.cmd`：`BUILD SUCCESSFUL in 5m 32s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.161.log`） |
| **APK 產物** | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,542,808 bytes**、SHA-256[:16] `57120552b6012cbb`；備份 `.tmp/app-release-1.0.161-arm.apk`（`PROMOTE OK`）；`aapt2` 版號 1.0.161／10161、雙 ABI、V2 簽章 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`PIKA_GUARD_OK=1` |
| **交付一致性** | `.tmp/r78-delivery-check.cjs` → 三份皆 `57120552b6012cbb`、`DISTINCT_SHA=1`、本輪標記 `start-pending`／`start-jump` FOUND(utf8)、`KEPT_OK=1`、`ZIP_PRESENT=1` |
| **交付** | 1.0.161／10161，APK 54,542,808 bytes；桌面 `bike_assistant-1.0.161-10161-arm-release.apk`（`COPY OK`，舊 1.0.160 已刪）；LINE Keep zip `bike_assistant-1.0.161-10161-release.zip`（24,379,021 bytes，`ZIP OK`） |

## DONE（R77：風向顯示改為順風／逆風／左側風／右側風）

| 項目 | 證據 |
| --- | --- |
| **需求** | 把風向改成順風／逆風／左側風／右側風顯示（經澄清：①地圖頁未騎乘以路線行進方向為基準②導航頁也改相對風向） |
| **附帶修正** | `getRelativeWindInfo` 分類與 `getHeadwindMs` 物理語意相反（整個分類轉 180°：angleDiff=0 是逆風卻標順風、右側風標成左側風）——本輪反轉修正，與 `headwindKmh` 符號一致 |
| **修法** | `lib/weather-service.ts` 分類修正；`components/weather-strip.tsx` 新增 `routeHeadingDeg` prop（未騎乘＋有路線→相對風向，無路線→絕對風向）；`map.tsx` 以 `routeLookaheadHeading(gpxRoute.points, 0)` 傳入；`navigate.tsx` 風向格改 `routeRelativeWind.label`＋icon（無路線退回「° getCompassLabel」） |
| **測試** | `tests/weather-wind-label.test.ts` 6 tests（重寫＋routeLookaheadHeading＋未騎乘相對風向）；`tests/weather-refresh-policy.test.ts`／`tests/air-density-consistency.test.ts` 守衛同步 |
| **驗證** | `tsc --noEmit` **0 錯**；`npx eslint .` **0 errors 0 warnings**；全量 Vitest **212 passed (212)**、**1150 passed (1150)** ＝ **0 failed**（R76 為 1148；+2 為本輪新增）；`expo export --platform web` → `WEB_EXIT=0` |
| **建置** | `.tmp/build-apk-1.0.160.cmd`：`BUILD SUCCESSFUL in 13m 21s`／`GRADLE_EXIT=0`；凍結複核三關鍵任務全 `UP-TO-DATE` |
| **交付** | 1.0.160／10160，APK 54,542,240 bytes、SHA-256[:16] `6ded101642e63e94`；桌面 `bike_assistant-1.0.160-10160-arm-release.apk`（`COPY OK`）；LINE Keep zip `bike_assistant-1.0.160-10160-release.zip`（24,378,269 bytes，`ZIP OK`）；兩者已被 1.0.161 交付取代 |

## DONE（R76：按下開始後的紀錄空窗期修正）

| 項目 | 證據 |
| --- | --- |
| **需求** | 按下開始後，一開始有一段時間的空窗期沒有紀錄，請修正 |
| **根因 1（主因）** | GPS watch effect 的依賴陣列含 `mapRideActive` → 按下開始即拆除已暖機的 watch 再重建；新 watch 首筆回呼要等定位提供者再次交付（暖 GPS 3–10 秒、冷啟動更久），期間完全沒有紀錄。開始前後的取樣選項其實完全相同，拆除重建純屬浪費 |
| **根因 2** | `isNavigating`／`gpxRoute` 也在依賴中 → GPX 導航的延遲 `setIsNavigating(true)` 與路線載入同樣觸發 watch 重建 |
| **根因 3** | `lastAcceptedTrackPointRef` 等重置在延遲初始化；watch 存活後第一筆樣本可能早於延遲區塊抵達 → 錨點仍是上一趟最後一點（快速重新開始且距離遠時首點被 impossible-speed 錯誤拒絕） |
| **R76-1 修法** | 新增 `mapRideActiveRef`／`isNavigatingRef`／`gpxRouteRef`（render 鏡像＋開始／結束同步寫入）；watch 回呼改以 ref 讀取 |
| **R76-2 修法** | watch effect deps 移除三個觸發源 → 騎乘開始／結束沿用既有訂閱，下一筆樣本（≤3 秒）立即紀錄 |
| **R76-3 修法** | 錨點重置（`lastLocationRef`／`lastAcceptedTrackPointRef`／`lastBgSyncTsRef`）移至 `startRideInternal` 同步段（早於 START dispatch）；延遲初始化刪除 |
| **R76-4 修法** | `finalizeStopRide` 不再顯式拆除前景 watch（結束後地圖仍需要目前位置；生命週期統一由 effect 管理） |
| **R76-5 測試** | `tests\ride-start-location-readiness.test.ts` 6 tests（+3）；同步 `tests\idle-auto-pause.test.ts` 守衛 |
| **型別檢查** | `npx tsc --noEmit` → **0 錯** |
| **Lint** | 改動檔 `npx eslint` → **0 errors 0 warnings** |
| **全量測試** | **Test Files 212 passed (212)**、**Tests 1148 passed (1148)** ＝ **0 failed**（R75 為 1145；+3 為本輪新增） |
| **Web 建置** | `npx expo export --platform web` → `Exported: dist`、`WEB_EXIT=0` |
| **版號同步** | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`package.json`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.159 / 10159** |
| **建置** | `.tmp/build-apk-1.0.159.cmd` → `BUILD SUCCESSFUL in 5m 39s`／`GRADLE_EXIT=0`；凍結複核 → `BUILD SUCCESSFUL in 1m 3s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` |
| **APK 產物** | 原位＝**54,541,716 bytes**、SHA-256[:16] `4512257a1df9999f`；`versionCode=10159`／`versionName=1.0.159`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`；bundle 5,623,432 bytes（+136 與新增程式一致；識別字被 Hermes 壓縮，落地證據＝守衛測試＋凍結複核） |
| **交付（§6.5）** | `node scripts/copy-apk-to-worksheet.cjs 1.0.159 10159` → `COPY OK` |
| **交付（§6.6）** | `node scripts/compress-apk-for-line-keep.cjs 1.0.159 10159` → `ZIP OK`：`C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.159-10159-release.zip`（**24,377,774 bytes**）；上傳 LINE Keep 由使用者手動完成（無公開 API） |
| **待實機驗收** | ①按下開始後軌跡應在數秒內開始出現（不再 5–30 秒空窗）②GPX 導航騎乘開頭軌跡連續 ③結束騎乘後地圖仍顯示目前位置 |

## DONE（R75：亮度恢復交還系統控制）

| 項目 | 證據 |
| --- | --- |
| **需求** | 靜置後調暗畫面，亮度恢復時將亮度控制交還給手機系統 |
| **根因** | expo-brightness **v57.0.1 已將 `useSystemBrightnessAsync` 改名為 `restoreSystemBrightnessAsync`**；`createDefaultBrightnessAdapter()` 仍映射舊名 → 拿到 **undefined** → `exitPowerSavingMode()` 呼叫即拋 TypeError → 落入 fallback `setBrightnessAsync(restoreTarget)` → 視窗覆寫殘留，系統亮度滑桿與自動亮度失效（R73 的「交還系統」從未真正執行過） |
| **R75-1 修法** | `createDefaultBrightnessAdapter()` 改映射 `brightness.restoreSystemBrightnessAsync ?? brightness.useSystemBrightnessAsync`（優先新名、舊名回退） |
| **R75-2 修法** | `exitPowerSavingMode()` fallback 路徑在 `setBrightnessAsync(restoreTarget)` 成功後，再嘗試一次交還系統（Android only；再失敗只回報不影響已還原亮度） |
| **R75-3 測試** | `tests\power-saving-brightness-restore.test.ts` 13 tests（+2：fallback 後仍重試交還系統（`systemRestored` 必為 2）、轉接器必須映射 `restoreSystemBrightnessAsync` 的原始碼守衛） |
| **型別檢查** | `npx tsc --noEmit` → **0 錯** |
| **Lint** | 改動檔 `npx eslint` → **0 errors** |
| **全量測試** | **Test Files 212 passed (212)**、**Tests 1145 passed (1145)** ＝ **0 failed**（R74 為 1143；+2 為本輪新增） |
| **Web 建置** | `npx expo export --platform web` → `Exported: dist`、`WEB_EXIT=0` |
| **版號同步** | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`package.json`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.158 / 10158** |
| **建置** | `.tmp/build-apk-1.0.158.cmd` → `BUILD SUCCESSFUL in 11m 50s`／`GRADLE_EXIT=0`；凍結複核 → `BUILD SUCCESSFUL in 2m 36s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` |
| **APK 產物** | 原位＝**54,541,576 bytes**、SHA-256[:16] `8b170d5bb74ed20b`；`versionCode=10158`／`versionName=1.0.158`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`；bundle 標記 `restoreSystemBrightnessAsync`／`[PowerSaving] Failed to return brightness control to system` 均 `FOUND(utf8)` |
| **交付（§6.5）** | `node scripts/copy-apk-to-worksheet.cjs 1.0.158 10158` → 先刪除舊版 1.0.157 APK，再複製 → `COPY OK` |
| **交付（§6.6）** | `node scripts/compress-apk-for-line-keep.cjs 1.0.158 10158` → 先刪除舊 zip，再壓縮 → `ZIP OK`：`C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.158-10158-release.zip`（**24,377,261 bytes**）；上傳 LINE Keep 由使用者手動完成（無公開 API） |
| **教訓** | 動態 `require` 第三方套件時，不得假設 API 名稱跨版本穩定；映射到不存在的函式會拿到 `undefined`，呼叫即拋 TypeError 並靜默落入 fallback，讓「看似有做」的路徑從未執行 |
| **待實機驗收** | ①騎乘中靜置至調暗 → 觸控喚醒：亮度恢復後，下拉系統亮度滑桿應能即時改變 App 亮度 ②開啟自動（調適）亮度時，環境光變化應能調整 App 亮度 |

## DONE（R74：背景軌跡切西瓜修正 ＋ LINE Keep 壓縮交付）

| 項目 | 證據 |
| --- | --- |
| **需求** | ①建置檔壓縮後傳到 LINE Keep 筆記，加入規則 ②App 背景執行時要持續紀錄軌跡；目前背景紀錄返回前台軌跡都是「切西瓜」 |
| **根因 1（主因）** | `lib\background-location.ts` 的 `IDLE_MONITOR_CONFIG` 為 **60 秒／18 公尺**（前景省電監測是 15 秒）。自動暫停後 App 進背景，背景任務偵測到重新移動時依 R40 契約只能標記 `trackingMode = "full"`（背景不得 stop/start 前景服務），**原生取樣率維持 60 秒直到回到前景** → 背景軌跡點間距 330–500 公尺；且 60 秒 < `TRACK_RESUME_GAP_MS`（75 秒），品質閘門不分段 → 直線連接＝切西瓜 |
| **根因 2（次因）** | 背景軌跡快取每 5 秒才寫入 AsyncStorage；回到前景後任務 `appState === "active"` 直接 return，記憶體快取最後 ≤5–10 秒的點永遠不落盤，前景補抓（1.5／6／12 秒）讀不到 |
| **R74-1 修法** | `IDLE_MONITOR_CONFIG.timeInterval` 60_000 → **15_000**（與前景 `IDLE_MONITOR_SAMPLE_INTERVAL_MS` 一致；30 km/h 最壞 125 公尺/點） |
| **R74-2 修法** | 新增 `flushBackgroundTrackCache()`（`backgroundTrackCacheDirty` 追蹤）；任務在前景提前 return 前 `await flushBackgroundTrackCache()` 強制落盤 |
| **R74-3 LINE Keep** | 新增 `scripts\compress-apk-for-line-keep.cjs`（Windows 內建 `tar.exe -a -cf` 產 zip；嚴禁 PowerShell `Compress-Archive`）；`package.json` 新增 `zip:line-keep`；`.clinerules` 新增 **§6.6**。**LINE Keep 無公開 API，上傳由使用者手動完成**（zip 放「工作表」） |
| **R74-4 測試** | `tests\background-tracking-continuity.test.ts` 7 tests（+2：背景省電監測取樣不得比前景更疏、回前景前必須 flush）；同步 2 個既有守衛（`background-ride-resilience`、`background-trail-continuity`） |
| **型別檢查** | `npx tsc --noEmit` → **0 錯** |
| **Lint** | 改動檔 `npx eslint` → **0 errors** |
| **全量測試** | **Test Files 212 passed (212)**、**Tests 1143 passed (1143)** ＝ **0 failed**（R73 為 1141；+2 為本輪新增） |
| **Web 建置** | `npx expo export --platform web` → `Exported: dist`、`WEB_EXIT=0` |
| **版號同步** | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`package.json`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.157 / 10157** |
| **建置** | `.tmp/build-apk-1.0.157.cmd` → `BUILD SUCCESSFUL in 7m 4s`／`GRADLE_EXIT=0`；凍結複核 → `BUILD SUCCESSFUL in 1m 4s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` |
| **APK 產物** | 原位＝**54,541,228 bytes**、SHA-256[:16] `4aa5ebae09862050`；`versionCode=10157`／`versionName=1.0.157`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`；`PIKA_GUARD_OK=1`；三份副本 `DISTINCT_SHA=1`；R74 bundle 標記 `[BackgroundLocation] 軌跡快取落盤失敗`＝`FOUND(utf16le)` |
| **交付（§6.5）** | `node scripts/copy-apk-to-worksheet.cjs 1.0.157 10157` → 先刪除舊版 1.0.156 APK，再複製 → `COPY OK` |
| **交付（§6.6 首次）** | `node scripts/compress-apk-for-line-keep.cjs 1.0.157 10157` → `ZIP OK`：`C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.157-10157-release.zip`（**24,377,422 bytes**）；上傳 LINE Keep 由使用者手動完成（無公開 API） |
| **待實機驗收** | ①騎乘中停紅綠燈觸發自動暫停 → 收起手機繼續騎 10 分鐘 → 回前景：軌跡應為每 15 秒一點的連續曲線（不再 60 秒一直線）②背景返回前景後軌跡尾端不再缺最後幾秒的點 |

## DONE（R73：修正自動調暗亮度不還原 ＋ 靜置倒數重啟）

| 項目 | 證據 |
| --- | --- |
| **需求** | ①靜置後調暗畫面沒有恢復亮度 ②靜置計時邏輯有問題：應在「使用者觸控」或「補水補給彈窗出現」時重新計時 |
| **根因 1（亮度不還原）** | `enterPowerSavingMode()` **每次調暗都重新讀取** `originalBrightness = await getBrightnessAsync()`。若前一次還原失敗，下一次就會把**已調暗的 0.1 誤記為原始亮度** → 之後每一輪都「還原」到 0.1，**永久卡在最低亮度** |
| **根因 1b** | `exitPowerSavingMode()` 在 Android 先呼叫 `getSystemBrightnessAsync()` 再 `useSystemBrightnessAsync()`；前者一旦拋錯就被 `catch` 吞掉，**後者從未執行** → 亮度完全不還原 |
| **根因 2（靜置倒數）** | `wakeUp()` 先 `await exitPowerSavingMode()`（非同步亮度 API）**才** `resetInactivityTimer()`；亮度 API 延遲或卡住時，倒數就不會重啟 |
| **R73-1 修法** | `originalBrightness` 型別改 `number \| null`；新增 `captureOriginalBrightness()`（**只在 `null` 時寫入**）；`start()` 在尚未調暗前先記錄；`stop()` 重設為 `null`（下次騎乘重新記錄） |
| **R73-2 修法** | `exitPowerSavingMode()` **移除** `getSystemBrightnessAsync()`；Android 走 `useSystemBrightnessAsync()`，**失敗時 fallback** 到 `setBrightnessAsync(restoreTarget)`（`restoreTarget = originalBrightness ?? settings.normalBrightness`） |
| **R73-3 修法** | `wakeUp()` 改為**先** `resetInactivityTimer()`（同步）**再** `await exitPowerSavingMode()`；確保觸控／補給彈窗一定重啟倒數 |
| **觸控來源（既有）** | `map.tsx` 根 `View.onTouchStart`、Leaflet WebView `onUserInteraction`、觸控鎖遮罩、工具列按鈕 |
| **補給彈窗（既有）** | `triggerSupplyReminder`／間隔提醒 → `onSupplyReminder()` → `wakeUp()`（現在保證同步重啟倒數）；彈窗期間 `holdBrightness` 保持亮屏，關閉後 `releaseBrightnessHold` 重新起算 |
| **R73-4 測試** | `tests/power-saving-brightness-restore.test.ts` 11 tests（+5：撤銷覆寫失敗仍強制還原、連續三輪不汙染原始亮度、還原 API 卡住仍重啟倒數、`onSupplyReminder` 重啟倒數、停止後重新開始重新記錄）；`tests/ride-control-data-alignment.test.ts` 守衛改為斷言「已移除 `getSystemBrightnessAsync()` 呼叫」＋「必須有 fallback」 |
| **型別檢查** | `npx tsc --noEmit` → **0 錯** |
| **Lint** | `npx eslint .` → **0 errors 0 warnings** |
| **全量測試** | **Test Files 455 passed (455)**、**Tests 1141 passed (1141)** ＝ **0 failed**（R72 為 454／1136；+1 檔／+5 tests） |
| **版號同步** | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`package.json`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.156 / 10156** |
| **待實機驗收** | ①騎乘中靜置至調暗 → 觸控螢幕應**立即恢復亮度**（且連續多輪都不會卡在最低亮度）②調暗後補水／補給彈窗出現 → 亮度恢復且倒數重新起算 ③觸控後 5 分鐘內不應再被調暗 ④停止騎乘後亮度應立即恢復正常 |

## DONE（R72：課表自動切換活動類型 ＋ 中途關閉課表）

| 項目 | 證據 |
| --- | --- |
| **需求** | ①按下「開始此課表」時自動選擇活動類型（避免自行車課表跑在跑步模式）②訓練中途可關閉課表模式 |
| **R72-1 純函式** | `lib/workout-builder.ts` 新增 `resolveWorkoutSportType(sport: WorkoutSport): "cycling" \| "running"`（`running` → `running`，其餘 → `cycling`） |
| **R72-2 自動切換** | `app/workouts.tsx` 的 `handleStartWorkout`：`saveActiveWorkout` → `resolveWorkoutSportType(selected.sport)` → `setSportType(sportType)` → `void updateSettings({ defaultSportType: sportType })` → `router.push("/map")`。**持久化 `defaultSportType` 是必要的**，否則地圖頁 idle 的預設運動 effect（`map.tsx:1568`）會把選擇覆寫回去 |
| **R72-2 UI** | 課表頁「開始此課表」下方新增 `workouts.autoSportHint` 說明文字 |
| **R72-3 關閉按鈕** | `components/workout-progress-panel.tsx` 新增 `onDismiss: () => void` prop；標題列右側新增 `Pressable`（`accessibilityRole="button"`、`hitSlop={8}`、`minHeight: 24`），文字為 `workouts.dismissWorkout` |
| **R72-4 接線** | `app/(tabs)/map.tsx` 新增 `handleDismissWorkout = useCallback(() => { void clearActiveWorkout(); setActiveWorkout(null); }, [])`，傳入 `<WorkoutProgressPanel onDismiss={handleDismissWorkout} />` |
| **R72-5 i18n** | 13 個 `lib/i18n/locales/core-ui.*.json` 的 `workouts` 區塊新增 `dismissWorkout`／`autoSportHint`（各檔 38 → 40 鍵；工具 `.tmp/r72-add-workout-dismiss-i18n.cjs`，13/13 OK） |
| **R72-6 測試** | `tests/workout-builder.test.ts` 26 tests（+2：`resolveWorkoutSportType` 對應與範本覆蓋）；`tests/workout-progress-panel.test.ts` 15 tests（+4：自動切換順序、提示文字、關閉按鈕、`handleDismissWorkout`）；新增 `tests/workout-dismiss-i18n.test.ts`（15 tests：13 語系鍵齊全＋zh-TW 文案） |
| **型別檢查** | `npx tsc --noEmit` → **0 錯** |
| **Lint** | `npx eslint .` → **0 errors 0 warnings** |
| **全量測試** | **Test Files 454 passed (454)**、**Tests 1136 passed (1136)** ＝ **0 failed**（R70 為 451／1115；+3 檔／+21 tests 正是本輪新增） |
| **版號同步** | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`package.json`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.155 / 10155** |
| **待實機驗收** | ①課表頁選「跑步課表」→「開始此課表」→ 地圖頁運動類型應自動變為「跑步」②選「自行車課表」→ 應自動變為「單車」③騎乘中課表卡片右上角有「關閉課表」→ 按下後卡片消失、回到自由騎乘，**本次紀錄不受影響**④關閉後重新進入課表頁再開始，課表可正常再次載入 |

## DONE（R70＋R71：全面優化）

| 項目 | 證據 |
| --- | --- |
| **需求** | 使用者問「還有可以優化的空間嗎」→ 要求「都幫我做」 |
| **R70-1（取消）** | 原判定 `lib/ride-recovery/ride-session-recovery.ts` 為死碼 → **實測 `map.tsx` 有使用 `saveRideSessionSnapshot`／`RECOVERY_BACKUP_INTERVAL_MS`，非死碼，取消移除**（`findstr` 對 `(tabs)` 目錄不可靠，改用 `search_codebase` 才發現） |
| **R70-2** | 移除未使用依賴 `jest`／`@types/jest`／`ts-jest`（R54 已遷移 vitest，`tests/` 內 0 引用） |
| **R70-3** | `map.tsx` 18 處 `console.time`／`console.timeEnd` 加 `if (__DEV__)` 前綴（**保留字面**以通過 `ride-runtime-performance` 守衛） |
| **R70-4** | `components/ui/icon-symbol.tsx` export `IconSymbolName`；補 `calendar: "calendar-today"` 映射；修正 6 處 `IconSymbol name={icon as any}`（`history.tsx`／`navigate.tsx`／`settings.tsx` ×4）→ **全專案 0 個 `as any`** |
| **R70-5** | `package.json` version `1.0.141` → 同步 |
| **R70-6** | `lib/group-ride.ts` 加 `@internal` 標註（無 UI 消費者，後端 relay 未導入） |
| **R70-7** | 根目錄殘留檔 `TEST_EXECUTION_SCRIPT.sh`（舊 Linux 路徑、引用已移除 Kotlin 服務）／`expo-qr-code.png`／`template.json` → 備份 `.tmp/r70-removed/` |
| **R70-8** | 磁碟清理（`.tmp` 舊 APK 1.0.145~1.0.152、舊 log／out／json、`archive/`、`recon/`、`dist/`、`build/`）→ **釋放 433.1 MB** |
| **R70-9** | `tsconfig.json` 移除歷史遺留 `tests/jest` 排除（R54 已扁平化） |
| **R71-1** | `app/ride-detail.tsx` 純函式抽離 → 新增 `lib/ride-detail-helpers.ts`（`ACTIVITY_TYPES`／`buildStoredActivityStatistics`／`activityTypeLabel`／`isVideoMedia`／`formatPowerInterval`／`DETAIL_LABEL_KEYS`／`translatedDetailLabel`）＋ `tests/ride-detail-helpers.test.ts`（8 tests） |
| **R71-2（延後）** | `map.tsx`（261 KB）／`settings.tsx`（147 KB）深度抽離 → **延後**：R52~R57 已抽離大部分，剩餘為高耦合 GPS 處理器與生命週期，強行抽離風險高，需專輪處理 |
| **守衛同步** | `tests/activity-detail-data-validity.test.ts` 改讀 `lib/ride-detail-helpers.ts`（`DETAIL_LABEL_KEYS` 已搬移） |
| **型別檢查** | `npx tsc --noEmit` → **0 錯** |
| **Lint** | `npx eslint .` → **0 errors 0 warnings** |
| **全量測試** | **Test Files 451 passed (451)**、**Tests 1115 passed (1115)** ＝ **0 failed**（R69 為 209／1107；+242 檔／+8 tests 為 R54 jest 扁平化後基數差異＋本輪新增 8 tests） |
| **版號同步** | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`package.json`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.154 / 10154** |
| **建置** | `.tmp/build-apk-1.0.154.cmd`：`BUILD SUCCESSFUL in 5m 15s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.154.log`） |
| **APK 產物** | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,536,808 bytes**、SHA-256[:16] `8555b3875e718907`；備份 `.tmp/app-release-1.0.154-arm.apk`（`.tmp/r70-promote-apk.cjs` → `PROMOTE OK`） |
| **ABI／badging／簽章** | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10154'`／`versionName='1.0.154'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| **BG-4 防護** | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1` |
| **交付** | `node scripts/copy-apk-to-worksheet.cjs 1.0.154 10154` → 先刪除舊版 `bike_assistant-1.0.153-10153-arm-release.apk`，再複製 → `COPY OK ✅` |
| **待實機驗收** | 安裝 1.0.154：①App 可正常啟動、騎乘紀錄可開始／結束 ②紀錄頁可開啟活動詳情（統計數字與 1.0.153 一致）③設定頁圖示正常（含「生日」列的日曆圖示）④背景定位仍正常（BG-4 防護未回歸） |

## DONE（R69：跑步課表配速語音指導）

| 項目 | 證據 |
| --- | --- |
| **需求** | 使用者問「跑步的課表語音指導也有嗎？請幫我做」 |
| 現況 | R68 的語音指南是**通用**的（跑步課表已會播報 5 種事件），但**配速目標的語音唸法有缺陷** |
| 問題 | `formatPaceSecPerKm` 產生 `"5:38–5:58 /km"`，**TTS 會唸成「五點三八」**而非「五分三十八秒」 |
| 修正 | 新增 `splitPaceSecPerKm(secPerKm)` → `{ minutes, seconds } | null`（`lib/workout-builder.ts`）；語音改以 i18n 組「每公里 5 分 38 秒 到 5 分 58 秒」 |
| 畫面 vs 語音 | **畫面顯示仍用 `formatPaceSecPerKm`**（視覺上「5:38」很清楚）；只有語音走 `splitPaceSecPerKm` |
| 語音文字 | `workouts.voicePaceValue`（`{{minutes}} 分 {{seconds}} 秒`）＋ `workouts.voicePaceTarget`（`每公里 {{min}} 到 {{max}}`） |
| 偏離提示 | 配速目標改用 `workouts.voicePaceSpeedUp`（「配速太慢，請加速」）／`voicePaceSlowDown`（「配速太快，請放慢」）；功率目標仍用 `workouts.cueSpeedUp`／`cueSlowDown` |
| 畫面 | `components/workout-progress-panel.tsx` 新增 `describePaceForSpeech`（`useCallback`）；`step` 事件與 `cue` 事件分別改走語音格式 |
| i18n | 13 個 `core-ui.*.json` 新增 4 鍵（工具 `.tmp/r69-add-pace-voice-i18n.cjs`，13/13 OK） |
| 測試 | `tests/workout-builder.test.ts` 24 tests（+1：`splitPaceSecPerKm` 拆解與非法值） |
| 型別檢查 | `npx tsc --noEmit` → **0 錯** |
| Lint | `npx eslint .` → **0 errors 0 warnings** |
| 全量測試 | **Test Files 209 passed (209)**、**Tests 1107 passed (1107)** ＝ **0 failed**（R68 為 209／1106；+1 tests 正是新增的 `splitPaceSecPerKm` 測試） |
| Web 建置 | `npx expo export --platform web` → `Exported: dist` |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.153 / 10153** |
| 建置 | `.tmp/build-apk-1.0.153.cmd`：`BUILD SUCCESSFUL in 5m 46s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.153.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.153-recheck.cmd` → `BUILD SUCCESSFUL in 1m`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,537,032 bytes**、SHA-256[:16] `b5b2f82b83ad4509`、mtime `2026-10-10T11:56:37.135Z`；備份 `.tmp/app-release-1.0.153-arm.apk`（`.tmp/r69-promote-apk.cjs` → `PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10153'`／`versionName='1.0.153'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1` |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.153 10153` → 先刪除舊版 `bike_assistant-1.0.152-10152-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r69-delivery-check.cjs` → 三份皆 `b5b2f82b83ad4509`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（`workouts.voicePaceTarget`／`voicePaceValue`／`voicePaceSpeedUp`／`voicePaceSlowDown`／`配速太慢，請加速`／`配速太快，請放慢` 全 FOUND）、**`STILL_REMOVED_OK=1`**、**`KEPT_OK=1`** |
| 待實機驗收 | 安裝 1.0.153：①設定閾值配速 5:00/km ②「結構化課表」→ 跑步組 → Easy Run → 「開始此課表」③開始跑步後聽到「開始課表 Easy Run，共 1 個步驟」④步驟播報應為「**穩定，目標 每公里 6 分 15 秒 到 6 分 38 秒**」（**不是**「六點一五」）⑤刻意跑太慢 20 秒以上 → 聽到「**配速太慢，請加速**」⑥自行車課表仍聽到「暖身，目標 120–132 W」與「請加速」 |

## DONE（R68：訓練課表完整語音指南）

| 項目 | 證據 |
| --- | --- |
| **需求** | 使用者問「訓練課表有語音指南嗎？幫我加入」 |
| 現況 | R60 已有基本語音（僅步驟切換播報一次 `voiceStepChange`），本輪擴充為**完整語音指南** |
| 設計決策 | 語音判定抽成**純函式**（依 §4.1 畫面與邏輯分離）；畫面只負責把事件轉成語音 |
| 新增模組 | `lib/workout-voice-guide.ts` |
| 五種事件 | `start`（課表開始，一次）／`step`（步驟切換，每步驟一次）／`countdown`（步驟剩 10 秒，每步驟一次）／`cue`（偏離目標持續 20 秒，同方向冷卻 60 秒）／`complete`（課表完成，一次） |
| 常數 | `WORKOUT_COUNTDOWN_SEC = 10`／`WORKOUT_CUE_MIN_DURATION_SEC = 20`／`WORKOUT_CUE_COOLDOWN_SEC = 60`／`WORKOUT_PACE_CUE_TOLERANCE_SEC_PER_KM = 15`／`WORKOUT_PACE_MIN_SPEED_KMH = 1` |
| 狀態 | `WorkoutVoiceGuideState`：`announcedStart`／`announcedStepIndex`／`announcedCountdownStepIndex`／`cueDirection`／`cueSinceSec`／`lastCueAnnouncedAtSec`／`announcedComplete` |
| 純函式 | `resolveWorkoutVoiceEvents(input)` → `{ events, state }`；**不修改傳入的 `state`**（測試有斷言） |
| 配速提示 | `speedKmhToPaceSecPerKm(speedKmh)`（< 1 km/h 回 `null`）＋ `resolveWorkoutPaceCue(currentPace, targetPace)`；**配速數值越大越慢**，超過上限 + 容差 = 太慢（`speed-up`） |
| 提示優先序 | 功率目標優先（`progress.targetPowerW` 存在時用 `resolveWorkoutPowerCue`），其次配速目標 |
| 畫面 | `components/workout-progress-panel.tsx` 改用 `voiceStateRef` ＋ `resolveWorkoutVoiceEvents`；`cue` 計算一次，畫面提示與語音共用 |
| 語音函式 | 一律走 `speakWorkoutStep`（**不可用 `speakNavigationGuidance`**，`tests/map-heading-stability-ui.test.ts` 守衛） |
| 靜音行為 | `ttsEnabled` 為 false 時**仍會推進狀態**（避免開啟語音後補播舊事件），只是不呼叫 `speakWorkoutStep` |
| i18n | 13 個 `core-ui.*.json` 新增 `workouts.voiceStart`／`voiceCountdown`／`voiceComplete`（工具 `.tmp/r68-add-voice-guide-i18n.cjs`，13/13 OK）；提示文字重用 `workouts.cueSpeedUp`／`cueSlowDown` |
| 測試 | 新增 `tests/workout-voice-guide.test.ts`（15 tests：5 種事件、20 秒門檻、60 秒冷卻、回到目標重置、純函式、配速換算與提示） |
| 型別檢查 | `npx tsc --noEmit` → **0 錯** |
| Lint | `npx eslint .` → **0 errors 0 warnings** |
| 全量測試 | **Test Files 209 passed (209)**、**Tests 1106 passed (1106)** ＝ **0 failed**（R67 為 209／1091；+15 tests 正是新增的語音指南測試） |
| Web 建置 | `npx expo export --platform web` → `Exported: dist` |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.152 / 10152** |
| 建置 | `.tmp/build-apk-1.0.152.cmd`：`BUILD SUCCESSFUL in 7m 9s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.152.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.152-recheck.cmd` → `BUILD SUCCESSFUL in 1m 21s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,534,200 bytes**、SHA-256[:16] `6797be733159f91b`、mtime `2026-10-10T10:48:28.651Z`；備份 `.tmp/app-release-1.0.152-arm.apk`（`.tmp/r68-promote-apk.cjs` → `PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10152'`／`versionName='1.0.152'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1` |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.152 10152` → 先刪除舊版 `bike_assistant-1.0.151-10151-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r68-delivery-check.cjs` → 三份皆 `6797be733159f91b`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（`workouts.voiceStart`／`voiceCountdown`／`voiceComplete`／`開始課表`／`課表完成，辛苦了` 全 FOUND）、**`STILL_REMOVED_OK=1`**、**`KEPT_OK=1`** |
| 待實機驗收 | 安裝 1.0.152：①「結構化課表」→ 選課表 → 「開始此課表」→ 開始騎乘後**立即聽到**「開始課表 …，共 N 個步驟」②步驟切換時聽到「暖身，目標 …」③步驟剩 10 秒時聽到「暖身 剩 10 秒」④刻意低於目標功率 20 秒以上 → 聽到「請加速」（60 秒內不重複）⑤課表跑完 → 聽到「課表完成，辛苦了」⑥設定關閉語音 → 全部靜音但畫面提示仍正常 |

## DONE（R67：跑步課表改用配速目標（min/km）＋閾值配速設定）

| 項目 | 證據 |
| --- | --- |
| **需求** | 使用者要求「配速目標（min/km）：需新增 `targetType: "pace"` 與閾值配速設定」 |
| 設計決策 | `targetValue` 為 **閾值配速的倍數**：1.0 = 閾值配速、1.25 = 比閾值慢 25%（輕鬆跑）、0.92 = 比閾值快 8%（間歇）。**數字越大越慢**（與功率相反，但符合跑者直覺） |
| 型別 | `WorkoutTargetType` 新增 `"pace"`；`TARGET_TYPES` 加入 `"pace"` |
| 常數 | `WORKOUT_PACE_MIN = 0.85`／`WORKOUT_PACE_MAX = 1.4`；`THRESHOLD_PACE_MIN_SEC_PER_KM = 150`（2:30）／`THRESHOLD_PACE_MAX_SEC_PER_KM = 600`（10:00）／`DEFAULT_THRESHOLD_PACE_SEC_PER_KM = 300`（5:00） |
| 換算 | 新增 `resolveWorkoutTargetPaceSecPerKm(step, thresholdPaceSecPerKm)` → `{ min, max }`（秒/公里；`min` 較快、`max` 較慢）；非配速目標或閾值非法回 `null` |
| 格式化 | 新增 `formatPaceSecPerKm(secPerKm)` → `"5:30"`；非法值回 `"--:--"` |
| 正規化 | 新增 `normalizeThresholdPaceSecPerKm`（夾 150–600，非法回 300）；`normalizeWorkoutTargetValue` 新增 `pace` 分支（夾 0.85–1.4，非法回 1.2） |
| 跑步課表 | `RUNNING_WORKOUT_TEMPLATES` 5 個全部改用 `targetType: "pace"`：Easy Run 1.25／Long Run 1.2／Tempo Run（1.25 → 1.02 → 1.3）／Intervals（1.25 → 5×(0.92 + 1.35) → 1.3）／Hill Repeats（1.25 → 6×(0.95 + 1.35) → 1.3） |
| 容差 | `templateStep` 對 `pace` 設 `targetTolerance: 0.03`（±3%，配速對體感很敏感）；`rpe` 維持 0、`power` 維持 0.05 |
| 設定 | `lib/settings-context.tsx` 新增 `thresholdPaceSecPerKm: number`（interface ＋ `DEFAULT_SETTINGS` ＋ normalize ＋ `updateSettings` 四處） |
| 設定頁 | `app/(tabs)/settings.tsx` 新增「閾值配速」列（`NumberRow`，以**分/公里**輸入，hint 顯示「= 5:00 /km；範圍 2.5–10.0」）；`saveEdit` 新增 `thresholdPaceSecPerKm` 分支（`× 60` 換算為秒並夾 150–600） |
| 課表頁 | `app/workouts.tsx` 步驟目標改三段判斷（功率 → 配速 → RPE）；跑步組提示改「依閾值配速 {{pace}} /km 換算；可在設定調整。」 |
| 進度面板 | `components/workout-progress-panel.tsx` 新增 `thresholdPaceSecPerKm` prop；目標顯示與語音播報皆支援配速（`5:00–5:18 /km`） |
| 主畫面 | `app/(tabs)/map.tsx` 傳入 `thresholdPaceSecPerKm={settings.thresholdPaceSecPerKm}` |
| 圖示 | `components/ui/icon-symbol.tsx` 新增 `"figure.run": "directions-run"` 映射（未映射會 fallback 成中性的 `more-horiz`） |
| i18n | 13 個 `core-ui.*.json`：改寫 `workouts.runningNote` 值（帶 `{{pace}}`）＋新增 `workouts.targetPace`、`settingsDetail.thresholdPace`／`minutesPerKm`／`thresholdPaceHint`（工具 `.tmp/r67-add-pace-i18n.cjs`，13/13 OK） |
| 測試 | `tests/workout-builder.test.ts` 23 tests（+4：配速換算區間／`formatPaceSecPerKm`／`normalizeThresholdPaceSecPerKm`／`normalizeWorkoutTargetValue` 的 pace 分支）；R66 的跑步課表斷言改為 `pace` |
| 型別檢查 | `npx tsc --noEmit` → **0 錯** |
| Lint | `npx eslint .` → **0 errors 0 warnings** |
| 全量測試 | **Test Files 209 passed (209)**、**Tests 1091 passed (1091)** ＝ **0 failed**（R66 為 209／1087；+4 tests 正是新增的配速測試） |
| Web 建置 | `npx expo export --platform web` → `Exported: dist` |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.151 / 10151** |
| 建置 | `.tmp/build-apk-1.0.151.cmd`：`BUILD SUCCESSFUL in 2m 31s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.151.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.151-recheck.cmd` → `BUILD SUCCESSFUL in 1m 30s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,529,708 bytes**、SHA-256[:16] `07a6c566741d2a92`、mtime `2026-10-10T10:01:06.423Z`；備份 `.tmp/app-release-1.0.151-arm.apk`（`.tmp/r67-promote-apk.cjs` → `PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10151'`／`versionName='1.0.151'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1` |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.151 10151` → 先刪除舊版 `bike_assistant-1.0.150-10150-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r67-delivery-check.cjs` → 三份皆 `07a6c566741d2a92`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（`workouts.targetPace`／`settingsDetail.thresholdPace`／`minutesPerKm`／`thresholdPaceHint`／`閾值配速` 全 FOUND）、**`STILL_REMOVED_OK=1`**、**`KEPT_OK=1`**；`.tmp/r34-freshness.cjs` → `NEWER_THAN_APK=0` |
| 待實機驗收 | 安裝 1.0.151：①設定 → 個人資料 → 「閾值配速」顯示 5 分/km（hint「= 5:00 /km」）②點擊改為 4.5 → 顯示「= 4:30 /km」③「結構化課表」→ 跑步組提示「依閾值配速 4:30 /km 換算」④Easy Run 步驟顯示「5:38–5:58 /km」⑤按「開始此課表」→ 地圖上方浮動卡片目標顯示配速區間 ⑥自行車課表仍顯示瓦數 |

## DONE（R66：加入跑步課表清單）

| 項目 | 證據 |
| --- | --- |
| **需求** | 使用者要求「加入跑步課表清單」 |
| 設計決策 | 跑步課表一律用 **RPE（自覺強度 1–10）** 為目標——多數跑者沒有功率計，且跑步功率普及度仍低 |
| 型別 | `lib/workout-builder.ts` 新增 `WorkoutSport = "cycling" \| "running"`；`StructuredWorkout` 新增 `sport`；`normalizeWorkoutSport` 對未知值回 `"cycling"`（**向後相容舊資料**） |
| 新增課表（5 個） | `RUNNING_WORKOUT_TEMPLATES`：**Easy Run**（30 分 RPE 3）／**Long Run**（90 分 RPE 4）／**Tempo Run**（暖身 10 分 RPE 3 → 20 分 RPE 6 → 緩和 10 分 RPE 2）／**Intervals**（暖身 15 分 → 5×(3 分 RPE 8 + 2 分 RPE 2) → 緩和 10 分）／**Hill Repeats**（暖身 15 分 → 6×(2 分 RPE 8 + 2 分 RPE 2) → 緩和 10 分） |
| 合併清單 | `ALL_WORKOUT_TEMPLATES`（自行車 5 ＋ 跑步 5） |
| RPE 容差 | `templateStep` 對 `targetType === "rpe"` 設 `targetTolerance: 0`（整數主觀強度，±比例沒有意義） |
| UI | `app/workouts.tsx` 分兩組顯示（「自行車課表」／「跑步課表」），課表卡片抽成 `renderTemplate`（`useCallback`）；跑步組顯示「以自覺強度（RPE 1–10）為目標，不需 FTP」 |
| 既有行為 | 自行車課表維持 `targetType: "power"`（%FTP）；`resolveWorkoutTargetPowerW` 對 RPE 步驟回 `null`，畫面改顯示「RPE n」與「依體感調整」 |
| i18n | 13 個 `core-ui.*.json` 各新增 `workouts` 3 鍵（`sportCycling`／`sportRunning`／`runningNote`） |
| 測試 | `tests/workout-builder.test.ts` 19 tests（+4：跑步課表 RPE 契約／自行車維持功率／`normalizeWorkoutSport` 向後相容／`createStructuredWorkout` 保留 sport） |
| 型別檢查 | `npx tsc --noEmit` → **0 錯** |
| Lint | `npx eslint .` → **0 errors 0 warnings** |
| 全量測試 | **Test Files 209 passed (209)**、**Tests 1087 passed (1087)** ＝ **0 failed**（R65 為 209／1083；+4 tests 正是新增的跑步課表測試） |
| Web 建置 | `npx expo export --platform web` → `Exported: dist` |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.150 / 10150** |
| 建置 | `.tmp/build-apk-1.0.150.cmd`：`BUILD SUCCESSFUL in 6m 2s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.150.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.150-recheck.cmd` → `BUILD SUCCESSFUL in 1m`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,526,092 bytes**、SHA-256[:16] `ed41efe11fa59cd0`、mtime `2026-10-10T05:18:49.401Z`；備份 `.tmp/app-release-1.0.150-arm.apk`（`.tmp/r66-promote-apk.cjs` → `PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10150'`／`versionName='1.0.150'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1` |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.150 10150` → 先刪除舊版 `bike_assistant-1.0.149-10149-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r66-delivery-check.cjs` → 三份皆 `ed41efe11fa59cd0`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（`workouts.sportCycling`／`sportRunning`／`runningNote`／`自行車課表`／`跑步課表` 全 FOUND）、**`STILL_REMOVED_OK=1`**、**`KEPT_OK=1`** |
| 待實機驗收 | 安裝 1.0.150：①「結構化課表」頁出現「自行車課表」與「跑步課表」兩組 ②跑步組有 5 個課表（Easy Run／Long Run／Tempo Run／Intervals／Hill Repeats）③點選跑步課表，步驟顯示「RPE n」而非瓦數 ④按「開始此課表」→ 地圖上方浮動卡片顯示步驟／剩餘／RPE 目標 |

## DONE（R65：課表進度改為地圖上方浮動顯示）

| 項目 | 證據 |
| --- | --- |
| **需求** | 使用者要求「課表載入後請在地圖上方顯示，讓用戶易於使用」 |
| 問題 | R60 把 `WorkoutProgressPanel` 放在 `RideDashboardPanel` 的 `children` 內 → **只在展開底部面板時才看得到**，騎乘中不易使用 |
| 修正 | 移到**地圖上方的浮動容器**：`styles.workoutOverlayWrap`（`components/map-styles.ts`） |
| 位置 | `position: absolute`、`left: 16`、`right: 76`（**避開右側工具列**，與 `pinAddressOverlay` 同寬）、`top: insets.top + 8`、`zIndex: 35`（高於 `toolBar` 的 30、低於 `pinAddressOverlay` 的 40） |
| 顯示條件 | `activeWorkout && !pinSelectMode`（**釘選模式時讓位**，避免與 `PinAddressOverlay` 重疊） |
| 視覺 | `WorkoutProgressPanel` 的 `card` 加陰影（`elevation: 6` ＋ iOS `shadow*`），避免與地圖底圖混淆 |
| 測試 | `tests/workout-progress-panel.test.ts` 新增 1 test（11 tests）：斷言 `workoutOverlayWrap`／`styles.workoutOverlayWrap`／`activeWorkout && !pinSelectMode`／`elevation: 6` |
| 型別檢查 | `npx tsc --noEmit` → **0 錯** |
| Lint | `npx eslint .` → **0 errors 0 warnings** |
| 全量測試 | **Test Files 209 passed (209)**、**Tests 1083 passed (1083)** ＝ **0 failed**（R64 為 209／1082；+1 test 正是新增的斷言） |
| Web 建置 | `npx expo export --platform web` → `Exported: dist` |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.149 / 10149** |
| 建置 | `.tmp/build-apk-1.0.149.cmd`：`BUILD SUCCESSFUL in 6m`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.149.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.149-recheck.cmd` → `BUILD SUCCESSFUL in 1m 7s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,521,272 bytes**、SHA-256[:16] `d54001c431845997`、mtime `2026-10-10T04:27:46.778Z`；備份 `.tmp/app-release-1.0.149-arm.apk`（`.tmp/r65-promote-apk.cjs` → `PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10149'`／`versionName='1.0.149'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1` |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.149 10149` → 先刪除舊版 `bike_assistant-1.0.148-10148-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r65-delivery-check.cjs` → 三份皆 `d54001c431845997`、`DISTINCT_SHA=1`、**`KEPT_OK=1`**（課表與既有功能 i18n key 全 FOUND）、**`STILL_REMOVED_OK=1`** |
| 待實機驗收 | 安裝 1.0.149：①從「結構化課表」按「開始此課表」→ 地圖頁**上方立即出現課表進度卡片**（步驟／剩餘／目標功率／提示）②不需展開底部面板即可看到 ③進入釘選模式時卡片讓位 ④騎乘結束後卡片消失 |

## DONE（R64：移除摔車偵測功能）

| 項目 | 證據 |
| --- | --- |
| **需求** | 使用者要求「刪除偵測到可能的事故功能」（R61 加入的摔車偵測） |
| 刪除檔案（4 個） | `lib/incident-detection.ts`、`components/incident-alert-banner.tsx`、`tests/incident-detection.test.ts`、`tests/incident-detection-ui.test.ts` |
| 備份位置 | `.tmp/r64-removed-incident-detection/`（不上版控、不進 App；確認無誤後可自行刪除） |
| 還原 `app/(tabs)/map.tsx` | 移除 `IncidentAlertBanner` import、`lib/incident-detection` 7 個 import、`incidentStateRef`／`incidentPhase`／`incidentRemainingSec` state、加速度計 **100 ms** 訂閱、`confirming` 每秒節拍、`handleIncidentCancel`／`handleIncidentCall`／`handleIncidentSendSms`、`alert` 階段震動、警示橫幅渲染 |
| 還原 `lib/settings-context.tsx` | 移除 `incidentDetectionEnabled`／`emergencyContactPhone`（interface ＋ `DEFAULT_SETTINGS` ＋ normalize 三處） |
| 還原 `app/(tabs)/settings.tsx` | 移除「摔車偵測」區塊（開關 ＋ 緊急聯絡人電話輸入） |
| 還原 `components/map-styles.ts` | 移除 `incidentBannerWrap` |
| 還原 i18n | 13 個 `lib/i18n/locales/core-ui.*.json` 移除 `incident` 區塊（8 鍵）與 `settingsDetail` 5 鍵（各檔頂層鍵 15 → 14） |
| 移除工具 | `.tmp/r64-remove-incident-detection.cjs`（備份＋刪除）、`.tmp/r64-strip-incident-i18n.cjs`（文字精準移除 i18n，**不重新序列化整檔**；寫回前驗證 JSON 合法且頂層鍵數 −1） |
| **保留未動** | 自動暫停的 **500 ms** 加速度計訂閱（`sportTrackingPolicy.autoPause.requiresStillness`）——獨立功能，不受影響 |
| 型別檢查 | `npx tsc --noEmit` → **0 錯** |
| Lint | `npx eslint .` → **0 errors 0 warnings** |
| 全量測試 | **Test Files 209 passed (209)**、**Tests 1082 passed (1082)** ＝ **0 failed**（R63 為 211／1098；−2 檔／−16 tests 正是移除的 2 個測試檔） |
| Web 建置 | `npx expo export --platform web` → `Exported: dist` |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.148 / 10148** |
| 建置 | `.tmp/build-apk-1.0.148.cmd`：`BUILD SUCCESSFUL in 6m 3s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.148.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.148-recheck.cmd` → `BUILD SUCCESSFUL in 1m 1s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,521,000 bytes**（比 1.0.147 少 17,724 bytes，符合移除程式碼）、SHA-256[:16] `09d2d12d20c17334`、mtime `2026-10-10T03:27:19.379Z`；備份 `.tmp/app-release-1.0.148-arm.apk`（`.tmp/r64-promote-apk.cjs` → `PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10148'`／`versionName='1.0.148'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1` |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.148 10148` → 先刪除舊版 `bike_assistant-1.0.147-10147-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r64-delivery-check.cjs` → 三份皆 `09d2d12d20c17334`、`DISTINCT_SHA=1`、**`REMOVED_OK=1`**（`incident.*`／`settingsDetail.incidentDetection`／`settingsDetail.emergencyContact` 全 ABSENT）、**`STILL_REMOVED_OK=1`**、**`KEPT_OK=1`** |
| 待實機驗收 | 安裝 1.0.148：①設定頁**不再有「摔車偵測」區塊** ②騎乘中**不再出現事故警示橫幅** ③其餘功能（課表、路線建立、補給、導航）行為與 1.0.147 一致 |

## DONE（R63：路線建立體驗 ＋ 移除最近搜尋）

| 項目 | 證據 |
| --- | --- |
| **需求 1：顯示地址／地標** | `RouteWaypoint` 新增 `label: string`（`lib/route-builder.ts`）；`normalizeWaypointLabel`（trim、上限 80 字元）；UI 以 `waypoint.label \|\| t("routeBuilder.waypointLabel", { index })` 顯示，**不再固定顯示「第 N 點」** |
| 需求 1：加入來源 | 地址搜尋 → `label = 使用者輸入的查詢字串`；「加入目前位置」→ `label = t("routeBuilder.currentLocationLabel")`（「目前位置」） |
| **需求 2：命名並儲存路線** | 新增 `lib/saved-routes.ts`（`SAVED_ROUTES_STORAGE_KEY = "@bike_saved_routes"`，**本機 AsyncStorage**）；`SavedRoute` 同時保存 `waypoints`（供編輯）與 `gpx`（供離線直接導航） |
| 需求 2：UI | `app/route-builder.tsx` 新增「路線名稱」輸入（`maxLength = SAVED_ROUTE_NAME_MAX_LENGTH = 60`）、「儲存路線」按鈕、以及「已儲存路線」清單（**載入／導航／刪除** 三個動作） |
| 需求 2：同名更新 | `findSavedRouteByName`（忽略大小寫與前後空白）→ 同名儲存沿用既有 `id`，`upsertSavedRoute` 保留 `createdAtMs` |
| **需求 3：移除最近搜尋** | `components/pin-address-overlay.tsx` 移除 `recentSearches` prop 與「最近搜尋」區塊（保留 `candidates` 搜尋候選）；`map.tsx` 移除 state／effect／呼叫；`lib/address-search-history.ts` 移除 `loadRecentAddressSearches`／`saveRecentAddressSearches`／`mergeRecentAddressSearches`／`MAX_RECENT_ADDRESS_SEARCHES`／`RECENT_ADDRESS_SEARCHES_KEY`（只保留型別與 `formatNavigationDataFreshness`） |
| i18n | 13 個 `core-ui.*.json` 各新增 `routeBuilder` 11 鍵（`currentLocationLabel`／`routeNameLabel`／`routeNamePlaceholder`／`saveRoute`／`saveSuccess`／`saveFailed`／`savedRoutes`／`savedRoutesHint`／`loadRoute`／`navigateRoute`／`deleteRoute`） |
| 測試 | 新增 `tests/saved-routes.test.ts`（9）；`tests/route-builder.test.ts` 15 tests（+3：label 保留／截斷／normalize）；`tests/address-navigation-enhancements.test.ts` 改為斷言**不得**出現 `recentSearches`；`tests/address-search-history.test.ts` 精簡為 1 test |
| 型別檢查 | `npx tsc --noEmit` → **0 錯** |
| Lint | `npx eslint .` → **0 errors 0 warnings** |
| 全量測試 | **Test Files 211 passed (211)**、**Tests 1098 passed (1098)** ＝ **0 failed**（R62 為 210／1088） |
| Web 建置 | `npx expo export --platform web` → `Exported: dist` |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.147 / 10147** |
| 建置 | `.tmp/build-apk-1.0.147.cmd`：`BUILD SUCCESSFUL in 6m 7s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.147.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.147-recheck.cmd` → `BUILD SUCCESSFUL in 49s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,538,724 bytes**、SHA-256[:16] `975a5a8da842a45c`、mtime `2026-10-09T18:05:38.305Z`；備份 `.tmp/app-release-1.0.147-arm.apk`（`.tmp/r63-promote-apk.cjs` → `PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10147'`／`versionName='1.0.147'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1` |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.147 10147` → 先刪除舊版 `bike_assistant-1.0.146-10146-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r63-delivery-check.cjs` → 三份皆 `975a5a8da842a45c`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**、**`REMOVED_OK=1`**（`@bike_assistant/recent_address_searches` 已 ABSENT）、**`STILL_REMOVED_OK=1`**、**`KEPT_OK=1`** |
| 待實機驗收 | 安裝 1.0.147：①路線建立頁的途經點卡片顯示**地址／地標**而非「第 N 點」②輸入路線名稱並「儲存路線」③「已儲存路線」清單可載入／導航／刪除 ④地圖頁地址搜尋**不再出現最近搜尋清單** |

## DONE（R58～R61：風險清理 ＋ 頁面優化 ＋ 課表套用 ＋ 摔車偵測）

### R58：風險與清理

| 項目 | 證據 |
| --- | --- |
| git 還原點 | 4 個 commit（`d593c13` 設定／`9478716` 原始碼／`474bf43` 測試／`2781164` R58）＋ `.tmp/bike_assistant-r58-backup.bundle`（51.9 MB） |
| 磁碟清理 | `.tmp/r58-disk-cleanup.cjs` → **釋出 187.9 MB**（`.expo-export-*` ×5、`dist`、舊 APK 備份 ×3、舊 log ×14） |
| `.gitignore` | 新增 `.expo-export-*/`、`reports/`、`build/`、`pnpm-lock.yaml` |
| `map.tsx` 未使用 import | 移除 12 處（`Modal`／`StyleSheet`／`Svg`／`Circle`／`formatNavigationDataFreshness`／`SCREEN_W`／`Pressable`／`TextInput`／`LiveClockText`／`StartRideButton`／`Image`／`useRideLiveReadings`／`getAbsoluteWindLabel`／`getWindIntensity`／`IconSymbol`／`SupplyModal`／`SimplifiedNavOverlay`／`weatherWindIntensity`） |
| `exhaustive-deps` 真 bug | 修正 3 處（`handlePinStartNavigation` 補 `startPinnedNavigationRoute`；`handleRecoveryResume` 補 `dispatch`／`requestBackgroundLocationDisclosure`；`handleRecoveryDiscard` 補 `clearSnapshot`） |
| 其他清理 | 死碼變數（`intFactor`／`hasReliableMovement`／`smartWaterTriggerMl`／`GpxPoint`）、`array-type` 與 `import/no-duplicates` 自動修正、刻意 `require` 加 `eslint-disable` 註解、`theme.ts` 改 named import |
| Lint | `npx eslint .` → **0 errors 0 warnings**（原 60 warnings） |

### R59：頁面顯示優化（需求 1、2）

| 項目 | 證據 |
| --- | --- |
| **需求 2：統計面板截斷修復** | `app/(tabs)/history.tsx` 整頁改為**單一捲動容器**（`FlatList` ＋ `ListHeaderComponent` ＋ `ListEmptyComponent`）；`emptyState` 由 `flex:1` 改 `paddingVertical:48` |
| 需求 1：入口格 | 5 格由 2 欄（2+2+1）改 **3 欄**（3+2，`flexBasis:"31%"`、`justifyContent:"center"`） |
| 需求 1：搜尋欄 | 搜尋欄與運動篩選**上移至入口格之前**（常用功能優先） |
| 需求 1：`navigate.tsx` | 「路線建立」＋「匯入 GPX」兩張滿版大卡片合併為並排「快速動作」區（`minHeight:112`）；RTL 鏡像改由「開始導航」按鈕 `flexDirection` 負責 |
| 需求 3 前置：`workouts.tsx` | 新增「開始此課表」按鈕（寫入工作階段並導向地圖頁） |
| 守衛同步 | `tests/i18n-rtl-layout-resilience.test.ts` RTL 斷言改新契約 |

### R60：課表套用 ＋ ZWIFT 式提示（需求 3）

| 項目 | 證據 |
| --- | --- |
| 新增模組 | `lib/workout-session.ts`（`loadActiveWorkout`／`saveActiveWorkout`／`clearActiveWorkout`；壞資料一律回 `null` 不拋錯） |
| 新增元件 | `components/workout-progress-panel.tsx`（`React.memo` 葉節點，**自行訂閱 `useRideLiveReadings()`**，無 `setInterval`） |
| 純函式 | `lib/workout-builder.ts` 新增 `resolveWorkoutPowerCue` ＋ `WORKOUT_POWER_TOLERANCE_W = 10`（低於下限−10 W → `speed-up`；高於上限＋10 W → `slow-down`；區間內 → `on-target` 靜默） |
| 語音 | `lib/feedback-service.ts` 新增 `speakWorkoutStep`（**刻意與 `speakNavigationGuidance` 分開**，避免觸發 `map-heading-stability-ui` 守衛） |
| 整合 | `map.tsx` 載入課表工作階段並渲染面板；`finalizeStopRide` 清除工作階段 |
| i18n | 13 個 `core-ui.*.json` 各新增 9 鍵（`progressStep`／`remainingLabel`／`targetLabel`／`cueOnTarget`／`cueSpeedUp`／`cueSlowDown`／`cueUnknown`／`complete`／`voiceStepChange`） |
| 測試 | 新增 `tests/workout-session.test.ts`（8）、`tests/workout-progress-panel.test.ts`（10） |

### R61：摔車偵測 UI 接線（啟用 R44 遺留死碼）

| 項目 | 證據 |
| --- | --- |
| 背景 | `lib/incident-detection.ts`（R44 建立）自始**無任何消費者**，屬死碼；本輪接進實際騎乘流程 |
| 新增元件 | `components/incident-alert-banner.tsx`（`React.memo` 純呈現，無計時器；`accessibilityRole="alert"`） |
| 設定 | `lib/settings-context.tsx` 新增 `incidentDetectionEnabled`（舊資料預設開啟）與 `emergencyContactPhone`（僅存本機，trim 上限 32 字元） |
| 整合 | `map.tsx` 加速度計 **100 ms** 訂閱餵入 `updateIncidentDetector`（與自動暫停的 500 ms 分開：撞擊尖峰 < 100 ms）；`confirming` 階段每秒節拍；救援動作 `Linking.openURL("tel:112")` 與 `sms:<phone>?body=...`（iOS 用 `&`）；`alert` 階段震動 |
| 設定頁 | `settings.tsx` 新增「摔車偵測」區塊（開關 ＋ `phone-pad` 電話輸入） |
| i18n | 13 個 `core-ui.*.json` 各新增 `incident` 8 鍵與 `settingsDetail` 5 鍵 |
| 測試 | 新增 `tests/incident-detection-ui.test.ts`（7） |
| 補給品類別 UI | R54 遺留待辦：**R55 已補**（`forms.supplyItem.reminderCategory`），本輪確認無缺口 |

### 交付（1.0.146／10146）

| 項目 | 證據 |
| --- | --- |
| 型別檢查 | `npx tsc --noEmit` → **0 錯** |
| Lint | `npx eslint .` → **0 errors 0 warnings** |
| 全量測試 | **Test Files 210 passed (210)**、**Tests 1088 passed (1088)** ＝ **0 failed**（R57 為 207／1063） |
| Web 建置 | `npx expo export --platform web` → `Exported: dist` |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.146 / 10146** |
| 建置 | `.tmp/build-apk-1.0.146.cmd`：`BUILD SUCCESSFUL in 6m 38s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.146.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.146-recheck.cmd` → `BUILD SUCCESSFUL in 12m 22s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,527,892 bytes**、SHA-256[:16] `6cc7edf5ed832386`、mtime `2026-10-09T20:52:46Z`；備份 `.tmp/app-release-1.0.146-arm.apk`（`.tmp/r62-promote-apk.cjs` → `PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10146'`／`versionName='1.0.146'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1` |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.146 10146` → 先刪除舊版 `bike_assistant-1.0.145-10145-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r62-delivery-check.cjs` → 三份皆 `6cc7edf5ed832386`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**、**`STILL_REMOVED_OK=1`**、**`KEPT_OK=1`** |
| 待實機驗收 | 安裝 1.0.146：①紀錄頁整頁可捲動（統計面板不再被 tab bar 遮住）②入口格 3 欄 ③搜尋欄位置 ④導航頁快速動作並排 ⑤課表「開始此課表」→ 騎乘中顯示步驟／剩餘／目標功率與語音 ⑥設定頁「摔車偵測」開關與緊急聯絡人 |

## DONE（R57：`map.tsx` 全面抽離）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | 「一次抽完，不只這三個，把建議的全部剩餘可抽離區塊一起做完」 |
| 純函式① | `haversine` → 改用**既有** `lib/power-calc.ts` 的 `haversineDistance`（7 處呼叫；勿重複定義） |
| 純函式② | `windIntensityI18nKey` → `lib/weather-service.ts` |
| 元件① | `components/simplified-nav-overlay-live.tsx`（28 行，精簡導航即時讀數葉節點） |
| 元件② | `components/ride-recovery-banner.tsx`（58 行，崩潰恢復橫幅） |
| 元件③ | `components/weather-strip.tsx`（89 行，天氣列） |
| 元件④ | `components/ride-control-buttons.tsx`（121 行，控制按鈕＋展開提示） |
| 元件⑤ | `components/pin-address-overlay.tsx`（114 行，釘選地址覆蓋層） |
| 元件⑥ | `components/poi-info-card.tsx`（145 行，POI 資訊卡） |
| 元件⑦ | `components/supply-alert-modal.tsx`（181 行，補給提醒 Modal 容器） |
| 畫面層回呼 | `handleRecoveryResume`／`handleRecoveryDiscard`／`handlePoiPinDestination` |
| `map.tsx` 行數 | 6,513 → **6,069 行**（減少 444 行） |
| 測試同步 | 14 個測試檔改讀新檔（`address-navigation-enhancements`、`address-navigation-offline-nonblocking`、`address-navigation-ui`、`localization-icon-fallback`、`modal-notification-cleanup`、`poi-layers-i18n-and-ui`、`poi-preview-image-performance`、`ride-dashboard-panel`、`ride-runtime-performance`、`smart-supply-priority-ui`、`sport-picker-ui`、`sport-start-control-ui`、`weather-refresh-policy`、`supply-loss-dashboard-ui`、`i18n-dashboard-settings-route-coverage`） |
| 型別檢查 | `npx tsc --noEmit` → **0 錯** |
| Lint | `npx eslint .` → **0 errors**（60 warnings） |
| 全量測試 | **Test Files 207 passed (207)**、**Tests 1063 passed (1063)** ＝ **0 failed** |
| Web 建置 | `npx expo export --platform web` → `Exported: dist` |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.145 / 10145** |
| 建置 | `.tmp/build-apk-1.0.145.cmd`：`BUILD SUCCESSFUL in 6m 25s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.145.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.145-recheck.cmd` → `BUILD SUCCESSFUL in 1m 1s`，三任務全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,496,920 bytes**、SHA-256[:16] `f8e7e1c3fc425f7f`、mtime `2026-10-09T07:41:49.274Z`；備份 `.tmp/app-release-1.0.145-arm.apk`（`.tmp/r57-promote-apk.cjs` → `PROMOTE OK`） |
| ABI／badging／簽章 | `aapt2 dump badging` → `versionCode='10145'`／`versionName='1.0.145'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `.tmp/r55-pika-check.cjs` → `PIKA_GUARD_OK=1` |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.145 10145` → 先刪除舊版 `bike_assistant-1.0.144-10144-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r57-delivery-check.cjs` → 三份皆 `f8e7e1c3fc425f7f`、`DISTINCT_SHA=1`、**`KEPT_OK=1`**、**`STILL_REMOVED_OK=1`** |
| 待實機驗收 | 安裝 1.0.145：①崩潰恢復橫幅 ②天氣列 ③控制按鈕 ④釘選地址搜尋 ⑤POI 資訊卡 ⑥補給提醒 Modal ⑦精簡導航覆蓋層 —— 行為皆應與 1.0.144 一致 |

## DONE（R56：效能重構 ＋ 磁碟清理）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | 「抽 Modal 群（約 400 行）」＋「清除 `android/app/build/intermediates`（1,145 MB）」 |
| 調查結論 | `map.tsx` 真正的 `<Modal>` 只有 1 個（運動選擇器，94 行）；連同釘選地點卡片（170 行）、觸控鎖遮罩（70 行）合計 **334 行** |
| 磁碟清理 | `android/app/build/intermediates`（**1,145.1 MB**）刪除（`.tmp/r56-clean-intermediates.cjs` → `REMOVE OK`）；交付後再次清理，`android/app/build` 由 1,359.6 MB 降至 **214.5 MB**（`outputs` 193.1 MB 含原位 APK） |
| 效能①運動選擇器 | `components/sport-picker-modal.tsx`（新增，`React.memo`，8 props）；94 行 → 11 行呼叫 |
| 效能②釘選地點卡片 | `components/pin-location-card.tsx`（新增，`React.memo`，11 props）；170 行 → 14 行呼叫 |
| 效能③觸控鎖遮罩 | `components/touch-guard-overlay.tsx`（新增，`React.memo`，14 props）；70 行 → 17 行呼叫 |
| 畫面層回呼 | `handlePinClose`／`handlePinCalculateRoute`／`handlePinStartNavigation`／`handleTouchGuardUserInteraction` |
| `map.tsx` 行數 | 7,071 → **6,779 行**（減少 292 行） |
| 測試同步 | 7 個測試檔改讀新元件（`address-navigation-enhancements`、`overlay-permission-removal`、`power-saving-brightness-restore`、`ride-control-data-alignment`、`sport-picker-ui`、`touch-guard-cancel-ui`、`touch-guard-press-event`）→ **28 tests 通過** |
| 型別檢查 | `npx tsc --noEmit` → **0 錯** |
| Lint | `npx eslint .` → **0 errors**（46 warnings） |
| 全量測試 | **Test Files 207 passed (207)**、**Tests 1063 passed (1063)** ＝ **0 failed** |
| Web 建置 | `npx expo export --platform web` → `Exported: dist` |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.144 / 10144** |
| 建置 | `.tmp/build-apk-1.0.144.cmd`：`BUILD SUCCESSFUL in 6m 40s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.144.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.144-recheck.cmd` → `BUILD SUCCESSFUL in 1m 1s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,492,656 bytes**、SHA-256[:16] `166831d7efcf6417`、mtime `2026-10-09T05:47:36.493Z`；備份 `.tmp/app-release-1.0.144-arm.apk`（`.tmp/r56-promote-apk.cjs` → `PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10144'`／`versionName='1.0.144'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `.tmp/r55-pika-check.cjs` → `LocationTaskServiceOptions$__Pika` FOUND、`__pika$IntrospectionData` FOUND、`INSTANCE` FOUND、**`PIKA_GUARD_OK=1`** |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.144 10144` → 先刪除舊版 `bike_assistant-1.0.143-10143-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r56-delivery-check.cjs` → 三份皆 `166831d7efcf6417`、`DISTINCT_SHA=1`、**`KEPT_OK=1`**、**`STILL_REMOVED_OK=1`** |
| 待實機驗收 | 安裝 1.0.144：①運動選擇器行為一致 ②釘選地點卡片（計算路線／開始導航／重新整理圖磚）行為一致 ③觸控鎖遮罩（長按解鎖、進度環、成功提示）行為一致 |

## DONE（R55：效能重構 ＋ 磁碟清理 ＋ 功能缺口）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | 核准的「效能 → 磁碟」第二、三階段 ＋ 功能缺口（R54 遺留待辦） |
| 磁碟清理 | 約 2.7 GB：`.tmp/legacy-snapshots/`（697 MB）、歷史 APK 備份（1,870 MB，保留 1.0.142）、`.aab`／`pnpm-audit-production.json`／`apk-check-118/`／舊 `.log`／`.txt`（180 MB）；工具 `.tmp/r55-disk-cleanup.cjs`、`.tmp/r55-disk-cleanup2.cjs` |
| 功能缺口① | `app/(tabs)/settings.tsx` 補「類別（energy／water）選擇」UI（`forms.supplyItem.reminderCategory`／`reminderCategoryHint`） |
| 功能缺口② | 補距離觸發驗證（`supplyDistanceError`；`supplyTouched.distance`、`handleSaveSupply` 距離檢查、UI 錯誤訊息、`typeof triggerValue !== "number"` 型別窄化） |
| 孤兒元件刪除 | `components/custom-supply-item-modal.tsx` 刪除（備份 `.tmp/r55-removed-orphan/`）；5 個測試檔改檢查 `settings.tsx` → **27 tests 通過** |
| 效能①styles 抽離 | 869 行 → `components/map-styles.ts`（`export const styles`，自行取得 `SCREEN_W`）；`map.tsx` 7,964 → 7,096 行 |
| 效能②工具列抽離 | 175 行 → `components/map-toolbar.tsx`（`React.memo`，19 props）；新增 `handleToolbarPinPress`／`handleToolbarTouchGuardPressIn`／`handleToolbarClearNavigationLayers`；`map.tsx` 7,139 → 6,986 行 |
| 效能③GPS 處理器 | **評估後不執行**（969 行、20+ ref/state，抽離對執行效能無幫助，風險／效益比極差） |
| 測試同步 | 9 個測試檔新增 `mapStylesSource`／`mapToolbarSource` 讀取（`deprecated-ui-style-migration`、`font-scale-accessibility-ui`、`i18n-dashboard-settings-route-coverage`、`readability-contrast-ui`、`sport-picker-ui`、`weather-refresh-policy`、`map-heading-stability-ui` 等） |
| 型別檢查 | `npx tsc --noEmit` → **0 錯** |
| Lint | `npx eslint .` → **0 errors**（40 warnings） |
| 全量測試 | **Test Files 207 passed (207)**、**Tests 1063 passed (1063)** ＝ **0 failed** |
| Web 建置 | `npx expo export --platform web` → `Exported: dist` |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.143 / 10143** |
| 建置 | `.tmp/build-apk-1.0.143.cmd`：`BUILD SUCCESSFUL in 6m 26s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.143.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.143-recheck.cmd` → `BUILD SUCCESSFUL in 1m 4s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,489,676 bytes**、SHA-256[:16] `e36e46368a7df1c4`、mtime `2026-10-09T04:25:50.420Z`；備份 `.tmp/app-release-1.0.143-arm.apk`（`.tmp/r55-promote-apk.cjs` → `PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10143'`／`versionName='1.0.143'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `.tmp/r55-pika-check.cjs`（直接解析 APK 內 dex）→ `LocationTaskServiceOptions$__Pika` FOUND、`__pika$IntrospectionData` FOUND、`INSTANCE` FOUND、**`PIKA_GUARD_OK=1`** |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.143 10143` → 先刪除舊版 `bike_assistant-1.0.142-10142-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r55-delivery-check.cjs` → 三份皆 `e36e46368a7df1c4`、`DISTINCT_SHA=1`、**`KEPT_OK=1`**（`training.title`／`goals.title`／`gear.title`／`routeBuilder.title`／`segments.title`／`workouts.title`／`訓練分析`／`路線建立`）、**`STILL_REMOVED_OK=1`**（`hazard.reportTitle`／`回報路況`／`rewards.title`／`完賽獎勵` 全 ABSENT） |
| 待實機驗收 | 安裝 1.0.143：①設定頁新增自訂補給品時可選「能量／補水」類別 ②距離觸發為 0 時顯示錯誤 ③右側工具列（定位模式／觸控鎖／清除路線／精簡導航／釘選）外觀與行為與 1.0.142 一致 |

## DONE（R54：技術債清理）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | 「還有可以優化的空間嗎」→ 核准「全部依序做（技術債 → 效能 → 磁碟）」，R54 為第一階段 |
| 死碼移除 | 9 檔（`lib/heading-lock/heading-lock-system.ts`、`lib/map-interaction/map-interaction-manager.ts`、`lib/ride-recovery/app-startup-recovery.ts`、`lib/auto-pause-fsm.ts`、`lib/gpx-optimizer.ts`、`components/ui/collapsible.tsx` 等；產品與測試皆 0 引用）；備份 `.tmp/r54-removed-dead-files/`；空目錄 `lib/heading-lock/`、`lib/map-interaction/` 一併移除 |
| 孤兒元件處置 | `components/custom-supply-item-modal.tsx` **保留 + 加註解 + 記錄待辦**：調查發現 `settings.tsx` 的補給品表單**缺少「類別（energy／water）選擇」**，直接刪除會造成功能缺口（既有問題，非本輪造成） |
| scripts 清理 | 16 檔（8 個 `.ps1` 診斷腳本、6 個一次性 `.js` 修補腳本、`find-in-file.mjs`、`build-apk-1.0.124.cmd`）；備份 `.tmp/r54-removed-scripts/` |
| jest 設定移除 | `jest.config.cjs`、`tsconfig.jest.json` 刪除（備份 `.tmp/r54-removed-scripts/`）；`package.json` 移除 `test:jest`、`test:automated` 改 `pnpm test`；CI（`android-apk.yml`、`android-e2e.yml`）移除 `pnpm test:jest` 步驟 |
| 測試統一 | `tests/jest/` **20 檔扁平化遷移**到 `tests/` 並改用 vitest（路徑深度修正、`jest.`→`vi.`、補 vitest import）；`vitest.config.ts` 移除 `tests/jest/**` 排除 |
| 版號修正 | `package.json` version `1.0.2` → `1.0.141`（原本嚴重落後） |
| 基線失敗修復 | 4 檔全修：3 檔 CRLF 正規化（`readability-contrast-ui`、`settings-reset-ui`、`app-health-guardrails`）＋ 1 檔時區依賴（`activity-replay-and-local-markers` 改用 `Date.parse("1970-01-01T00:00:10")` 同基準） |
| 守衛斷言同步 | 6 處落後斷言更新（`i18n-rtl-layout-resilience` ×2、`settings-i18n-deep-audit` ×1、`poi-layers-i18n-and-ui` ×1、`i18n-notification-refresh-detail` ×3、`i18n-dashboard-settings-route-coverage` ×3） |
| 空 catch 補強 | 23 處加註解說明（`map.tsx` 8／`leaflet-map.tsx` 2／`ride-summary-modal.tsx` 1／`background-location.ts` 1／`feedback-service.ts` 11），符合 §3.3「不靜默忽略」 |
| 文件整理 | 根目錄 16 個 `.md` 移到 `docs/`（保留 `todo.md`） |
| ESLint 設定 | `eslint.config.mjs` 新增 ignore（`.tmp/**`、`android/**`、`docs/**`、`.expo-export-web/**`、`.expo/**`）與 `**/*.cjs` 的 Node globals → **全專案 0 errors**（原 5851 errors） |
| 型別檢查 | `npx tsc --noEmit` → **0 錯** |
| Lint | `npx eslint .` → **0 errors**（37 個既有 warnings） |
| 全量測試 | **Test Files 207 passed (207)**、**Tests 1063 passed (1063)** ＝**0 failed**（原 4 個基線失敗 + jest 5 個失敗全修復；測試數 +103） |
| Web 建置 | `npx expo export --platform web` → `Exported: dist` |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.142 / 10142** |
| 建置 | `.tmp/build-apk-1.0.142.cmd`：`BUILD SUCCESSFUL in 9m 18s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.142.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.142-recheck.cmd` → `BUILD SUCCESSFUL in 1m 14s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,486,616 bytes**、SHA-256[:16] `dfa07ab7c02461f3`、mtime `2026-10-09T02:37:03.496Z`；備份 `.tmp/app-release-1.0.142-arm.apk`（`PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10142'`／`versionName='1.0.142'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE` 與 `__pika$IntrospectionData` 均存在 |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.142 10142` → 先刪除舊版 `bike_assistant-1.0.141-10141-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r54-delivery-check.cjs` → 三份皆 `dfa07ab7c02461f3`、`DISTINCT_SHA=1`、**`KEPT_OK=1`**（`training.title`／`goals.title`／`gear.title`／`routeBuilder.title`／`segments.title`／`workouts.title`／`訓練分析`／`路線建立` 全 FOUND）、**`STILL_REMOVED_OK=1`**（`hazard.reportTitle`／`回報路況`／`rewards.title`／`完賽獎勵` 全 MISSING）；`.tmp/r34-freshness.cjs` → `NEWER_THAN_APK=0` |
| 待實機驗收 | 安裝 1.0.142：本輪**無使用者可見變更**（純技術債清理），驗收重點為「功能與 1.0.141 一致」：①騎乘記錄正常 ②背景追蹤正常 ③補給倒數正常 ④各功能頁（訓練分析／目標／裝備／路線建立／分段／課表）可開啟 |
| 合規 | 全程未使用 PowerShell 寫檔、未啟動模擬器；所有檔案異動由 `editor` 工具完成；新增檔案皆在專案內（APK 交付為 §6.5 唯一例外） |

## DONE（R53：完成 B2 效能重構 ＋ 技術債清理）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | ①「繼續完成」R52 未竟的 B2 效能重構 ②「順便把技術債處理一下」 |
| 新增元件 | `components/ride-dashboard-panel.tsx`（收縮六格／展開溢位格／摘要列的 memo 葉節點，**自行訂閱 `useRideLiveReadings()`**，內部推導 `avgSpeed`／`sportSpeedKmh`／`sportVam`／`sportGapPace`／`sportDashboardMetrics`／`expandedPanelData`；`DashMetric`／`MemoizedDashMetric`／`DashboardSummaryMetric`／`BigMetric`／`bigMetricStyles` 一併移入；以 `children` 插槽保留原本視覺順序） |
| 修改 | `app/(tabs)/map.tsx`（移除 `const live = useRideLiveReadings()`、6 個高頻衍生 memo、`<RideLiveReadings>` render-prop JSX、5 個子元件、19 個樣式、5 個無用 import；新增 `SimplifiedNavOverlayLive` 葉節點；GPS 處理器就地計算 `sportVam`）、`components/ride-live-readings.tsx`（`route` 不再逐點複製）、`lib/ride-context.tsx`（8 個空 catch 改 `reportRecoverableIssue`） |
| 技術債清理 | 移除死檔 `Database.ts`／`RideScreen.tsx`／`LocationTaskManager.ts`／`RideMetrics.ts` 與散落檔 `fix-map.cjs`／`auto_patch.py`／`test_output.txt`／`test_output2.txt`（備份 `.tmp/r53-removed-dead-files/`）；`DashMetric` 的 `state: any` 改為 `DashboardMetricState` 並補安全預設值 |
| 型別檢查 | `npx tsc --noEmit` → **0 錯**（原固定 4 個既有錯誤隨死檔移除而消失） |
| Lint（改動檔） | `app/(tabs)/map.tsx`、`components/ride-dashboard-panel.tsx`、`components/ride-live-readings.tsx`、`lib/ride-context.tsx` → **0 errors 0 warnings** |
| 全量測試 | **Test Files 4 failed / 183 passed (187)**、**Tests 4 failed / 956 passed (960)** ＝既有基線 4 檔／4 tests、**0 回歸**（檔案 +1、測試 +6 正是本輪新增；log `.tmp/r53-vitest-final.log`） |
| 新增測試 | `tests/ride-dashboard-panel.test.ts`（6 tests，含「`MapScreen` 本體不得出現 `useRideLiveReadings`」的切片斷言）；更新 `tests/professional-meter-safety-performance.test.ts`、`tests/weather-refresh-policy.test.ts` |
| Web 建置 | `npx expo export --platform web` → `BUILD_EXIT=0`（log `.tmp/r53-build.log`） |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.141 / 10141** |
| 建置 | `.tmp/build-apk-1.0.141.cmd`：`BUILD SUCCESSFUL in 17m 50s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.141.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.141-recheck.cmd` → `BUILD SUCCESSFUL in 2m 3s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,487,236 bytes**、SHA-256[:16] `12c8254298de5493`、mtime `2026-10-09T00:07:34.342Z`；備份 `.tmp/app-release-1.0.141-arm.apk`（`PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10141'`／`versionName='1.0.141'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE` 與 `__pika$IntrospectionData` 均存在 |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.141 10141` → 先刪除舊版 `bike_assistant-1.0.140-10140-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r53-delivery-check.cjs` → 三份皆 `12c8254298de5493`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（儀表板 12 個 i18n key 全 FOUND）、**`STILL_REMOVED_OK=1`**（`hazard.reportTitle`／`回報路況`／`rewards.title`／`完賽獎勵` 全 MISSING）、**`KEPT_OK=1`**（`training.title`／`goals.title`／`gear.title`／`routeBuilder.title`／`segments.title`／`workouts.title`／`訓練分析`／`路線建立` 全 FOUND）；`.tmp/r34-freshness.cjs` → `NEWER_THAN_APK=0` |
| B2 狀態 | **完成**。`MapScreen` 已完全不再呼叫 `useRideLiveReadings()`；高頻讀數只由 `RideDashboardPanel`／`SupplyProgressPanel`／`SimplifiedNavOverlayLive`／`RideInsightPanel` 四個葉節點訂閱 |
| 待實機驗收 | 安裝 1.0.141：①騎乘中儀表板六格數值正常更新 ②展開面板的溢位格／摘要列／補給進度條／騎乘洞察順序與外觀不變 ③非自行車運動的運動儀表格正常 ④精簡導航模式的均速欄位正常 ⑤整體滑順度 |
| 合規 | 全程未啟動模擬器、未以 PowerShell 寫檔（新增／修改一律 `editor`，命令走 `cmd /c`；死檔移除用 Node `node:fs/promises` 並先備份）；新增檔案皆在專案內（`components/`、`tests/`、`.tmp/`）；本輪 APK 已依 §6.5 複製到桌面 `工作表` |

## DONE（R52：B2 效能重構第一階段 ＋ 紀錄頁面整理）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | ①處理 R41 遺留的 `map.tsx` B2 效能破口（`useRideLiveReadings()` 在 render body）②優化整理紀錄頁面，讓使用者易於閱讀使用 |
| 新增元件 | `components/supply-progress-panel.tsx`（卡路里／自訂補給品／水分三條進度條的 memo 葉節點，**自行訂閱 `useRideLiveReadings()`**，內部計算全部 `live` 衍生值與 `waterBarColor`） |
| 修改 | `app/(tabs)/map.tsx`（移除約 190 行補給 JSX、12 個樣式、5 個 `live` 衍生純計算與 2 個無用 import，改為 `<SupplyProgressPanel … />`）、`app/(tabs)/history.tsx`（五個入口改兩欄格狀 `entryGrid`／`entryTile`／`entryTileLabel`＋`HISTORY_ENTRIES` 常數；卡片新增 `cardTitleRow` 讓名稱與運動徽章同列） |
| 順帶修正 | 手動能量間隔標籤由硬編中文 `"能量時間"` 改走 `t("dashboard.energyCountdown")`（i18n 合規） |
| 測試更新 | `tests/supply-loss-readout.test.ts`、`tests/supply-loss-dashboard-ui.test.ts`、`tests/ride-runtime-performance.test.ts` 改檢查新元件，並新增「必須是 memo 葉節點、不得有 `setInterval(`」斷言 |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 錯（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | `app/(tabs)/map.tsx`、`app/(tabs)/history.tsx`、`components/supply-progress-panel.tsx` → **0 errors 0 warnings** |
| 全量測試 | **Test Files 4 failed / 182 passed (186)**、**Tests 4 failed / 950 passed (954)** ＝既有基線 4 檔／4 tests、**0 回歸**（log `.tmp/r52-vitest-all2.log`） |
| Web 建置 | `npx expo export --platform web` → `BUILD_EXIT=0`（log `.tmp/r52-build.log`） |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.140 / 10140** |
| 建置 | `.tmp/build-apk-1.0.140.cmd`：`BUILD SUCCESSFUL in 6m 2s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.140.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.140-recheck.cmd` → `BUILD SUCCESSFUL in 48s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,485,748 bytes**、SHA-256[:16] `9c260ec275ca498a`、mtime `2026-10-08T16:41:01.564Z`；備份 `.tmp/app-release-1.0.140-arm.apk`（`PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10140'`／`versionName='1.0.140'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE` 與 `__pika$IntrospectionData` 均存在 |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.140 10140` → 先刪除舊版 `bike_assistant-1.0.139-10139-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r52-delivery-check.cjs` → 三份皆 `9c260ec275ca498a`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（`dashboard.energyCountdown`／`energyCountdownReadout`／`waterCountdownReadout`／`energyLossSecondary`／`waterLossSecondary` 全 FOUND）、**`REFACTOR_OK=1`**（舊硬編 `能量時間` 已從 bundle 消失）、**`STILL_REMOVED_OK=1`**（`hazard.reportTitle`／`回報路況`／`rewards.title`／`完賽獎勵` 全 MISSING）、**`KEPT_OK=1`**（`training.title`／`goals.title`／`gear.title`／`routeBuilder.title`／`segments.title`／`workouts.title`／`訓練分析`／`路線建立` 全 FOUND）；`.tmp/r34-freshness.cjs` → `NEWER_THAN_APK=0` |
| 待實機驗收 | 安裝 1.0.140：①騎乘中展開面板，三條進度條數值與顏色正確、確認按鈕可用 ②手動模式下能量／補水間隔文字正確 ③紀錄頁五個入口為兩欄格狀、可點擊進入 ④紀錄卡片名稱與運動徽章同列、不擠壓 ⑤13 語系文字正確 |
| 未完成（誠實記錄） | `MapScreen` 仍保留 `useRideLiveReadings()`：`avgSpeed`／`currentGrade`／`sportDashboardMetrics`／`expandedPanelData` 同時被儀表板格線與 `SimplifiedNavOverlay` 使用，需再抽 2 個葉節點（約 440 行）才能完全移除，列為下一輪候選 |
| 合規 | 全程未啟動模擬器、未以 PowerShell 寫檔（新增／修改一律 `editor`，命令走 `cmd /c`）；新增檔案皆在專案內（`components/`、`tests/`、`.tmp/`）；本輪 APK 已依 §6.5 複製到桌面 `工作表` |

## DONE（R51：分段 Segments ＋ 結構化課表）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | 「新增分段 Segments、結構化課表」（8 項功能清單的第 7、8 項，**最後兩項**） |
| 新增純邏輯模組 | `lib/segments.ts`（分段模型、半徑 15–200 m、最短 200 m、正向通過偵測、PR 比對、時間解析／格式化、AsyncStorage）、`lib/workout-builder.ts`（步驟模型、%FTP／RPE 目標、步數上限 40、進度推進、5 個內建範本） |
| 新增頁面 | `app/segments.tsx`（分段清單＋以目前位置標記起終點＋刪除）、`app/workouts.tsx`（範本清單＋依 FTP 換算的步驟目標功率） |
| 核心整合 | `lib/ride-context.tsx` 的 `saveRecord` 新增分段偵測：`loadRideSegments()` → `buildRideSegmentAchievements()` → 寫入 `RideRecord.segmentAchievements`（**分段清單為空或無通過時維持 `undefined`**；讀取失敗只回報，不影響儲存） |
| 修改 | `app/_layout.tsx`（註冊 `segments`／`workouts`）、`app/(tabs)/history.tsx`（兩個入口按鈕）、`components/ui/icon-symbol.tsx`（`flag.checkered`→`flag`、`list.bullet.rectangle`→`list-alt`） |
| 複用既有資產 | `RideRecord.segmentAchievements`（R1 起即存在但從未被寫入的死欄位，本輪首次啟用）、`lib/local-activity-insights.ts` 的 `buildLocalActivityHighlights`（已在讀取 `segmentAchievements`）、`lib/training-load.ts` 的 `AdaptiveWorkoutType`（範本語意對應） |
| i18n | 13 個 `lib/i18n/locales/core-ui.*.json` 各新增 `segments`（26 鍵）與 `workouts`（16 鍵）；頂層鍵 12 → 14 |
| 新增測試 | `tests/segments.test.ts`（18）、`tests/workout-builder.test.ts`（15）＝ **33 tests** |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 錯（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | 10 個改動檔 → **0 errors**；`lib/ride-context.tsx` 有 6 個 `catch (_) {}` 的 `no-unused-vars` 警告，**已用 `git show HEAD:lib/ride-context.tsx` 證實為既有**（非本輪新增） |
| 全量測試 | **Test Files 4 failed / 182 passed (186)**、**Tests 4 failed / 950 passed (954)** ＝既有基線 4 檔／4 tests、**0 回歸**（檔案 +2、測試 +33 正是本輪新增；log `.tmp/r51-vitest-all.log`） |
| Web 建置 | `npx expo export --platform web` → `BUILD_EXIT=0`（log `.tmp/r51-build-web.log`） |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.139 / 10139** |
| 建置 | `.tmp/build-apk-1.0.139.cmd`：`BUILD SUCCESSFUL in 6m 29s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.139.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.139-recheck.cmd` → `BUILD SUCCESSFUL in 55s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,485,152 bytes**、SHA-256[:16] `2fc2302f8e17e152`、mtime `2026-10-08T11:34:58.578Z`；備份 `.tmp/app-release-1.0.139-arm.apk`（`PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10139'`／`versionName='1.0.139'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE` 與 `__pika$IntrospectionData` 均存在 |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.139 10139` → 先刪除舊版 `bike_assistant-1.0.138-10138-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r51-delivery-check.cjs` → 三份皆 `2fc2302f8e17e152`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（`segments.title`／`entry`／`setStart`／`workouts.title`／`stepKindInterval`＝FOUND(utf8)、`分段`／`結構化課表`＝FOUND(utf16le)）、**`STILL_REMOVED_OK=1`**（`hazard.reportTitle`／`回報路況`／`rewards.title`／`完賽獎勵` 全 MISSING）、**`KEPT_OK=1`**（`training.title`／`goals.title`／`gear.title`／`routeBuilder.title`／`訓練分析`／`路線建立` 全 FOUND）；`.tmp/r34-freshness.cjs` → `NEWER_THAN_APK=0` |
| 待實機驗收 | 安裝 1.0.139：①歷史頁出現「分段」「結構化課表」兩個入口 ②分段頁可用目前位置標記起終點並建立分段 ③完成一趟經過該分段的騎乘後，活動詳情出現分段成績與 PR ④課表頁顯示 5 個範本與依 FTP 換算的步驟目標功率 ⑤13 語系文字正確 |
| 合規 | 全程未啟動模擬器、未以 PowerShell 寫檔（新增／修改一律 `editor`，命令走 `cmd /c`）；新增檔案皆在專案內（`lib/`、`app/`、`tests/`、`.tmp/`）；本輪 APK 已依 §6.5 複製到桌面 `工作表` |

## DONE（R50：路線建立（多點）＋ 離線地圖）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | 「新增路線建立（多點）、離線地圖」（8 項功能清單的第 5、6 項） |
| 新增純邏輯模組 | `lib/route-builder.ts`（途經點模型、上限 10 點、20 m 去重、排序／刪除、Haversine 段距、`buildGpxRouteFromResult`） |
| 擴充既有模組 | `lib/route-service.ts`：`RouteResult.elevations`（Brouter GeoJSON 第 3 分量）、`hasUsableRouteWaypoints`、`buildBrouterLonLats`／`buildOsrmCoordinates`、`fetchBrouterRouteOnceVia`／`fetchBrouterRouteVia`／`fetchOsrmRouteVia`、`fetchBikeRouteViaWaypoints`（**Brouter 單次 `lonlats` 多點請求**，不逐段串接） |
| 新增頁面 | `app/route-builder.tsx`（途經點清單＋上移／下移／移除、地址搜尋（`Location.geocodeAsync`）、加入目前位置、建立路線、結果統計、儲存並前往導航） |
| 離線地圖 | `components/leaflet-map.tsx`：WebView 內 **IndexedDB 被動圖磚快取**（`CachedTileLayer` 覆寫 `createTile`：先查快取 → 未命中 `fetch` 後寫入 → 失敗回退直接載入）、容量上限 3000 張、超過時淘汰最舊 25%、`clearTileCache` 訊息通道；**不做批量預下載**（遵守 OSM 圖磚使用政策） |
| 修改 | `app/_layout.tsx`（註冊 `route-builder`）、`app/(tabs)/navigate.tsx`（新增「路線建立」入口按鈕） |
| 複用既有資產 | `lib/gpx-context.tsx` 的 `setSharedRoute`（建立好的路線直接進導航頁）、`lib/gpx-parser.ts` 的 `GpxRoute`／`GpxPoint`、`lib/geo-distance.ts` 的 `clampHaversineTerm` |
| i18n | 13 個 `lib/i18n/locales/core-ui.*.json` 各新增 `routeBuilder` 區塊（26 鍵）；頂層鍵 11 → 12 |
| 新增測試 | `tests/route-builder.test.ts`（13）、`tests/offline-map-cache.test.ts`（7）；**更新** `tests/route-service.test.ts`（+5，共 18）＝ **25 tests** |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 錯（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | 9 個改動檔 → **0 errors 0 warnings** |
| 全量測試 | **Test Files 4 failed / 180 passed (184)**、**Tests 4 failed / 917 passed (921)** ＝既有基線 4 檔／4 tests、**0 回歸**（檔案 +2、測試 +25 正是本輪新增；log `.tmp/r50-vitest-all.log`） |
| Web 建置 | `npx expo export --platform web` → `BUILD_EXIT=0`（log `.tmp/r50-build-web.log`） |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.138 / 10138** |
| 建置 | `.tmp/build-apk-1.0.138.cmd`：`BUILD SUCCESSFUL in 6m 21s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.138.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.138-recheck.cmd` → `BUILD SUCCESSFUL in 1m 30s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,442,080 bytes**、SHA-256[:16] `aa159c0a02fce3cd`、mtime `2026-10-08T10:39:19.206Z`；備份 `.tmp/app-release-1.0.138-arm.apk`（`PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10138'`／`versionName='1.0.138'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE` 與 `__pika$IntrospectionData` 均存在 |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.138 10138` → 先刪除舊版 `bike_assistant-1.0.137-10137-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r50-delivery-check.cjs` → 三份皆 `aa159c0a02fce3cd`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（`routeBuilder.title`／`waypoints`／`build`／`saveAndNavigate`＝FOUND(utf8)、`路線建立`／`途經點`＝FOUND(utf16le)）、**`STILL_REMOVED_OK=1`**（`hazard.reportTitle`／`回報路況`／`rewards.title`／`完賽獎勵` 全 MISSING）、**`KEPT_OK=1`**（`training.title`／`goals.title`／`gear.title`／`訓練分析`／`目標與挑戰` 全 FOUND）；`.tmp/r34-freshness.cjs` → `NEWER_THAN_APK=0` |
| 待實機驗收 | 安裝 1.0.138：①路線分析頁出現「路線建立」入口 ②可加入 2–10 個途經點（地址搜尋／目前位置）、上移下移移除 ③建立路線後顯示距離／時間／轉彎數 ④「儲存並前往導航」後地圖頁顯示該路線 ⑤地圖圖磚在第二次瀏覽同一區域時明顯較快（IndexedDB 命中）⑥13 語系文字正確 |
| 合規 | 全程未啟動模擬器、未以 PowerShell 寫檔（新增／修改一律 `editor`，命令走 `cmd /c`）；新增檔案皆在專案內（`lib/`、`app/`、`tests/`、`.tmp/`）；本輪 APK 已依 §6.5 複製到桌面 `工作表` |

## DONE（R49：目標／挑戰／年度統計 ＋ 裝備追蹤／保養提醒）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | 「新增目標／挑戰／年度統計、裝備追蹤／保養提醒」（8 項功能清單的第 3、4 項） |
| 新增純邏輯模組 | `lib/ride-goals.ts`（目標模型、週期範圍、進度計算、挑戰預設、AsyncStorage）、`lib/gear-store.ts`（裝備模型、里程累計、保養判定、AsyncStorage） |
| 新增頁面 | `app/goals.tsx`（年度統計四卡＋目標進度條＋新增目標＋挑戰預設）、`app/gear.tsx`（裝備清單＋保養進度＋新增裝備） |
| 修改 | `app/_layout.tsx`（註冊 `goals`／`gear` Stack.Screen）、`app/(tabs)/history.tsx`（新增「目標與挑戰」「裝備與保養」入口按鈕）、`components/ui/icon-symbol.tsx`（新增 `target`→`track-changes`、`wrench.and.screwdriver.fill`→`build`） |
| 複用既有資產 | `lib/activity-stats.ts` 的 `calculateYearlyStats`／`formatStatDistanceKm`／`resolveRecordMovingTimeSec`、`lib/power-calc.ts` 的 `formatDuration`、`RideRecord.equipment`（自由文字，以名稱正規化比對，**既有紀錄不需遷移**） |
| i18n | 13 個 `lib/i18n/locales/core-ui.*.json` 各新增 `goals`（32 鍵）與 `gear`（27 鍵）區塊；頂層鍵 9 → 11 |
| 新增測試 | `tests/ride-goals.test.ts`（16）、`tests/gear-store.test.ts`（19）＝ **35 tests** |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 錯（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | 9 個改動檔 → **0 errors 0 warnings**（測試檔的 `import/first` 警告已以「imports 置頂」修正） |
| 全量測試 | **Test Files 4 failed / 178 passed (182)**、**Tests 4 failed / 892 passed (896)** ＝既有基線 4 檔／4 tests、**0 回歸**（檔案 +2、測試 +35 正是本輪新增；log `.tmp/r49-vitest-all.log`） |
| Web 建置 | `npx expo export --platform web` → `BUILD_EXIT=0`（log `.tmp/r49-build-web.log`） |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.137 / 10137** |
| 建置 | `.tmp/build-apk-1.0.137.cmd`：`BUILD SUCCESSFUL in 6m 33s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.137.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.137-recheck.cmd` → `BUILD SUCCESSFUL in 57s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,397,400 bytes**、SHA-256[:16] `7efda7129d45c1df`、mtime `2026-10-08T09:44:40.308Z`；備份 `.tmp/app-release-1.0.137-arm.apk`（`PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10137'`／`versionName='1.0.137'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE` 與 `__pika$IntrospectionData` 均存在 |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.137 10137` → 先刪除舊版 `bike_assistant-1.0.136-10136-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r49-delivery-check.cjs` → 三份皆 `7efda7129d45c1df`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（`goals.title`／`goals.presetLabel`／`goals.yearlyTitle`／`gear.title`／`gear.markMaintained`＝FOUND(utf8)、`目標與挑戰`／`裝備與保養`＝FOUND(utf16le)）、**`STILL_REMOVED_OK=1`**（`hazard.reportTitle`／`回報路況`／`rewards.title`／`完賽獎勵` 全 MISSING）、**`KEPT_OK=1`**（`training.title`／`training.powerCurveTitle`／`insight.routePowerLabel`／`訓練分析` 全 FOUND）；`.tmp/r34-freshness.cjs` → `NEWER_THAN_APK=0` |
| 待實機驗收 | 安裝 1.0.137：①歷史頁出現「目標與挑戰」「裝備與保養」兩個入口 ②目標頁顯示年度統計與進度條，可新增／刪除目標與一鍵加入挑戰 ③裝備頁可新增裝備、顯示累計里程與保養進度、可標記已保養 ④13 語系文字正確 |
| 合規 | 全程未啟動模擬器、未以 PowerShell 寫檔（新增／修改一律 `editor`，命令走 `cmd /c`）；新增檔案皆在專案內（`lib/`、`app/`、`tests/`、`.tmp/`）；本輪 APK 已依 §6.5 複製到桌面 `工作表` |

## DONE（R48：訓練分析頁 — CTL／ATL／TSB 圖表 ＋ 跨活動功率曲線）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | 「新增 CTL/ATL/TSB 圖表、跨活動功率曲線」（8 項功能清單的第 1、2 項） |
| 新增純邏輯模組 | `lib/chart-scale.ts`（圖表座標正規化）、`lib/ride-history-index.ts`（逐日聚合）、`lib/power-curve.ts`（跨活動功率曲線） |
| 新增元件 | `components/line-chart.tsx`（通用多序列折線圖，`react-native-svg`）、`components/training-load-chart.tsx`（CTL／ATL／TSB 三線＋圖例）、`components/power-curve-chart.tsx`（各時距最佳功率直方圖） |
| 新增頁面 | `app/training-analysis.tsx`（訓練負荷區塊＋今日適應性建議＋功率曲線區塊） |
| 修改 | `app/_layout.tsx`（註冊 `training-analysis` Stack.Screen）、`app/(tabs)/history.tsx`（新增「訓練分析」入口按鈕＋`trainingEntry` 樣式） |
| 複用既有資產 | `lib/training-load.ts`（`calculateTrainingLoad`／`recommendAdaptiveTraining`，原本 0 消費者）、`lib/activity-stats.ts` 的 `resolveRecordMovingTimeSec`、`lib/numeric-aggregate.ts` 的 `maxOf`／`minOf` |
| i18n | 13 個 `lib/i18n/locales/core-ui.*.json` 各新增 `training` 區塊（28 鍵；頂層鍵 8 → 9） |
| 新增測試 | `tests/chart-scale.test.ts`（12）、`tests/ride-history-index.test.ts`（10）、`tests/power-curve.test.ts`（11）＝ **33 tests** |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 錯（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | 12 個改動檔 → **0 errors 0 warnings** |
| 全量測試 | **Test Files 4 failed / 176 passed (180)**、**Tests 4 failed / 857 passed (861)** ＝既有基線 4 檔／4 tests、**0 回歸**（檔案 +3、測試 +33 正是本輪新增；log `.tmp/r48-vitest-all.log`） |
| 基線失敗複核 | `readability-contrast-ui` 的失敗斷言為 `recordCard: {\n    padding: 14,...`（檔案為 CRLF 而非 LF），與本輪改動無關；`.tmp/r48-check-readability.cjs` 證實另兩個斷言 PASS |
| Web 建置 | `npx expo export --platform web` → `BUILD_EXIT=0`（log `.tmp/r48-build-web.log`） |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.136 / 10136** |
| 建置 | `.tmp/build-apk-1.0.136.cmd`：`BUILD SUCCESSFUL in 12m 56s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.136.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.136-recheck.cmd` → `BUILD SUCCESSFUL in 1m 30s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,353,992 bytes**、SHA-256[:16] `0692453e1cff6db9`、mtime `2026-10-08T08:43:35.892Z`；備份 `.tmp/app-release-1.0.136-arm.apk`（`PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10136'`／`versionName='1.0.136'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE` 與 `__pika$IntrospectionData` 均存在 |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.136 10136` → 先刪除舊版 `bike_assistant-1.0.135-10135-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性 | `.tmp/r48-delivery-check.cjs` → 三份皆 `0692453e1cff6db9`、`DISTINCT_SHA=1`、**`ADDED_OK=1`**（`training.title`／`training.powerCurveTitle`／`training.ctl`／`training.recommendationTitle`＝FOUND(utf8)、`訓練分析`／`功率曲線`＝FOUND(utf16le)）、**`STILL_REMOVED_OK=1`**（`hazard.reportTitle`／`回報路況`／`rewards.title`／`完賽獎勵` 全 MISSING）、**`KEPT_OK=1`**（`insight.routePowerLabel`／`insight.climbAheadLabel`／`前方爬坡` 全 FOUND）；`.tmp/r34-freshness.cjs` → `NEWER_THAN_APK=0` |
| 待實機驗收 | 安裝 1.0.136：①歷史頁出現「訓練分析」入口 ②進入後可見 CTL／ATL／TSB 三線圖與今日建議 ③功率曲線顯示各時距最佳瓦數與來源日期 ④無資料時顯示「資料不足」提示 ⑤13 語系文字正確 |
| 合規 | 全程未啟動模擬器、未以 PowerShell 寫檔（新增／修改一律 `editor`，命令走 `cmd /c`）；新增檔案皆在專案內（`lib/`、`components/`、`app/`、`tests/`、`.tmp/`）；本輪 APK 已依 §6.5 複製到桌面 `工作表` |

## DONE（R47：移除「完賽獎勵」功能）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | 「刪除完賽獎勵功能」 |
| 刪除檔案（5） | `lib/ride-rewards-store.ts`、`app/ride-rewards.tsx`、`tests/ride-rewards-store.test.ts`、`lib/climb-badges.ts`（徽章與爬坡排行純邏輯，已無消費者）、`tests/climb-badges.test.ts` |
| 備份 | `.tmp/r47-removed-ride-rewards/`（不上版控、不進 App；確認無誤後可自行刪除） |
| 還原 `app/(tabs)/map.tsx` | 移除 `import { router } from "expo-router"`、`climb-pro`／`ride-rewards-store`／`climb-badges` 三組 imports、騎乘結束獎勵寫入區塊、工具列「完賽獎勵」按鈕 |
| 還原 `lib/climb-pro.ts` | 移除 `ClimbRoutePoint`／`buildClimbProfileFromRoute`／`resolveClimbDurationSec`／`CLIMB_CATEGORY_RANK`／`resolveHardestClimbCategory` 與不再使用的 `haversineDistance` import；**`resolveUpcomingClimbInfo` 保留**（ClimbPro 面板仍在用） |
| 還原 i18n | 13 個 `core-ui.*.json` 移除 `rewards` 區塊（各檔頂層鍵 9 → 8） |
| 移除工具 | `.tmp/r47-remove-ride-rewards.cjs`（備份＋刪除）、`.tmp/r47-strip-rewards-i18n.cjs`（文字精準移除、不重新序列化整檔、寫回前驗證 JSON 合法且鍵數 −1；**語系檔為 CRLF，regex 需用 `\r?\n`**） |
| 殘留檢查 | `Select-String` 掃 `app/`、`lib/`、`components/`、`tests/` → **0 筆** `ride-rewards`／`RideRewards`／`recordRideRewards`／`climb-badges`／`RideBadge`／`buildClimbRanking`／`evaluateRideBadges`／`rewards.`／`buildClimbProfileFromRoute`／`resolveClimbDurationSec`／`resolveHardestClimbCategory`／`CLIMB_CATEGORY_RANK`；13 個語系檔 → **0 筆** `"rewards"` |
| 保留未動 | `lib/incident-detection.ts`（摔車偵測）、`lib/group-ride.ts`（團騎資料層）、`lib/climb-profile-chart.ts`／`lib/route-power-plan.ts`（R45 其餘功能）、`lib/climb-pro.ts` 的 ClimbPro 本體 |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 錯（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | 12 個改動檔 → **0 errors 0 warnings**（log `.tmp/r47-eslint.log`） |
| 全量測試 | **Test Files 4 failed / 173 passed (177)**、**Tests 4 failed / 824 passed (828)** ＝既有基線 4 檔／4 tests、**0 回歸**（檔案 −2、測試 −16 正是移除的 2 個測試檔；log `.tmp/r47-vitest-all.log`） |
| Web 建置 | `npx expo export --platform web` → `BUILD_EXIT=0`（log `.tmp/r47-build-web.log`） |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.135 / 10135** |
| 建置 | `.tmp/build-apk-1.0.135.cmd`：`BUILD SUCCESSFUL in 6m 6s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.135.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.135-recheck.cmd` → `BUILD SUCCESSFUL in 2m 26s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,311,100 bytes**（比 1.0.134 少 21,612 bytes）、SHA-256[:16] `da3c4b424429e165`、mtime `2026-10-08T06:28:18.726Z`；備份 `.tmp/app-release-1.0.135-arm.apk`（`PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10135'`／`versionName='1.0.135'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE` 與 `__pika$IntrospectionData` 均存在 |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.135 10135` → 先刪除舊版 `bike_assistant-1.0.134-10134-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性（移除輪專用，三層） | `.tmp/r47-delivery-check.cjs` → 三份皆 `da3c4b424429e165`、`DISTINCT_SHA=1`、**`REMOVED_OK=1`**（`rewards.title`／`rewards.climbRankingTitle`／`rewards.badgeSprint`／`完賽獎勵` 全 MISSING）、**`STILL_REMOVED_OK=1`**（`hazard.reportTitle`／`回報路況` 仍 MISSING，無回歸）、**`KEPT_OK=1`**（`insight.routePowerLabel`／`insight.climbAheadLabel`／`前方爬坡` 全 FOUND）；`.tmp/r34-freshness.cjs` → `NEWER_THAN_APK=0` |
| 待實機驗收 | 安裝 1.0.135：①工具列**不再**出現「🏅 完賽獎勵」按鈕 ②完成騎乘後不會再寫入徽章或爬坡排行 ③其餘功能（爬坡剖面圖、前方爬坡、路線功率）照常運作 |

## DONE（R46：移除「路況危險回報」功能）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | 「路況危險回報 刪除這個功能」 |
| 刪除檔案（6） | `lib/road-hazard.ts`、`lib/road-hazard-store.ts`、`components/road-hazard-alert-banner.tsx`、`tests/road-hazard.test.ts`、`tests/road-hazard-alert.test.ts`、`tests/road-hazard-store.test.ts` |
| 備份 | `.tmp/r46-removed-road-hazard/`（不上版控、不進 App；確認無誤後可自行刪除） |
| 還原 `lib/feedback-service.ts` | 移除 `speakHazardAlert` |
| 還原 `app/(tabs)/map.tsx` | 移除 3 組 imports、`roadHazardsRef`／`hazardAnnouncedRef`／`hazardAlert`／`hazardReportVisible` state、`loadRoadHazards` effect、`submitHazardReport`／`openHazardReport`／`checkRoadHazardProximity`、GPS 取樣呼叫、工具列「回報路況」按鈕、警示橫幅、回報 Modal、4 個 `hazard*` 樣式 |
| 還原 i18n | 13 個 `core-ui.*.json` 移除 `hazard` 區塊（各檔頂層鍵 10 → 9） |
| 移除工具 | `.tmp/r46-remove-road-hazard.cjs`（備份＋刪除）、`.tmp/r46-strip-hazard-i18n.cjs`（文字精準移除、不重新序列化整檔、寫回前驗證 JSON 合法且鍵數 −1；**語系檔為 CRLF，regex 需用 `\r?\n`**） |
| 殘留檢查 | `Select-String` 掃 `app/`、`lib/`、`components/`、`tests/` → **0 筆** `road-hazard`／`RoadHazard`／`speakHazardAlert`／`hazard.`／`ROAD_HAZARD`；13 個語系檔 → **0 筆** `"hazard"` |
| 保留未動 | `lib/incident-detection.ts`（摔車偵測）、`lib/climb-badges.ts`、`lib/group-ride.ts`、`lib/climb-profile-chart.ts`／`lib/route-power-plan.ts`／`lib/ride-rewards-store.ts` |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 錯（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | 15 個改動檔 → **0 errors 0 warnings**（log `.tmp/r46-eslint.log`） |
| 全量測試 | **Test Files 4 failed / 175 passed (179)**、**Tests 4 failed / 840 passed (844)** ＝既有基線 4 檔／4 tests、**0 回歸**（檔案 −3、測試 −20 正是移除的 3 個測試檔；log `.tmp/r46-vitest-all.log`） |
| Web 建置 | `npx expo export --platform web` → `BUILD_EXIT=0`（log `.tmp/r46-build-web.log`） |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.134 / 10134** |
| 建置 | `.tmp/build-apk-1.0.134.cmd`：`BUILD SUCCESSFUL in 11m 2s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.134.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.134-recheck.cmd` → `BUILD SUCCESSFUL in 1m 55s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,332,712 bytes**（比 1.0.133 少 17,508 bytes）、SHA-256[:16] `6e6a9b778e3d9362`、mtime `2026-10-08T05:28:27.898Z`；備份 `.tmp/app-release-1.0.134-arm.apk`（`PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10134'`／`versionName='1.0.134'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE` 與 `__pika$IntrospectionData` 均存在 |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.134 10134` → 先刪除舊版 `bike_assistant-1.0.133-10133-arm-release.apk`，再複製 → `COPY OK ✅` |
| 交付一致性（移除輪專用） | `.tmp/r46-delivery-check.cjs` → 三份皆 `6e6a9b778e3d9362`、`DISTINCT_SHA=1`、**`REMOVED_OK=1`**（`hazard.reportTitle`／`hazard.voiceAlert`／`hazard.kindPothole`／`回報路況` 全 MISSING）、**`KEPT_OK=1`**（`insight.routePowerLabel`／`insight.climbAheadLabel`／`rewards.climbRankingTitle`／`前方爬坡` 全 FOUND）；`.tmp/r34-freshness.cjs` → `NEWER_THAN_APK=0` |
| 待實機驗收 | 安裝 1.0.134：①工具列**不再**出現「回報路況」按鈕 ②騎乘中不會再出現路況警示橫幅或語音 ③其餘功能（爬坡剖面圖、前方爬坡、路線功率、完賽獎勵）照常運作 |

## DONE（R45：社群與團騎 ＋ 頂級訓練與導航）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | ①路況危險回報系統（Waze 式，含語音與畫面警示）②團體騎乘互動（隊友位置、車對車訊息、爬坡排行榜、完賽獎勵）③動態 Power Guide（路線功率指引）④無須匯入路線的 ClimbPro（坡度剖面圖） |
| 可行性分析 | ✅ 本機完整：路況回報（含語音／畫面警示）、爬坡排行榜（個人 PB）、完賽獎勵徽章、動態 Power Guide、無須匯入路線的 ClimbPro。❌ 需後端：**車對車訊息發送**與**隊友即時位置**（只交付 `lib/group-ride.ts` 資料層＋`GroupRideTransport` 介面＋純邏輯，**不假造連線**） |
| A1 險情警示邏輯 | `lib/road-hazard.ts` 擴充：`ROAD_HAZARD_STORAGE_KEY`、`ROAD_HAZARD_ANNOUNCE_RADIUS_M = 300`、`ROAD_HAZARD_ANNOUNCE_COOLDOWN_MS = 10 分`、`ROAD_HAZARD_ANNOUNCED_TTL_MS = 24 h`、`resolveHazardAlert`（半徑內最近一筆＋`shouldAnnounce` 冷卻判定）、`markHazardAnnounced`、`pruneAnnouncedHazards`、`serializeRoadHazards` |
| A2 險情本機儲存 | 新增 `lib/road-hazard-store.ts`：`loadRoadHazards`（讀取時清過期）／`saveRoadHazards`／`addRoadHazardToStore`（累積＋去重）／`clearRoadHazards`；壞資料一律略過並 `reportRecoverableIssue` |
| A3 畫面警示 | 新增 `components/road-hazard-alert-banner.tsx`：`ROAD_HAZARD_KIND_I18N_KEY`／`ROAD_HAZARD_KIND_COLOR` 對照表＋警示橫幅（`accessibilityRole="alert"`） |
| A4 語音警示 | `lib/feedback-service.ts` 新增 `speakHazardAlert(text, enabled)`（**刻意與 `speakNavigationGuidance` 分開**，因 `tests/map-heading-stability-ui.test.ts` 守衛「map.tsx 不得再出現導航轉向語音」） |
| A5 地圖整合 | `app/(tabs)/map.tsx`：工具列「回報路況」按鈕（`isActive` 時）＋ 回報 Modal（5 種險情，沿用 `sportPicker*` 樣式）＋ `submitHazardReport`／`openHazardReport`／`checkRoadHazardProximity`（GPS 取樣時觸發；畫面警示＋TTS＋`vibrateWarning`）＋ 警示橫幅（`styles.hazardAlertWrap` 用 **style 的 `pointerEvents: "none"`**，非 JSX prop） |
| A6 i18n | 13 個 `core-ui.*.json` 各補 `hazard.*` 11 個字串 |
| A7 測試 | `tests/road-hazard-alert.test.ts`（7）、`tests/road-hazard-store.test.ts`（7）＝ 14 tests |
| B1 剖面圖資料 | 新增 `lib/climb-profile-chart.ts`：`buildClimbChartData`（只取該爬坡段、降採樣至 `CLIMB_CHART_MAX_POINTS = 48`、必含終點、正規化 x／y、`currentX` 夾 0–1）；剖面 <2 點或長度 0 回 `null` |
| B2 剖面圖元件 | 新增 `components/climb-profile-chart.tsx`：純 View 直方圖（**不新增任何繪圖依賴**）＋ 目前位置標記 |
| B3 前方爬坡預測 | `lib/climb-pro.ts` 新增 `resolveUpcomingClimbInfo`（前方爬坡＋`distanceToStartM`）；`components/ride-insight-panel.tsx` 爬坡中顯示剖面圖、未在爬坡時顯示「前方爬坡 X km 後 · Y%」 |
| B4 測試 | `tests/climb-profile-chart.test.ts`（7）＋ `climb-pro.test.ts` 追加 1 |
| C1 路線功率指引 | 新增 `lib/route-power-plan.ts`：`estimateTargetSpeedMs`（平路 25 km/h、每 1% 上坡 −1.2、下坡 +1.5、夾 8–45 km/h）＋ `buildRoutePowerPlan`（前瞻 `ROUTE_POWER_HORIZON_M = 3 km`、每 `ROUTE_POWER_SEGMENT_M = 500 m` 一段、最多 `ROUTE_POWER_MAX_SEGMENTS = 12`；每段呼叫 `resolvePowerGuide`，坡度／體力／風處理與即時指導**完全一致**） |
| C2 面板顯示 | `components/ride-insight-panel.tsx`：`routePowerPlan` state ＋ `upcomingPowerSegment`（取第一段 `startDistanceM > 0`）→ 顯示「路線功率 Z W（前方 X m · Y%）」 |
| C3 i18n | 13 個 `core-ui.*.json` 各補 `insight.climbAheadLabel`／`climbAhead`／`routePowerLabel`／`routePowerAhead` |
| C4 測試 | `tests/route-power-plan.test.ts`（7） |
| D1 獎勵儲存 | 新增 `lib/ride-rewards-store.ts`：`RIDE_REWARDS_STORAGE_KEY`、`MAX_CLIMB_RANKING_ENTRIES = 100`、`loadRideRewards`／`saveRideRewards`／`recordRideRewards`（`evaluateRideBadges` ＋ `mergeRideBadges` ＋ `buildClimbRanking`）／`clearRideRewards`；`normalizeClimbRanking` 逐欄驗證 |
| D2 獎勵頁 | 新增 `app/ride-rewards.tsx`：徽章牆（7 種，未取得者 `opacity: 0.4`）＋ 爬坡排行（`formatDuration`）；`RIDE_BADGE_I18N_KEY`／`RIDE_BADGE_ICON` 對照表 |
| D3 騎乘結束掛載 | `app/(tabs)/map.tsx`：儲存成功後由 `stateRef.current.route` → `buildClimbProfileFromRoute` → `detectClimbs` → `resolveClimbDurationSec`／`resolveHardestClimbCategory` → `recordRideRewards`（包 try/catch，失敗不影響儲存流程）；工具列新增「完賽獎勵」入口（`!isActive` 時，`router.push("/ride-rewards")`） |
| D4 i18n | 13 個 `core-ui.*.json` 各補 `rewards.*` 12 個字串 |
| D5 測試 | `tests/ride-rewards-store.test.ts`（7） |
| E1 團騎資料層 | 新增 `lib/group-ride.ts`：`GroupRideMember`／`GroupRideMessage`／`GroupRideTransport` 介面；`normalizeRoomCode`（6 碼大寫英數）、`normalizeGroupRideMembers`、`isGroupRideMemberStale`（60 s）、`mergeGroupRideMembers`（同 id 取較新、移除過期、依 id 排序避免 UI 閃爍）、`createGroupRideMessage`（截斷 200 字）、`normalizeGroupRideMessages`、`appendGroupRideMessage`（去重／排序／上限 200）；檔頭明確標示**需後端 relay 才能實際連線** |
| E2 測試 | `tests/group-ride.test.ts`（8） |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 錯（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | 18 個改動檔 → **0 errors 0 warnings**（log `.tmp/r45-eslint2.log`） |
| 全量測試 | **Test Files 4 failed / 178 passed (182)**、**Tests 4 failed / 860 passed (864)** ＝既有基線 4 檔／4 tests、**0 回歸**（log `.tmp/r45-vitest-all2.log`） |
| 守衛測試修正 | ①`tests/deprecated-ui-style-migration.test.ts` 曾因 JSX `pointerEvents=` 失敗 → 改用 style 屬性 ②`tests/map-heading-stability-ui.test.ts` 曾因 `speakNavigationGuidance` 失敗 → 改用 `speakHazardAlert` ③`tests/settings-reset-ui.test.ts` 的 R43 遺留斷言（`resetAllSettings` 已改 `useCallback`）已同步 |
| Web 建置 | `npx expo export --platform web` → `BUILD_EXIT=0`（log `.tmp/r45-build-web.log`） |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.133 / 10133** |
| 建置 | `.tmp/build-apk-1.0.133.cmd`（`android` 內 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*`、不跑 `expo prebuild`、**需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`**）：`BUILD SUCCESSFUL in 7m 18s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.133.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.133-recheck.cmd` → `BUILD SUCCESSFUL in 1m 4s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,350,220 bytes**、SHA-256[:16] `5f7c0d729330081b`、mtime `2026-10-08T03:15:47.724Z`；備份 `.tmp/app-release-1.0.133-arm.apk`（`.tmp/r45-promote-apk.cjs` → `PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10133'`／`versionName='1.0.133'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE` 與 `__pika$IntrospectionData` 均存在 |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.133 10133` → 先刪除舊版 `bike_assistant-1.0.132-10132-arm-release.apk`，再複製 → `COPY OK ✅`（bytes／SHA-256 一致） |
| 交付一致性 | `.tmp/r45-delivery-check.cjs` → 三份皆 `5f7c0d729330081b`、`DISTINCT_SHA=1`；R45 標記 `hazard.reportTitle`／`hazard.voiceAlert`／`insight.routePowerLabel`／`insight.climbAheadLabel`／`rewards.climbRankingTitle`＝`FOUND(utf8)`、`回報路況`／`前方爬坡`＝`FOUND(utf16le)`；`.tmp/r34-freshness.cjs` → `NEWER_THAN_APK=0` |
| 待實機驗收 | 安裝 1.0.133：①騎乘中按「回報路況」可選 5 種險情並看到成功提示 ②再次騎經該點 300 m 內出現警示橫幅並播報語音（同一筆 10 分鐘內不重複）③爬坡中面板出現坡度剖面圖與目前位置標記 ④未在爬坡時顯示「前方爬坡 X km 後 · Y%」⑤「路線功率」顯示前方分段建議瓦數 ⑥非騎乘時可進入「完賽獎勵」看到徽章牆與爬坡排行 ⑦完成一趟騎乘後徽章／排行會累積 |

## DONE（R44：核心騎乘洞察 ＋ 安全與徽章）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | 加入 Garmin Edge 等級功能：核心騎乘與訓練（即時體力／功率指導／ClimbPro／智能補給／適應性訓練）、團騎社交（群聊位置共享／事故偵測／路況回報／爬坡排行徽章）、安全與連接（LiveTrack） |
| 可行性分析 | ✅ 本機完整：體力／功率指導／ClimbPro／補給（R43 已有）／適應性訓練。⚠️ 本機部分：事故偵測（發訊需 SMS／後端）、路況回報（社群共享需後端）、爬坡排行徽章（跨使用者需後端）。❌ 需後端：**群聊與位置共享**、**LiveTrack**（已在模組檔頭明確標示，資料結構可直接序列化上傳） |
| P1-1 體力模型 | 新增 `lib/stamina-model.ts`：`estimateWPrimeJ`（FTP × 100，夾 10–30 kJ）、`createStaminaState`、`updateStamina`（P > CP 線性消耗；P < CP 用 Skiba 2012 `τ = 546·e^(−0.01(CP−P)) + 316` 指數恢復）、`resolveStaminaLevel`、`staminaTimeToDepletionSec`、`staminaDistanceToDepletionM`、`sustainablePowerForDurationW`；單次更新夾 0–600 s |
| P1-2 功率指導 | 新增 `lib/power-guide.ts`：`resolvePowerGuide`（配速基準 → 坡度物理需求 → 體力上限；上坡不得低於需求、下坡可滑行）、`resolvePowerZoneIndex`（Z1–Z5） |
| P1-3 ClimbPro | 新增 `lib/climb-pro.ts`：`buildClimbProfile`（海拔 5 點移動平均）、`detectClimbs`（100 m 滾動坡度、3% 開啟、1% 且持續 150 m 結束、≥500 m 且 ≥30 m 爬升）、`resolveClimbCategory`（分數 = 長度 km × 平均坡度 %）、`resolveActiveClimb`、`resolveNextClimb` |
| P1-4 適應性訓練 | 新增 `lib/training-load.ts`：`calculateTrainingLoad`（CTL 42 日／ATL 7 日 EWMA、缺日補 0）、`resolveTrainingStatus`（detraining／fresh／neutral／fatigued／overreaching）、`recommendAdaptiveTraining`（含每週增幅上限 1.08）、`estimateDurationSecForTss` |
| P1-5 設定 | `lib/settings-context.tsx`：新增 `criticalPowerW`／`wPrimeJ`（`normalizeCriticalPowerW` 60–600 W、`normalizeWPrimeJ` 5–40 kJ）與 `staminaEnabled`／`powerGuideEnabled`／`climbProEnabled`／`adaptiveTrainingEnabled`（載入時 `!== false`，舊資料預設開啟） |
| P1-6 儀表整合 | 新增 `components/ride-insight-panel.tsx`（葉節點，獨立訂閱 `useRideLiveReadings()` ＋ 1 秒節拍，避免主頁面每秒重繪；爬坡剖面每 20 m 取樣、每 200 m 重新偵測）；`app/(tabs)/map.tsx` 新增 `headwindMsRef` 並在展開面板渲染 |
| P1-7 i18n | 13 個 `lib/i18n/locales/core-ui.*.json` 各補 `insight.staminaLabel`／`staminaRemaining`／`powerGuideLabel`／`powerGuideRange`／`climbLabel`／`climbCategory`／`climbRemaining` |
| P1-8 測試 | `tests/stamina-model.test.ts`（11）、`power-guide.test.ts`（7）、`climb-pro.test.ts`（7）、`training-load.test.ts`（8）、`ride-insight-i18n.test.ts`（1）＝ 34 tests |
| P2-1 事故偵測 | 新增 `lib/incident-detection.ts`：狀態機 `idle → impact → confirming → alert`（3 G 門檻、5 s 靜止、30 s 確認視窗、速度 ≥8 km/h 恢復視為誤判）、`cancelIncident`、`incidentConfirmRemainingSec`、`buildIncidentMessage`（Google Maps 連結；座標缺值標示「位置未知」） |
| P2-2 路況回報 | 新增 `lib/road-hazard.ts`：5 種險情、`createRoadHazard`（座標／種類驗證）、`normalizeRoadHazards`、`pruneRoadHazards`（30 天 TTL、200 筆上限）、`findNearbyRoadHazards`（半徑 150 m）、`addRoadHazard` |
| P2-3 徽章與排行 | 新增 `lib/climb-badges.ts`：7 種徽章（sprint ≥50 km/h、climber HC/1/2、century ≥100 km、endurance ≥4 h、early-bird <06:00、night-owl ≥21:00、consistent ≥7 日）、`evaluateRideBadges`、`mergeRideBadges`、`buildClimbRanking` |
| P2-4 測試 | `tests/incident-detection.test.ts`（9）、`road-hazard.test.ts`（6）、`climb-badges.test.ts`（9）＝ 24 tests |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 錯（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | 18 個改動檔 → **0 errors**（`lib/settings-context.tsx` 1 個刻意 `require` 警告） |
| 全量測試 | **Test Files 4 failed / 172 passed (176)** ＝既有基線 4 檔（`readability-contrast-ui`、`app-health-guardrails`、`activity-replay-and-local-markers`、`settings-reset-ui`）、**0 回歸**（+8 檔／+58 tests） |
| Web 建置 | `npx expo export --platform web` → `BUILD_EXIT=0`（log `.tmp/r44-build.log`） |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.132 / 10132** |
| 建置 | `.tmp/build-apk-1.0.132.cmd`（`android` 內 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*`、不跑 `expo prebuild`、**需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`**）：`BUILD SUCCESSFUL in 5m 38s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.132.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.132-recheck.cmd` → `BUILD SUCCESSFUL in 47s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,302,376 bytes**、SHA-256[:16] `14c872c4d74662cf`、mtime `2026-10-08T01:40:44.402Z`；備份 `.tmp/app-release-1.0.132-arm.apk`（`.tmp/r44-promote-apk.cjs` → `PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10132'`／`versionName='1.0.132'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE` 與 `__pika$IntrospectionData` 均存在 |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.132 10132` → 先刪除舊版 `bike_assistant-1.0.131-10131-arm-release.apk`，再複製 → `COPY OK ✅`（bytes／SHA-256 一致） |
| 交付一致性 | `.tmp/r44-delivery-check.cjs` → 三份皆 `14c872c4d74662cf`、`DISTINCT_SHA=1`；R44 標記 `insight.staminaLabel`／`powerGuideLabel`／`climbLabel`／`climbRemaining`＝`FOUND(utf8)`、`即時體力`／`建議功率`＝`FOUND(utf16le)`；`.tmp/r34-freshness.cjs` → `NEWER_THAN_APK=0` |
| 待實機驗收 | 安裝 1.0.132：①展開面板可見「即時體力 %」與體力條，且隨功率升降 ②「建議功率」隨坡度與風變化 ③進入爬坡時顯示分級與剩餘距離／坡度 ④設定頁可調整 CP／W′ 與四個功能開關 |

## DONE（R43：自動調暗觸控還原 ＋ 補給倒數制 ＋ 設定頁優化）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | ①自動調暗後觸控亮度沒恢復 ②補給／補水改倒計時（依身體素質、環境、騎乘強度科學計算每輪倒數，歸零提醒，確認後重算下一輪）③優化設定頁邏輯 |
| A1 亮度轉接器 | `lib/power-saving/smart-power-saving-system.ts`：新增 `BrightnessAdapter` 介面、`defaultBrightnessAdapter`、`SmartPowerSavingManager.createForTesting(adapter)`；`wakeUp()` 改為**一律** `exitPowerSavingMode()` 再 `resetInactivityTimer()`（原本 `rideSessionActive === false` 直接 return，停止騎乘後殘留調暗） |
| A2 Leaflet 觸控回報 | `components/leaflet-map.tsx`：新增 `onUserInteraction?: () => void` prop；HTML 端 `document` 的 `touchstart`／`mousedown`／`wheel`（500ms 節流）postMessage `{ type: 'userInteraction' }`；`handleMessage` 轉發；容器 `View` 加 `onTouchStart` |
| A3 地圖頁串接 | `app/(tabs)/map.tsx`：新增 `handleMapUserInteraction`（`useCallback`）→ `LeafletMapView onUserInteraction`；觸控鎖全螢幕遮罩 `Pressable.onPressIn` 與工具列按鈕 `onPressIn` 補 `powerSavingManagerRef.current.onUserInteraction()` |
| A4 測試 | 新增 `tests/power-saving-brightness-restore.test.ts`（6 tests：調暗→觸控還原、觸控後重新起算、停止後仍還原、hold 期間不調暗、Leaflet 回報、地圖頁串接） |
| B1 倒數模組 | 新增 `lib/supply-countdown-round.ts`：`createSupplyCountdownRound`／`restartSupplyCountdownRound`／`supplyCountdownRemainingSec`／`isSupplyCountdownDue`／`supplyCountdownDurationSec`／`seedSupplyCountdownRoundFromBackground`；`SUPPLY_COUNTDOWN_MIN_SEC = 5 分`／`MAX = 90 分` |
| B2 科學倒數強化 | `lib/smart-supply-plan.ts` `deriveCountdowns` 納入 `roundEffort`（`ROUND_EFFORT_WATER_COUNTDOWN_WEIGHT = 0.18`／`RELIEF_WEIGHT = 0.12`／`ENERGY_COUNTDOWN_SEC = 6 分`／`RELIEF_SEC = 5 分`）與暫停補償；`reason` 追加「倒數制（R43）：能量 X 分鐘、補水 Y 分鐘後提醒；暫停不停止計時，確認後才重算下一輪」 |
| B3 地圖頁倒數制 | `map.tsx`：`supplyLossRound` → `supplyCountdownRound`（`SupplyCountdownRound`）；每秒檢查改 `isSupplyCountdownDue(round, kind, nowMs)`（`isActive = isRiding \|\| isPaused` 已涵蓋暫停）；GPS 樣本 `createSupplyCountdownRound`；確認補給／補水 `restartSupplyCountdownRound`（只重設該類別）；進度條改「倒數已過比例」；儀表主數值改倒數、次要文字顯示實際流失 |
| B4 背景倒數 | `lib/background-location.ts`：`smartCalorieCountdownDurationSec`／`smartWaterCountdownDurationSec`／`smartCalorieCountdownDueAtMs`／`smartWaterCountdownDueAtMs`；任務改 `isSmartSupplyCountdownReached({ dueAtMs, nowMs })`；`updateBackgroundSmartSupplyRound` 的 Pick 欄位同步；`acknowledgeBackgroundSupplyReminder` 清除倒數。`lib/background-supply-state-guard.ts` 的「本輪」欄位改為倒數四欄。`lib/background-supply-recovery.ts` 改 `isSmartSupplyCountdownReached`／`resolveSmartSupplyCountdownRestore`／`shouldRestoreBackgroundSupplyReminder({ countdownDue })` |
| B4b 到期排程通知 | `lib/feedback-service.ts` 新增 `scheduleSmartSupplyDueNotification(type, dueAtMs, recommendation?)`（`SchedulableTriggerInputTypes.DATE`，先取消同類別再排）；`map.tsx` `syncSupplyCountdownRound` 在倒數變更時同步排程（依 `smartEnergySupplyEnabledRef`／`smartWaterSupplyEnabledRef` 判斷通道） |
| B5 i18n | 13 個 `lib/i18n/locales/core-ui.*.json` 各補 `dashboard.energyCountdownReadout`／`waterCountdownReadout`／`energyLossSecondary`／`waterLossSecondary` |
| B6 測試 | 新增 `tests/supply-countdown-round.test.ts`（8 tests）；改寫 `tests/supply-loss-readout.test.ts`、`tests/supply-reminder-due-gate.test.ts`、`tests/background-supply-recovery.test.ts`、`tests/background-supply-state-guard.test.ts`、`tests/supply-modal-suppression.test.ts`、`tests/supply-loss-dashboard-ui.test.ts`、`tests/background-confirm-direct-action.test.ts`、`tests/ride-control-data-alignment.test.ts`、`tests/ride-focus-experience.test.ts`、`tests/ride-runtime-performance.test.ts`、`tests/background-auto-pause.test.ts`、`tests/map-timer-cleanup.test.ts`、`tests/jest/core-recording-navigation-supply.test.ts` |

| C1 設定持久化去抖 | `lib/settings-context.tsx`：`SETTINGS_PERSIST_DEBOUNCE_MS = 400`；`settingsRef`（更新函式改讀 ref）、`flushSettingsPersistence`、`scheduleSettingsPersistence`、`applySettings`；App 進背景（`require("react-native")` 取 `AppState`，避免測試環境解析 RN Flow 語法）與 Provider 卸載時強制 flush；`resetAllSettings` 仍立即落地 |
| C1b Provider 身分穩定 | `lib/settings-context.tsx`：所有更新函式改 `useCallback`（空依賴／`[applySettings]`）；Provider value 改 `useMemo<SettingsContextValue>`（原本每次 render 都建立新物件） |
| C2 設定頁推導快取 | `app/(tabs)/settings.tsx`：`autoPersonalMetrics`／`effectiveCarbohydrateHourlyLimitG`／`smartCarbohydrateHourlySuggestionG` 改 `useMemo` |
| C2b 輸入與滑桿提交式 | `settings.tsx`：`powerSavingTimeoutDraft`／`idleAutoPauseSecondsDraft`（`onEndEditing`／`onBlur` 提交）、`simplifiedNavIdleSecDraft`／`autoRecenterSecDraft`（`onValueChange` 只更新草稿、`onSlidingComplete` 提交） |
| C3 測試 | 新增 `tests/settings-update-throttle.test.ts`（5 tests） |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 錯（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | 改動檔 → **0 errors**（`lib/settings-context.tsx` 1 個刻意 `require` 警告） |
| 全量測試 | **Test Files 4 failed / 164 passed (168)** ＝既有基線 4 檔（`readability-contrast-ui`、`app-health-guardrails`、`activity-replay-and-local-markers`、`settings-reset-ui`）、**0 回歸**（+3 檔／+19 tests） |
| Web 建置 | `npx expo export --platform web` → `BUILD_EXIT=0`（log `.tmp/r43-build.log`） |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.131 / 10131** |
| 建置 | `.tmp/build-apk-1.0.131.cmd`（`android` 內 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*`、不跑 `expo prebuild`、**需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`**）：`BUILD SUCCESSFUL in 15m 36s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.131.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.131-recheck.cmd` → `BUILD SUCCESSFUL in 2m 22s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,285,256 bytes**、SHA-256[:16] `c2081aac4ce8cc98`、mtime `2026-10-07T15:28:30.774Z`；備份 `.tmp/app-release-1.0.131-arm.apk`（`.tmp/r43-promote-apk.cjs` → `PROMOTE OK`） |
| ABI／badging／簽章 | `verify-apk-abi.cjs --require-abi=arm64-v8a` → 「結果：通過」（各 26 個原生庫）；`aapt2 dump badging` → `versionCode='10131'`／`versionName='1.0.131'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護 | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE` 與 `__pika$IntrospectionData` 均存在 |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.131 10131` → 先刪除舊版 `bike_assistant-1.0.130-10130-arm-release.apk`，再複製 → `COPY OK ✅`（bytes／SHA-256 一致） |
| 交付一致性 | `.tmp/r43-delivery-check2.cjs` → 三份皆 `c2081aac4ce8cc98`、`DISTINCT_SHA=1`；R43 標記 `energyCountdownReadout`／`waterCountdownReadout`／`energyLossSecondary`／`waterLossSecondary`／`userInteraction`＝`FOUND(utf8)`、`[Settings] 儲存本機設定失敗`／`[Feedback] 排程補給到期通知失敗`＝`FOUND(utf16le)`；`.tmp/r34-freshness.cjs` → `NEWER_THAN_APK=0` |
| 待實機驗收 | 安裝 1.0.131：①自動調暗後觸控地圖／觸控鎖遮罩／工具列按鈕，亮度立即恢復；停止騎乘後不再殘留調暗 ②智慧補給／補水儀表顯示倒數，歸零才彈窗，暫停時倒數仍前進，按下「已補給／已補水」後才重算下一輪 ③背景／鎖屏時倒數歸零仍能收到通知 ④設定頁拖曳滑桿與輸入數字時不再卡頓，離開頁面後設定仍保留 |


## DONE（R42：顯示數據一致性與體驗優化）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | 「這裡面顯示的所有功能數據還有優化的空間嗎?」（附導航頁、路線分析頁、騎乘記錄頁三張截圖）→ 使用者拍板**全部 4 階段** |
| 1.1 天氣更新漏濕度 | `app/(tabs)/map.tsx` `updateWeather` 的 `calcAirDensity(w.temperature)` → `calcAirDensity(w.temperature, w.humidity)`，與 `resolveInitialWeather` 一致（原本第一次 10 分鐘更新後空氣密度會悄悄退回 60% 濕度，而該值直接餵給功率計算） |
| 1.2 路線頁空氣密度雙重不一致 | `app/(tabs)/navigate.tsx`：顯示用 `routeAirDensity` 改 `calcAirDensity(routeWeather?.temperature ?? routeTempC, routeWeather?.humidity ?? forecastEnvironment.humidity)`。原本卡片顯示 current 溫濕度、空氣密度卻用 forecast 8 小時平均且忽略濕度；`routeEstimate` 仍用 forecast 平均（估算語意不變） |
| 1.3 統計距離精度 | `lib/activity-stats.ts` 新增 `formatStatDistanceKm`（<1 km 顯示公尺）；`app/(tabs)/history.tsx` 三處改用（原本 40 m 顯示成「0.0 km」） |
| 1.4 未騎乘的相對風向無意義 | `lib/weather-service.ts` 新增 `getAbsoluteWindLabel`／`getCompassLabel`／`getWindIntensity`；`map.tsx` 天氣列在 `!isActive` 時顯示絕對風向（原本 `headingRef` 預設 0＝正北，風向 78° 被誤判成「左側風」） |
| 2.1 週統計標籤語意 | `zh-TW.json`／`en-US.json`：`history.weekStats`「本週」→「近 7 日」／"This week" → "Last 7 days"（實作是 rolling 7 天，非日曆週） |
| 2.2 空氣密度精度 | `navigate.tsx`：`routeAirDensity.toFixed(4)` → `toFixed(3)`（**不動** `routes.airDensity` 模板，避免破壞 `i18n-dashboard-settings-route-coverage` 的 en-US 斷言） |
| 2.3 FTP 來源標示 | `navigate.tsx` 依 `autoMetrics.sources.ftp` 顯示 `routes.automaticFtpDefault`（預設值）或 `routes.automaticFtpFromHistory`（依 N 次騎乘） |
| 2.4 風向方位文字 | `navigate.tsx` 風向格改 `78° 東`（`getCompassLabel`） |
| 2.5 天氣卡片標題 | 1.2 已修正根因（卡片顯示值與標題同源），**無需改字串**；`routes.forecastTitle` 另有獨立預報區塊 |
| 3.1 記錄卡片時間基準 | `history.tsx` 時間 chip 改 `formatDuration(resolveRecordMovingTimeSec(item))`，均速標籤改 `history.movingAvgSpeedUnit`（「移動均速」）。原本「02:40」是 elapsed、「3.4 km/h」是 moving 基準，0.04 km ÷ 160 s = 0.9 km/h 卻顯示 3.4 km/h |
| 3.2 週/月統計均速基準 | `lib/activity-stats.ts` `calculateStats` 新增 `totalMovingTime`（`resolveRecordMovingTimeSec` 加總），`averageSpeed`／`averagePace` 改以移動時間為分母；`totalTime` 仍為 elapsed 加總（供「總時間」顯示） |
| 4.1 降雨機率 | `map.tsx` 天氣列在 `precipitationProb > 0` 時顯示 `dashboard.rainChance` |
| 4.2 風強文字 | `map.tsx` 新增 `windIntensityI18nKey` 與 `weatherIntensity` 樣式；`dashboard.windLight`／`windModerate`／`windStrong`（微風／和風／強風，**刻意避開「中風」**） |
| 4.3 天氣更新頻率 | `map.tsx`：`WEATHER_INTERVAL` 10 分 → 5 分；新增 `WEATHER_MOVE_TRIGGER_M = 3_000` 與 `lastWeatherFetchRef`，GPS 取樣時距上次取得天氣移動 ≥3 km 即提前更新 |
| 4.4 未開始的功率 | `map.tsx` `DashMetric` 的 `showPower` 改 `isActive ? \`${s.currentPower}\` : "--"`（原本未開始顯示綠色 `0 W`，易誤讀為有效讀數） |
| 新增測試 | `tests/weather-wind-label.test.ts`（4）、`tests/air-density-consistency.test.ts`（7）、`tests/history-stat-distance-format.test.ts`（3）、`tests/weather-refresh-policy.test.ts`（3）＝ **17 tests** |
| 測試更新 | `tests/multi-sport-stats.test.ts` 追加「週統計均速以移動時間為分母」1 test（共 3） |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 錯（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | 10 個改動檔 → **0 errors**（`ESLINT_EXIT=0`） |
| 目標測試 | 12 檔 → **Test Files 12 passed、Tests 43 passed** |
| 全量測試 | **Test Files 4 failed / 161 passed (165)；Tests 4 failed / 740 passed (744)** ＝既有基線 4 檔（`readability-contrast-ui`、`app-health-guardrails`、`activity-replay-and-local-markers`、`settings-reset-ui`）、**0 回歸**（+4 檔／+18 tests） |
| Web 建置 | `npx expo export --platform web` → `WEB_EXPORT_EXIT=0` |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.130 / 10130** |
| 建置 | `.tmp/build-apk-1.0.130.cmd`（`android` 內 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*`、不跑 `expo prebuild`、**需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`**）：`BUILD SUCCESSFUL in 5m 39s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.130.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.130-recheck.cmd` → `BUILD SUCCESSFUL in 54s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,278,620 bytes**、SHA-256[:16] `2e42695b38fc072d`、mtime `2026-10-07T04:52:04.726Z`；備份 `.tmp/app-release-1.0.130-arm.apk`（`.tmp/r42-promote-apk.cjs` → `PROMOTE OK`） |
| ABI 檢查 | `node scripts/verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（arm64-v8a 26 個原生庫／armeabi-v7a 26 個） |
| badging／簽章 | `aapt2 dump badging` → `versionCode='10130'`／`versionName='1.0.130'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護未回歸 | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE` 與 `__pika$IntrospectionData` 均存在 |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.130 10130` → 先刪除舊版 `bike_assistant-1.0.129-10129-arm-release.apk`，再複製 → `COPY OK ✅`（bytes／SHA-256 一致） |
| 交付一致性 | `.tmp/r42-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `2e42695b38fc072d`、`DISTINCT_SHA=1`；R42 標記 `dashboard.rainChance`／`routes.automaticFtpDefault`／`history.movingAvgSpeedUnit`＝`FOUND(utf8)`、`近 7 日 {{sport}} 統計`／`移動均速`＝`FOUND(utf16le)`；`android/app/build-apk/...` 因清理而 `MISSING`（預期） |
| 原始碼新鮮度 | `.tmp/r34-freshness.cjs` → `NEWER_THAN_APK=0` |
| 待使用者實機驗收 | ①未開始騎乘時天氣列顯示「東風 20 km/h 和風」而非「左側風」②路線頁空氣密度與顯示的溫濕度一致（3 位小數）③FTP 標示「（預設值）」④騎乘記錄卡片時間與均速基準一致（移動時間＋移動均速）⑤本週統計 40 m 顯示「40 m」而非「0.0 km」⑥未開始時功率顯示 `--` |

## DONE（R41：非破壞性深度優化與邊緣錯誤預防）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | 「不影響核心功能、邏輯、計算、優化、功能 BUG 的空間嗎？幫我提交需求進行非破壞性的深度優化與邊緣錯誤（Edge Case）預防」——四個維度：數據與演算法精準度、React 效能與無效渲染、記憶體洩漏與防呆、邊緣錯誤預防 |
| 範圍決策 | 使用者拍板**只做零風險項**（B1 Provider value memo、B3 handleMessage useCallback）；**B2（MapScreen 直接訂閱高頻 context 導致整頁重繪）留待下一輪單獨評估** |
| A1 展開運算子 RangeError | 新增 `lib/numeric-aggregate.ts`（`maxOf`／`minOf`／`maxOfOr`／`minOfOr`：單次迴圈、空陣列回 `undefined`、略過非有限值）。實測 Node 22／V8 在 20 萬元素時 `Math.max(...arr)` 拋 `RangeError`。替換 12 處：`ride-record-normalizer.ts`（elevations）、`gpx-export.ts`（bounds）、`ride-share-card-svg.ts`（lats／lons）、`ride-context.tsx`（getRouteStats）、`activity-stats.ts`（4 處）、`auto-personal-metrics.ts`、`ftp-recommendation.ts`、`personal-bests.ts` |
| A2 Haversine 浮點 NaN | 新增 `lib/geo-distance.ts` 的 `clampHaversineTerm`（夾在 [0,1]、非有限值視為 0）。修 **10 處**：`power-calc.ts`、`track-point-quality.ts`、`ride-splits.ts`、`activity-analysis-data.ts`、`cog-navigation.ts`、`ride-record-normalizer.ts`、`elevation-bands.ts`、`fit-export.ts`、`gpx-optimizer.ts`、`route-service.ts`；`background-location.ts` 因背景任務自足原則改為內聯同一套夾制邏輯 |
| A3 空氣密度除以零 | `power-calc.ts` `calcAirDensity`（Magnus 分母 `237.3 + tempC`）與 `gpx-parser.ts` `airDensity`（`273.15 + tempC`）先把溫度夾到 −60～60 °C、濕度夾到 0～100 %，避免 `Infinity` → `NaN` |
| A4 decimateRoute O(n²) | `lib/ride-context.tsx`：`result.includes(point)` 改為 `Set<LocationPoint>` 的 `included.has(point)`，語意不變（同一物件參考只保留一次） |
| A5 recentRouteForVam 依賴錯誤 | `lib/ride-context.tsx`：`useMemo(..., [state.route.length])` 改為 `[state.route]`，避免 `RESET`／`RESTORE` 後長度相同時 VAM／Pace 取到上一趟切片 |
| B1 Provider 身分穩定 | `lib/ride-context.tsx`：`RideContext.Provider value={{...}}` 行內物件改為 `useMemo<RideContextValue>` 的 `rideContextValue`，避免所有 `useRide()` 消費者無條件重繪 |
| B3 handleMessage 身分 | `components/leaflet-map.tsx`：`handleMessage` 以 `useCallback` 包住並列出 9 個依賴，避免 WebView `onMessage` prop 每次重繪換參考 |
| B4 getRouteStats 單次迴圈 | `lib/ride-context.tsx`：原本 `filter` + 3 次 `map` + 3 次展開運算子，改為單次 `for` 迴圈同時累加 rideCount／speedSum／bestSpeed／bestTime／totalDistance／totalAscent／lastRideDate |
| C1 BG-4 重試計時器 | `app/(tabs)/map.tsx`：8 秒 `setTimeout(ensureBackgroundLocationTracking)` 改存 `backgroundTrackingRetryTimerRef`，卸載時清除，並以 `screenMountedRef` 擋掉卸載後執行 |
| C2 天氣輪詢卸載回寫 | `app/(tabs)/map.tsx`：天氣 interval 的 async 回呼前後都檢查 `screenMountedRef.current`，避免卸載後 `updateWeather` 回寫 state |
| C3 自訂補給計時器 | `app/(tabs)/map.tsx` 卸載 cleanup 新增：清除 `supplyItemsTrackerRef` 內每個 tracker 的 `dismissTimeoutId`／`repeatIntervalId`（只清計時器，不動補給狀態與背景提醒開關） |
| C4 防誤觸鎖計時器 | `app/(tabs)/map.tsx` 卸載 cleanup 新增：`touchGuardHoldTimerRef`／`touchGuardHoldSafetyTimerRef`／`touchGuardInitialLockTimerRef`／`touchGuardRelockTimerRef` 全部清除 |
| C5／C6 靜默失敗可診斷 | `lib/feedback-service.ts` 4 處（通知頻道建立、補給通知、多語系重建、騎乘常駐通知）與 `lib/background-location.ts` 8 處（背景補給狀態寫入、重設補給提醒、智慧通道、自動計圈、檢查點交接、個人設定、環境摘要、停止背景狀態）由 `catch {}` 改為 `reportRecoverableIssue`。`reportRecoverableIssue` 只在 `__DEV__` 輸出，release 為 no-op，因此零行為風險 |
| D1 設定讀取未處理 rejection | `lib/settings-context.tsx`：`AsyncStorage.getItem(SETTINGS_KEY).then(...)` 補 `.catch` 並回報 `[Settings] 讀取本機設定失敗` |
| D2 儀表板 NaN 時間 | `lib/sport-metrics.ts`：`buildSportDashboardMetrics` 先以 `Number.isFinite` 夾出 `safeElapsedSec`，避免顯示 `NaN:NaN` |
| D3 本機紀錄壞資料 | `lib/ride-context.tsx`：新增 `parseStoredRecords`（非 JSON／非陣列一律回空清單），`saveRecord`／`updateRecordName`／`updateRideActivity` 全部改走它；`saveRecord` 的 AsyncStorage 讀寫包上 try/catch 並回報，儲存失敗不再讓「儲存騎乘」整體失敗 |
| 新增測試 | `tests/numeric-aggregate.test.ts`（9 tests）、`tests/geo-distance-edge.test.ts`（8 tests）、`tests/ride-context-aggregate.test.ts`（10 tests）、`tests/map-timer-cleanup.test.ts`（8 tests）＝ **35 tests** |
| 測試更新 | `tests/moving-time-gps-integrity.test.ts`：`decimateRoute` 去重由 `result.includes` 改為 `included.has` 後同步新契約（行為不變） |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 錯（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | 30 個改動檔 → **0 errors**；新增的 `power-calc.ts` import 位置與測試 `Array<T>` 警告已即時修正 |
| 目標測試 | 4 個新測試檔 → **Test Files 4 passed、Tests 35 passed** |
| 全量測試 | **Test Files 4 failed / 157 passed (161)；Tests 4 failed / 722 passed (726)** ＝既有基線 4 檔（`readability-contrast-ui`、`app-health-guardrails`、`activity-replay-and-local-markers`、`settings-reset-ui`）、**0 回歸**（+4 檔／+35 tests） |
| Web 建置 | `npx expo export --platform web` → `dist` 重新產出（`entry-6f173f95fc30427df2fcedff666adf39.js`） |
| 版號同步 | `app.config.ts`（version／versionCode／runtimeVersion）、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.129 / 10129** |
| 建置 | `.tmp/build-apk-1.0.129.cmd`（`android` 內 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*`、不跑 `expo prebuild`、**需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`**）：`BUILD SUCCESSFUL in 5m 33s`／`GRADLE_EXIT=0`（log `.tmp/build-1.0.129.log`） |
| 凍結複核 | `.tmp/build-apk-1.0.129-recheck.cmd` → `BUILD SUCCESSFUL in 53s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk`＝**54,275,716 bytes**、SHA-256[:16] `9747d68abfd39224`、mtime `2026-10-06T18:17:46.837Z`；備份 `.tmp/app-release-1.0.129-arm.apk`（`.tmp/r41-promote-apk.cjs` → `PROMOTE OK`） |
| ABI 檢查 | `node scripts/verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（arm64-v8a 26 個原生庫／armeabi-v7a 26 個） |
| badging／簽章 | `aapt2 dump badging` → `versionCode='10129'`／`versionName='1.0.129'`／`targetSdkVersion:'36'`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| BG-4 防護未回歸 | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE` 與 `__pika$IntrospectionData` 均存在 |
| 交付一致性 | `.tmp/r41-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `9747d68abfd39224`、`DISTINCT_SHA=1`；R41 標記 `[RideContext] 儲存騎乘紀錄失敗`／`[BackgroundLocation] 停止背景狀態失敗`／`[Feedback] 顯示騎乘常駐通知失敗`／`[Settings] 讀取本機設定失敗` 全 `FOUND(utf16le)`；`android/app/build-apk/...` 因 R35 清理而 `MISSING`（預期） |
| 原始碼新鮮度 | `.tmp/r34-freshness.cjs` → `NEWER_THAN_APK=0` |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.129 10129` → 先刪除舊版 1.0.128 APK，再複製 → `COPY OK`（bytes／SHA-256 一致） |
| 實機驗收 | **待使用者安裝 APK 完成**（§6.1：不得啟動模擬器） |



## DONE（R40：背景持續運作 ＋ 路線選擇可靠性）

| 項目 | 證據 |
| --- | --- |
| 需求 1：按下開始後必須持續運作到按下結束 | 背景任務不得在背景 stop／start 前景服務任務（見下） |
| 需求 1 根因 | `lib\background-location.ts` 背景任務在 `idle_monitor` 偵測到重新移動時先 `Location.stopLocationUpdatesAsync()` 再 `Location.startLocationUpdatesAsync(..., foregroundService)`；expo-location 原生 `LocationModule.kt` 在 `!AppForegroundedSingleton.isForegrounded && options.foregroundService != null` 直接拋 `ForegroundServiceStartNotAllowedException` → 任務已 stop 且無法重建 → 背景追蹤永久消失（直到回前景 90 秒自我修復） |
| 需求 1 修法 A | 背景任務改為只標記 `state.trackingMode = "full"` 並持久化，本筆樣本直接以 full 模式記錄（`resumedFromIdleMonitor` → `const segmentStart = acceptedSegmentStart || resumedFromIdleMonitor;`）；恢復判定改用 `shouldResumeFromIdleMonitor(speedKmh, movementM)`（門檻集中在 `lib\idle-auto-pause.ts`） |
| 需求 1 修法 B | `app\(tabs)\map.tsx` AppState handler：`bgState?.trackingMode === "full"` 且前景為 `idle_monitor` 時，除 `RESUME` 外補 `void setBackgroundLocationTrackingMode(settings.gpsAccuracy \|\| "standard", "full")` 以 full 選項重建任務 |
| 需求 1 修法 C | `setBackgroundLocationTrackingMode()` 先 stop 再 start，失敗時以 `previousMode`／`previousAccuracy` 盡力重建（`Tracking mode restore failed`）並回寫 `BG_STATE_KEY`，不再留下「任務已停止」 |
| 需求 1 修法 D | `app\_layout.tsx` 已在頂層匯入 `@/lib/background-location`（確保 TaskManager 任務被定義）→ 本輪確認無需修改 |
| 需求 2：路線為何走台北橋 | 實測（`.tmp\r40-route-probe.cjs`／`.tmp\r40-route-probe2.cjs`）：內湖區公所→新莊區公所 trekking 17.69 km／52 min／過華江橋、OSRM 15.23 km／69 min／過台北橋；內湖站→新莊區公所 trekking 19.20 km／56 min／過台北橋、OSRM 17.84 km／77 min／過台北橋；大直→新莊區公所 trekking 14.67 km／44 min／過台北橋、OSRM 13.46 km／59 min／過台北橋 |
| 需求 2 根因 | `fetchBrouterRoute()` 對任何 HTTP 錯誤（含公開端點常見 403 限流）直接回傳 null 且不重試 → 靜默退回 OSRM（一般道路）；且每次規劃都多打一次 fastbike 號誌探針，加倍 Brouter 負載 |
| 需求 2 修法 | `fetchBrouterRouteOnce` 回傳 `{ route, retryable }`（HTTP 錯誤／逾時／網路錯誤＝可重試；查無路線／端點吸附過遠＝不重試）；`fetchBrouterRoute` 以 `BROUTER_MAX_ATTEMPTS = 2`／`BROUTER_RETRY_DELAY_MS = 700` 退避重試一次；新增純函式 `shouldProbeRoadSignals()`，號誌探針改為「自行車道明顯繞路／更慢時才抓」（行為等價、少一次 Brouter 請求） |
| 新增測試 | `tests\background-tracking-continuity.test.ts`（5 tests）、`tests\route-service.test.ts` 追加 6 tests（共 13） |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 錯（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | `lib\background-location.ts`／`lib\route-service.ts`／`app\(tabs)\map.tsx`／2 個測試檔 → **0 errors, 2 既有 warnings**（`array-type`，非本輪新增） |
| 目標測試 | 6 檔 → **Test Files 6 passed、Tests 42 passed** |
| 全量測試 | **Test Files 4 failed / 153 passed (157)；Tests 4 failed / 687 passed (691)** ＝ 既有基線 4 檔（`readability-contrast-ui`、`app-health-guardrails`、`activity-replay-and-local-markers`、`settings-reset-ui`）、0 回歸（+1 檔／+11 tests） |
| Web 建置 | `npx expo export --platform web` → `Exported: dist`（1752 modules） |
| 版號同步 | `app.config.ts`、`android\app\build.gradle`、`tests\expo-go-runtime-compat.test.ts`、`tests\android-device-compatibility-plugin.test.ts` → **1.0.128 / 10128** |
| 建置 | `.tmp\build-apk-1.0.128.cmd`（`android` 內 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*`、不跑 `expo prebuild`、**需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`**）：`BUILD SUCCESSFUL in 8m 44s`／`GRADLE_EXIT=0`（log `.tmp\build-1.0.128.log`） |
| 凍結複核 | `.tmp\build-apk-1.0.128-recheck.cmd` → `BUILD SUCCESSFUL in 1m 42s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,271,576 bytes**、SHA-256[:16] `e32ddf71b54d448d`、mtime `2026-10-06T12:46:45.722Z`；備份 `.tmp\app-release-1.0.128-arm.apk`（`.tmp\r40-promote-apk.cjs` → `PROMOTE OK`） |
| ABI 檢查 | `node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（arm64-v8a 26 個原生庫／armeabi-v7a 26 個） |
| badging／簽章 | `aapt2 dump badging` → `versionCode=10128`／`versionName=1.0.128`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`（可直接覆蓋安裝） |
| BG-4 防護 | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE`／`__pika$IntrospectionData` 均存在 |
| 交付一致性 | `.tmp\r40-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `e32ddf71d54d448d`（`DISTINCT_SHA=1`），R40 標記全 `FOUND(utf8)`；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0` |
| 桌面交付（§6.5） | `node scripts\copy-apk-to-worksheet.cjs 1.0.128 10128` → 先刪除舊版 `bike_assistant-1.0.127-10127-arm-release.apk`，再複製 → **`COPY OK`**（bytes／sha256 一致） |
| 待使用者 | 實機驗收：①按開始後鎖屏／切到其他 App，騎乘仍持續記錄（含自動暫停後再起步）②回到前景後距離／時間正確接續③結束騎乘後常駐通知消失④路線規劃在 Brouter 限流時仍取得自行車道優先路線 |
| 合規 | 全程未啟動模擬器、未以 PowerShell 寫檔（新增／修改一律 `editor`，命令走 `cmd /c` 或唯讀 `Select-String`）；新增檔案皆在專案內（`lib/`、`tests/`、`cline_docs/`、`.tmp/`）；本輪 APK 已依 §6.5 複製到桌面 `工作表`（§6.4 的唯一寫入例外） |

## DONE（R39：三項通知／提示需求）

| 項目 | 證據 |
| --- | --- |
| 需求 1：刪除 BG-4 提示視窗 | `app\(tabs)\map.tsx` 移除 `backgroundTrackingNotice` state／5 秒輪詢 effect／提示條 JSX／`styles.backgroundTrackingBanner`／`styles.backgroundTrackingNoticeText`／`isBackgroundLocationTaskActive` import；`start-error` 分支只留 8 秒靜默 `ensureBackgroundLocationTracking`；BG-3 仍保留「前往系統設定」Alert |
| 需求 2：常駐通知（不可滑掉） | `lib\feedback-service.ts` `showRidingNotification()` 改為 `sticky: true`（原生 `setOngoing(true)`）＋`autoDismiss: false`＋`identifier: RIDING_NOTIFICATION_ID`＋`trigger: { channelId: "ride_status" }`；新增 `ride_status` 頻道（`AndroidImportance.LOW`、無聲）；`map.tsx` 開始時 `void showRidingNotification()`、`finalizeStopRide()` `await cancelRidingNotification()`、放棄恢復時亦取消 |
| 需求 2 根因 | expo-location `LocationTaskService.buildServiceNotification()` 無 `setOngoing(true)`（已核對 SDK 57 原始碼）→ Android 14+ 前景服務通知可被滑掉 |
| 需求 2 頻道機制 | `ArgumentsNotificationContentBuilder` 不讀 `content.channelId`；`NotificationScheduler.kt` 的 `"channel" -> ChannelAwareTrigger(channelId)` 證明頻道只能由 trigger 指定 |
| 需求 3：背景完成補給／補水 | `lib\supply-notification-action-model.ts` 新增 `SUPPLY_WATER_NOTIFICATION_CATEGORY`＋純函式 `resolveSupplyNotificationCategory`；`lib\supply-notification-actions.ts` 註冊能量／補水兩個 category，snooze／confirm 皆 `options: { opensAppToForeground: false }`；`onOpen` 只在 `action.action === "open"` 觸發 |
| 需求 3 機制 | `ExpoNotificationCategoriesModule.kt` 的 `Options.opensAppToForeground`（預設 true）→ 設 false 後 `ExpoHandlingDelegate.handleNotificationResponse` 不呼叫 `openAppToForeground`，改由 JS listener 完成 `onConfirm` |
| 需求 3 接線 | 前景 `showSupplyNotification`、`scheduleSupplySnooze` 與背景任務 3 處（calorie／water／interval-*）皆改用 `resolveSupplyNotificationCategory` |
| i18n | `notifications.confirmWater`／`ridingTitle`／`ridingBody` 加入 `lib\i18n\export-localization.ts` 的 `LOCALIZED_TERMS`（13 語系）＋ `lib\i18n\locales\zh-TW.json`／`en-US.json` |
| 新增測試 | `tests\ride-status-notification.test.ts`（4 tests）、`tests\supply-notification-background-confirm.test.ts`（4 tests） |
| 更新測試 | `tests\background-tracking-start-diagnostics.test.ts`（R37 → R39 契約：`not.toContain("backgroundTrackingNotice")` 等）、`tests\background-confirm-direct-action.test.ts`（`if (active && action.action === "open") options?.onOpen?.();`＋`opensAppToForeground: false`） |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 錯（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | 11 個改動檔 → **0 errors, 2 既有 warnings**（`lib\background-location.ts` 的 `array-type`，非本輪新增） |
| 目標測試 | 13 檔 → **Test Files 13 passed、Tests 62 passed** |
| 全量測試 | **Test Files 4 failed / 152 passed (156)；Tests 4 failed / 676 passed (680)** ＝ 既有基線 4 檔（`readability-contrast-ui`、`app-health-guardrails`、`activity-replay-and-local-markers`、`settings-reset-ui`）、0 回歸（+2 檔／+8 tests） |
| Web 建置 | `npx expo export --platform web` → `Exported: dist`（1752 modules） |
| 版號同步 | `app.config.ts`、`android\app\build.gradle`、`tests\expo-go-runtime-compat.test.ts`、`tests\android-device-compatibility-plugin.test.ts` → **1.0.127 / 10127** |
| 建置 | `.tmp\build-apk-1.0.127.cmd`（`android` 內 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*`、不跑 `expo prebuild`、**需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`**）：`BUILD SUCCESSFUL in 5m 35s`／`GRADLE_EXIT=0`（log `.tmp\build-1.0.127.log`） |
| 凍結複核 | `.tmp\build-apk-1.0.127-recheck.cmd` → `BUILD SUCCESSFUL in 54s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,269,416 bytes**、SHA-256[:16] `b7da56c7d19f4853`、mtime `2026-10-06T07:25:55.594Z`；備份 `.tmp\app-release-1.0.127-arm.apk`（`.tmp\r39-promote-apk.cjs` → `PROMOTE OK`） |
| ABI 檢查 | `node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → 「結果：通過」（arm64-v8a／armeabi-v7a） |
| badging | `aapt2 dump badging` → `versionCode='10127' versionName='1.0.127'`、`targetSdkVersion:'36'`、`native-code: 'arm64-v8a' 'armeabi-v7a'` |
| 簽章 | `apksigner verify --print-certs` → V2 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6` |
| pika 內省資料 | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `INSTANCE` 與 `__pika$IntrospectionData` 均存在（BG-4 防護未回歸） |
| 交付一致性 | `.tmp\r39-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `b7da56c7d19f4853`、`DISTINCT_SHA=1`；R39 標記 `bike-assistant-riding-status`／`ride_status`／`SUPPLY_REMINDER_WATER`＝`FOUND(utf8)`、`已補水`／`騎乘進行中`＝`FOUND(utf16le)`；`android\app\build-apk\...` 為 `MISSING`（本輪未使用 relocate，屬預期） |
| 原始碼新鮮度 | `.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0` |
| 桌面交付 | `node scripts\copy-apk-to-worksheet.cjs 1.0.127 10127` → 先刪除舊版 1.0.126 APK，再複製 → `COPY OK ✅`（bytes／SHA-256 一致） |
| 待使用者 | 實機驗收：①BG-4 情境不再出現任何提示視窗 ②按下開始後通知欄出現不可滑掉的常駐通知、結束騎乘後消失 ③App 在背景時可從通知欄按「已補給／已補水」完成本輪補給且不被強制切換到前景 |

## DONE（R38：模型計算層 BUG 修正與效能優化）

| 項目 | 證據 |
| --- | --- |
| B1 長功率序列 RangeError | `lib\ride-record-normalizer.ts` 改單次迴圈求峰值；本機 Node 實測 `Math.max(...arr)` 於 100,000 點 OK、**200,000 點拋 `RangeError`**；測試以 20 萬點驗證 `normalizeRideRecord` 不拋錯且 `maxPower=599` |
| B2 FTP 20 分鐘視窗 | `lib\ftp-recommendation.ts` 改用 `movingTime ?? duration - totalPausedSec`；測試（1,800 樣本／移動 1,800 s、600×100 W＋600×400 W＋600×100 W）→ `rawEstimateW=238`（誤用 3,600 s 會得 380） |
| B3 週期統計 NaN | `lib\tss-calc.ts` `calculatePeriodStats([120,80],[],[])` → `averageIntensity=0`、分布全 0、無 `NaN` |
| B4 模型更新節流失效 | `lib\model-update-service.ts` 改為取得回應後才寫 `lastCheckAt`；測試以 mock AsyncStorage／fetch 驗證「離線失敗後下一次仍會發請求」與「成功後七天內 `throttled`」 |
| B5 空 catch | 兩處改 `reportRecoverableIssue("[ModelUpdate] …", error)` |
| B6 汗率校正身高 | `lib\supply-calibration.ts` 新增可選 `riderHeightCm`（預設 175）；測試驗證 220 cm 與 120 cm 得到不同倍率、未提供時等於 175 |
| B7 MET 坡度加成 | `lib\power-calc.ts` 改 `gradePct * 0.03`（上限 +50%）；測試 10% 坡 = ×1.3、20% 坡 = ×1.5、2% 坡不加成 |
| B8 版本比較失效（新發現） | `lib\model-update-contract.ts` `VERSION_PATTERN` 改支援 `-rN`；測試 `2026.08.25 > 2026.08.24-r3`、`2026.08.24-r4 > 2026.08.24-r3`、`2026.08.24 < 2026.08.24-r3` |
| O1 功率三角函式 | `calculatePower` 改 `t/√(1+t²)`；測試以 12 坡度 × 8 速度網格與舊 `atan`+`sin`/`cos` 實作**逐點完全相等** |
| O2 二分搜尋 | `lib\route-time-estimator.ts` 22 → 14 次；測試驗證估算速度回算功率與 `targetPowerW` 誤差 ≤ 3% |
| O3 平均逆風分母 | 改用實際計入段距離；測試以 `totalDistance: 0` 的路線驗證 `averageHeadwindMs > 0` |
| O4 NP 單次迴圈 | `calculateNormalizedPowerFromHistory` 移除 `filter` 複製；測試與舊 `filter + reduce` 實作結果相同 |
| O5 軌跡距離近似 | `lib\track-point-quality.ts` ≤1 km 走等距圓柱近似；測試 1／5／20／100／500／900 m 相對誤差 < 0.1%，>1 km 與 Haversine **完全相同** |
| O5b 批次排序 | `filterTrackPointBatch` 已排序時不再複製排序；測試驗證原陣列不被改動、未排序批次仍正確排序 |
| O6／O7 | `formatSweatRate` 移除重複分支（測試 NaN／80／320.4／1,200）；`smoothSpeedKmh` JSDoc 對齊 8 秒 |
| P2 標註 | `lib\auto-pause-fsm.ts`、`lib\activity-estimation-calibration.ts`、`lib\tss-calc.ts`（3 函式）、`lib\supply-loss-round.ts`（2 欄位）加 `@internal`，保留不刪除 |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 錯（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | 15 個改動檔 → **0 errors, 9 既有 warnings**（`import/no-duplicates`、`array-type`、`no-unused-vars`），`ESLINT_EXIT=0` |
| 目標測試 | 22 個相關既有測試檔 + 新檔 → **Test Files 22 passed、Tests 87 passed** |
| 全量測試 | **Test Files 4 failed / 150 passed (154)；Tests 4 failed / 668 passed (672)** ＝ 既有基線 4 檔（`readability-contrast-ui`、`app-health-guardrails`、`activity-replay-and-local-markers`、`settings-reset-ui`）、0 回歸（+1 檔／+15 tests） |
| Web 建置 | `npx expo export --platform web` → `Exported: dist`（1752 modules）、`WEB_EXPORT_EXIT=0` |
| 版號同步 | `app.config.ts`、`android\app\build.gradle`、`tests\expo-go-runtime-compat.test.ts`、`tests\android-device-compatibility-plugin.test.ts` → **1.0.126 / 10126** |
| 建置 | `.tmp\build-apk-1.0.126.cmd`（`android` 內 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*`、不跑 `expo prebuild`、**需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`**）：`BUILD SUCCESSFUL in 6m 7s`／`GRADLE_EXIT=0`（log `.tmp\build-1.0.126.log`） |
| 凍結複核 | `.tmp\build-apk-1.0.126-recheck.cmd` → `BUILD SUCCESSFUL in 1m 13s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物 |
| APK 產物 | 原位 `android\app\build\outputs\apk\release\app-release.apk`＝**54,268,144 bytes**、SHA-256[:16] `f26963ab01e8a948`、mtime `2026-10-06T03:58:26.559Z`；備份 `.tmp\app-release-1.0.126-arm.apk`（`.tmp\r38-promote-apk.cjs` → `PROMOTE OK`） |
| ABI 檢查 | `node scripts\verify-apk-abi.cjs … --require-abi=arm64-v8a` → arm64-v8a／armeabi-v7a 各 26 個原生庫、必要原生庫齊全 → 通過 |
| badging | `aapt2 dump badging` → `versionCode='10126' versionName='1.0.126'`、`native-code: 'arm64-v8a' 'armeabi-v7a'`、`targetSdkVersion 36`、16 項 `uses-feature-not-required` |
| 簽章 | `apksigner verify --print-certs` → V2 Signer SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`（與 1.0.107～1.0.125 同一把上架金鑰 → 可直接覆蓋安裝） |
| pika dex 驗證 | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → `.field public static final INSTANCE` 與 `.field public static final __pika$IntrospectionData` 均存在（BG-4 防護仍有效） |
| 交付一致性 | `.tmp\r38-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份皆 `f26963ab01e8a948`、`DISTINCT_SHA=1`，bundle 內兩個 R38 字串 `FOUND(utf16le)`；`android\app\build-apk\...` 回報 `MISSING`（本輪未使用 relocate，屬預期） |
| 原始碼新鮮度 | `.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`（App bundle 輸入中比 APK 新的檔數為 0） |
| §6.5 交付複製 | `node scripts\copy-apk-to-worksheet.cjs 1.0.126 10126` → 先刪除舊版 `bike_assistant-1.0.125-10125-arm-release.apk`，再複製為 `bike_assistant-1.0.126-10126-arm-release.apk`（bytes／sha256 相同）→ **COPY OK ✅** |
| 合規 | 全程未啟動模擬器、未以 PowerShell 寫檔（新增／修改一律用 `editor`；命令走 `cmd /c` 或 `.tmp\*.cmd`）；新增檔案皆在專案內；唯一專案外寫入為 §6.5 的 APK 複製 |

## DONE（R37：BG-4 真正根因 —— expo-location Record 內省資料被 R8 移除）

| 項目 | 證據 |
| --- | --- |
| 根因（推翻 R35／R36 的 BAL 假設） | logcat（`.tmp/logcat-1.0.124-test.txt`、`.tmp/r36-full.log`）顯示 `Permissions requested, foreground: granted, background: granted`、`Checking canStartForegroundService, AppState: active`，但 `Start attempt 0 failed: Call to function 'ExpoLocation.startLocationUpdatesAsync' has been rejected. Caused by: The 2nd argument cannot be cast to type class expo.modules.location.records.LocationTaskOptions (received ReadableNativeMap) Caused by: java.lang.NullPointerException`。**權限全開、AppState=active 仍 100% 失敗 → 與 BAL 無關。** |
| 根因（第二條證據） | `.tmp/r36-full.log`（Moto 全量 logcat）出現 `W ExpoModulesCore: Introspectable data is missing for class expo.modules.location.records.LocationTaskServiceOptions. Falling back to reflection-based conversion...` → 巢狀 record 的 pika 內省資料在執行期遺失，退回 `ReflectionRecordConversionStrategy`，其 `property.javaField!!` 拋 NPE。 |
| 根因（第三條證據） | 舊 APK 的 `android/app/build/outputs/mapping/release/usage.txt` 列出 `expo.modules.location.records.LocationTaskServiceOptions$__Pika: public static final ... INSTANCE` → **R8 把只經反射載入的 `$__Pika.INSTANCE` 當成未使用而移除**，pika 執行期查表失敗 → 內省資料為 null。 |
| 上游缺陷 | `expo-location` 的 `LocationTaskOptions` 是該檔唯一沒有 `@OptimizedRecord` 的 record（`expo` main 分支亦同）。 |
| 修正 1（決定性） | `android/app/proguard-rules.pro` 新增 `-keep class **$__Pika { *; }`、`-keepclassmembers class **$__Pika { *; }`、`-keep class expo.modules.location.records.** { *; }`、`-keep class kotlin.Metadata { *; }` 與 `-keepattributes`。 |
| 修正 2（防禦性） | 新增 `scripts/patch-expo-location-records.cjs`（冪等，`--check` 模式）為 `LocationTaskOptions` 補上上游遺漏的 `@OptimizedRecord`；`package.json` 加 `postinstall` 掛鉤。**注意**：本專案的 expo-location 以 `node_modules/expo-location/local-maven-repo/.../expo.modules.location-57.0.20.aar` 預編譯 AAR 形式參與建置（Gradle 任務清單無 `:expo-location:`），故此修補僅在「由原始碼編譯」的組態生效，屬防禦性措施。 |
| 修正 3（可診斷性） | `lib/background-location.ts`：啟動失敗時把 `nativeStackAndroid` 一併寫入 logcat（`console.log`，符合 `tests/release-safe-log.test.ts` 守衛）；退避由 `[400, 1_200]` 延長為 `[400, 1_200, 3_000]`；新增匯出 `isBackgroundLocationTaskActive()`。 |
| 修正 4（非阻斷提示） | `app/(tabs)/map.tsx`：`start-error`（BG-4）不再彈阻斷 Alert，改為 `backgroundTrackingNotice` 狀態＋頂部非阻斷提示條（`styles.backgroundTrackingBanner`）＋8 秒後 `ensureBackgroundLocationTracking` 自我修復＋每 5 秒檢查任務是否恢復並自動清除提示；BG-2／BG-3 仍保留「前往系統設定」Alert。 |
| 觸控鎖（需求 1） | `lib/live-ride-readings.ts` 新增純函式 `nextTouchGuardRelockDelayMs()`；`app/(tabs)/map.tsx` 新增 `touchGuardLastInteractionAtRef`／`noteTouchGuardInteraction()`，重鎖改以「最後一次互動」為基準，並在根容器 `onTouchStart` 與地圖 `onPanDrag` 掛鉤。 |
| 版號同步 | `app.config.ts`、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.125 / 10125**。 |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 錯（`Database.ts` ×1、`RideScreen.tsx` ×3）。 |
| Lint（改動檔） | `lib/background-location.ts`、`app/(tabs)/map.tsx`、2 個測試檔、`scripts/patch-expo-location-records.cjs` → **0 errors, 2 既有 warnings**，`ESLINT_EXIT=0`。 |
| 目標測試 | `expo-location-record-patch`(5)、`background-tracking-start-diagnostics`(9)、`touch-guard-idle-relock`(11)、`background-tracking-consent-gate`(8)、`background-tracking-self-heal`(5)、`release-safe-log`(3) → 全數通過。 |
| 全量測試 | **Test Files 4 failed / 149 passed (153)；Tests 4 failed / 653 passed (657)** ＝ 既有基線 4 檔（`readability-contrast-ui`、`app-health-guardrails`、`activity-replay-and-local-markers`、`settings-reset-ui`）、0 回歸。 |
| 建置 | `.tmp/build-apk-1.0.125.cmd`（`android` 內 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*`、不跑 `expo prebuild`）：`BUILD SUCCESSFUL in 7m 28s`／`GRADLE_EXIT=0`。**注意**：本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，建置腳本需先 `set "PATH=C:\nvm4w\nodejs;%PATH%"`，否則 Gradle 會以 `A problem occurred starting process 'command 'node''` 失敗。 |
| **關鍵驗證（dex）** | `apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika` → 現在含 `.field public static final INSTANCE` 與 `.field public static final __pika$IntrospectionData`（舊版 `INSTANCE` 被 R8 移除）→ **pika 內省資料已保留，不再退回反射路徑**。 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk` ＝ **54,266,796 bytes**、SHA-256[:16] `9ebe689612af63ec`、mtime `2026-10-05T18:47:38Z`；`aapt2 dump badging` 得 `versionCode=10125`／`versionName=1.0.125`／`targetSdkVersion 36`／`native-code: arm64-v8a armeabi-v7a`；`verify-apk-abi.cjs --require-abi=arm64-v8a` → **通過**（雙 ABI 各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`（同上架金鑰，可覆蓋安裝）。 |
| 凍結複核 | `.tmp/build-apk-1.0.125-recheck.cmd` → `BUILD SUCCESSFUL in 56s`；`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全部 `UP-TO-DATE`，APK sha256 不變 ⇒ **交付 APK ＝ 現行原始碼產物**。 |
| 交付 | `node .tmp/r37-promote-apk.cjs` → `.tmp/app-release-1.0.125-arm.apk`（`PROMOTE OK`）；`node scripts/copy-apk-to-worksheet.cjs 1.0.125 10125` → 先刪除舊版 `bike_assistant-1.0.124-10124-arm-release.apk`，複製到 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.125-10125-arm-release.apk`，bytes／sha256 相同，**COPY OK**。 |
| 合規 | 全程未啟動模擬器（`adb devices` 上的 `emulator-5554` 與 `127.0.0.1:16384` 經 `ro.product.cpu.abi=x86_64` 判定為模擬器／雲手機，**未使用**）、未以 PowerShell 寫檔（新增／修改檔一律用 editor，命令走 `cmd /c` 與 `.tmp/*.cmd`）；新增檔案皆在專案內；唯一專案外寫入為 §6.5 的 APK 複製。 |
| 待使用者 | 安裝 1.0.125 APK → 按「開始騎乘」驗收：①不再出現「背景騎乘未啟用（BG-4）」阻斷視窗②背景定位通知持續③鎖定螢幕後軌跡仍連續④觸控鎖解鎖後持續操作不會被重鎖，停止操作約 3 秒才重新上鎖。 |


## DONE（R36：Android 16 BG-4 —— 使用者手勢路徑亦需前景狀態檢查與等待）

| 項目 | 證據 |
| --- | --- |
| 根因確認 | 實機 Moto G85 (Android 16 API 36) 重現 BG-4；logcat 無 Java 例外、`ForegroundServiceStartNotAllowedException`、`BAL_BLOCK`；所有權限（含 `ACCESS_BACKGROUND_LOCATION`、`FOREGROUND_SERVICE_LOCATION`）均已授予、電池優化已豁免。判讀：Android 16 BAL 限制**連同「使用者手勢」路徑**一併封鎖；權限對話關閉後 Activity 正在 resume，呼叫 `startLocationUpdatesAsync({ foregroundService })` 時 App 尚未完全進入 `active` 狀態 → 前景服務啟動失敗 → 重試 3 次（400ms, 1200ms, 3600ms）後回傳 `start-error` (BG-4)。 |
| R36 修正 | `lib/background-location.ts`：`startBackgroundLocationTrackingInternal`（手動啟動路徑）加入 `canStartForegroundService()` 檢查，最多等待 2 秒（100ms × 20）讓 App 進入前景；若仍非 active 則優雅回傳 `{ ok: false, failure: "start-error" }`。行為與 R35 self-heal 路徑一致。 |
| 版號同步 | `app.config.ts`、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` → **1.0.124 / 10124**。 |
| 型別檢查 | `npx tsc --noEmit` → 僅既有 4 錯（`Database.ts` ×1、`RideScreen.tsx` ×3），無新增錯誤。 |
| Lint（改動檔） | `npx eslint lib/background-location.ts` → **0 errors, 2 既有 warnings**（array type 風格），`LINT_EXIT=0`。 |
| 單元測試 | `background-tracking-consent-gate` (8 passed)、`background-tracking-start-diagnostics` (8 passed)、`background-tracking-self-heal` (5 passed) — **目標 21 tests 全部通過**。 |
| 全量測試 | **Test Files 4 failed / 147 passed (151)；Tests 4 failed / 635 passed (639)** ＝ 既有基線 4 檔、0 回歸。 |
| 建置 | `.tmp/build-apk-1.0.124.cmd`（在 `android` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*`、不跑 `expo prebuild`）：`BUILD SUCCESSFUL in 52s`／`GRADLE_EXIT=0`。 |
| APK 產物 | 原位 `android/app/build/outputs/apk/release/app-release.apk` ＝ 54,246,036 bytes、SHA-256[:16] `d60f59b2363d8d66`；`aapt2 dump badging` 得 `versionCode=10124`／`versionName=1.0.124`／`targetSdkVersion 36`／`native-code: arm64-v8a armeabi-v7a`；`verify-apk-abi.cjs --require-abi=arm64-v8a` → **通過**（雙 ABI 各 26 個原生庫）；`apksigner verify --print-certs` → V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`（同上架金鑰，可覆蓋安裝）。 |
| 交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.124 10124` → 先刪除舊版 `bike_assistant-1.0.123-10123-arm-release.apk`，複製到 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.124-10124-arm-release.apk`，bytes／sha256 相同，**COPY OK**。 |
| 合規 | 全程未啟動模擬器、未以 PowerShell 寫檔（新增／修改檔一律用 editor，命令走 `cmd /c` 與 `.tmp/*.cmd`）；新增檔案皆在專案內；唯一專案外寫入為 §6.5 的 APK 複製。 |

## DONE（R35：Android 14 BAL —— 前景服務啟動前的前景狀態檢查與同意閘門）

| 項目 | 證據 |
| --- | --- |
| 實機 logcat 複核 | `.tmp\r32-moto-logcat.txt`（Moto G85 5G／API 36，17,254 行）：`REQUEST_PERMISSIONS = 86`、`BAL_BLOCK = 3`、`GrantPermissionsActivity = 1968`；23:30:59～23:31:01 兩秒內 15＋ 次 `REQUEST_PERMISSIONS`（`BAL_ALLOW_VISIBLE_WINDOW`、`result code=0`），23:31:12.847 `ActivityTaskManager: Background activity launch blocked! ... callingUidHasVisibleActivity: false ... (BAL_BLOCK) result code=102`（工具：`.tmp\r35-logcnt.cjs`）。 |
| 判讀 | R31 按鈕隔離、R33 single-flight 已生效，但「非手勢路徑」仍會啟動前景服務；權限 Activity 反覆開／關使 MainActivity 反覆 pause/resume，最終被系統以 BAL 拆 Task（非 Java stacktrace crash）。 |
| R35 修正 | `lib\background-location.ts` 新增 `canStartForegroundService()`（`AppState.currentState === "active"`；讀取失敗時回報 `[BackgroundLocation] AppState read failed` 且不阻斷）；`ensureBackgroundLocationTracking()` 先過同意閘門＋前景檢查，並固定以 `allowPermissionRequest = false` 進 single-flight；`setBackgroundLocationTrackingMode()` 只讀權限狀態，缺少時回報失敗交由 UI 提示。 |
| 守衛測試 | 新增 `tests\background-tracking-consent-gate.test.ts`（8 tests）；目標 12 檔／86 tests passed（`.tmp\r35-targeted2.log`）。 |
| 版號同步 | `app.config.ts`、`android\app\build.gradle`、`tests\expo-go-runtime-compat.test.ts`、`tests\android-device-compatibility-plugin.test.ts` → **1.0.123／10123**。 |
| 型別／Lint／Web | `npx tsc --noEmit` 僅既有 4 錯（`Database.ts`、`RideScreen.tsx`，`.tmp\r35-tsc.log`）；本輪改動檔 `npx eslint` 0 輸出（`LINT_EXIT=0`，`.tmp\r35-eslint.log`）；`npx expo export --platform web` 成功（1752 modules、`WEB_EXIT=0`，`.tmp\r35-web-export.log`）。 |
| 全量測試 | **Test Files 4 failed／147 passed (151)；Tests 4 failed／635 passed (639)**＝既有基線 4 檔、0 回歸（`.tmp\r35-vitest-full.log`）。 |
| 建置 | `.tmp\build-apk-1.0.123.cmd`（在 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*`、不跑 `expo prebuild`）：`BUILD SUCCESSFUL in 6m`／`GRADLE_EXIT=0`（`.tmp\build-1.0.123.log`）；原始碼凍結後複核 `.tmp\build-apk-1.0.123-recheck.cmd` → `BUILD SUCCESSFUL in 1m 30s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全部 `UP-TO-DATE`。 |
| APK 產物 | 原位 `android\app\build\outputs\apk\release\app-release.apk`＝54,245,624 bytes、SHA-256[:16] `384bbdbe5af2f159`、mtime `2026-10-04T19:02:21.512Z`；備份 `.tmp\app-release-1.0.123-arm.apk`；`aapt2 dump badging` 得 `versionCode=10123`／`versionName=1.0.123`／`targetSdkVersion 36`／`native-code: 'arm64-v8a' 'armeabi-v7a'`；`verify-apk-abi.cjs` 結果「通過」（雙 ABI 各 26 個原生庫）；`apksigner verify --print-certs` V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`（與既有上架金鑰相同，可覆蓋安裝）。 |
| 交付 | `node scripts\copy-apk-to-worksheet.cjs 1.0.123 10123` → 先刪除舊版 `bike_assistant-1.0.122-10122-arm-release.apk`，複製到 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.123-10123-arm-release.apk`，bytes／sha256 相同，**COPY OK**。 |
| 一致性證據 | `node .tmp\r35-delivery-check.cjs`：原位／`.tmp` 備份／桌面三份皆 `384bbdbe5af2f159`／54,245,624 bytes／mtime `2026-10-04T19:02:21.512Z`，`DISTINCT_SHA=1`，且 bundle 內 `[BackgroundLocation] AppState read failed`、`[BackgroundLocation] Self-heal failed`、`[BackgroundLocation] Idle monitor attempt failed` 全 FOUND；`android\app\build-apk\...` 回報 `MISSING`（清理後預期）。`node .tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`（無任何 bundle 輸入比 APK 新）。 |
| 附帶清理 | 移除落後的 relocate 遺留：先刪除其 APK（`.tmp\r35-clean-stale-relocate.cjs`），再整個目錄 `android\app\build-apk` 一併移除（`.tmp\r35b-clean-stale-relocate-dir.cjs` 讀到殘留 `output-metadata.json` 為 `versionCode=10118`／`versionName=1.0.118`，`CLEAN OK`），避免原位被同步程序搬走時 fallback 誤取舊產物。 |
| 定案後複驗（文件定稿當下實跑） | `npx vitest run tests\background-tracking-consent-gate.test.ts` → **1 file／8 tests passed**（`.tmp\r35-vitest-gate-final.log`）；`npx tsc --noEmit` → 僅既有 4 錯（`.tmp\r35-tsc-final.log`）；`npx eslint lib\background-location.ts tests\background-tracking-consent-gate.test.ts` → **0 errors, 2 warnings**（皆為 FGS 任務主體既有的 `Array<T>` 風格警告，非本輪新增，`.tmp\r35-eslint-final.log`）；`node .tmp\r35-delivery-check.cjs` → 原位／`.tmp` 備份／桌面三份 `384bbdbe5af2f159`＋`DISTINCT_SHA=1`、R35 字串全 FOUND。 |
| 待實機驗收 | 安裝 `bike_assistant-1.0.123-10123-arm-release.apk`：①按開始要先出現 busy 回饋、地圖可滑動②騎乘中切背景／回前景、GPS 精度切換、低電量降級時不得再閃現權限視窗或閃退③背景定位通知列持續④若重現，提供 `adb logcat | findstr /C:"BAL_BLOCK" /C:"REQUEST_PERMISSIONS" /C:"BackgroundLocation"`。Agent 未啟動模擬器，不宣稱實機已修復。 |

## DONE（R31／R32／R33 實機證據摘要，自 plan.md 移入保存）

- R31 實機證據（1.0.120，Moto G85 5G／Android API 36／USB 序號 `ZY22KT7MVJ`）：23:16:08 起 `GrantPermissionsActivity` 反覆 OPEN/CLOSE 約每 0.2 秒，同一 App PID `27705` 多次 `onHostPause`／`onHostResume`；23:16:24 `ActivityTaskManager` 記錄 `Background activity launch blocked`／`BAL_BLOCK` 並 `Force remove immediately` 移除 Permission Activity 與 MainActivity；**沒有** `FATAL EXCEPTION` ⇒ 現象是權限 Activity 風暴＋Task 被系統拆除，而非 Java stacktrace crash。
- R31 程式缺陷：`StartRideButton` 的 busy effect 依賴 `[isBusy, onStart]`，父層 callback identity 隨狀態／定位更新，effect cleanup/re-run 會再排一次權限流程；`startingRideRef` 不足以阻止 effect 重排，早退 callback 還可能提前解除 leaf busy。修正：`onStart` 存 ref、effect 只依賴 `[isBusy]`、每個 busy cycle 以 ref 保證最多呼叫一次、busy reset 僅由唯一啟動 Promise 的 finally 執行。
- 1.0.121 已含 `onStartRef`／single-cycle guard，但新 log 仍約每 0.1 秒一次 `REQUEST_PERMISSIONS`，Android 反覆 pause/resume MainActivity，最後 `rapid activity launch`／`BAL_BLOCK` 移除 Task。
- R33 log 對照：`startBackgroundLocationTrackingWithDiagnostics` 等待權限結果時，AppState listener 因 permission Activity resume 每次都執行 `ensureBackgroundLocationTracking`，ensure 又呼叫同一個可彈權限的 start ⇒ concurrent／reentrant permission loop。修正：所有背景啟動共用 single-flight Promise；僅 Start 按鈕路徑可 request permission；AppState self-heal 改 check-only 讀取權限。

## DONE（R32／R33：權限 Activity 風暴 → 背景啟動 single-flight）

- R32 實機複測（1.0.121）：log 仍見每約 0.1 秒一次 `REQUEST_PERMISSIONS`，Android 反覆 pause/resume MainActivity，最後 `rapid activity launch`／`BAL_BLOCK` 移除 Task。
- R33 修正：`lib\background-location.ts` 背景啟動共用 single-flight Promise；由 Start 按鈕呼叫的正式啟動才可請求權限，AppState self-heal 改走 check-only 權限讀取，修正 concurrent／reentrant permission loop。相關建置紀錄：`.tmp\build-1.0.121.log`、`.tmp\build-1.0.122.log`（APK 備份 `.tmp\app-release-1.0.121-arm.apk`、`.tmp\app-release-1.0.122-arm.apk`）。

## DONE（R31：按下開始仍卡 → busy UI 先 commit，再啟動 Native permission flow）

| 項目 | 證據 |
| --- | --- |
| 實機回報與根因線索 | 使用者確認 1.0.119 仍卡。雖 R30 busy state 在 Leaflet 外仍使用 MapScreen root `useTransition`（造成 pending/root render），且 press callback 在 `setIsBusy(true)` 同一 call stack 立即呼叫 `onStart()`，進入 `Location.hasServicesEnabledAsync()`／permission Native API；React 未先 commit/paint busy feedback。 |
| 修正 | 新增 `components/start-ride-button.tsx`：`React.memo` 葉節點持有 busy state/ref，onPress 僅 set busy；`useEffect` busy commit 後再經 `InteractionManager.runAfterInteractions`＋`requestAnimationFrame` 呼叫父層 `onStart()`；effect cleanup 取消未啟動 task/frame。MapScreen 移除 `isStarting`、`useTransition` pending；必要 START/追蹤/模式 state 一次 batch。 |
| 重入與錯誤 | 葉節點 busy ref/state 防重複點擊；父層保留 `startingRideRef` 保險；父 `handleStart` 捕捉並回報錯誤。 |
| 守衛測試 | `tests/ride-runtime-performance.test.ts` 守衛 memo leaf/local busy state、press handler 不呼叫 `onStart`、commit 後 InteractionManager＋下一 animation frame、MapScreen 無 root busy/transition；與 release logging／鏡頭／版本測試合計 **5 files／37 tests passed**（`.tmp/r31-targeted.log`）。 |
| 型別／Lint／Web | 改動檔 ESLint 通過；TSC 仍僅已知 4 錯（`Database.ts`／`RideScreen.tsx`）；Expo Web export 成功。 |
| 全量測試 | **Test Files 4 failed／146 passed (150)，Tests 4 failed／626 passed (630)**；失敗四檔仍是已知基線：`activity-replay-and-local-markers`、`app-health-guardrails`、`readability-contrast-ui`、`settings-reset-ui`。 |
| Build 路徑／方法 | `.tmp\build-apk-1.0.120.cmd` 在 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章變數、不跑 `expo prebuild`；預設輸出原位，鎖檔才 relocate。最後 app source build **1m26s**；凍結後複核 **57s**，bundle/package/assemble 全 `UP-TO-DATE`，`BUILD SUCCESSFUL`／`GRADLE_EXIT=0`；log `.tmp\build-1.0.120.log`。 |
| APK 產物／簽章 | 原位 `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.120-arm.apk`；54,243,616 bytes、SHA-256[:16] `cbf5bf2f6cc5545a`；1.0.120／10120；arm64-v8a＋armeabi-v7a、minSdk 24／targetSdk 36；ABI check 通過；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。bundle markers `StartRideButton`、`InteractionManager`、`requestAnimationFrame` 全 FOUND。 |
| 桌面交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.120 10120` → `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.120-10120-arm-release.apk`，bytes/SHA 相同，**COPY OK**。 |
| 待實機驗收 | 安裝 1.0.120；按下開始時確認先顯示 busy 且地圖仍可滑動，permission prompt 在回饋後出現；確認 GPS／地圖跟隨／背景記錄／停止騎乘正常。R31 尚未實機測試，不能宣稱已解決。若仍卡，提供機型、Android 版、本次停頓秒數與 `StartRide_*` logcat，下一輪做原生 trace。 |

## R31 本機建置路徑與方法

- APK 原位 `android\app\build\outputs\apk\release\app-release.apk`；relocate 備援 `android\app\build-apk\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.120-arm.apk`；桌面交付 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.120-10120-arm-release.apk`。
- `.tmp\build-apk-1.0.120.cmd` → `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`，位於 `android\`、4 個 `PLAY_UPLOAD_*`、不跑 prebuild；log `.tmp\build-1.0.120.log`，`GRADLE_EXIT=0`。
- `node scripts\verify-apk-abi.cjs .tmp\app-release-1.0.120-arm.apk --require-abi=arm64-v8a`、`aapt2 dump badging`、`apksigner verify --print-certs`；`node scripts\copy-apk-to-worksheet.cjs 1.0.120 10120` → `COPY OK`。

- 更新時間：2026-10-04（**R30 → 1.0.119／10119 已建置交付，待實機驗收**）

## DONE（本輪：R30 1.0.118 實機仍卡 → 啟動畫面優先序與真正 commit 量測）

| 項目 | 證據 |
| --- | --- |
| 回報與糾正 | 使用者回報 1.0.118 按「開始騎乘」仍立即嚴重卡頓。R29 只量權限、同步重設與延遲工作，未量「騎乘狀態排程至 React 畫面 commit」；並遺留在 START transition 前呼叫的 `Location.getLastKnownPositionAsync()`（即使不 await 仍會立刻進 Native API），舊根因沒有實機證據，故本輪改以 commit 後實際觸發所有非權限 Native 工作。 |
| R30 修改 | `app/(tabs)/map.tsx`：引入 `useTransition`，把 START reducer、地圖追蹤、定位追蹤模式、相機模式與觸控鎖更新作低優先序；新增 `StartRide_ReactCommit` 成對 `console.time/timeEnd`，effect 在 active commit 後收尾記時；開始初始化交由該 commit 後的 effect 才呼叫 `InteractionManager.runAfterInteractions`；位置快取 Native API（含原 R16 不等待預取）全部移入延遲 callback，不在 transition 前啟動。停止時清 pending callback，入口與 await 邊界以 ride sequence 失效。 |
| 冗餘狀態修正 | 延遲初始化的 `liveTrail`、坡度、自訂補給 alerts、間隔 alerts 在已空／已為零時保留原引用，不觸發不必要 rerender；同步清理 alerts refs。 |
| 測試與版本 | `tests/ride-runtime-performance.test.ts` 新增 R30 transition、commit 計時、post-commit 初始化、no-op state guard 測試；`app.config.ts`、`android/app/build.gradle`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` 對齊 **1.0.119／10119**。 |
| 目標測試 | `ride-runtime-performance`、`release-debug-hygiene`、`map-heading-stability-ui`、`expo-go-runtime-compat`、`android-device-compatibility-plugin` → **5 files／37 tests passed**（`.tmp/r30-targeted.log`）。 |
| 型別與 Lint | `npx tsc --noEmit` 只有既有 4 個錯誤（`Database.ts` 缺 `expo-sqlite`、`RideScreen.tsx` 缺 `react-native-maps`／`react-native-uuid`、Expo brightness API 舊名），本輪修改檔 0 新錯誤（`.tmp/r30-tsc.log`）。本輪修改檔 ESLint 通過；全專案 ESLint 仍掃入 `.expo-export-web` 編譯產物而失敗（`.tmp/r30-eslint.log`）。 |
| Web bundle | `npx expo export --platform web` → `Exported: dist`，1751 modules（`.tmp/r30-web-export.log`）。 |
| 全量測試 | **Test Files 4 failed／146 passed (150)；Tests 4 failed／626 passed (630)**。4 個失敗仍是已知基線：`activity-replay-and-local-markers`、`app-health-guardrails`、`readability-contrast-ui`、`settings-reset-ui`；R30 目標測試全綠，0 新增失敗（`.tmp/r30-vitest-full.log`）。 |
| 建置方法 | `.tmp/build-apk-1.0.119.cmd` 在 `android\` 執行 `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`；4 個 `PLAY_UPLOAD_*` 簽章變數；平常不執行 `expo prebuild`。優先原位輸出，只有目錄被鎖時才使用 `-I ..\.tmp\relocate-app-build.gradle`。 |
| APK 路徑／定案複核 | 原位 `android\app\build\outputs\apk\release\app-release.apk`；relocate 備援 `android\app\build-apk\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.119-arm.apk`；log `.tmp\build-1.0.119.log`。包含最後 app source 修改的 build 1m19s（36 tasks executed），最終凍結複核 50 秒，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`，`BUILD SUCCESSFUL`、`GRADLE_EXIT=0`。 |
| APK 驗證 | 54,241,968 bytes／SHA-256 前 16 碼 `fed669ae74198e0c`；versionName 1.0.119／versionCode 10119；arm64-v8a＋armeabi-v7a、minSdk 24／targetSdk 36；`verify-apk-abi` 通過；V2 `CN=BikeAssistant` SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。bundle 中 `StartRide_ReactCommit` 為 `FOUND`。 |
| 桌面交付 | `node scripts/copy-apk-to-worksheet.cjs 1.0.119 10119` → `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.119-10119-arm-release.apk`，bytes／SHA-256 與原位一致，**COPY OK**。 |
| 待實機驗收 | 使用者安裝 1.0.119，確認開始後不卡頓、按鈕／地圖／GPS／背景記錄與結束騎乘正常；logcat 讀取 `StartRide_ReactCommit` 及其他 `StartRide_*` 數值。未由 Agent 啟動模擬器，實機結果尚待使用者。 |

## 本機建置路徑與方法（R30 最新）

- APK：`android\app\build\outputs\apk\release\app-release.apk`（原位）、`android\app\build-apk\outputs\apk\release\app-release.apk`（relocate 備援）、`.tmp\app-release-1.0.119-arm.apk`（備份）、桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.119-10119-arm-release.apk`。
- 編譯：`.tmp\build-apk-1.0.119.cmd` → `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`，4 個 `PLAY_UPLOAD_*`；不跑 `expo prebuild`；log `.tmp\build-1.0.119.log`，要求 `GRADLE_EXIT=0`。
- 驗證：`node scripts\verify-apk-abi.cjs .tmp\app-release-1.0.119-arm.apk --require-abi=arm64-v8a`、`aapt2 dump badging`、`apksigner verify --print-certs`；交付 `node scripts\copy-apk-to-worksheet.cjs 1.0.119 10119` → `COPY OK`。

## DONE（本輪：R29 按下「開始騎乘」卡頓 — 隔離排查法＋非同步優化；已建置交付 1.0.118／10118）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | 「按下開始騎乘時會嚴重卡頓…請使用隔離排查法與非同步優化，找出真正阻塞 UI 執行緒的步驟」＋「輸出建置的路徑與方法，加到 `.clinerules` 與 `memory-bank/` 全部文件」 |
| 根因 ① 重複全頁重繪 | R28 的 `InteractionManager` 延遲區塊內**又呼叫一次** `setMapRideActive(true)`／`selectLocationCameraMode("heading-up")`／`setTouchGuardEnabled(false)` → 延遲段再觸發一次全頁重繪 |
| 根因 ② 鏡頭命令互搶 | 立即段的鏡頭對準與 expo-location 首次定位回傳的 `animateCamera` 在**同一幀**下達 → 兩個動畫互相 `cancel`（抖動＋主執行緒尖峰） |
| 根因 ③ 不可量測 | 完全沒有節點計時 → 無法判斷哪一步 > 100ms |
| 修正 ① | 立即段只保留最輕量 State 更新（`dispatch({type:"START"})`、`setMapRideActive(true)`、設定 `locationCameraModeRef.current`、觸控鎖、排程鏡頭延遲）；背景狀態／背景定位（TaskManager＋WakeLock）／位置與天氣預取／快照準備維持延遲執行，並移除延遲區塊內的重複呼叫 |
| 修正 ② | 新增 `RIDE_START_CAMERA_DELAY_MS = 500` 與 `scheduleRideStartCameraRecenter()`（`rideStartCameraTimerRef`）；`selectLocationCameraMode(nextMode, { deferRecenter: true })` 讓按下開始時**只切模式、不下鏡頭命令**，鏡頭 500ms 後才 `recenterForLocationMode("heading-up")`；計時器於排程函式／`finalizeStopRide()`／卸載 Cleanup 共 **3 處** `clearTimeout(rideStartCameraTimerRef.current)` 清除 |
| 修正 ③ | 8 組 `console.time/timeEnd` 效能探針：`StartRide_Permission`、`StartRide_Immediate`、`StartRide_Deferred_Total`、`_Sync`、`_Location`、`_Weather`、`_BackgroundState`、`_BackgroundTracking`（每輪騎乘各輸出一次，實機可於 logcat 直接看出哪段 > 100ms） |
| 測試守衛 | `tests/ride-runtime-performance.test.ts`（22 tests，含「延遲化＋鏡頭 500ms＋8 探針標籤＋無重複呼叫」3 個 R29 守衛）；`tests/map-heading-stability-ui.test.ts`（5 tests）第 3 個測試改為斷言 **R29 新契約**：`selectLocationCameraMode("heading-up", { deferRecenter: true });`、`if (!options?.deferRecenter) recenterForLocationMode(nextMode);`、`locationCameraModeRef.current = nextMode;`、`setLocationCameraMode(nextMode);`（原本斷言的立即段 `locationCameraModeRef.current = "heading-up";`／`setLocationCameraMode("heading-up");` 在 R29 重構後已不存在 → 一度誤報 1 failed，已修正） |
| 目標測試 | `npx vitest run tests/map-heading-stability-ui.test.ts tests/ride-runtime-performance.test.ts tests/map-camera-throttle.test.ts` → **Test Files 3 passed (3)／Tests 32 passed (32)**（守衛修正後重跑：log `.tmp/r29-targeted-final2.log`） |
| 型別檢查 | `npx tsc --noEmit` → **僅既有 4 個殘留錯誤**（`Database.ts` 缺 `expo-sqlite`；`RideScreen.tsx` 缺 `react-native-maps`／`react-native-uuid`、`useSystemBrightnessAsync` 已更名），無新增（log `.tmp/tsc-1.0.118.log`） |
| ESLint | 改動檔（`app/(tabs)/map.tsx`、`app.config.ts`、`tests/ride-runtime-performance.test.ts`、`tests/map-heading-stability-ui.test.ts`、`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts`）→ `ESLINT_EXIT=0`（0 error；log `.tmp/r29-lint-final2.log`） |
| 全專案測試 | `npx vitest run --pool=forks --maxWorkers=1 --minWorkers=1` → **Test Files 4 failed／146 passed (150)；Tests 4 failed／624 passed (628)**；4 個失敗檔＝既有基線（`readability-contrast-ui`／`app-health-guardrails`／`activity-replay-and-local-markers`／`settings-reset-ui`）→ **0 回歸**（log `.tmp/vitest-1.0.118-full4.log`；守衛修正前那一輪是 5 failed，第 5 檔＝`map-heading-stability-ui` 的舊字面誤報，已修掉） |
| 建置（web） | `npx expo export --platform web` → `Web Bundled 20827ms node_modules\expo-router\entry.js (1751 modules)`／`Exported: dist`（log `.tmp/web-export-1.0.118.log`） |
| 版本同步 | `app.config.ts`（`version`／`versionCode`／`runtimeVersion`）＋ `android/app/build.gradle`（`versionCode`／`versionName`）＋ `tests/expo-go-runtime-compat.test.ts` ＋ `tests/android-device-compatibility-plugin.test.ts` → **1.0.118／10118**（本專案**不跑** `expo prebuild`） |
| 建置（Android release） | 同一支 `.tmp/build-apk-1.0.118-relocated.cmd`（4 個 `PLAY_UPLOAD_*` 簽章環境變數＋`-I ..\.tmp\relocate-app-build.gradle` 導出到 `android/app/build-apk`，避開桌面同步程序鎖檔）共跑 4 輪：r1 `.tmp/build-1.0.118.log` → **`BUILD SUCCESSFUL in 19m 22s`**、**`GRADLE_EXIT=0`**、`704 actionable tasks: 676 executed, 28 up-to-date`；r2 `.tmp/build-1.0.118-r2.log`（5m）；r3 `.tmp/build-1.0.118-r3.log`（1m 42s；`:app:createBundleReleaseJsAndAssets` 與 `:app:packageRelease` 皆**實際執行** → 目前交付的這顆 APK 即此輪產物）；r4 `.tmp/build-1.0.118-r4.log`（1m 23s；三關鍵任務全部 `UP-TO-DATE`） |
| 原始碼↔產物一致性證明 | ① r4 定案複核：`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE` ⇒ 交付 APK ＝現行原始碼產物（`.tmp/build-1.0.118-r4.log`）② bundle 標記：`deferRecenter`、`StartRide_Deferred_BackgroundTracking` 皆 `FOUND`（`.tmp/r29-delivery-check.out`）③ `.tmp/r29-source-freshness.cjs` → `NEWER_THAN_APK=0`（無任何版控原始碼比 APK 新） |
| APK 推廣 | `PROMOTE OK`（relocated → Gradle 預設輸出目錄 ＋ `.tmp/app-release-1.0.118-arm.apk`）：四處（含桌面 `工作表`）**bytes 54,240,772**、**sha256 前 16 碼 `b9f7d1aada53c4c5`**、mtime `2026-10-03T16:08:39Z` 全 MATCH（輸出 `.tmp/apk-verify-1.0.118-final.out`） |
| APK ABI 驗證 | `node scripts/verify-apk-abi.cjs .tmp/app-release-1.0.118-arm.apk --require-abi=arm64-v8a` → **通過**（arm64-v8a 26 個原生庫、armeabi-v7a 26 個；51.73 MB） |
| APK badging | `aapt2 dump badging` → `versionCode 10118`／`versionName 1.0.118`／`minSdkVersion 24`／`targetSdkVersion 36`／`native-code 'arm64-v8a' 'armeabi-v7a'`、無 `CAMERA` 權限 |
| APK 簽章 | `apksigner verify --print-certs` → V2 `CN=BikeAssistant`、SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`（與 1.0.107～1.0.117 完全相同，可**直接覆蓋安裝**） |
| 桌面交付（§6.5） | `node scripts/copy-apk-to-worksheet.cjs 1.0.118 10118` → 先刪除舊版 `bike_assistant-1.0.117-10117-arm-release.apk`，複製為 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.118-10118-arm-release.apk`，來源／目的地 bytes＝54,240,772、sha256 前 16 碼＝`b9f7d1aada53c4c5` → **`COPY OK`** |
| 交付物清單 | ①Gradle 產出 `android\app\build-apk\outputs\apk\release\app-release.apk` ②原位 `android\app\build\outputs\apk\release\app-release.apk` ③`.tmp\app-release-1.0.118-arm.apk` ④桌面 `工作表\bike_assistant-1.0.118-10118-arm-release.apk`（四份 sha256 相同）；建置腳本 `.tmp\build-apk-1.0.118-relocated.cmd`／`-r4-relocated.cmd`、驗證腳本 `.tmp\apk-verify-1.0.118.cmd`、一致性工具 `.tmp\r29-delivery-check.cjs`、`.tmp\r29-source-freshness.cjs` |
| 待使用者實機驗收 | 安裝 1.0.118 → 按「開始騎乘」：①按鈕立即回應（無明顯凍結）②鏡頭不與地圖定位互搶（不再抖動）③logcat 可見 `StartRide_*` 各節點耗時 ④背景定位／騎乘記錄照常 ⑤結束騎乘正常（計時器不殘留） |
| 合規 | 全程未啟動模擬器／Emulator（§6.1）；未以 PowerShell 寫檔，新增／修改一律 `editor`、命令走 `cmd /c` 或 `.tmp\*.cmd`（§6.2）；新增檔案皆在專案內（`cline_docs/`、`memory-bank/`、`tests/`、`.tmp/`）（§6.4）；APK 已依 §6.5 複製到桌面 `工作表`（唯一寫入例外） |



| 項目 | 證據 |
| --- | --- |
| 使用者需求 | 按下「開始騎乘」按鈕時發生嚴重卡頓（UI 執行緒被阻塞），要求使用隔離排查法與非同步優化 |
| 根因分析 | `startRideInternal` 在按下按鈕時同步執行大量初始化工作（autoLap、supply 追蹤器、動畫、R16 位置/天氣預取、背景定位啟動等），阻塞主執行緒 |
| 解決方案 | 使用 `InteractionManager.runAfterInteractions` 將不需要立即反映在 UI 上的繁重初始化工作延遲執行 |
| 立即執行（同步） | 權限檢查、`dispatch({ type: "START" })`、`setMapRideActive(true)`、`selectLocationCameraMode("heading-up")`、`setTouchGuardEnabled(false)` |
| 延遲執行（非同步） | autoLap 初始化、supply 追蹤器重置、動畫重置、R16 位置/天氣預取、背景狀態初始化、背景定位啟動、天氣計時器 |
| 驗證 | `ride-runtime-performance` 測試全部通過（19/19），特別是「按下 Start 立即進入騎乘中，位置與天氣預取不再阻塞畫面切換」 |
| TypeScript | 僅既有 4 錯誤（`Database.ts`、`RideScreen.tsx`），無新增錯誤 |
| ESLint | `map.tsx` 無新增錯誤 |
| Build | `npm run build` → `Exported: dist` 成功 |

## DONE（本輪：R26 門檻納入騎乘強度 — 回顧式，只在輪邊界生效）

| 項目 | 證據 |
| --- | --- |
| 使用者需求 | 每輪的 kcal／mL 門檻也要納入**騎乘強度**（上坡／下坡、速度）；並明確要求：**門檻一旦算完就不可變動，按下「已補給／已補水」後下一輪才重新計算** |
| 設計選擇 | 使用者拍板 **B 回顧式**：以「剛結束那一輪」的時間加權平均坡度／速度／強度係數推導下一輪門檻（不是用鎖定瞬間的瞬間值，避免在下坡滑行時按下確認卻把門檻算成低負荷） |
| 新增純模組 | `lib/supply-round-effort.ts`：`RoundEffortAccumulator`（`movingSec`／`gradeSecProduct`／`speedSecProduct`／`intensitySecProduct`／`climbSec`／`descentSec`）、`accumulateRoundEffort`（非移動樣本原樣回傳、O(1)）、`resolveRoundEffortSummary`（樣本 < `MIN_ROUND_EFFORT_SEC` 180 秒回 `null`）、`resolveRoundEffortLoads`（→ `effortLoad` 爬坡＋高速風阻＝坡度 0.62／速度 0.38、`reliefLoad` 下坡滑行）、`normalizeRoundEffortAccumulator`（壞資料／舊格式安全退化） |
| 門檻公式（能量） | `lib/smart-supply-plan.ts`：`260 − intensityLoad×48 − environmentLoad×28 − durationEnergyLoad×180 − effortLoad×34 + reliefLoad×24`，仍夾在既有科學區間 160–280 kcal |
| 門檻公式（水分） | 同一檔：`smartWaterRecommendationMl`（＝`waterTriggerMl`）在既有 `effortLoad × 運動係數` 上再加 `+ effortLoad×0.12 − reliefLoad×0.08`（與「補水量＝汗率 × 小口間隔」既有模型同向：負荷越高單次量越大），仍夾在 100–250 mL |
| 零回歸保證 | 新欄位 `SupplyPlanInput.roundEffort?` 為可選；未提供或 `null` 時兩個負荷皆 0 → 門檻與加入本功能前**逐位元相同**（`tests/smart-supply-plan.test.ts` 以 `roundEffort: null` 明確驗證） |
| 可解釋性 | 有樣本時 `plan.reason` 追加「上一輪強度回顧（平均坡度 X%、平均速度 Y km/h、樣本 Z 秒）已納入本輪門檻」；沒有樣本時不得出現該字樣 |
| 前景接線（累加） | `app/(tabs)/map.tsx`：新增 `roundEffortRef`；GPS 回呼在**通過移動判定**的樣本才 `accumulateRoundEffort`（`movingStatisticsIntervalSec`／已平滑坡度／`statisticsSpeedKmh`／`power÷FTP`），O(1)、**不觸發 setState、不寫背景** → 騎乘中門檻完全不動 |
| 前景接線（輪邊界） | 新增 `buildNextRoundSupplyPlan(roundEffort)`（以 `lastSupplyPlanInputRef` 的最近一次 GPS 計畫輸入 ＋ 本輪平均 `intensityFactor`／`gradePct`／`roundEffort` 重建）；`handleConfirmCalorieSupply`／`handleConfirmWaterSupply` 都先用 `resolveRoundEffortSummary(roundEffortRef.current)` 取摘要→重算下一輪門檻→**才**把累加器歸零開新視窗；`refreshSmartWaterRound(..., roundEffort)` 沿用同一份摘要 |
| 生命週期 | 累加器歸零點：確認補給／確認補水（輪邊界）、騎乘開始（`syncSupplyLossRound(null)` 前）、儲存騎乘後（`lastSupplyPlanInputRef` 一併清空） |
| 背景累加與還原 | `lib/background-location.ts`：新增 `smartRoundEffortAccumulator`；每個可信樣本累加（背景**只累加、不改門檻**）；`setBackgroundSupplyReminderEnabled`／`updateBackgroundSmartSupplyChannels`／`acknowledgeBackgroundSupplyReminder` 三處與流失量同步歸零；`updateBackgroundSmartSupplyRound` 可同步此欄位；回到前景且前景沒有本輪時以 `normalizeRoundEffortAccumulator(bgState.smartRoundEffortAccumulator)` 還原，避免行程被回收後誤判「樣本不足」 |
| 競態保護 | `lib/background-supply-state-guard.ts`：`smartRoundEffortAccumulator` 納入 `preserveLatestSupplyReminderMutation` 合併清單，否則舊背景批次會把已歸零的樣本視窗蓋回來 |
| 新增測試 | `tests/supply-round-effort.test.ts`（5 tests）：非移動樣本不列入且不換物件、時間加權平均（1.5%／21 km/h／0.65 IF）、樣本 179 秒→`null`、壞資料正規化與上下坡時數箝制、負荷換算（爬坡 0.62／下坡減免 1／平地 0） |
| 測試更新 | `tests/smart-supply-plan.test.ts`（+1 tests：上坡→能量門檻更低＋水分單次量更大、下坡滑行→能量門檻更高＋水分單次量更小、三者皆在科學區間內、`roundEffort: null` 零回歸）、`tests/background-supply-state-guard.test.ts`（+1 tests：確認後最新快照的累加器勝出）、`tests/supply-loss-readout.test.ts`（+1 tests：地圖頁只在輪邊界重算、騎乘中不得改動本輪門檻、必須出現 `EMPTY_ROUND_EFFORT` 歸零） |
| 型別檢查 | `npx tsc --noEmit` → 只有既有 4 錯誤（`Database.ts` ×1、`RideScreen.tsx` ×3），本輪新增檔案 0 錯誤 |
| Lint | 改動檔 `npx eslint lib/supply-round-effort.ts lib/smart-supply-plan.ts lib/background-location.ts lib/background-supply-state-guard.ts "app/(tabs)/map.tsx" tests/*` → **0 error／4 warning**，4 個 warning 全為既有（`background-location.ts` array-type ×2、`smart-supply-plan.ts` 未使用常數／變數 ×2） |
| 全專案測試 | `npx vitest run --pool=forks --maxWorkers=1 --minWorkers=1` → **Test Files 4 failed／146 passed (150)、Tests 4 failed／621 passed (625)**；4 個失敗檔＝既有基線（`readability-contrast-ui`／`app-health-guardrails`／`activity-replay-and-local-markers`／`settings-reset-ui`）→ **0 回歸**（本輪 +1 檔、+8 tests 全綠） |
| 目標測試 | `tests/supply-round-effort`（5）、`tests/smart-supply-plan`（14）、`tests/background-supply-state-guard`（4）、`tests/supply-loss-readout`（10）、`tests/background-supply-recovery`（7）、`tests/supply-loss-dashboard-ui`（13）、`tests/supply-modal-suppression`（4）、`tests/supply-reminder-due-gate`（8）→ 全綠（40 tests in 5 files 的針對性批次亦全綠） |
| 設計取捨 | 不用連續重算（會違反「門檻不可變動」）；不在每 GPS 樣本寫背景或 setState（避免每 3 秒 I/O 與重繪）；樣本不足 180 秒時**刻意不修正**門檻（寧可保守，也不要用兩個樣本決定一輪門檻） |
| 已知邊界 | ①背景只累加不重算，最終門檻一律由前景在輪邊界鎖定（與 R25 相同）②`refreshSmartWaterRound` 的第二次重鎖沿用同一份摘要，但天氣仍是「重鎖當下」的即時值（維持 R25 契約）③實機行為（彈窗、斜坡感受）待使用者以 APK 驗收 |
| 建置交付 | **1.0.117／10117**（`app.config.ts` 三處：`version`／`versionCode`／`runtimeVersion`，`android/app/build.gradle` 兩處；本專案不跑 prebuild）；建置腳本 `.tmp/build-apk-1.0.117-relocated.cmd`（沿用 1.0.112～1.0.116 的 relocate init script，把 `:app` 的 buildDir 導到 `build-apk/`，避開 Google Drive 同步程序鎖檔）→ `BUILD SUCCESSFUL in 6m 12s`、`GRADLE_EXIT=0`、`704 actionable tasks` |
| APK 驗證 | `PROMOTE OK`（relocated → Gradle 預設輸出目錄 ＋ `.tmp/app-release-1.0.117-arm.apk`，三處 bytes 54,236,108、sha256 前 16 碼 `40bfd7d4cab58ba3` 全 MATCH）；`verify-apk-abi` 通過（arm64-v8a 26 個原生庫／armeabi-v7a 26 個）；`aapt2 badging` → `versionCode 10117／versionName 1.0.117／minSdk 24／targetSdk 36／native-code arm64-v8a,armeabi-v7a`；`apksigner` V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`（與 1.0.107～1.0.116 完全相同，可直接覆蓋安裝） |
| 桌面交付（§6.5） | `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.117-10117-arm-release.apk`（複製前已刪除舊版 `bike_assistant-1.0.116-10116-arm-release.apk`）→ 逐項比對「來源／目的地 bytes＝54,236,108、sha256 前 16 碼＝`40bfd7d4cab58ba3`」→ **`COPY OK`** |
| 待使用者 | 實機驗收（清單第 1–8 項；R26 重點為 6–8：連續爬坡 ≥5 分鐘後按「已補水」→ 下一輪水分門檻應變**大**、接著長下坡滑行後再按 → 應變**小**；上坡途中不按確認時儀表分母（本輪門檻）**完全不動**；騎乘 3 分鐘內按確認不因樣本不足暴衝） |
| 合規 | 全程未啟動模擬器、未以 PowerShell 寫檔（新增／修改一律 `editor`，命令走 `cmd /c` 或唯讀 `Select-String`）；新增檔案皆在專案內（`lib/`、`tests/`、`cline_docs/`、`.tmp/`）；本輪 APK 已依 §6.5 複製到桌面 `工作表`（§6.4 的唯一寫入例外） |

## DONE（本輪：R25 智慧補給全面改為「本輪流失量門檻制」）

| 項目 | 證據 |
| --- | --- |
| 需求 | 使用者：補給提醒不要再用倒數時間，改成**實際累計流失量達到門檻**才提醒；門檻每輪以當下天氣＋個人檔案重算並鎖定 |
| 新增模組 | `lib/supply-loss-round.ts`：`createSupplyLossRound`（騎乘開始前即以最新計畫鎖定門檻）、`restartSupplyLossRound`（確認／通道開啟只重鎖該類別，不覆蓋另一類別）、`seedSupplyLossRoundFromBackground`（行程被回收時沿用背景鎖定的門檻與起算點，**不重設已累計流失量**）、`supplyLossRoundTarget`、`supplyLossRoundExpectedSec` |
| 新增葉節點 | `components/supply-loss-text.tsx`：只顯示流失量（`lossText`／`lossHintText`／`pendingText`／`calculatingText`）、`React.memo`、**零計時器**（`setInterval` 0 筆）、無任何倒數字樣 |
| 重寫 1（背景判定） | `lib/background-supply-recovery.ts`：`isSmartSupplyLossReached({ backgroundLossSinceRefill, foregroundLossSinceRefill, targetAmount })`（前景優先、缺門檻／NaN 一律不觸發）、`resolveSmartSupplyLossRestore`（回到前景沿用背景已達門檻的狀態，不需新 GPS 點） |
| 重寫 2（通知） | `lib/supply-notification-reschedule.ts`：只保留「達門檻即時通知」；移除所有到期點排程／重排（`feedback-service.ts` 亦移除 `scheduleSmartSupplyDueNotification`，保留 `clearSmartSupplyDueNotification`） |
| 背景狀態 | `lib/background-location.ts`：`smartCalorieTargetKcal`／`smartWaterTargetMl`／`smartCalorieLossKcal`／`smartWaterLossMl`／`smartCalorieRoundStartedElapsedSec`／`smartWaterRoundStartedElapsedSec`；每筆**可信 GPS 樣本**才累加流失量，達門檻即通知；確認／通道更新一律把該類別歸零並清空門檻（下一輪重鎖）；`supplyCountdownPausedAtMs`／`TotalMs` 僅保留欄位註解以相容舊本機資料、程式不再讀寫 |
| 競態保護 | `lib/background-supply-state-guard.ts`：合併清單由舊 countdown 欄位改為**本輪門檻／起算點／累計流失量**——否則較早開始的背景批次會把「已歸零的累計值與重鎖門檻」蓋回去，導致一回到前景就立刻判定已達標 |
| 前景（map.tsx） | 刪除每秒倒數 state、暫停補償緩衝與所有 countdown API；GPS 取樣累加流失量，1 秒 `checkDue` 以本輪門檻 O(1) 比對；確認後 `dispatch({ type: "CONSUME_CALORIES" })`／`CONSUME_WATER` 歸零 ＋ `restartSupplyLossRound(...)` 重鎖；還原路徑 `seedSupplyLossRoundFromBackground`／`resolveSmartSupplyLossRestore`／`updateBackgroundSmartSupplyRound`／`setBackgroundSupplyReminderPending` |
| 刪除 | `lib/smart-supply-countdown.ts`、`components/supply-countdown-text.tsx`、`tests/smart-supply-countdown.test.ts`、`tests/smart-supply-countdown-ui.test.ts` |
| 測試更新 | `tests/supply-loss-readout.test.ts`（改匯入 `lib/supply-loss-round`、葉節點契約改驗 `components/supply-loss-text.tsx`、新增「不得出現 countdown」斷言）、`tests/supply-loss-dashboard-ui.test.ts`、`tests/supply-modal-suppression.test.ts`（normalizer 不再吞 `(`／`{` 後空白）、`tests/ride-focus-experience.test.ts`（斷言改 `consumeBackgroundSmartSupplyPauseSec`／`smartCalorieCountdownPausedTotalMs` 不得再出現）、`tests/background-supply-state-guard.test.ts`（改驗門檻／起算點／歸零）、`tests/ride-control-data-alignment.test.ts`、`tests/jest/core-recording-navigation-supply.test.ts`（倒數測試改寫為門檻測試，解掉 eslint `import/no-unresolved`） |
| 殘留清理 | 只剩 `lib/smart-supply-plan.ts` 的 `applyPausedRecoveryToNextSupplyPlan`（歷史 no-op，供舊測試相容）；`app/**`／`lib/**` 已無 `smart-supply-countdown`／`SmartSupplyCountdown`／`CountdownDueAtMs`／`consumePausedRecoveryForNextRound`／`consumeBackgroundSmartSupplyPauseSec` 任何引用 |
| 型別檢查 | `npx tsc --noEmit` → 只有既有 4 錯誤（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint | `npx eslint lib components tests app` → **1 error／53 warning**；唯一 error 為既有 `lib/power-saving/smart-power-saving-system.ts:149`（`react-hooks/rules-of-hooks`），與本輪無關；本輪新增的 3 個警告（`map.tsx` 未使用 `isSmartSupplyLossReached`、`background-location.ts` 未使用 `activeCalorieThreshold`／`activeWaterThreshold`）已全部清除 |
| 全專案測試 | `npx vitest run --pool=forks --maxWorkers=1 --minWorkers=1` → **Test Files 4 failed／145 passed (149)、Tests 4 failed／613 passed (617)**；4 個失敗檔＝既有基線（`readability-contrast-ui`／`app-health-guardrails`／`activity-replay-and-local-markers`／`settings-reset-ui`）→ **0 回歸** |
| 目標測試 | `tests/supply-loss-readout`（9）、`tests/supply-loss-dashboard-ui`（13）、`tests/supply-modal-suppression`（4）、`tests/ride-focus-experience`（6）、`tests/background-supply-state-guard`（3）、`tests/background-supply-recovery`（7）、`tests/supply-pause-recovery`（3）、`tests/background-auto-pause`（6）→ 全綠 |
| 合規 | 全程未啟動模擬器、未以 PowerShell 寫檔（檔案異動一律 `editor`，指令走 `cmd /c`）；新增檔案皆在專案內；本輪未產出 APK（故無 §6.5 複製） |
| 待使用者 | 指示版號後建置 APK → §6.5 複製到桌面「工作表」→ 實機驗收：①靜止時讀值不變動②未達門檻不彈窗③確認後歸零並重鎖門檻④背景／鎖屏達門檻仍通知⑤回到前景狀態正確還原 |


## DONE（本輪：R24 補給儀表改為流失量讀值＋門檻觸發）

| 項目 | 證據 |
| --- | --- |
| 需求 | 使用者：把補水／補給的**倒數 UI 換成即時水分流失與能量流失讀值**，並以**現代運動營養科學**依天氣＋個人檔案（身高／體重／年齡）**每一輪重算門檻**；初始門檻在騎乘開始前就先依天氣＋個人檔案算好，**達到門檻時觸發補給彈窗** |
| 新增模組 | `lib/supply-loss-readout.ts`（純函式、O(1)、零 I/O）：`SUPPLY_LOSS_TARGET_RANGE`（能量 160–280 kcal、水 100–250 mL）、`resolveSupplyLossThresholds`（**本輪鎖定值優先**，未鎖定時以最新計畫重算並箝制在科學區間）、`supplyLossRatio`、`supplyLossRemaining`、`isSupplyLossThresholdReached`、`projectSupplyRoundEtaSec` |
| 科學依據（模組註解） | 補水＝汗率 × 小口間隔（約 12.5 分鐘、100–250 mL／次）＝ACSM Position Stand 2007；汗率＝Moran & Pandolf 1999（沿用 `lib/hydration-calc.ts` 既有 BSA／溫度／濕度／日照／坡度／心率區間模型）；補能量＝30–60 g 碳水／小時（耐力 > 1 h；長時間高強度可近 90 g/h）＝Burke 2011／Jeukendrup 2014／ISSN 2017 → 160–280 kcal／次 |
| 門檻來源（沿用既有權威） | `createSupplyPlan`（`lib/smart-supply-plan.ts`）本就以**即時溫／濕度、天氣代碼、坡度、體重、FTP、強度、環境負荷、單包碳水**推導 `calorieTriggerKcal`／`waterTriggerMl`；本輪不再另建一套門檻，而是把它**鎖進本輪倒數物件**，達成「初始門檻先算好、每輪重算」 |
| 修改 1（計數模組） | `lib/smart-supply-countdown.ts`：`SmartSupplyCountdown` 新增選用欄位 `calorieTargetKcal`／`waterTargetMl`；`createSmartSupplyCountdown` 與 `restartSmartSupplyCountdown` 於建立／重啟當下以 `resolveSupplyLossThresholds(null, plan)` 鎖定該輪門檻（例：水 220→重啟 120、能量 260→180，且不互相覆蓋） |
| 修改 2（葉節點元件） | `components/supply-countdown-text.tsx`：新增 `lossText`／`lossHintText`／`lossHintStyle`；有 `lossText` 時直接顯示流失量（`pendingText` 仍優先），**且不再啟動每秒 tick**（流失量由騎乘狀態逐樣本驅動，比每秒重繪更省）；倒數僅在門檻尚未建立時作為後備（守衛測試所需的 `setInterval(() => setNowMs(Date.now()), 1_000)`／`React.memo(SupplyCountdownText)` 皆保留） |
| 修改 3（觸發改為門檻） | `app/(tabs)/map.tsx` GPS 回呼：`calorieDue`／`waterDue` 改為 `isSmartSupplyCountdownDue(...) \|\| isSupplyLossThresholdReached(newCalories/newSweatSince, 本輪門檻)`（兩者取先到）；每秒 `checkDue` 亦以 `stateRef.current.calories`／`sweatSinceLastRefill` 比對同一門檻（`recommendation` 不存在時門檻為 null → 不觸發，避免亂彈窗） |
| 修改 4（儀表讀值） | 智慧模式兩列標籤改 `dashboard.energyLossLabel`／`waterLossLabel`，數值改 `lossText`＝「已消耗 X / Y kcal」「已流失 X / Y mL」＋`lossHintText`＝「距門檻約 mm:ss」（達標時不顯示）；進度條 `calPct`／`waterPct` 由「倒數剩餘比例」改為「**實際流失量 ÷ 本輪門檻**」，與讀值完全同步 |
| 修改 5（i18n） | 13 個 `lib/i18n/locales/core-ui.*.json` 各新增 5 鍵（`energyLossLabel`／`waterLossLabel`／`energyLossReadout`／`waterLossReadout`／`lossEta`，含 `{{lost}}`／`{{target}}`／`{{time}}` 佔位符）；zh-TW：「能量流失／水分流失／已消耗 X / Y kcal／已流失 X / Y mL／距門檻約 …」 |
| 新增測試 | `tests/supply-loss-readout.test.ts`（9 tests）：鎖定優先與科學區間箝制、未鎖定時以計畫重算、不同天氣→不同門檻、達標判定（含 NaN／0／null 不得觸發）、比例與剩餘量、ETA（達標 0 秒／非法輸入 null）、建立鎖定＋重啟重算且不互相覆蓋、map.tsx 接線字串、葉節點契約、13 語系鍵與佔位符齊備 |
| 既有守衛 | 全部維持通過：`smart-supply-countdown-ui`（14）、`ride-runtime-performance`（19）、`supply-modal-suppression`（4）、`ride-focus-experience`（6）、`supply-reminder-due-gate`（8）、`smart-supply-plan`（13）、`supply-progress`（6）、`smart-supply-priority-ui`（4）、`energy-hydration-persistent-modal`（2）、`smart-supply-countdown`（7） |
| 型別檢查 | `npx tsc --noEmit` → 只有既有 4 錯誤（`Database.ts` ×1、`RideScreen.tsx` ×3）；過程中修掉 1 個本輪新錯誤（`recommendation: SupplyPlan \| undefined` 不可傳入 `resolveSupplyLossThresholds`，改以 `recommendation ? ... : null` 守衛） |
| Lint（改動檔） | `npx eslint "app/(tabs)/map.tsx" lib/supply-loss-readout.ts lib/smart-supply-countdown.ts components/supply-countdown-text.tsx tests/supply-loss-readout.test.ts` → **無任何輸出（0 error／0 warning）**（`eslint .` 全專案會掃到 `.expo-export-web` 建置產物而爆量，故只針對改動檔） |
| 全專案測試 | `npx vitest run --pool=forks --maxWorkers=1 --minWorkers=1` → **Test Files 4 failed ／ 146 passed (150)、Tests 4 failed ／ 621 passed (625)**＝既有 4 失敗檔（`readability-contrast-ui`／`app-health-guardrails`／`activity-replay-and-local-markers`／`settings-reset-ui`）、**0 回歸**（本輪新增 9 tests 全綠） |
| 建置驗證 | `npx expo export --platform web` → `Exported: dist`（web bundle 3 檔：css 9.5KB、entry js 4.4MB、index js 62KB） |
| 未動（刻意保留） | 倒數時長推導（`deriveCountdowns`）、背景通知排程／還原（`updateBackgroundSmartSupplyCountdown`、`seedSmartSupplyCountdownFromBackground`）、確認後抑制窗口（`suppressSupplyUntilNextRound`）、TTS／彈窗文案與 `supply-modal.tsx` —— 本輪只把「顯示」與「觸發條件」換成流失量，避免動到已驗收的通知與抑制契約 |
| 待使用者 | ①是否建置 APK（需先決定版號，例如 1.0.117／10117；建置後依 §6.5 複製到 `工作表`）②實機驗收：讀值隨騎乘上升、達門檻彈窗、確認後歸零並重算下一輪門檻、高溫高濕門檻明顯不同 |
| 合規 | 全程未啟動模擬器、未以 PowerShell 寫檔（新增／修改一律 `editor`，命令走 `cmd /c`）；新增檔案皆在專案內（`lib/`、`components/`、`tests/`、`cline_docs/`、`.tmp/`）；本輪**未產出 APK**故無 §6.5 複製 |
| 工具備註 | 本機「命令 stdout 被其他終端污染」的情況仍在：驗證指令一律 `... > .tmp/out-*.txt 2>&1` 再以 `read_files` 讀；新增唯讀工具 `.tmp/read-range.cjs`（印行號區間）、`.tmp/tail.cjs`（印檔尾），取代失效的行號區間讀取 |

## DONE（R23 按下開始後仍卡頓 → 1.0.116 交付）

| 項目 | 證據 |
| --- | --- |
| 需求 | 使用者回報：R19–R22 已交付（相機節流、GPX 掃描視窗、WebView 增量、補給進度動畫、每秒 tick 下沉），**按下「開始」後仍持續卡頓，且越騎越卡** |
| 排除 A（非主因） | 每秒 `TICK`：`lib/ride-context.tsx:527` 的 reducer 對 `TICK` 直接 `return state`（不重繪）；`elapsed` 只在 `LOCATION_UPDATE` 累加 |
| 排除 B（非主因） | 補給倒數路徑：`syncSmartSupplyCountdown`（`map.tsx:980`）以身分比對擋掉重複 `setState`，且只在 8 欄位快照字串變更時才寫背景倒數＋排通知 → **每取樣成本 O(1)、零 I/O**；`setActiveSupplyPlan`（:3936）有 `createSupplyPlanSignature` 守衛。使用者提供的線索（「補給／補水彈窗在 AppState 回前景會重置重彈的那次修正之後才開始卡」）**在每取樣路徑上無法重現** |
| 排除 C（非主因） | GPS 回呼（`map.tsx:3212–4096`）內 **沒有任何 `await`**（原始碼掃描：3213 為 `watchPositionAsync` 本身，下一個 `await` 在 :4201）；唯一的 `void`（:3288 `setBackgroundLocationTrackingMode`）受 `shouldResumeFromIdleMonitor` 保護，非每取樣 |
| **主因（成立）** | **WebView 活躍軌跡每次取樣全量重投影**：`components/leaflet-map.tsx` 的活躍軌跡對單一 `L.polyline` 反覆 `addLatLng()`，而 Leaflet 的 `addLatLng` 會對**整條** polyline 重新投影並重建 SVG path（O(總點數)）→ 每 3 秒一次、成本隨騎乘時間成長，完全對應「只有騎乘中才會、且越騎越卡」 |
| 修正 1（WebView 分塊） | `components/leaflet-map.tsx`：新增 `TRAIL_CHUNK_SIZE = 200` 與 `makeTrailLayer`；`renderLiveTrailSegments` 改存「每段＝多個固定 200 點分塊」；`appendLiveTrailSegments` 只把新點塞進**最後一個未滿分塊**，滿了才換新分塊 → 單次追加成本上界固定（≤200 點），不再隨騎乘長度成長 |
| 修正 2（RN 可中斷渲染） | `app/(tabs)/map.tsx`：3 處**純顯示**更新改包 `startTransition`：(a) `setIsOffRoute`＋`setCurrentPos`、(b) `setLiveTrail(prev => [...prev, ...])`、(c) `setCurrentGrade(nextGrade)`；讓高頻顯示更新可被中斷，優先讓相機命令與輸入處理通過 |
| 新增測試 | `tests/leaflet-trail-append.test.ts`（8 tests：`buildTrailAppendUpdate` 的 null mirror／長度縮短／同長度改寫／空增量／單點追加／`segmentStart` 分段／跨段批次／300 點漂移檢查；vitest 無 `@` 別名 → 測試檔一律用相對路徑 `../lib/...`） |
| 更新測試 | `tests/ride-runtime-performance.test.ts` 新增 R23 段：純追加路徑、append-only 軌跡 props、分塊常數、`LEAFLET_SOURCE` 穩定、**恰好 3 處 `startTransition(`**；並強化 `coords.slice(sent, total)` 斷言 |
| 版號 | **1.0.116／10116**（`app.config.ts` 的 `version`／`versionCode`／`runtimeVersion` 與 `android/app/build.gradle` 兩處）；同步更新版本鎖定測試 `tests/expo-go-runtime-compat.test.ts`（3 條斷言）與 `tests/android-device-compatibility-plugin.test.ts`（`versionCode: 10116`） |
| 型別檢查 | `npx tsc --noEmit` → 只有既有 4 錯誤（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | `node node_modules/eslint/bin/eslint.js 'app/**/map.tsx' components/leaflet-map.tsx lib/leaflet-trail-sync.ts tests/leaflet-trail-append.test.ts tests/ride-runtime-performance.test.ts` → **無任何輸出（0 error／0 warning）**（`eslint .` 全專案有大量既有 error，故只針對改動檔） |
| 目標測試 | `npx vitest run tests/expo-go-runtime-compat tests/android-device-compatibility-plugin tests/ride-runtime-performance tests/leaflet-trail-append --reporter=basic` → **Test Files 4 passed、Tests 33 passed** |
| 全專案測試 | `npm test` → **Test Files 4 failed ／ 145 passed (149)、Tests 4 failed ／ 612 passed (616)**＝既有 4 失敗檔、0 回歸（本輪 +12 tests：新增 8＋R23 守衛 4） |
| release APK | `cmd /c .tmp\build-apk-1.0.116-relocated.cmd`（relocate init script；log `.tmp/build-1.0.116.log`）→ **BUILD SUCCESSFUL in 15m 22s**、`GRADLE_EXIT=0`、`704 actionable tasks: 57 executed, 647 up-to-date`；log 內 `Android Bundled 96880ms node_modules\expo-router\entry.js (2218 modules)`（與 1.0.115 同數：本輪未新增 `lib/` 模組） |
| 推廣產物 | 新增 `.tmp/promote-apk-1.0.116.cjs`（由 1.0.115 版複製、預設版號改 1.0.116）→ `node .tmp/promote-apk-1.0.116.cjs 1.0.116` → 原位＋`.tmp` 備份皆 `MATCH` → **PROMOTE OK** |
| APK 產物 | bytes=**54,232,844**、sha256[:16]=`77a742eecd93e78e`、mtime=2026-10-02T14:56:15Z；`aapt2 dump badging` → `versionCode='10116' versionName='1.0.116'`、`native-code: 'arm64-v8a' 'armeabi-v7a'`、targetSdk 36 |
| ABI 檢查 | `node scripts/verify-apk-abi.cjs .tmp/app-release-1.0.116-arm.apk --require-abi=arm64-v8a --quiet` → arm64-v8a／armeabi-v7a 各 26 個原生庫、必要原生庫齊全 → **通過** |
| 簽章 | `apksigner verify --print-certs` → V2 Signer `CN=BikeAssistant, OU=Mobile, O=BikeAssistant, L=Taipei, ST=Taiwan, C=TW`，SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`（與 1.0.107～1.0.115 同一把上架金鑰 → 可直接覆蓋安裝） |
| §6.5 交付複製 | `node scripts/copy-apk-to-worksheet.cjs 1.0.116 10116` → 先刪除 `工作表` 內舊版 `bike_assistant-1.0.115-10115-arm-release.apk`，再複製為 `bike_assistant-1.0.116-10116-arm-release.apk`（bytes／sha256 相同）→ **COPY OK** ✅ |
| 未解阻礙（P0 web 量測） | 無法建立修前／修後對照：`app/(tabs)/map.web.tsx` 僅 47 行佔位實作，`expo export --platform web` 不會走到 `map.tsx` 熱路徑 → **不假造數據**；本輪證據改用「原始碼層守衛測試＋Metro 模組數＋實機驗收」 |
| 殘留（若實機仍卡） | 唯一剩下的成長型成本是**崩潰恢復快照**：每次 flush 都 `JSON.stringify` 整條軌跡（O(點數)），已用 `resolveRecoverySnapshotFlushDelayMs`（3s 起、每 750 點 +3s、上限 15s）＋備份 key 每 60s 節流；再降需改成增量化寫入（語意變更、風險較高，本輪未動） |
| 合規 | 全程未啟動模擬器、未以 PowerShell 寫檔（新增／修改一律用 `editor`；命令走 `cmd /c`）；新增檔案皆在專案內；唯一專案外寫入為 §6.5 的 APK 複製 |
| 待使用者 | 安裝 1.0.116 APK → 按 Start → 導航長路線（>500 點）騎乘 10 分鐘驗收：①不再「每幾秒卡一下」且不隨騎乘時間惡化②活躍軌跡仍逐點成長③地圖跟隨／依行進方向旋轉正常④補給倒數文字與進度條正常⑤統計與活動記錄完整 |


## DONE（前一輪：R22 按下開始後仍卡頓 → 1.0.115 交付）

| 項目 | 證據 |
| --- | --- |
| 需求 | 使用者原話：**「按下開始後還是會卡頓，請查明是否是補給補水倒數的原因，請修復」** |
| 排除 A（非主因） | 補給倒數的「每秒 state」已於 1.0.110 下沉到葉節點：`components/supply-countdown-text.tsx:43-49`（`setInterval(() => setNowMs(Date.now()), 1_000)`＋`React.memo`），`map.tsx` 已無 `smartSupplyCountdownNowMs` → **不是**本輪主因 |
| 排除 B（非主因） | 每秒到期檢查 `checkDue` 只比較 `Date.now()`，未到期時 0 setState（`map.tsx:2710-2736`） |
| **主因 C（成立）** | 補給／補水**進度條**在 1.0.114 仍是「每個 GPS 取樣重啟 2 條 `Animated.timing(useNativeDriver:false)`（500 ms × 60 fps JS 動畫）」→ 每 3 秒一次主執行緒尖峰。R21 的 `setValue` 修正雖已寫入原始碼，但 **1.0.115 APK 從未建置成功**（`工作表` 無 APK、`build-apk` 無新產物），使用者實測的 1.0.114 不含此修正 |
| 殘留 D（本輪修） | `setValue` 仍每取樣推送 2 次，且 `calorieWidth`／`waterWidth` 在 render 內用 `interpolate()` 重建（每次 render 都新建 Animated node） |
| 殘留 E（本輪修） | `triggerIntervalSupplyReminder()` 同時由「每個 GPS 取樣」與「10 秒 timer」呼叫，取樣那一次純屬重複 |
| 新增純模組 | `lib/supply-progress.ts`：`SUPPLY_PROGRESS_STEPS=200`、`clampSupplyProgress`、`quantizeSupplyProgress`、`resolveSupplyProgressUpdate`（量化 0.5% 一格；未跨格回傳 `null` 代表不得推送） |
| 修正 1（畫面） | `app/(tabs)/map.tsx:4028-4047`：進度條改用 `resolveSupplyProgressUpdate`，只有跨格才 `setValue`；`setValue(0)` 的兩處同步把 `last*TargetRef` 歸零 |
| 修正 2（插值） | `app/(tabs)/map.tsx:5567-5586`：`calorieWidth`／`waterWidth` 改 `useMemo(..., [calorieAnim])`，插值節點不再每次 render 重建 |
| 修正 3（去重） | `app/(tabs)/map.tsx:4086-4087`：移除 GPS 回呼內的 `triggerIntervalSupplyReminder()`；間隔提醒唯一由 `setInterval(triggerIntervalSupplyReminder, 10_000)`（`map.tsx:2975`）驅動（語意等價，最差延遲 ≤10 秒） |
| 新增測試 | `tests/supply-progress.test.ts`（6 tests：夾範圍／NaN／量化格線／未跨格不推送／重設後可再推送／600 次取樣推送 ≤200 次） |
| 更新測試 | `tests/ride-runtime-performance.test.ts`：R21 段改寫為 R21／R22 斷言（量化推送、`useMemo`、GPS 回呼不得再呼叫間隔提醒） |
| 版號 | 維持 **1.0.115／10115**（該版從未被建置交付，無版號衝突）；`app.config.ts` 與 `android/app/build.gradle` 皆已對齊 |
| 型別檢查 | `npx tsc --noEmit` → 只有既有 4 錯誤（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | `.tmp/r22-verify.cmd` → `app/(tabs)/map.tsx`、`lib/supply-progress.ts`、2 個測試檔、`app.config.ts` → **ESLINT_EXIT=0**（無輸出） |
| 目標測試 | `npx vitest run tests/supply-progress tests/ride-runtime-performance` → **VITEST_TARGET_EXIT=0**（2 files / 21 tests 全通過） |
| 全專案測試 | `npm test` → **Test Files 4 failed ／ 144 passed (148)、Tests 4 failed ／ 600 passed (604)**＝既有 4 失敗檔、0 回歸（本輪 +6 tests） |
| 建置（web） | `npx expo export --platform web` → `Web Bundled 10287ms node_modules/expo-router/entry.js (1748 modules)`／`Exported: dist`（`WEB_EXPORT_EXIT=0`） |
| release APK | `cmd /c .tmp\launch-build-115.cmd`（detached，log 於 `.tmp/build-1.0.115.log`）→ **BUILD SUCCESSFUL in 10m 50s**、`GRADLE_EXIT=0`、`704 actionable tasks: 75 executed, 629 up-to-date`；log 內 `Android Bundled 26149ms node_modules\expo-router\entry.js (2218 modules)`（R20 為 2217 → **+1 module 即本輪新增的 `lib/supply-progress.ts`**，證明修正確實在 APK 內） |
| 推廣產物 | `node .tmp/promote-apk-1.0.115.cjs 1.0.115` → 原位＋`.tmp` 備份皆 `MATCH` → **PROMOTE OK** |
| APK 產物 | bytes=**54,230,364**、sha256[:16]=`6600b6788a62fed1`、mtime=2026-10-02T09:13:43Z；`versionCode='10115' versionName='1.0.115'`；minSdk 24／targetSdk 36；`native-code: 'arm64-v8a' 'armeabi-v7a'`；**無 CAMERA 權限**；16 項 `uses-feature-not-required`；V2 簽章 `CN=BikeAssistant` SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`（與 1.0.107～1.0.114 同一把上架金鑰 → 可直接覆蓋安裝） |
| ABI 檢查 | `node scripts/verify-apk-abi.cjs .tmp/app-release-1.0.115-arm.apk --require-abi=arm64-v8a --quiet` → arm64-v8a／armeabi-v7a 各 26 個原生庫、必要原生庫齊全 → **通過** |
| §6.5 交付複製 | `node scripts/copy-apk-to-worksheet.cjs 1.0.115 10115` → 目的地 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.115-10115-arm-release.apk`（bytes／sha256 與來源相同，該資料夾內無舊版 APK 需清理）→ **COPY OK** ✅ |
| 合規 | 全程未啟動模擬器、未以 PowerShell 寫檔（新增／修改檔一律用 editor，命令走 `cmd /c` 與 `.tmp/*.cmd`）；新增檔案皆在專案內；唯一專案外寫入為 §6.5 的 APK 複製 |
| 待使用者 | 安裝 1.0.115 APK → 按 Start → 導航長路線騎乘 10 分鐘驗收：①不再每幾秒卡一下②補給／補水進度條仍會成長（每 0.5% 跳一格）③倒數文字每秒正常遞減④已通過路徑／地圖跟隨／統計正常 |
| 若仍卡（下一輪候選） | 剩下唯一未處理的是架構層：8,450 行的 `map.tsx` 每個 GPS 取樣仍整體重繪一次（需把高頻讀數下沉到葉節點）；建議下一輪同時加入可開啟的效能 HUD 量測 JS／WebView 影格 |

## DONE（前一輪：R20 按下開始後仍持續卡頓 → 1.0.114 交付）

| 項目 | 證據 |
| --- | --- |
| 需求 | 使用者回報：安裝 R19（1.0.113）後**按下開始仍然很不穩定、很卡頓** → R19 假設不足，本輪重新讀碼定位 |
| 排除的假設 | `leaflet-rotate` 旋轉成本：`.tmp/leaflet-rotate-0.2.7.src.js` 的 `setBearing`（:868）只寫 `_rotatePane` 一個 CSS transform；rotate 事件唯一成本 `Renderer._update`（:656）只重算 bounds、不重新投影向量 → **旋轉便宜，非主因** |
| 主因 1（WebView） | 導航時 `map.tsx` 的 `passedPolyline` memo 依賴 `nearestIdx`（每筆取樣都變）→ `components/leaflet-map.tsx` 每次 `JSON.stringify` **整段已通過路徑**送 `setPassedPolyline` → WebView `passedLayer.setLatLngs()` 對數千點重新投影＋重建 SVG path（O(N)，每 3 秒一次主執行緒長停頓） |
| 主因 2（RN/JS） | **每個 GPS 取樣做兩次整條 GPX 的 haversine 掃描**：`resolveNavigationCog`（COG 導航）與 `updateRouteProgress`（路線進度）各自呼叫 `findNearestRoutePoint` 全路線線性掃描（`lib/cog-navigation.ts:110`）→ 數千點 × 2／每 3 秒，成本隨路線長度線性成長 |
| 次因（圖磚） | leaflet-rotate 把 `rotate` 綁到 `GridLayer._onMoveEnd`；Leaflet 在 3D 瀏覽器預設 `updateWhenIdle:false` → 每次 move／rotate（200ms 節流）都重算整張圖磚網格 |
| 修正 1（增量） | `components/leaflet-map.tsx`：新增 `passedSyncRef`；已通過路徑改送 `appendPassedPolyline`（WebView 以 `passedLayer.addLatLng()` 逐點追加）；長度縮短／清空時整段重送；`clearNavigationGraphics` 與 WebView `ready` 時重設基準 |
| 修正 2（視窗化） | `lib/cog-navigation.ts`：`findNearestRoutePoint` 新增 `hintIndex`（視窗 ±40 點）；視窗最佳點落在邊界或距離 >150m 時**自動退回完整掃描**（結果與舊行為等價）；`resolveNavigationCog` 轉傳 `hintIndex` |
| 修正 3（接線） | `app/(tabs)/map.tsx`：新增 `nearestRouteIndexRef`（只在 ref 滾動、不觸發重繪），兩個每取樣掃描點都帶入提示，並在路線／導航重設處歸零 |
| 修正 4（圖磚） | `leaflet-map.tsx` 底圖改 `updateWhenIdle: true`、`updateInterval: 300`、`keepBuffer: 4` |
| 修正 5（bridge） | `setBearing` 的 `setHeadingUpMode` 只在模式改變時送出（`headingUpSyncRef`）→ 每次旋轉少一則無用訊息（HTML 端 `headingUpMode` 本來只寫不讀） |
| 更新測試 | `ride-runtime-performance`（+3）、`cog-navigation`（+4，含沿線滾動提示與完整掃描等價性）；版本守衛 `expo-go-runtime-compat`／`android-device-compatibility-plugin` 同步 |
| 版號 | `1.0.114 / 10114`（`app.config.ts` 四處、`android/app/build.gradle` 兩處） |
| 型別檢查 | `npx tsc --noEmit` → 只有既有 4 錯誤（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | `.tmp/lint-r20.cmd`（eslint 5 檔）→ **無任何輸出**（0 error／0 warning） |
| 全專案測試 | `npm test` → **Test Files 4 failed / 143 passed (147)、Tests 4 failed / 594 passed (598)**＝既有 4 失敗檔、0 回歸（本輪 +7 tests） |
| release APK | `.tmp/build-apk-1.0.114-relocated.cmd` → **BUILD SUCCESSFUL in 11m 30s**（`GRADLE_EXIT=0`；log 內 `Android Bundled 33036ms ... 2217 modules` 證明含 R20 JS）；產物先落 `android/app/build-apk/...` |
| 推廣產物 | `node .tmp/promote-apk-1.0.114.cjs 1.0.114` → 原位＋`.tmp` 備份皆 MATCH → **PROMOTE OK** |
| APK 產物 | bytes=54,229,516、sha256[:16]=`69a6cab9783e74c2`、mtime=2026-10-02T05:29:12Z；`versionCode='10114' versionName='1.0.114'`；ABI arm64-v8a＋armeabi-v7a（各 26 原生庫、`verify-apk-abi` 通過）；minSdk 24／targetSdk 36；無 CAMERA 權限、16 項 `uses-feature-not-required`；V2 簽章 `CN=BikeAssistant` SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`（同上架金鑰 → 可直接覆蓋安裝） |
| §6.5 交付複製 | `node scripts/copy-apk-to-worksheet.cjs 1.0.114 10114` → `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.114-10114-arm-release.apk`（bytes／sha256 相同）→ **COPY OK** ✅ |
| 合規 | 全程未啟動模擬器、未以 PowerShell 寫檔（新增／修改檔一律用 editor，命令走 `cmd /c` 與 `.tmp/*.cmd`）；新增檔案皆在專案內；唯一專案外寫入為 §6.5 的 APK 複製 |
| 待使用者 | 安裝 1.0.114 APK → 按 Start → 導航長路線（>500 點）騎乘 10 分鐘驗收：①不再每幾秒卡一下②已通過路徑（深紅線）正常成長③地圖仍跟隨並依行進方向旋轉④軌跡／距離／移動時間正常累計⑤停止後活動記錄完整 |
| 若仍卡（下一輪） | 唯一未處理的架構層項目：8,450 行的 `map.tsx` 每個取樣仍整體重繪一次（需把高頻讀數下沉到葉節點／`React.memo` 子樹）；建議同時加入可開啟的效能 HUD 以量測 JS／WebView 影格 |

## DONE（前一輪：R19 按下開始後卡頓／不穩定修正 → 1.0.113 交付）

| 項目 | 證據 |
| --- | --- |
| 需求 | 使用者原話：**「APP按下開始前跟按下開始後整個順暢度明顯不一致，按下開始後APP很不穩定，很卡頓，請修正」** |
| 根因（唯讀讀碼） | (1) `leaflet-map.tsx` `setCurrentPos` 每次取樣 remove + 重建精度圈／定位標記並自行 `setView` 跟隨；(2) `map.tsx` 同一次取樣又呼叫 `animateCamera` → **兩個鏡頭動畫互相 cancel（抖動主因）**；(3) 預設 `heading-up` 讓 `map.setBearing()`（leaflet-rotate）每次取樣旋轉整張地圖；(4) 每個取樣重啟 2 個 `useNativeDriver:false` 進度條動畫；(5) 崩潰恢復快照每 3 秒序列化「整段」軌跡（成本隨騎乘長度線性成長）。 |
| 修正 1（純模組） | 新增 `lib/map-camera-throttle.ts`：`shouldCommandCameraMove`（間隔 1.2s＋位移 10m）、`shouldCommandBearingChange`（大轉向 ≥8° 立即、否則 1.2s＋1°）、`resolveBearingDeltaDeg`（最短角距）＋`tests/map-camera-throttle.test.ts`（5 tests） |
| 修正 2（畫面接線） | `map.tsx`：跟隨鏡頭與 COG 旋轉都改由節流器決定；`handleMapRotateEnd` 以「回報角度 ≈ 剛套用角度（≤2°）」過濾程式旋轉殘影，避免騎乘中反覆「停跟隨後又跳回」 |
| 修正 3（動畫守衛） | `map.tsx`：`calPct`／`waterPct` 變化 < 0.01 不重啟 `Animated.timing`；3 處 `setValue(0)` 同步重設目標 ref |
| 修正 4（自適應節流） | `lib/ride-recovery/ride-session-recovery.ts` 新增 `resolveRecoverySnapshotFlushDelayMs`（3s 起，每 750 點 +3s，上限 15s）；`map.tsx` 改用它 |
| 修正 5（WebView） | `leaflet-map.tsx`：標記／精度圈改 `setLatLng` 就地更新；移除 WebView 自行跟隨（`msg.follow`／`followUserRef`）；`animateCamera` 改吃 RN 傳入 duration 並加 `noMoveStart` |
| 更新測試 | `ride-runtime-performance`（+3）、`ride-focus-experience`（改斷言節流器）、`persistence-batching`（改斷言自適應節流）、`ride-session-recovery-statistics`（+2）、新增 `map-camera-throttle`（5） |
| 版號 | `1.0.113 / 10113`（`app.config.ts` 三處、`android/app/build.gradle` 兩處、`expo-go-runtime-compat`＋`android-device-compatibility-plugin` 守衛同步） |
| 型別檢查 | `npx tsc --noEmit` → 只有既有 4 錯誤（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint（改動檔） | `npx eslint app/(tabs)/map.tsx components/leaflet-map.tsx lib/map-camera-throttle.ts lib/ride-recovery/ride-session-recovery.ts tests/...` → EXIT 0（無輸出） |
| 全專案測試 | `npx vitest run --pool=forks --maxWorkers=1 --minWorkers=1` → **Test Files 4 failed / 143 passed (147)、Tests 4 failed / 587 passed (591)**＝既有 4 失敗檔、0 回歸（本輪 +1 檔 +10 tests） |
| 建置（web） | `npx expo export --platform web` → `Exported: dist`（1747 modules） |
| release APK | `.tmp/build-apk-1.0.113-relocated.cmd` → **BUILD SUCCESSFUL in 9m 21s**（`GRADLE_EXIT=0`；log 內 `Android Bundled 40184ms ... 2217 modules` 證明含 R19 JS）；產物先落 `android/app/build-apk/...` |
| ⚠️ 踩雷：驗到舊版 | `.tmp/apk-verify-1.0.113.cmd` 第一次抓到的是**原位 1.0.112 舊檔**（`copy-apk.cjs` 原位優先）→ 新增 `.tmp/promote-apk-1.0.113.cjs` 把 relocated 產物推廣到原位＋`.tmp` 備份（`PROMOTE OK`）後才重驗 |
| APK 產物 | bytes=54,227,332、sha256[:16]=`c3ae424294b97427`；`versionCode='10113' versionName='1.0.113'`；ABI arm64-v8a＋armeabi-v7a（各 26 原生庫、`verify-apk-abi` 通過）；minSdk 24／targetSdk 36；無 CAMERA 權限、16 項 `uses-feature-not-required`；V2 簽章 `CN=BikeAssistant` SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`（同上架金鑰 → 可直接覆蓋安裝） |
| §6.5 交付複製 | `node scripts/copy-apk-to-worksheet.cjs 1.0.113 10113` → `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.113-10113-arm-release.apk`（bytes／sha256 相同）→ **COPY OK** ✅ |
| 合規 | 全程未啟動模擬器、未以 PowerShell 寫檔；新增檔案皆在專案內（`.tmp`／`lib`／`tests`）；唯一專案外寫入為 §6.5 的 APK 複製 |
| 待使用者 | 安裝 1.0.113 APK → 按 Start → 騎乘 10 分鐘驗收：①不再「順一下卡一下」②地圖仍會跟隨並依行進方向旋轉③軌跡／距離／移動時間正常累計④補給倒數與提醒正常⑤停止後活動記錄完整 |

## DONE（2026-10-02：APK 產物複製到桌面「工作表」→ `.clinerules` §6.5）

| 項目 | 證據 |
| --- | --- |
| 需求 | 使用者原話：**「以後建置出來的『APK 產物』，幫我複製一份到 `C:\Users\YEE\Desktop\工作表`，幫我加入這條規則加到 `.clinerules`」** |
| 規範 | `.clinerules` 新增 **§6.5 APK Delivery Copy to Desktop `工作表`**：觸發時機（每次 release 建置後立即複製）、目標資料夾（`%USERPROFILE%\Desktop\工作表`，可用 `APK_WORKSHEET_DIR`／`--destination-dir=` 覆寫）、命名規則 `bike_assistant-<versionName>-<versionCode>-<abi>-release.apk`（不得覆蓋前一版）、唯一核准執行方式（`node scripts/copy-apk-to-worksheet.cjs`／`pnpm copy:apk-worksheet`）、複製後必須比對 bytes／sha256 且輸出 `COPY OK`、同步風險與交付報告必列欄位 |
| 消除規範衝突 | §6.4 新增「**唯一例外（寫入）**」、§6.1 交付清單加註「依 §6.5 複製一份到桌面 `工作表`」、附錄 A 新增「APK 交付複製」列、附錄 B 第 2 條加註唯一例外、附錄 C 新增第 5 項完成定義 |
| 工具（新增） | `scripts/copy-apk-to-worksheet.cjs`：`node:fs/promises` + 串流 sha256；來源預設 `android/app/build/outputs/apk/release/app-release.apk`，缺檔才退回 `android/app/build-apk/...` 並印提醒；版號可省略（讀 `output-metadata.json`）；支援 `--source=`／`--abi=`／`--destination-dir=`／`APK_WORKSHEET_DIR`。`package.json` 新增 `copy:apk-worksheet` |
| 實作缺陷（已修） | 分段寫檔時 `readVersionFromMetadata` 的收尾（`return null; }`）被下一段的 `old_text` 連帶刪除 → 以 `read_files` 回讀發現、立即補回；`node --check` 對「函式被誤判為巢狀宣告」不會報錯，故改以人工回讀為準 |
| 守衛／行為測試 | 新增 `tests/apk-worksheet-delivery.test.ts`（6 tests：§6.5 存在、§6.4／附錄 A／B／C 同步揭露、腳本禁用 `child_process` 與同步寫檔、來源候選「原位優先」、`package.json` script、沙盒實跑 `COPY OK` 且 bytes／sha256 一致）→ **1 file / 6 tests passed** ✅ |
| 實際交付複製 | `node scripts/copy-apk-to-worksheet.cjs` → 來源 `android\app\build\outputs\apk\release\app-release.apk`（bytes=54,224,196、sha256[:16]=`9a34320544fe450e`）→ 目的地 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.112-10112-arm-release.apk`（bytes／sha256 相同）→ **COPY OK** ✅ |
| 附帶修復：原位 APK 又消失 | 09:0x 檢查發現 `android\app\build\outputs\apk\release\` 只剩 `output-metadata.json` 與 `baselineProfiles`（目錄 mtime 08:43，`app-release.apk` 不見；`工作表` 內另有一份 07:18 的同尺寸檔）→ 先跑 `.tmp/restore-apk-to-default-dir.cjs 1.0.112`（`OK — 建立／讀取／刪除檔案皆成功`、`RESTORE OK`、`restored bytes=54,224,196 sha256[:16]=9a34320544fe450e`）再重跑複製 |
| 型別檢查 | `npx tsc --noEmit` → 只有既有 4 錯誤（`Database.ts` ×1、`RideScreen.tsx` ×3） |
| Lint | `npx eslint scripts/copy-apk-to-worksheet.cjs tests/apk-worksheet-delivery.test.ts` → 無任何輸出（EXIT 0） |
| 全專案測試 | `npx vitest run --pool=forks --maxWorkers=1 --minWorkers=1` → **Test Files 4 failed / 142 passed (146)、Tests 4 failed / 577 passed (581)**；失敗集合＝既有 4 檔（原 145 檔 / 575 tests → 本輪 +1 檔 +6 tests、0 回歸） |
| 合規 | 全程未啟動模擬器、未以 PowerShell 寫檔（複製改走 Node 腳本，符合 §6.2／§6.5） |

## DONE（本輪：R18 背景持續繪製軌跡與紀錄 → 1.0.112 交付）

| 項目 | 證據 |
| --- | --- |
| 需求 | 使用者原話：**「按下開始後，在背景執行中幫我持續繪製移動軌跡與紀錄」** |
| 先排除設定問題 | `aapt2 dump xmltree` 檢查 1.0.111 APK：`expo.modules.location.services.LocationTaskService` 存在且 `foregroundServiceType=0x8`（location）、`TaskBroadcastReceiver` 存在；`app.config.ts` `isAndroidBackgroundLocationEnabled`／`isAndroidForegroundServiceEnabled` 皆 true |
| 缺口 A：尾端遺失 | 背景任務每 5 秒才 flush `@bike_bg_track_points`（`BG_TRACK_FLUSH_INTERVAL_MS`），且回前景後任務因 `executionInfo?.appState === "active"` 直接 return；原前景只讀一次 → 最後一批未寫入的點永久遺失 |
| 缺口 B：背景移動被丟棄 | `TICK` 為 no-op（移動時間只由 `LOCATION_UPDATE` 的可信 GPS 時間差積分）；缺樣本看門狗原本無前景判斷 → 背景期間可能 `dispatch PAUSE`，而合併點在 `status === "paused"` 只進 `route`、**不累計距離與移動時間** |
| 缺口 C：恢復快照不一致 | 前景合併路徑原本沒有 `addTrackPoint(recoverySessionRef.current, …)`，可能以缺背景段的快照覆蓋背景任務寫入的完整會話 |
| 修正（純邏輯） | 新增 `lib/background-trail-continuity.ts`：`resolveBackgroundTrailMerge`（`ts` 去重→`filterTrackPointBatch`→`accepted`＋`lastSyncedTs`）、`hasMovingBackgroundActivity`（批次內 `intervalSec > 0`＝背景確實有移動）、`shouldRunMissingSampleWatchdog`（僅前景生效）、`BACKGROUND_TRAIL_CATCH_UP_DELAYS_MS = [1_500, 6_000, 12_000]` |
| 修正（畫面接線） | `map.tsx` 新增 `drainBackgroundTrackPoints()`：合併品質檢核 → 前景為 **automatic** 暫停且背景有移動時先 `RESUME` → 併入 `liveTrail`＋逐點 `LOCATION_UPDATE` → 同步 `addTrackPoint`＋`queueRecoverySnapshot`；回到前景再以 1.5／6／12 秒補抓（`scheduleBackgroundTrailCatchUp`），結束騎乘與卸載 `clearBackgroundTrailCatchUp()` |
| 修正（看門狗） | 看門狗改呼叫 `shouldRunMissingSampleWatchdog({ isAppForeground: isAppForegroundRef.current, … })`：App 不在前景時不以前景樣本自動暫停（背景暫停判定交給 `advanceBackgroundAutoPause`） |
| 實作陷阱（已解） | `clearBackgroundTrailCatchUp` 與其 timer ref 必須宣告在 `finalizeStopRide` **之前**：deps 陣列在 render 期即被求值，否則 TDZ `ReferenceError`（eslint 也提示 `react-hooks/exhaustive-deps`） |
| 守衛測試 | 新增 `tests/background-trail-continuity.test.ts`（11 tests：純函式 6＋原始碼守衛 5）；同步契約變更：`tests/idle-auto-pause.test.ts`、`tests/ride-focus-experience.test.ts`（改斷言 `shouldRunMissingSampleWatchdog`）、`tests/persistence-batching.test.ts`（改斷言 `resolveBackgroundTrailMerge`＋新模組內 `filterTrackPointBatch(candidates`） |
| 版號 | `app.config.ts` → 1.0.112／10112／`runtimeVersion`；`android/app/build.gradle` → versionCode 10112／versionName "1.0.112"（不跑 prebuild，兩處手動同步）；`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` 同步 |
| 型別檢查 | `node node_modules/typescript/bin/tsc --noEmit` → 只有既有 4 錯誤（`Database.ts`、`RideScreen.tsx`） |
| Lint | `eslint --format json`（9 改動檔）→ **files=9 errors=0 warnings=0** |
| 單元／守衛測試 | targeted 5 檔（`background-trail-continuity`、`idle-auto-pause`、`ride-focus-experience`、`persistence-batching`、`moving-time-gps-integrity`）→ **5 files / 32 tests passed** |
| 全專案測試 | JSON 報告統計 → **failedFiles=4 totalFiles=145 passed=571 failed=4**；失敗集合＝既有 4 檔（0 回歸；本輪 +1 檔 +11 測試） |
| 建置（web） | `expo export --platform web` → `Web Bundled 18223ms (1746 modules)`／`Exported: dist` |
| **release APK 建置（首次失敗）** | `:app:packageRelease` → `Failed to clean up output files for task ':app:packageRelease'`；重跑同一 task 3 次仍失敗 → 真因＝**桌面 Google Drive（`GoogleDriveFS.exe`）持有 `android\app\build\outputs\apk\release\.tmp.driveupload`（空目錄）** |
| **release APK 建置（解法）** | `.tmp/relocate-app-build.gradle`（init script）把 `:app` 的 `buildDir` 改為 `app/build-apk`（未被同步程序持有）→ `.tmp/build-apk-1.0.112-relocated.cmd` → **BUILD SUCCESSFUL in 10m 31s** |
| APK 產物 | **`android\app\build\outputs\apk\release\app-release.apk`**（Gradle 預設輸出目錄；54,224,196 bytes／51.71 MB、sha256 前 16 碼 `9a34320544fe450e`）；另存備份 **`.tmp\app-release-1.0.112-arm.apk`**（`copy OK`，hash 相同） |
| 產物路徑還原（2026-10-02 08:16–08:27） | 使用者解除桌面 Google Drive 同步後，預設輸出目錄已恢復可寫（`.tmp/restore-apk-to-default-dir.cjs` 探測：建立／讀取／刪除檔案皆成功、目錄內已無 `.tmp.driveupload`）→ 完整還原 1.0.112 release 產物集至 **`android\app\build\outputs\apk\release\`**：`app-release.apk`（54,224,196 bytes、sha256 `9a34320544fe450e`，與 `.tmp` 備份一致 → `RESTORE OK`）、`output-metadata.json`（728 bytes）、`baselineProfiles/0|1/app-release.dm`。對**原位檔案**重驗：`node scripts/verify-apk-abi.cjs … --require-abi=arm64-v8a` → arm64-v8a／armeabi-v7a 各 26 個原生庫、必要庫齊全 → **通過** ✅；`.tmp/apk-verify-default-dir.cmd` → `versionCode='10112' versionName='1.0.112'`、minSdk 24／targetSdk 36、`native-code: 'arm64-v8a' 'armeabi-v7a'`、無 CAMERA 權限；`apksigner` V2 `CN=BikeAssistant…` SHA-256 `51766319df…52aa6`（同 1.0.107／1.0.110／1.0.111 上架金鑰）。後續建置回到預設路徑，一般請用 `.tmp/build-apk-1.0.112.cmd`（不含 `-I`）；`.tmp/relocate-app-build.gradle` 僅作同步程序再鎖檔時的備援 |
| ABI 檢查 | `node scripts/verify-apk-abi.cjs .tmp/app-release-1.0.112-arm.apk --require-abi=arm64-v8a` → arm64-v8a／armeabi-v7a 各 26 個原生庫、必要原生庫齊全 → **通過** ✅ |
| 版本／相容性 | `aapt2 dump badging` → `versionCode='10112' versionName='1.0.112'`、minSdk 24、targetSdk 36、`native-code: 'arm64-v8a' 'armeabi-v7a'`、**無 CAMERA 權限**、16 項硬體 `uses-feature-not-required` |
| 簽章 | `apksigner verify --print-certs` → V2 `CN=BikeAssistant…`、SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`（與 1.0.107／1.0.110／1.0.111 同一把金鑰 → 可直接覆蓋安裝） |
| 產物內容證明 | 新增 `.tmp/apk-bundle-check.cjs` 解開 APK 內 `assets/index.android.bundle`（Hermes bytecode 字串以 UTF-16LE 儲存）→ `FOUND(utf16le) [MapScreen] 背景軌跡補抓失敗`（R18 專屬）、`FOUND(utf16le) 背景騎乘未啟用`（對照）、`MISSING 這段不可能存在`（負向控制） |
| 待使用者 | 依 §6.1 安裝 `.tmp\app-release-1.0.112-arm.apk` 實機驗收（見 `plan.md` 步驟 12） |

## DONE（R16＋R17 → 1.0.111 交付）

| 項目 | 證據 |
| --- | --- |
| R16 落地（兩階段） | `app/(tabs)/map.tsx`：`startRideInternal()` 先發出 `const initialKnownLocationPromise = Location.getLastKnownPositionAsync({ maxAge: 2 * 60 * 1000, requiredAccuracy: 100 })`（**不 await**）→ 同步完成重設與 `dispatch({ type: "START", hydrationThresholdMl })`＋`setMapRideActive(true)` → 之後才 `await initialKnownLocationPromise` 與 `resolveInitialWeather()` 補首輪計畫 |
| R16 失效保護 | 新增 `const rideStartSequenceRef = useRef(0);`；兩個等待點後各 `if (rideStartSequenceRef.current !== rideStartSequence) return;`；`finalizeStopRide()` 於 `dispatch({ type: "STOP" })` 後 `rideStartSequenceRef.current += 1` |
| R16 首輪倒數保護 | 首輪計畫／倒數整段包在 `if (!smartSupplyCountdownRef.current) { … }`；`syncSmartSupplyCountdown(null)` 留在同步階段清上一趟倒數 |
| 守衛測試 | `tests/ride-runtime-performance.test.ts` 新增「按下 Start 立即進入騎乘中，位置與天氣預取不再阻塞畫面切換」（`indexOf` 證明 `dispatch({ type: "START" })` 早於 `await initialKnownLocationPromise`、失效檢查恰 2 處、首輪倒數保護存在） |
| 版號提升 | `app.config.ts` → 1.0.111／10111／`runtimeVersion: isProductionEasBuild ? "1.0.111" : undefined`；`android/app/build.gradle` → versionCode 10111／versionName "1.0.111"（**本專案不跑 prebuild，兩處需手動同步**）；`tests/expo-go-runtime-compat.test.ts`、`tests/android-device-compatibility-plugin.test.ts` 同步為 1.0.111／10111 |
| 型別檢查 | `node node_modules/typescript/bin/tsc --noEmit` → 只有既有 4 錯誤（`Database.ts`、`RideScreen.tsx`） |
| Lint（改動檔） | `eslint --format json`（9 檔）→ `eslint files=9 errors=0 warnings=0` |
| 單元／守衛測試 | targeted 7 檔（`ride-runtime-performance`、`smart-supply-countdown-ui`、`ride-focus-experience`、`ride-start-location-readiness`、`expo-go-runtime-compat`、`android-device-compatibility-plugin`、`supply-reminder-due-gate`）→ **Test Files 7 passed (7) / Tests 46 passed (46)** |
| 全專案測試 | JSON 報告統計 → **failedFiles=4、totalFiles=144、passed=560、failed=4**；失敗集合＝既有 4 檔（`readability-contrast-ui`、`app-health-guardrails`、`activity-replay-and-local-markers`、`settings-reset-ui`）→ 0 回歸（本輪 +1 測試） |
| 建置（web） | `expo export --platform web` → `Web Bundled 18169ms node_modules/expo-router/entry.js (1745 modules)`／`Exported: dist` |
| **release APK 建置** | `gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`（4 個簽章環境變數）→ 首次在 `:app:packageRelease` 失敗：`Failed to clean up output files for task ':app:packageRelease'`（實測 `rmdir` 該目錄得到「檔案正由另一個程序使用」→ 桌面同步程序持有句柄）；重跑 `:app:packageRelease` 成功；再跑完整 `assembleRelease` → **BUILD SUCCESSFUL in 1m 45s**（`packageRelease`／`assembleRelease` UP-TO-DATE） |
| APK 產物 | `android/app/build/outputs/apk/release/app-release.apk`（54,221,224 bytes／51.71 MB、sha256 前 16 碼 `5ee9e926aaeb34de`）；備份 `.tmp/app-release-1.0.111-arm.apk`（`copy OK`，hash 相同） |
| 產物時序（證明含 R16／R17） | `app/(tabs)/map.tsx` mtime 21:27:10 → `android/app/build/generated/assets/react/release/index.android.bundle` 21:34:58（5,319,332 bytes）→ `app-release.apk` 21:45:05 |
| ABI 檢查 | `node scripts/verify-apk-abi.cjs .tmp/app-release-1.0.111-arm.apk --require-abi=arm64-v8a` → arm64-v8a／armeabi-v7a 各 26 個原生庫、`libreactnative.so` 齊全 → **結果：通過** ✅ |
| 版本／相容性 | `aapt2 dump badging` → `versionCode='10111' versionName='1.0.111'`、minSdk 24、targetSdk 36、`native-code: 'arm64-v8a' 'armeabi-v7a'`、**無 `android.permission.CAMERA`**、16 項硬體皆 `uses-feature-not-required`（R14 相容性修正仍在最終產物中） |
| 簽章 | `apksigner verify --print-certs` → V2 Signer `CN=BikeAssistant, OU=Mobile, O=BikeAssistant, L=Taipei, ST=Taiwan, C=TW`，SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`（與 1.0.107／1.0.110 同一把上架金鑰 → **可直接覆蓋安裝**） |
| 待使用者 | 依 §6.1 安裝 1.0.111 APK 實機驗收六項（見 `plan.md` R16 步驟 8 與 R17 步驟 9） |


## DONE（本輪：R17 持續性卡頓＝補給／補水倒數每秒全頁重繪）

| 項目 | 證據 |
| --- | --- |
| 根因 | `app/(tabs)/map.tsx` L2037-2045 以 `setSmartSupplyCountdownNowMs(Date.now())` 每秒 setState；碼表 TICK 已每秒重繪一次，補給倒數等於讓 8000 行地圖頁（含 Leaflet WebView）**每秒重繪兩次** → 騎乘期間持續性卡頓 |
| 修正 1 | 新增 `components/supply-countdown-text.tsx`（比照 `live-clock-text.tsx`：`useState(() => Date.now())` + `setInterval(() => setNowMs(Date.now()), 1_000)` + `React.memo`），倒數文字的每秒計時下沉到葉節點 |
| 修正 2 | `map.tsx` 移除 `smartSupplyCountdownNowMs` state 與 ticker；兩處 `.progressValue` 改用 `<SupplyCountdownText countdown kind active pendingText calculatingText formatCountdown style />`（`formatCountdown` 為 `useCallback`，props 身分穩定，`React.memo` 才生效） |
| 修正 3 | 到期提醒 effect 改為 `checkDue()` + `setInterval(checkDue, 1_000)`，直接 `isSmartSupplyCountdownDue(countdown, kind, Date.now())`；保留 sent／pending ref 防重複彈窗與「GPS 靜止仍可到期」語意 |
| 修正 4 | `syncSmartSupplyCountdown` 只在 `previousCountdown !== nextCountdown` 時 `setSmartSupplyCountdown`，消除 GPS 每個樣本（每 3 秒）一次被 React bailout 的多餘 setState；背景同步與通知排程不變 |
| 修正 5（既有失敗檔） | `tests/android-device-compatibility-plugin.test.ts` 由 `versionCode: 10109` 改為 `10110`（對齊 `app.config.ts` 1.0.110／10110 與 `expo-go-runtime-compat.test.ts`） |
| 更新測試 | `smart-supply-countdown-ui`（改斷言葉節點 + `not.toContain("smartSupplyCountdownNowMs")`）、`ride-focus-experience`（同上）、`ride-runtime-performance`（新增第 8 項守衛）、`android-device-compatibility-plugin` |
| 型別檢查 | `npx tsc --noEmit` → 4 個既有錯誤（`Database.ts`、`RideScreen.tsx`），與基準相同 |
| Lint（改動檔） | `npx eslint app/(tabs)/map.tsx components/supply-countdown-text.tsx tests/...` → **0 problems** |
| 單元／守衛測試 | `npx vitest run tests/ride-runtime-performance tests/smart-supply-countdown-ui tests/ride-focus-experience tests/supply-reminder-due-gate` → **4 files / 36 tests passed** |
| 全專案測試 | `Test Files 4 failed ／ 140 passed (144)`、`Tests 4 failed ／ 559 passed (563)`；失敗集合＝既有 4 檔（0 回歸，+1 新測試通過） |
| 建置（web） | `npx expo export --platform web` → `Web Bundled 20356ms node_modules/expo-router/entry.js (1745 modules)`／`Exported: dist` |
| 待辦 | 依 §6.1 產出 release APK 並交使用者實機驗收（見 `plan.md` R17 步驟 9） |

## DONE（歷史：R11 背景騎乘誤報、R12 補給提醒提前彈窗）

| 項目 | 證據 |
| --- | --- |
| R11 背景權限不再致命 | `lib/background-location.ts`：移除 `if (backgroundPermission.status !== "granted") return ...`，改回報 `backgroundPermissionGranted`；僅「啟動失敗且缺權限」時才回 `background-permission-denied` |
| R11 啟動退避重試 | `startLocationUpdatesWithRetry`（0／400／1200ms），每次失敗先檢查任務是否已被其他路徑啟動 |
| R11 自我修復 | `ensureBackgroundLocationTracking()`；呼叫點：AppState 回前景、GPS 精度切換、低電量升降級、騎乘中 90 秒看門狗 |
| R11 診斷碼 | `BACKGROUND_TRACKING_FAILURE_CODES` = BG-1..BG-4，顯示於失敗提示（release 可回報真因） |
| R11 誤報消除 | 成功啟動時完全不顯示「背景騎乘未啟用」 |
| R12 到期單一真相 | `lib/background-supply-recovery.ts` 新增 `resolveSmartSupplyDueAtMs`／`isSmartSupplyReminderDue`／`resolveSmartSupplyReminderRestore`（live dueAtMs → 背景 dueAtMs → 舊欄位） |
| R12 回前景不提前彈窗 | `map.tsx` 以前景 `smartSupplyCountdownRef` 為權威；未到期時清除背景殘留 pending（`setBackgroundSupplyReminderPending(kind,false)`） |
| R12 間隔提醒同調 | 背景時間型間隔改用 `state.movingTimeSec`（`acknowledgeBackgroundSupplyInterval`、`setBackgroundSupplyReminderEnabled`、`updateBackgroundSmartSupplyChannels`）；回前景僅恢復「前景 tracker 也判定到期」的間隔，否則 `clearBackgroundSupplyIntervalPending` |
| 新增測試 | `tests/supply-reminder-due-gate.test.ts`（8 tests）、`tests/background-tracking-self-heal.test.ts`（4 tests） |
| 更新測試 | `background-tracking-start-diagnostics`（+3 tests）、`smart-supply-countdown-ui`（改 2 行斷言） |
| 型別檢查 | `npx tsc --noEmit` → 4 個既有錯誤（與基準相同） |
| 全專案測試 | `Test Files 4 failed | 134 passed (138)`；失敗集合與基準完全相同 |
| Lint（改動檔） | 0 errors；map.tsx 與兩個新測試檔 0 警告（另有 4 個既有警告在 background-location.ts） |
| 版本提升 | `app.config.ts` → 1.0.107／10107（含 runtimeVersion） |
| 乾淨 prebuild | `expo prebuild --platform android --clean --no-install` EXIT=0 |
| 本機簽署 | `node scripts/android-release-signing.cjs` EXIT=0（prebuild 後重跑；keystore／local.properties 已還原） |
| **release APK** | **BUILD SUCCESSFUL in 13m 46s**（704 tasks） |
| APK 產物 | `android/app/build/outputs/apk/release/app-release.apk`（54,211,068 bytes；備份 `.tmp/app-release-1.0.107-arm.apk`） |
| 簽章驗證 | apksigner verify EXIT=0；V2 Signer CN=BikeAssistant；SHA-256 51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6 |
| 版本驗證 | aapt2 badging → versionCode=10107 versionName=1.0.107；native-code arm64-v8a + armeabi-v7a |
| 實機安裝 | `adb install -r` → 127.0.0.1:16384／127.0.0.1:7555／emulator-5554 皆 Success |

## DONE（規範與治理，2026-09-30）

| 項目 | 證據 |
| --- | --- |
| 新增 `.clinerules`（本 repo 原本不存在） | `bike_assistant\.clinerules`：§1 規劃優先與記憶庫、§2 精準局部修改、§3 TS／Node 規範、§4 Expo／RN 規範、§5 驗證流程、§6 本機裝置與 Shell 硬性限制 |
| §6.1 禁模擬器 | 明文禁止 `emulator -avd`／`adb -s emulator-5554`／`expo run:android|ios`／`react-native run-*`／`expo start` 按 `a`／`i`／`xcrun simctl`；交付方式改為「產出 APK，由使用者自行安裝實機驗收」 |
| §6.2 禁 PowerShell | 明文禁止 `Set-Content`／`Out-File`／`>`／`Copy-Item`／`Remove-Item` 等；檔案一律用 `editor` 工具、讀取用 `read_files`；指令以 `cmd /c "..."` 包裝 |
| §6.3 優先順序 | §6 ＞ §1.3 ＞ §5 ＞ 附錄；非得用 PowerShell／模擬器時必須先停下詢問使用者 |
| 舊流程衝突已標註 | 本檔 IN_PROGRESS 原本的「x86_64 變體 APK 供模擬器驗證」與 §6.1 衝突，改列為 TODO（見下） |
| §6.4 專案資料夾邊界（新增） | 明文規定唯一專案根目錄為 `C:\Users\YEE\Desktop\bike_assistant`，**嚴禁在專案外新增檔案**（桌面／`C:\`／`%TEMP%`／其他副本），新增檔案一律置於 `cline_docs/`、`scripts/`、`.tmp/`、`tests/`；附錄 B 與完成定義第 0 項同步補上 |
| 四資料夾整併（盤點＋回收） | 唯讀比對：`bike_assistant_src` 與核心同 commit `cc543e6`、**0 個核心缺少的檔案**（純重複品）；`BIKE_restored`（819 檔／428 MB、無子目錄）與 `BIKE`（820 檔、49 個 110-byte 損毀檔）為損毀平鋪快照。證據檔已回收至 `.tmp/legacy-snapshots/`（BIKE_restored 479 檔／374.43 MB；BIKE 478 檔／322.21 MB；另補救 `BIKE\cline_docs` 4 檔），robocopy 回報「失敗 0」 |
| 四資料夾整併（刪除） | `bike_assistant_src` **已刪除**（EXIT=0）；`BIKE_restored` **已刪除**（EXIT=0）；`BIKE` **內容已全部刪除**（`dir /s /a` = 0 檔／0 位元組），空目錄因被 VS Code 工作區（同時是 CWD）鎖定而無法移除 → 待使用者切換工作區後刪除（詳見 `plan.md` 瓶頸分析） |

## IN_PROGRESS

- ~~x86_64 變體 APK 供模擬器實際啟動驗證~~ → **作廢**（§6.1 禁本機模擬器）。實機驗收改為「建置 arm64-v8a release APK → 使用者自行安裝至手機」（見本檔「R15 修正完成」段）；交付前先跑 `pnpm verify:apk-abi <apk> --require-abi=arm64-v8a`。

## TODO（後續建議）

1. arm64 真機完整騎乘驗證：鎖定螢幕 10 分鐘後軌跡連續、無「背景騎乘未啟用」誤報。
2. arm64 真機驗證 R12：倒數進行中切換 App → 返回不得彈窗；倒數真正到期後返回必須彈窗。
3. 既有 4 個測試失敗與 4 個 tsc 錯誤屬既有技術債，未在本輪範圍。
4. CI `google-play-aab.yml` 的 `pnpm install --frozen-lockfile` 與未入版控的 pnpm-lock.yaml 衝突（未處理）。

## 驗證輸出檔案（本輪）

| 檔案 | 內容 |
| --- | --- |
| .tmp/baseline-r11r12-vitest.txt | 改動前基準：4 failed / 132 passed (136) |
| .tmp/baseline-r11r12-tsc.txt | 改動前 tsc 4 錯誤 |
| .tmp/r11r12-full3.txt | 改動後全量測試：4 failed / 134 passed (138) |
| .tmp/r11r12-tsc2.txt | 改動後 tsc：4 錯誤 |
| .tmp/prebuild-r11r12.txt | 乾淨 prebuild 輸出 |
| .tmp/gradle-r11r12.txt | assembleRelease（arm）BUILD SUCCESSFUL |
| .tmp/apk-verify-r11r12.txt | apksigner 與 aapt2 badging 輸出 |
| .tmp/gradle-r11r12-x86.txt | assembleRelease（x86_64 模擬器變體） |


---

## R14 修正完成（2026-10-01）

使用者本輪四項需求已完成並通過靜態／編譯／建置驗證；**實機安裝驗收待使用者以 APK 進行**（§6.1）。

| # | 需求 | 修正 | 驗證 |
| --- | --- | --- | --- |
| R14-1 | Android 16 安裝顯示「與手機不相容」 | 新增 `plugins/with-android-device-compatibility.cjs`：`CAMERA` 權限以 `tools:node="remove"` 移除（expo-image-picker 連結進來）、16 項非必要硬體標 `required="false"`、清除 app 層級 `maxSdkVersion`；`app.config.ts` 加入 `blockedPermissions` CAMERA；版本 1.0.108/10108 → **1.0.109/10109** | `aapt2 dump badging`：**無 CAMERA 權限**、全部 `uses-feature-not-required`、`native-code 'arm64-v8a' 'armeabi-v7a'`、minSdk 24／targetSdk 36；`zipalign -c -P 16` PASS；`llvm-readelf` LOAD align = 0x4000；`apksigner verify` PASS（v2） |
| R14-2 | GPX 匯入路徑不完全 | `lib/gpx-parser.ts` 新增 `mergeGpxSegments`，`parseGpx` 改為完整合併所有 `<trkseg>`（合併後 <2 點才退回 `selectPrimaryGpxSegment`） | `tests/gpx-parser.test.ts` 新增 3 案例；`vitest run gpx` = 5 檔 28 測試全通過 |
| R14-3 | LINE／飛騎分享 GPX 無法直接匯入 | 分享 filter 放行 `*/*`；`GpxShareActivity` 於原生端以 `ContentResolver` 複製到 `cacheDir/gpx-inbox/` 後以 `file://` 轉派（失敗才退回 content://）；VIEW filter 增加 `*/*` + `.gpx`；JS `stageContentUri` 加 legacy `copyAsync` 後備 | `tests/gpx-share-intent-plugin.test.ts`（7 案例）＋原生檔以 `scripts/sync-gpx-share-activity.cjs` 同步；實機驗收待使用者 |
| R14-4 | 補給彈窗確認後又彈／未確認卻重開新一輪 | 新增 `suppressSupplyUntilNextRound`：確認後以**本輪新到期時間**抑制同類別彈窗（含間隔提醒），取代原本歸零；新增 `seedSmartSupplyCountdownFromBackground`，行程重建時沿用背景本輪 `dueAtMs`（不重開新一輪） | `tests/smart-supply-countdown.test.ts`＋`tests/supply-modal-suppression.test.ts`；`vitest run supply` = 19 檔 97 測試全通過 |

### 驗證輸出摘要（實際執行，非口頭宣稱）
- `npx tsc --noEmit`：**4 errors（既有：`Database.ts`、`RideScreen.tsx`）** → 無新增。
- `npx vitest run --pool=forks --maxWorkers=1 --minWorkers=1`：**4 failed | 138 passed (142 檔)、542 passed (546 測試)** → 與既有基準完全相同（0 回歸）。
- `npx eslint <本次 15 個改動檔>`：**0 error / 0 warning**（ESLINT_CLEAN）。
- `gradlew assembleRelease --no-daemon`（帶 4 個簽章環境變數）：**BUILD SUCCESSFUL**，產出 `android/app/build/outputs/apk/release/app-release.apk`（54,218,224 bytes，2026-10-01 09:32）。

### 併同修正
- `android/app/build.gradle`：`versionCode 10109` / `versionName "1.0.109"`（本專案不跑 prebuild，需與 `app.config.ts` 手動同步）。
- `tests/expo-go-runtime-compat.test.ts`：同步版本斷言。
- 新增工具：`scripts/find-in-file.mjs`（UTF-8 安全行號搜尋）、`scripts/sync-gpx-share-activity.cjs`（plugin → 原生 Kotlin 同步）。

### 待使用者執行的實機驗收
1. 於 Android 16 手機安裝 `app-release.apk`，確認不再顯示「與手機不相容」。
2. 從 LINE／飛騎（Velodash）分享 `.gpx`，確認可直接匯入且路徑完整（多段 GPX 亦不截斷）。
3. 騎乘中驗證補給彈窗：按「已補水／已補給」後本輪倒數結束前不再彈窗；未按確認時回前景仍持續顯示且倒數未重開。

---

## R15 修正完成（2026-10-01）

使用者三項回報：①觸控鎖定後無法解鎖 ②按 Start 後儀表板／軌跡停在「暫停」 ③按 Start 後立刻閃退。
規劃與微步驟狀態見 `cline_docs/plan.md`（R15）；**實機驗收待使用者以 APK 進行**（§6.1）。

### ① 觸控鎖無法解鎖（真因與修正）
- 真因：`app/(tabs)/map.tsx` 以 `nativeEvent.touches?.length ?? 0` 判定觸點數。新架構（Fabric）press 事件常只帶 `changedTouches`，`touches` 為 undefined → 被誤判為 **0 觸點** → 長按計時器永不啟動、進度永遠不會滿 → 無法解鎖。
- 修正（純邏輯）：`lib/touch-guard.ts` 新增 `TouchGuardPressEventLike`、`reportedTouchCount`、`resolveTouchGuardTouchCount`（缺 `touches` ⇒ 視為 1 觸點）、`isSingleTouchLongPressEvent`（原生 `onLongPress` 本身即證明為單指長按；只有明確回報 ≥2 觸點時才駁回）。
- 修正（接線）：`map.tsx` 的 `activeTouchCount` 改用 `resolveTouchGuardTouchCount`；`completeTouchGuardUnlock(event?)` 接受兩條解鎖路徑（追蹤長按完成／原生 onLongPress 證明）；兩處 `onLongPress` 均傳入事件。
- 測試：新增 `tests/touch-guard-press-event.test.ts`（6 tests）；`tests/touch-guard-hold-completion.test.ts`（5 tests）維持通過；同步更新 `tests/overlay-permission-removal.test.ts`。

### ② 按 Start 後停在「暫停」（前次 session 修正，本輪複核）
- `lib/idle-auto-pause.ts`：`shouldAutoPauseOnMissingSamples`（缺樣本容忍語意，避免一缺樣本就被自動暫停）、`stillForSeconds` 一律由 `lib/settings-context.tsx` 設定帶入。
- `map.tsx`：起跑 GPS 寬限 `RIDE_START_GPS_GRACE_SEC` 與 `rideStartedAtMsRef.current` 才開始計時，避免剛 Start 就自動暫停。
- 測試：`tests/ride-focus-experience.test.ts` 已同步新契約（`shouldAutoPauseOnMissingSamples(`、`stillForSeconds: policy.stillForSeconds`、`rideStartedAtMs: rideStartedAtMsRef.current`、`RIDE_START_GPS_GRACE_SEC`）。

### ③ 按 Start 後立刻閃退（根因＝ABI 不符，非程式碼缺陷）
- 證據：`.tmp/crash-perf.log`（UTF-16LE）`FATAL EXCEPTION: main` → `SoLoader: couldn't find DSO to load: libreactnative.so`；`DirectApkSoSource[…/base.apk!/lib/x86_64]` 但 `Native lib dir: …/lib/arm64`、`native_bridge2` arm64。
- 判定：**x86_64-only APK 被安裝到 arm64 裝置／MuMu 原生橋接環境**，屬交付封裝（ABI）選錯。
- 對策（防再發生）：新增 `scripts/verify-apk-abi.cjs` + `pnpm verify:apk-abi`：純讀 ZIP 中央目錄（不呼叫 unzip、不寫檔），列出 `lib/<abi>/`、標示缺少 `libreactnative.so` 的 ABI、無 ARM ABI 時警告；支援 `--require-abi=<abi>`、`--quiet`。交付前必跑 `pnpm verify:apk-abi <apk> --require-abi=arm64-v8a`。

### 驗證輸出摘要（實際執行）
- 全量測試：`Test Files  4 failed ／ 140 passed (144)`、`Tests  4 failed ／ 558 passed (562)`；失敗集合＝既有 4 檔（`readability-contrast-ui`、`app-health-guardrails`、`activity-replay-and-local-markers`、`settings-reset-ui`）→ **0 回歸**。
- 本次改動 5 檔：`overlay-permission-removal`(2)、`ride-focus-experience`(6)、`touch-guard-press-event`(6)、`touch-guard-hold-completion`(5)、`idle-auto-pause`(8) → **27 tests 全通過**。
- `tsc --noEmit`：僅 4 個既有錯誤（`Database.ts` ×1、`RideScreen.tsx` ×3）。
- 建置驗證：`node node_modules/@expo/cli/build/bin/cli export --platform web` → `Web Bundled 109394ms node_modules\expo-router\entry.js (1744 modules)`、`Exported: dist`（Metro 打包無錯誤）。
- `eslint`（`app/(tabs)/map.tsx`、`lib/touch-guard.ts`、`lib/idle-auto-pause.ts`、5 個測試檔、`scripts/verify-apk-abi.cjs`、`app.config.ts`、`tests/expo-go-runtime-compat.test.ts`）：**EXIT 0**。
- 版號守衛：`vitest run tests/expo-go-runtime-compat.test.ts` = 1 passed（1.0.110／10110 已同步）。

### 版本與交付
- `app.config.ts` → **1.0.110／10110**（含 `runtimeVersion`）；`android/app/build.gradle` versionCode 10110／versionName "1.0.110"（本專案不跑 prebuild，兩處需手動同步）。
### 交付產物（1.0.110 release APK，已由 Agent 本機建置）
- 建置指令：`cd /d C:\Users\YEE\Desktop\bike_assistant\android` + 4 個簽章環境變數 + `gradlew.bat assembleRelease --no-daemon --console=plain`（`reactNativeArchitectures=armeabi-v7a,arm64-v8a`，即手機用 ARM 版本）→ **BUILD SUCCESSFUL in 11m 12s**。
- 產物：`C:\Users\YEE\Desktop\bike_assistant\android\app\build\outputs\apk\release\app-release.apk`（54,219,928 bytes／51.71 MB；sha256 前 16 碼 `887a993c09a0cc3e`）；備份 `.tmp/app-release-1.0.110-arm.apk`。
- ABI 檢查（本次新增的交付閘）：`node scripts/verify-apk-abi.cjs <apk> --require-abi=arm64-v8a` → `arm64-v8a：26 個原生庫；必要原生庫齊全`、`armeabi-v7a：26 個原生庫；必要原生庫齊全`、`結果：通過` ✅。
- 版本／相容性：`aapt2 dump badging` → `versionCode='10110' versionName='1.0.110'`、targetSdk 36、`native-code: 'arm64-v8a' 'armeabi-v7a'`、**無 `android.permission.CAMERA`**、16 項硬體 `uses-feature-not-required`（R14-1 的 Android 16 相容性修正仍在最終產物中）。
- 簽章：`apksigner verify --print-certs` → V2 Signer `CN=BikeAssistant, OU=Mobile, O=BikeAssistant, L=Taipei, ST=Taiwan, C=TW`，SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`（與 1.0.107 同一把上架金鑰 → 可直接覆蓋安裝）。
- **待使用者**：安裝上述 APK 到手機（arm64）驗收三項修正；若仍閃退，請以 `adb logcat -b crash -d` 取回手機端 FATAL（Agent 端不得啟動模擬器，§6.1）。


### R136（2026-12-03）熱門路線接入＋團騎 relay 部署就緒 — DONE

- 驗證：tests/popular-routes.test.ts 22 passed；tests/relay-core.test.ts 11 passed；WS_FIX_OK=1；
  i18n 296 靜態鍵 0 真實缺口（12 個 MISSING 為 option ID 誤報）。提交 1d74bea（含 R70–R135 checkpoint；android/ 與 keystore 維持排除）。
- 部署就緒：server/Dockerfile／.dockerignore／fly.toml／render.yaml／ecosystem.config.cjs／README 部署章節；`pnpm relay` 本機可跑。
- 待辦：使用者選擇部署平台（Fly.io／Render／VPS／暫緩）後設定 App 端 relay URL；server/ 本地 npm install ws@^8.18（可選）。

### R136 部署進度：Render（2026-12-03）

- GitHub 推送完成（76cdf96；428MB 設計文件 zip 已移出版控＋gitignore）；使用者選 Render 免費方案，待其在 Dashboard 建立 Web Service（Root Directory=server）。

### R137（2026-12-03）精選路線全台庫 — DONE

- 83 條精選路線（途經點資料＋Brouter 驗證回填距離）；navigate 精選區塊＋地區篩選；13 語系 i18n；
  版號 1.0.199/10199；六任務建置＋三變體交付；詳 activeContext「R137 現況」。

### R137（2026-12-03）精選路線全台庫 — DONE

- 86 條精選路線；navigate 精選區塊＋地區篩選；13 語系 i18n；版號 1.0.206/10206；六任務建置＋三變體交付；詳 activeContext「R137 現況」。

### R137（2026-12-03）精選路線全台庫 — DONE

- 86 條精選路線；navigate 精選區塊＋地區篩選；13 語系 i18n；版號 1.0.206/10206；六任務建置＋三變體交付；詳 activeContext「R137 現況」。
