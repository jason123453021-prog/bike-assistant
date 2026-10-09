# 任務計畫 (plan.md)

> 本輪（R58～R61）：使用者要求「一次全部做完」，含 P0～P4 優化 ＋ 三項新需求
> （①頁面顯示優化 ②近七日統計截斷修復 ③課表套用＋ZWIFT 式語音與畫面提示）。

## R58：風險與清理

| # | 步驟 | 狀態 |
|---|------|------|
| 1 | 補 `.gitignore`（`.expo-export-*/`、`reports/`、`build/`、`pnpm-lock.yaml`） | DONE |
| 2 | 磁碟清理（`.expo-export-*`、`dist`、`.tmp` 舊 log／舊 APK 備份）→ 釋出 187.9 MB | DONE |
| 3 | `git add -A` ＋ 分批 commit（3 個 commit：設定／原始碼／測試） | DONE |
| 4 | `git bundle` 備份到 `.tmp/bike_assistant-r58-backup.bundle`（51.9 MB） | DONE |
| 5 | `map.tsx` 移除 12 處未使用 import／變數 | DONE |
| 6 | 檢視 60 個 lint warning → **全數清零**（含 3 處真 bug 的 `exhaustive-deps`） | DONE |
| 7 | 驗證：`tsc` 0 錯／`eslint` 0 errors 0 warnings／`vitest` 207 檔 1063 tests 全綠／`expo export` 成功 | DONE |

## R59：頁面顯示優化（需求 1、2）

| # | 步驟 | 狀態 |
|---|------|------|
| 1 | **修復統計面板截斷**：`history.tsx` header → `ListHeaderComponent`（整頁單一捲動容器） | DONE |
| 2 | 入口格 5 格改 3 欄排列（`flexBasis: "31%"`，消除 2+2+1 不平衡） | DONE |
| 3 | 搜尋欄上移至入口格之前（常用功能優先） | DONE |
| 4 | `navigate.tsx`：路線建立＋匯入 GPX 合併為並排「快速動作」；RTL 改由開始導航按鈕鏡像 | DONE |
| 5 | `workouts.tsx`：範本卡加「開始此課表」按鈕（＋13 語系 i18n） | DONE |
| 6 | 驗證：`tsc` 0 錯／`eslint` 0 errors／`vitest` 207 檔 1063 tests 全綠／`expo export` 成功 | DONE |

## R60：課表套用 ＋ ZWIFT 式提示（需求 3）

| # | 步驟 | 狀態 |
|---|------|------|
| 1 | 新增 `lib/workout-session.ts`（持久化：load／save／clear） | DONE |
| 2 | 新增 `components/workout-progress-panel.tsx`（memo 葉節點，自行訂閱高頻讀數） | DONE |
| 3 | `map.tsx` 騎乘中整合 `resolveWorkoutStepProgress`（載入／結束清除） | DONE |
| 4 | `lib/feedback-service.ts` 新增 `speakWorkoutStep`（與導航語音分開） | DONE |
| 5 | ZWIFT 式功率提示（`resolveWorkoutPowerCue`：加速／放慢／達標靜默） | DONE |
| 6 | 13 語系 i18n（9 鍵）＋ 新測試 18 tests | DONE |
| 7 | 驗證：`tsc` 0 錯／`eslint` 0 errors 0 warnings／`vitest` 209 檔 1081 tests 全綠／`expo export` 成功 | DONE |

## R61：可維護性 ＋ 功能缺口

| # | 步驟 | 狀態 |
|---|------|------|
| 1 | `settings.tsx` 抽離子元件 | 部分（改以新增區塊為主，未大規模抽離） |
| 2 | 補給品類別選擇 UI（R54 遺留待辦） | DONE（R55 已補，本輪確認） |
| 3 | 摔車偵測 UI 接線（`lib/incident-detection.ts`） | DONE |
| 4 | Google Play AAB 建置（Console 操作需使用者本人） | TODO |
| 5 | BLE／團騎後端：僅評估記錄，不實作 | DONE（記錄於 `systemPatterns.md`） |
| 6 | 驗證：`tsc` 0 錯／`eslint` 0 errors 0 warnings／`vitest` 210 檔 1088 tests 全綠／`expo export` 成功 | DONE |

## 交付（每輪）

| # | 步驟 | 狀態 |
|---|------|------|
| 1 | 版號同步（`app.config.ts`、`android/app/build.gradle`、2 個版號測試） | TODO |
| 2 | Gradle `assembleRelease` → APK | TODO |
| 3 | §6.5 複製 APK 到桌面 `工作表`（`COPY OK`） | TODO |
| 4 | 更新 `cline_docs/`（`progress.md`／`activeContext.md`／`systemPatterns.md`） | TODO |









