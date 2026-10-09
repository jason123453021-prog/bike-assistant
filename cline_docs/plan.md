# 任務計畫 (plan.md)

> 本輪（R58～R61）：使用者要求「一次全部做完」，含 P0～P4 優化 ＋ 三項新需求
> （①頁面顯示優化 ②近七日統計截斷修復 ③課表套用＋ZWIFT 式語音與畫面提示）。

## R58：風險與清理

| # | 步驟 | 狀態 |
|---|------|------|
| 1 | 補 `.gitignore`（`.expo-export-*/`、`reports/`、`build/`） | TODO |
| 2 | 磁碟清理（`.expo-export-*`、`dist`、`.tmp` 舊 log／舊 APK 備份） | TODO |
| 3 | `git add -A` ＋ 分批 commit（建立還原點） | TODO |
| 4 | `git bundle` 備份到 `.tmp/` | TODO |
| 5 | `map.tsx` 移除 6 個未使用 import（`Modal`／`StyleSheet`／`Svg`／`Circle`／`formatNavigationDataFreshness`／`SCREEN_W`） | TODO |
| 6 | 檢視 60 個 lint warning（`exhaustive-deps` 逐一確認是否真 bug） | TODO |
| 7 | 驗證：`tsc`／`eslint`／`vitest`／`expo export` | TODO |

## R59：頁面顯示優化（需求 1、2）

| # | 步驟 | 狀態 |
|---|------|------|
| 1 | **修復統計面板截斷**：`history.tsx` header → `ListHeaderComponent` | TODO |
| 2 | 入口格 5 格改 3 欄排列（消除 2+2+1 不平衡） | TODO |
| 3 | 搜尋欄上移至入口格下方 | TODO |
| 4 | `navigate.tsx`：動作卡片合併、壓縮「自動騎乘設定」 | TODO |
| 5 | `workouts.tsx`：範本卡加「開始此課表」按鈕 | TODO |
| 6 | 驗證：`tsc`／`eslint`／`vitest`／`expo export` | TODO |

## R60：課表套用 ＋ ZWIFT 式提示（需求 3）

| # | 步驟 | 狀態 |
|---|------|------|
| 1 | 新增 `lib/workout-session.ts`（持久化：load／save／clear） | TODO |
| 2 | 新增 `components/workout-progress-panel.tsx`（memo 葉節點） | TODO |
| 3 | `map.tsx` 騎乘中整合 `resolveWorkoutStepProgress` | TODO |
| 4 | `lib/feedback-service.ts` 新增 `speakWorkoutStep`（與導航語音分開） | TODO |
| 5 | ZWIFT 式功率提示（加速／放慢／達標靜默） | TODO |
| 6 | 13 語系 i18n ＋ 新測試 | TODO |
| 7 | 驗證：`tsc`／`eslint`／`vitest`／`expo export` | TODO |

## R61：可維護性 ＋ 功能缺口

| # | 步驟 | 狀態 |
|---|------|------|
| 1 | `settings.tsx` 抽離子元件 | TODO |
| 2 | 補給品類別選擇 UI（R54 遺留待辦） | TODO |
| 3 | 摔車偵測 UI 接線（`lib/incident-detection.ts`） | TODO |
| 4 | Google Play AAB 建置（Console 操作需使用者本人） | TODO |
| 5 | BLE／團騎後端：僅評估記錄，不實作 | TODO |
| 6 | 驗證：`tsc`／`eslint`／`vitest`／`expo export` | TODO |

## 交付（每輪）

| # | 步驟 | 狀態 |
|---|------|------|
| 1 | 版號同步（`app.config.ts`、`android/app/build.gradle`、2 個版號測試） | TODO |
| 2 | Gradle `assembleRelease` → APK | TODO |
| 3 | §6.5 複製 APK 到桌面 `工作表`（`COPY OK`） | TODO |
| 4 | 更新 `cline_docs/`（`progress.md`／`activeContext.md`／`systemPatterns.md`） | TODO |









