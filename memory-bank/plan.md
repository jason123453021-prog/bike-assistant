## 本機建置路徑與方法（權威版：`.clinerules` §8／§9；展開版：`memory-bank/build-and-release.md`）

### 最新實際產物（R109：三變體 APK＋AAB 1.0.187／10187，2026-10-29）

- 腳本 `.tmp\build-apk-1.0.187.cmd`（分離啟動）→ 六任務 `BUILD SUCCESSFUL in 28m 55s`、`GRADLE_EXIT=0`（heap 4096m 下六任務一次建置成功）；凍結複核 `.tmp\build-apk-1.0.187-recheck.cmd`：1m22s、`GRADLE_EXIT=0`、六任務關鍵任務全 `UP-TO-DATE`。
- **產物（1.0.187／10187，全部 V2 憑證 `51766319dfd24ed0...`／AAB SHA1 `1C:8E:BA:...`）**：paid APK 57,480,476（`52bb84eae325c2ba`）／AAB 51,821,530（`ad83a3969d371b6d`）；free APK 57,480,476（`3fd7ff061f381fb3`）／AAB 51,821,527（`8f4bfbea63ac6d8c`）；subscription APK 57,480,492（`d7253c981b40c625`）／AAB 51,821,601（`5629ead360418cdf`）。
- **驗證**：`.tmp\r108-verify-apks.cjs`（版號斷言已更新 10187）→ `VERIFY_ALL_OK=1`；pika ×3 `PIKA_GUARD_OK=1`。
- **交付**：APK COPY OK ×3＋zip ZIP OK ×3（26,653,303／26,653,265／26,653,568 bytes）＋AAB COPY OK ×3。
- **本輪重點**：四項優化（磁碟 6.4 GB／推力比延伸／ClimbProModal／維護 Hook 抽離）；詳 `.clinerules` §8.73。

### 最新實際產物（R108：三變體 APK＋AAB 1.0.186／10186，2026-10-29——已被 R109 取代）

- 腳本 `.tmp\build-apk-1.0.186.cmd`（分離啟動）——首次六任務在 `:app:packagePaidReleaseBundle` **Java heap space** 失敗（22m23s）→ `android\gradle.properties` heap 2048m→**4096m** 後分兩段重跑：`.tmp\build-aab-1.0.186.cmd`（三個 bundle，`GRADLE_EXIT=0`）＋`.tmp\build-apk2-1.0.186.cmd`（三個 assemble，1m8s，補齊 free／subscription 舊殘留）。
- 凍結複核 `.tmp\build-apk-1.0.186-recheck.cmd`：`BUILD SUCCESSFUL in 1m 1s`，`:app:packagePaidRelease`／`:app:assemblePaidRelease`／`:app:packagePaidReleaseBundle`／`:app:bundlePaidRelease`（與 free／subscription 對應任務）全 `UP-TO-DATE`。
- **產物（1.0.186／10186，全部 V2 憑證 `51766319dfd24ed0...`／AAB SHA1 `1C:8E:BA:...`）**：paid APK 57,475,376（`7ebc0ff2b0641905`）／AAB 51,819,185（`b700d186587530ec`）；free APK 57,475,380（`81f38d393f6d21d2`）／AAB 51,819,181（`659414608f519050`）；subscription APK 57,475,396（`84ebd768ddac0699`）／AAB 51,819,258（`8a98ee62d4165c03`）。
- **驗證**：`.tmp\r108-verify-apks.cjs` → `VERIFY_ALL_OK=1`；pika ×3 `PIKA_GUARD_OK=1`。
- **交付**：`copy-apk-to-worksheet.cjs` → COPY OK ×3；`compress-apk-for-line-keep.cjs` → ZIP OK ×3（26,649,562／26,649,529／26,649,478 bytes）；`copy-aab-to-worksheet.cjs` → COPY OK ×3。
- **本輪重點**：推力比（W/kg）功能；詳 `.clinerules` §8.72。

### 最新實際產物（R107：三變體 APK＋AAB 1.0.185／10185，2026-10-21——已被 R108 取代）

- 腳本 `.tmp\build-apk-1.0.185.cmd`（分離啟動），log `.tmp\build-1.0.185.log`（`BUILD SUCCESSFUL in 29m 12s`、末行 `GRADLE_EXIT=0`）；凍結複核 `.tmp\build-1.0.185-recheck.log`（1m5s 全 UP-TO-DATE）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**，再輪詢 log。
- 原位產物：APK＝`android\app\build\outputs\apk\<variant>\release\app-<variant>-release.apk`；**AAB＝`android\app\build\outputs\bundle\<variant>Release\app-<variant>-release.aab`（⚠️ 目錄結構與 APK 不同）**。
- 桌面交付（9 檔）：`bike_assistant-1.0.185-10185-arm-release.apk`＋`bike_assistant-free-...`＋`bike_assistant-subscription-...`（COPY OK ×3）；zip ×3（ZIP OK ×3）；AAB ×3（COPY OK ×3）。
- **驗證**：`.tmp\r107-verify-apks.cjs` → `VERIFY_ALL_OK=1`（含 `ADMOB_APP_ID=PROD OK` ×3）；pika ×3 FOUND。
- **本輪重點**：正式 AdMob ID（App ID＋四單元 ID）替換——`lib\app-variant.ts`／plugin／manifest 三處同步；詳 `.clinerules` §8.71。

### 最新實際產物（R106：三變體 APK＋AAB 1.0.184／10184，2026-10-21——已被 R107 取代）

- 腳本 `.tmp\build-apk-1.0.184.cmd`（分離啟動），log `.tmp\build-1.0.184.log`（`BUILD SUCCESSFUL in 25m 19s`、末行 `GRADLE_EXIT=0`）；凍結複核 `.tmp\build-1.0.184-recheck.log`（1m12s 全 UP-TO-DATE）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**，再輪詢 log。
- 原位產物：APK＝`android\app\build\outputs\apk\<variant>\release\app-<variant>-release.apk`；**AAB＝`android\app\build\outputs\bundle\<variant>Release\app-<variant>-release.aab`（⚠️ 目錄結構與 APK 不同）**。
- 桌面交付（9 檔）：`bike_assistant-1.0.184-10184-arm-release.apk`＋`bike_assistant-free-...`＋`bike_assistant-subscription-...`（COPY OK ×3）；zip ×3（ZIP OK ×3）；AAB ×3（COPY OK ×3）。
- **驗證**：`.tmp\r106-verify-apks.cjs` → `VERIFY_ALL_OK=1`；pika ×3 FOUND。
- **四種廣告格式工作流**：見 `.clinerules` §9.2（橫幅／插頁／獎勵／原生——只有 free 變體；插頁絕不在騎乘中）。

### 最新實際產物（R105：三變體 APK＋AAB 1.0.183／10183，2026-10-20——已被 R106 取代）

- 腳本 `.tmp\build-apk-1.0.183.cmd`（分離啟動），log `.tmp\build-1.0.183.log`（`BUILD SUCCESSFUL in 16m 57s`、末行 `GRADLE_EXIT=0`）；凍結複核 `.tmp\build-1.0.183-recheck.log`（1m 六任務全 UP-TO-DATE）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**，再輪詢 log。
- 原位產物：APK＝`android\app\build\outputs\apk\<variant>\release\app-<variant>-release.apk`；**AAB＝`android\app\build\outputs\bundle\<variant>Release\app-<variant>-release.aab`（⚠️ 目錄結構與 APK 不同）**。
- 桌面交付（9 檔）：`bike_assistant-1.0.183-10183-arm-release.apk`＋`bike_assistant-free-...`＋`bike_assistant-subscription-...`（COPY OK ×3）；zip ×3（ZIP OK ×3）；AAB ×3（`copy-aab-to-worksheet.cjs` → COPY OK ×3）。
- **驗證**：`.tmp\r105-verify-apks.cjs` → `VERIFY_ALL_OK=1`；pika ×3 FOUND（`.tmp\r55-pika-check.cjs <apk>`）。
- **三變體工作流**：見 `.clinerules` §9（一份程式碼 → 六任務一次建置 → 驗證 ×3 → 交付 APK／zip／AAB 各 ×3）。

### 最新實際產物（R104：雙變體 APK 1.0.182／10182，2026-10-20——已被 R105 取代）

- 腳本 `.tmp\build-apk-1.0.182.cmd`（分離啟動），log `.tmp\build-1.0.182.log`（`BUILD SUCCESSFUL in 13m 46s`、末行 `GRADLE_EXIT=0`）；凍結複核 `.tmp\build-1.0.182-recheck.log`（1m49s 全 UP-TO-DATE）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**，再輪詢 log。
- 原位 APK：`android\app\build\outputs\apk\standard\release\app-standard-release.apk`＝57,442,712 bytes、`82823590cf784f39`；`android\app\build\outputs\apk\ad\release\app-ad-release.apk`＝57,442,732 bytes、`9b6061b530614019`。
- 桌面交付：`bike_assistant-1.0.182-10182-arm-release.apk`＋`bike_assistant-ad-1.0.182-10182-arm-release.apk`（`COPY OK ×2`）；LINE Keep zip ×2（`ZIP OK ×2`）。
- **驗證**：`.tmp\r104-verify-apks.cjs` → `VERIFY_ALL_OK=1`；pika ×2 FOUND（`.tmp\r55-pika-check.cjs <apk>`）。
- **雙變體工作流**：見 `.clinerules` §9（一份程式碼 → `assembleStandardRelease assembleAdRelease` → 驗證兩個 → 交付兩個）。

### 最新實際產物（R103：Play 上傳 AAB 1.0.181／10181，2026-10-20）

- 腳本 `.tmp\build-aab-1.0.181.cmd`（分離啟動 `.tmp\r103-launch-aab.cmd`），log `.tmp\build-aab-1.0.181.log`（`BUILD SUCCESSFUL in 5m 29s`、末行 `GRADLE_EXIT=0`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**，再輪詢 log。
- 原位 AAB `android\app\build\outputs\bundle\release\app-release.aab`＝**47,166,866 bytes**、SHA-256[:16] `aaee44ef9b666c1a`；備份 `.tmp\app-release-1.0.181.aab`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.181-10181-release.aab`（`.tmp\r103-copy-aab.cjs` → `COPY OK`）。
- **版號落地**：`BuildConfig.java` → `VERSION_CODE = 10181`／`VERSION_NAME = "1.0.181"`；**簽章**：`jar verified.`、SHA1 `1C:8E:BA:...` ✓（驗證工具 `.tmp\r102-verify-aab.cjs`）。
- **上傳**：上傳 1.0.181-10181 的 AAB（versionCode 10179、10180 皆已被 Play 占用）；⚠️ R99 上傳金鑰重設核准前上傳仍會被拒。

### 最新實際產物（R102：Play 上傳 AAB 1.0.180／10180，2026-10-19——已被 R103 取代）

- 腳本 `.tmp\build-aab-1.0.180.cmd`（分離啟動 `.tmp\r102-launch-aab.cmd`），log `.tmp\build-aab-1.0.180.log`（`BUILD SUCCESSFUL in 12m 1s`、末行 `GRADLE_EXIT=0`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**，再輪詢 log。
- 原位 AAB `android\app\build\outputs\bundle\release\app-release.aab`＝**47,166,868 bytes**、SHA-256[:16] `a79d320d4dee6a5b`；備份 `.tmp\app-release-1.0.180.aab`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.180-10180-release.aab`（`.tmp\r102-copy-aab.cjs` → `COPY OK`）。
- **版號落地**：`BuildConfig.java` → `VERSION_CODE = 10180`／`VERSION_NAME = "1.0.180"`；**簽章**：`jar verified.`、SHA1 `1C:8E:BA:...` ✓（驗證工具 `.tmp\r102-verify-aab.cjs`）。
- **上傳**：上傳 1.0.180-10180 的 AAB（versionCode 10179 已被 Play 占用）；⚠️ R99 上傳金鑰重設核准前上傳仍會被拒。

### 最新實際產物（R92：1.0.175／10175，2026-10-14）

- 腳本 `.tmp\build-apk-1.0.175.cmd`，log `.tmp\build-1.0.175.log`（`BUILD SUCCESSFUL in 5m 28s`、末行 `GRADLE_EXIT=0`）；凍結複核 `.tmp\build-apk-1.0.175-recheck.cmd`／`.tmp\build-1.0.175-recheck.log`（`BUILD SUCCESSFUL in 47s`，三關鍵任務全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r92-launch-build.cmd`），再輪詢 log。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`＝54,587,448 bytes、SHA-256[:16] `619de56c8e5d54fd`；備份 `.tmp\app-release-1.0.175-arm.apk`（`.tmp\r92-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.175-10175-arm-release.apk`（`COPY OK`）；**LINE Keep zip** `bike_assistant-1.0.175-10175-release.zip`（24,399,206 bytes，`ZIP OK`，§6.6）。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- 一致性工具：`.tmp\r92-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、**`REMOVED_OK=1`**（App 層自動暫停字串已消失）、`KEPT_OK=1`、`STILL_REMOVED_OK=1`、`ZIP_PRESENT=1`）。
- **本輪 `tsc --noEmit` 0 錯、ESLint 0 errors 0 warnings、全量 Vitest 0 failed（229 檔／1256 tests）**。

### R91 實際產物（1.0.174／10174，2026-10-14）

- 腳本 `.tmp\build-apk-1.0.174.cmd`，log `.tmp\build-1.0.174.log`（`BUILD SUCCESSFUL in 7m 31s`、末行 `GRADLE_EXIT=0`）；凍結複核 `.tmp\build-apk-1.0.174-recheck.cmd`／`.tmp\build-1.0.174-recheck.log`（`BUILD SUCCESSFUL in 1m 11s`，三關鍵任務全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r91-launch-build.cmd`），再輪詢 log。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`＝54,604,472 bytes、SHA-256[:16] `505a29609ed8a1f1`；備份 `.tmp\app-release-1.0.174-arm.apk`（`.tmp\r91-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.174-10174-arm-release.apk`（`COPY OK`）；**LINE Keep zip** `bike_assistant-1.0.174-10174-release.zip`（24,407,797 bytes，`ZIP OK`，§6.6）。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- 一致性工具：`.tmp\r91-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、**`REMOVED_OK=1`**（`setRouteWaypoints`／`route-waypoint-marker` 已消失）、`KEPT_OK=1`、`STILL_REMOVED_OK=1`、`ZIP_PRESENT=1`）。
- **本輪 `tsc --noEmit` 0 錯、ESLint 0 errors 0 warnings、全量 Vitest 0 failed（229 檔／1256 tests）**。

### R90 實際產物（1.0.173／10173，2026-10-14）

- 腳本 `.tmp\build-apk-1.0.173.cmd`，log `.tmp\build-1.0.173.log`（`BUILD SUCCESSFUL in 7m 46s`、末行 `GRADLE_EXIT=0`）；凍結複核 `.tmp\build-apk-1.0.173-recheck.cmd`／`.tmp\build-1.0.173-recheck.log`（`BUILD SUCCESSFUL in 1m 1s`，三關鍵任務全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r90-launch-build.cmd`），再輪詢 log。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`＝54,615,992 bytes、SHA-256[:16] `6bb759345850f575`；備份 `.tmp\app-release-1.0.173-arm.apk`（`.tmp\r90-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.173-10173-arm-release.apk`（`COPY OK`）；**LINE Keep zip** `bike_assistant-1.0.173-10173-release.zip`（24,411,806 bytes，`ZIP OK`，§6.6）。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- 一致性工具：`.tmp\r90-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、`KEPT_OK=1`、`STILL_REMOVED_OK=1`、`ZIP_PRESENT=1`）。
- **本輪 `tsc --noEmit` 0 錯、ESLint 0 errors 0 warnings、全量 Vitest 0 failed（229 檔／1255 tests）**。

### R89 實際產物（1.0.172／10172，2026-10-14）

- 腳本 `.tmp\build-apk-1.0.172.cmd`，log `.tmp\build-1.0.172.log`（`BUILD SUCCESSFUL in 7m 9s`、末行 `GRADLE_EXIT=0`）；凍結複核 `.tmp\build-apk-1.0.172-recheck.cmd`／`.tmp\build-1.0.172-recheck.log`（`BUILD SUCCESSFUL in 1m 38s`，三關鍵任務全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r89-launch-build.cmd`），再輪詢 log。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`＝54,615,856 bytes、SHA-256[:16] `ae4f1d21868d3635`；備份 `.tmp\app-release-1.0.172-arm.apk`（`.tmp\r89-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.172-10172-arm-release.apk`（`COPY OK`）；**LINE Keep zip** `bike_assistant-1.0.172-10172-release.zip`（24,411,783 bytes，`ZIP OK`，§6.6）。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- 一致性工具：`.tmp\r89-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、`ADDED_OK=1`（10 個 R89 標記）、`STILL_REMOVED_OK=1`、`KEPT_OK=1`、`ZIP_PRESENT=1`）。
- **本輪 `tsc --noEmit` 0 錯、ESLint 0 errors 0 warnings、全量 Vitest 0 failed（228 檔／1253 tests）**。

### R88 實際產物（1.0.171／10171，2026-10-13）

- 腳本 `.tmp\build-apk-1.0.171.cmd`，log `.tmp\build-1.0.171.log`（`BUILD SUCCESSFUL in 6m 18s`、末行 `GRADLE_EXIT=0`）；凍結複核 `.tmp\build-apk-1.0.171-recheck.cmd`／`.tmp\build-1.0.171-recheck.log`（`BUILD SUCCESSFUL in 56s`，三關鍵任務全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r86-launch-build.cmd`），再輪詢 log。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`＝54,571,452 bytes、SHA-256[:16] `83a3bb7e6d14e69b`；備份 `.tmp\app-release-1.0.171-arm.apk`（`.tmp\r85-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.171-10171-arm-release.apk`（`COPY OK`）；**LINE Keep zip** `bike_assistant-1.0.171-10171-release.zip`（24,390,540 bytes，`ZIP OK`，§6.6）。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- 一致性工具：`.tmp\r85-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、`KEPT_OK=1`（10 個既有標記全 FOUND——純邏輯優化無新字串，落地證據＝守衛測試＋凍結複核）、`ZIP_PRESENT=1`）。
- **本輪 `tsc --noEmit` 0 錯、ESLint 0 errors 0 warnings、全量 Vitest 0 failed（221 檔／1213 tests）**。

### 前次實際產物（R87：1.0.170／10170，2026-10-13）

- 腳本 `.tmp\build-apk-1.0.170.cmd`，log `.tmp\build-1.0.170.log`（`BUILD SUCCESSFUL in 6m 2s`、末行 `GRADLE_EXIT=0`）；凍結複核 `.tmp\build-apk-1.0.170-recheck.cmd`／`.tmp\build-1.0.170-recheck.log`（`BUILD SUCCESSFUL in 56s`，三關鍵任務全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r86-launch-build.cmd`），再輪詢 log。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`＝54,566,256 bytes、SHA-256[:16] `cdcf00f079fe0c11`；備份 `.tmp\app-release-1.0.170-arm.apk`（`.tmp\r85-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.170-10170-arm-release.apk`（`COPY OK`）；**LINE Keep zip** `bike_assistant-1.0.170-10170-release.zip`（24,389,213 bytes，`ZIP OK`，§6.6）。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- 一致性工具：`.tmp\r85-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、`ADDED_OK=1`（`setRouteWaypoints`／`nav.offRouteSuppress`／`nav.turnRight`／`本次騎乘暫停偏離提醒`）、`STILL_REMOVED_OK=1`、`KEPT_OK=1`、`ZIP_PRESENT=1`）。
- **本輪 `tsc --noEmit` 0 錯、ESLint 0 errors 0 warnings、全量 Vitest 0 failed（220 檔／1207 tests）**。

### 前次實際產物（R86：1.0.169／10169，2026-10-13）

- 腳本 `.tmp\build-apk-1.0.169.cmd`，log `.tmp\build-1.0.169.log`（`BUILD SUCCESSFUL in 5m 44s`、末行 `GRADLE_EXIT=0`）；凍結複核 `.tmp\build-apk-1.0.169-recheck.cmd`／`.tmp\build-1.0.169-recheck.log`（`BUILD SUCCESSFUL in 45s`，三關鍵任務全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r86-launch-build.cmd`），再輪詢 log。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`＝54,549,032 bytes、SHA-256[:16] `033b6137bcbe2569`；備份 `.tmp\app-release-1.0.169-arm.apk`（`.tmp\r85-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.169-10169-arm-release.apk`（`COPY OK`）；**LINE Keep zip** `bike_assistant-1.0.169-10169-release.zip`（24,381,932 bytes，`ZIP OK`，§6.6）。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- 一致性工具：`.tmp\r85-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、`ADDED_OK=1`（`setPinnedDestination`／`setPinRoutePolyline` FOUND）、`STILL_REMOVED_OK=1`、`KEPT_OK=1`、`ZIP_PRESENT=1`）。
- **本輪 `tsc --noEmit` 0 錯、ESLint 0 errors 0 warnings、全量 Vitest 0 failed（219 檔／1196 tests）**。

### 前次實際產物（R85：1.0.168／10168，2026-10-13）

- 腳本 `.tmp\build-apk-1.0.168.cmd`，log `.tmp\build-1.0.168.log`（`BUILD SUCCESSFUL in 1m 25s`、末行 `GRADLE_EXIT=0`）；凍結複核 `.tmp\build-apk-1.0.168-recheck.cmd`／`.tmp\build-1.0.168-recheck.log`（`BUILD SUCCESSFUL in 45s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r85-launch-build.cmd`），再輪詢 log。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`＝54,545,868 bytes、SHA-256[:16] `04a5573b87106fce`；備份 `.tmp\app-release-1.0.168-arm.apk`（`.tmp\r85-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.168-10168-arm-release.apk`（`COPY OK`）；**LINE Keep zip** `bike_assistant-1.0.168-10168-release.zip`（24,381,167 bytes，`ZIP OK`，§6.6）。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- 一致性工具：`.tmp\r85-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、`STILL_REMOVED_OK=1`、`KEPT_OK=1`、`ZIP_PRESENT=1`）。R85 為純邏輯修正（無新增使用者可見字串），識別字被 Hermes 壓縮不可搜尋；落地證據＝守衛測試＋凍結複核 `UP-TO-DATE`。
- **本輪 `tsc --noEmit` 0 錯、ESLint 0 errors 0 warnings、全量 Vitest 0 failed（218 檔／1191 tests）**。

### 前次實際產物（R76：1.0.159／10159，2026-10-11）

- 腳本 `.tmp\build-apk-1.0.159.cmd`，log `.tmp\build-1.0.159.log`（`BUILD SUCCESSFUL in 5m 39s`、末行 `GRADLE_EXIT=0`）；凍結複核 `.tmp\build-apk-1.0.159-recheck.cmd`／`.tmp\build-1.0.159-recheck.log`（`BUILD SUCCESSFUL in 1m 3s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r76-launch-build.cmd`），再輪詢 log。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`＝54,541,716 bytes、SHA-256[:16] `4512257a1df9999f`；備份 `.tmp\app-release-1.0.159-arm.apk`（`.tmp\r76-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.159-10159-arm-release.apk`（`COPY OK`）；**LINE Keep zip** `bike_assistant-1.0.159-10159-release.zip`（24,377,774 bytes，`ZIP OK`，§6.6）。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- 一致性工具：`.tmp\r76-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、`ZIP_PRESENT=1`）。R76 為純結構修改（無新增使用者可見字串），識別字被 Hermes 壓縮不可搜尋；落地證據＝守衛測試＋凍結複核 `UP-TO-DATE`＋bundle +136 bytes。
- **本輪 `tsc --noEmit` 0 錯、改動檔 ESLint 0 errors 0 warnings、全量 Vitest 0 failed（212 檔／1148 tests）**。

### 前次實際產物（R75：1.0.158／10158，2026-10-11）

- 腳本 `.tmp\build-apk-1.0.158.cmd`，log `.tmp\build-1.0.158.log`（`BUILD SUCCESSFUL in 11m 50s`、末行 `GRADLE_EXIT=0`）；凍結複核 `.tmp\build-apk-1.0.158-recheck.cmd`／`.tmp\build-1.0.158-recheck.log`（`BUILD SUCCESSFUL in 2m 36s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r75-launch-build.cmd`），再輪詢 log。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`＝54,541,576 bytes、SHA-256[:16] `8b170d5bb74ed20b`；備份 `.tmp\app-release-1.0.158-arm.apk`（`.tmp\r75-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.158-10158-arm-release.apk`（`COPY OK`，舊 1.0.157 已刪）；**LINE Keep zip** `bike_assistant-1.0.158-10158-release.zip`（24,377,261 bytes，`ZIP OK`，§6.6）。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- 一致性工具：`.tmp\r75-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、`ZIP_PRESENT=1`）；`.tmp\r75-bundle-check.cjs`（R75 標記 `restoreSystemBrightnessAsync` 等 `FOUND(utf8)`）。
- **本輪 `tsc --noEmit` 0 錯、改動檔 ESLint 0 errors、全量 Vitest 0 failed（212 檔／1145 tests）**。

### 前次實際產物（R74：1.0.157／10157，2026-10-11）

- 腳本 `.tmp\build-apk-1.0.157.cmd`，log `.tmp\build-1.0.157.log`（`BUILD SUCCESSFUL in 7m 4s`、末行 `GRADLE_EXIT=0`）；凍結複核 `.tmp\build-apk-1.0.157-recheck.cmd`／`.tmp\build-1.0.157-recheck.log`（`BUILD SUCCESSFUL in 1m 4s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`；**長時建置必須分離啟動**（`.tmp\r74-launch-build.cmd` 的 `start … /min cmd /c`），再輪詢 log。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.157-arm.apk`（`.tmp\r74-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.157-10157-arm-release.apk`（`COPY OK`，舊 1.0.156 已刪）；**LINE Keep zip** `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.157-10157-release.zip`（24,377,422 bytes，`ZIP OK`，§6.6）。
- APK 54,541,228 bytes、SHA-256[:16] `4aa5ebae09862050`；`versionName=1.0.157`／`versionCode=10157`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` → `PIKA_GUARD_OK=1`。
- 一致性工具：`.tmp\r74-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、`ZIP_PRESENT=1`）；`.tmp\r74-bundle-check2.cjs`（R74 標記 `FOUND(utf16le)`；**中文標記檢查必須用純 Node 腳本，cmd 代碼頁會亂碼**）。
- **本輪 `tsc --noEmit` 0 錯、改動檔 ESLint 0 errors、全量 Vitest 0 failed（212 檔／1143 tests）**。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R69：1.0.153／10153，2026-10-10）

- 腳本 `.tmp\build-apk-1.0.153.cmd`，log `.tmp\build-1.0.153.log`（`BUILD SUCCESSFUL in 5m 46s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.153-recheck.cmd`，log `.tmp\build-1.0.153-recheck.log`（`BUILD SUCCESSFUL in 1m`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗；**`node_modules\.bin\vitest.cmd` 同樣需要**）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.153-arm.apk`（`.tmp\r69-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.153-10153-arm-release.apk`（`COPY OK`，舊 1.0.152 已由腳本刪除）。
- APK 54,537,032 bytes、SHA-256[:16] `b5b2f82b83ad4509`、mtime `2026-10-10T11:56:37.135Z`；版號 `versionName=1.0.153`／`versionCode=10153`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` 直接解析 dex → `LocationTaskServiceOptions$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 必須全 FOUND；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r69-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；`ADDED_OK=1` 代表本輪新增的跑步配速語音 i18n key 全 FOUND、`KEPT_OK=1` 代表既有功能 key 全 FOUND、`STILL_REMOVED_OK=1` 代表先前移除的功能仍 ABSENT；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）。
- **本輪 `tsc --noEmit` 為 0 錯、`npx eslint .` 為 0 errors 0 warnings、全量 Vitest 0 failed（209 檔／1107 tests）**。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R65：1.0.149／10149，2026-10-10）

- 腳本 `.tmp\build-apk-1.0.149.cmd`，log `.tmp\build-1.0.149.log`（`BUILD SUCCESSFUL in 6m`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.149-recheck.cmd`，log `.tmp\build-1.0.149-recheck.log`（`BUILD SUCCESSFUL in 1m 7s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗；**`node_modules\.bin\vitest.cmd` 同樣需要**）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.149-arm.apk`（`.tmp\r65-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.149-10149-arm-release.apk`（`COPY OK`，舊 1.0.148 已由腳本刪除）。
- APK 54,521,272 bytes、SHA-256[:16] `d54001c431845997`、mtime `2026-10-10T04:27:46.778Z`；版號 `versionName=1.0.149`／`versionCode=10149`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` 直接解析 dex → `LocationTaskServiceOptions$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 必須全 FOUND；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r65-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；`KEPT_OK=1` 代表課表與既有功能 i18n key 全 FOUND、`STILL_REMOVED_OK=1` 代表先前移除的功能仍 ABSENT；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）。
- **本輪 `tsc --noEmit` 為 0 錯、`npx eslint .` 為 0 errors 0 warnings、全量 Vitest 0 failed（209 檔／1083 tests）**。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R64：1.0.148／10148，2026-10-10）

- 腳本 `.tmp\build-apk-1.0.148.cmd`，log `.tmp\build-1.0.148.log`（`BUILD SUCCESSFUL in 6m 3s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.148-recheck.cmd`，log `.tmp\build-1.0.148-recheck.log`（`BUILD SUCCESSFUL in 1m 1s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗；**`node_modules\.bin\vitest.cmd` 同樣需要**）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.148-arm.apk`（`.tmp\r64-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.148-10148-arm-release.apk`（`COPY OK`，舊 1.0.147 已由腳本刪除）。
- APK 54,521,000 bytes（比 1.0.147 少 17,724 bytes，符合移除程式碼）、SHA-256[:16] `09d2d12d20c17334`、mtime `2026-10-10T03:27:19.379Z`；版號 `versionName=1.0.148`／`versionCode=10148`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` 直接解析 dex → `LocationTaskServiceOptions$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 必須全 FOUND；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r64-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；`REMOVED_OK=1` 代表本輪移除的 `incident.*`／`settingsDetail.incidentDetection`／`settingsDetail.emergencyContact` 全 ABSENT、`KEPT_OK=1` 代表既有功能 key 全 FOUND、`STILL_REMOVED_OK=1` 代表 R63／R46／R47 的移除仍 ABSENT；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）。
- **本輪 `tsc --noEmit` 為 0 錯、`npx eslint .` 為 0 errors 0 warnings、全量 Vitest 0 failed（209 檔／1082 tests）**。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R63：1.0.147／10147，2026-10-09）

- 腳本 `.tmp\build-apk-1.0.147.cmd`，log `.tmp\build-1.0.147.log`（`BUILD SUCCESSFUL in 6m 7s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.147-recheck.cmd`，log `.tmp\build-1.0.147-recheck.log`（`BUILD SUCCESSFUL in 49s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗；**`node_modules\.bin\vitest.cmd` 同樣需要**）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.147-arm.apk`（`.tmp\r63-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.147-10147-arm-release.apk`（`COPY OK`，舊 1.0.146 已由腳本刪除）。
- APK 54,538,724 bytes、SHA-256[:16] `975a5a8da842a45c`、mtime `2026-10-09T18:05:38.305Z`；版號 `versionName=1.0.147`／`versionCode=10147`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` 直接解析 dex → `LocationTaskServiceOptions$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 必須全 FOUND；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r63-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；`ADDED_OK=1` 代表本輪新增 i18n key 全 FOUND、`REMOVED_OK=1` 代表 `@bike_assistant/recent_address_searches` 已 ABSENT、`KEPT_OK=1` 代表既有功能 key 全 FOUND、`STILL_REMOVED_OK=1` 代表 R46／R47 的 `hazard.*`／`rewards.*` 仍 ABSENT；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）。
- **本輪 `tsc --noEmit` 為 0 錯、`npx eslint .` 為 0 errors 0 warnings、全量 Vitest 0 failed（211 檔／1098 tests）**。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R62：1.0.146／10146，2026-10-09）

- 腳本 `.tmp\build-apk-1.0.146.cmd`，log `.tmp\build-1.0.146.log`（`BUILD SUCCESSFUL in 6m 38s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.146-recheck.cmd`，log `.tmp\build-1.0.146-recheck.log`（`BUILD SUCCESSFUL in 12m 22s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.146-arm.apk`（`.tmp\r62-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.146-10146-arm-release.apk`（`COPY OK`，舊 1.0.145 已由腳本刪除）。
- APK 54,527,892 bytes、SHA-256[:16] `6cc7edf5ed832386`、mtime `2026-10-09T20:52:46Z`；版號 `versionName=1.0.146`／`versionCode=10146`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` 直接解析 dex → `LocationTaskServiceOptions$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 必須全 FOUND；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r62-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；`ADDED_OK=1` 代表本輪新增 i18n key 全 FOUND、`KEPT_OK=1` 代表既有功能 key 全 FOUND、`STILL_REMOVED_OK=1` 代表 R46／R47 的 `hazard.*`／`rewards.*` 仍 ABSENT；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）。
- **本輪 `tsc --noEmit` 為 0 錯、`npx eslint .` 為 0 errors 0 warnings、全量 Vitest 0 failed（210 檔／1088 tests）**。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R57：1.0.145／10145，2026-10-09）

- 腳本 `.tmp\build-apk-1.0.145.cmd`，log `.tmp\build-1.0.145.log`（`BUILD SUCCESSFUL in 6m 25s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.145-recheck.cmd`，log `.tmp\build-1.0.145-recheck.log`（`BUILD SUCCESSFUL in 1m 1s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.145-arm.apk`（`.tmp\r57-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.145-10145-arm-release.apk`（`COPY OK`，舊 1.0.144 已由腳本刪除）。
- APK 54,496,920 bytes、SHA-256[:16] `f8e7e1c3fc425f7f`、mtime `2026-10-09T07:41:49.274Z`；版號 `versionName=1.0.145`／`versionCode=10145`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` 直接解析 dex → `LocationTaskServiceOptions$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 必須全 FOUND；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r57-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；**重構輪專用**：`KEPT_OK=1` 代表既有功能 i18n key 全 FOUND、`STILL_REMOVED_OK=1` 代表 R46／R47 的 `hazard.*`／`rewards.*` 仍 ABSENT；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）。
- **本輪 `tsc --noEmit` 為 0 錯、`npx eslint .` 為 0 errors、全量 Vitest 0 failed（207 檔／1063 tests）**。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R56：1.0.144／10144，2026-10-09）

- 腳本 `.tmp\build-apk-1.0.144.cmd`，log `.tmp\build-1.0.144.log`（`BUILD SUCCESSFUL in 6m 40s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.144-recheck.cmd`，log `.tmp\build-1.0.144-recheck.log`（`BUILD SUCCESSFUL in 1m 1s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.144-arm.apk`（`.tmp\r56-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.144-10144-arm-release.apk`（`COPY OK`，舊 1.0.143 已由腳本刪除）。
- APK 54,492,656 bytes、SHA-256[:16] `166831d7efcf6417`、mtime `2026-10-09T05:47:36.493Z`；版號 `versionName=1.0.144`／`versionCode=10144`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`.tmp\r55-pika-check.cjs` 直接解析 dex → `LocationTaskServiceOptions$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 必須全 FOUND；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r56-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；**重構輪專用**：`KEPT_OK=1` 代表既有功能 i18n key 全 FOUND、`STILL_REMOVED_OK=1` 代表 R46／R47 的 `hazard.*`／`rewards.*` 仍 ABSENT；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）。
- **本輪 `tsc --noEmit` 為 0 錯、`npx eslint .` 為 0 errors、全量 Vitest 0 failed（207 檔／1063 tests）**。
- 注意：本輪**未**使用 relocate（原位輸出成功）。⚠️ `android\app\build\intermediates` 已清除（交付後再次清理，`android\app\build` 由 1,359.6 MB 降至 214.5 MB）；下次建置會自動重建。

### 前次實際產物（R55：1.0.143／10143，2026-10-09）

- 腳本 `.tmp\build-apk-1.0.143.cmd`，log `.tmp\build-1.0.143.log`（`BUILD SUCCESSFUL in 6m 26s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.143-recheck.cmd`，log `.tmp\build-1.0.143-recheck.log`（`BUILD SUCCESSFUL in 1m 4s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.143-arm.apk`（`.tmp\r55-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.143-10143-arm-release.apk`（`COPY OK`，舊 1.0.142 已由腳本刪除）。
- APK 54,489,676 bytes、SHA-256[:16] `e36e46368a7df1c4`、mtime `2026-10-09T04:25:50.420Z`；版號 `versionName=1.0.143`／`versionCode=10143`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做，R55 起改用 `.tmp\r55-pika-check.cjs` 直接解析 dex）**：`LocationTaskServiceOptions$__Pika`／`__pika$IntrospectionData`／`INSTANCE` 必須全 FOUND；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r55-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；**重構輪專用**：`KEPT_OK=1` 代表既有功能 i18n key 全 FOUND、`STILL_REMOVED_OK=1` 代表 R46／R47 的 `hazard.*`／`rewards.*` 仍 ABSENT；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）。
- **本輪 `tsc --noEmit` 為 0 錯、`npx eslint .` 為 0 errors、全量 Vitest 0 failed（207 檔／1063 tests）**。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R54：1.0.142／10142，2026-10-09）

- 腳本 `.tmp\build-apk-1.0.142.cmd`，log `.tmp\build-1.0.142.log`（`BUILD SUCCESSFUL in 9m 18s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.142-recheck.cmd`，log `.tmp\build-1.0.142-recheck.log`（`BUILD SUCCESSFUL in 1m 14s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.142-arm.apk`（`.tmp\r54-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.142-10142-arm-release.apk`（`COPY OK`，舊 1.0.141 已由腳本刪除）。
- APK 54,486,616 bytes、SHA-256[:16] `dfa07ab7c02461f3`、mtime `2026-10-09T02:37:03.496Z`；版號 `versionName=1.0.142`／`versionCode=10142`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r54-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；**清理輪專用**：`KEPT_OK=1` 代表 `training.*`／`goals.*`／`gear.*`／`routeBuilder.*`／`segments.*`／`workouts.*` 全 FOUND、`STILL_REMOVED_OK=1` 代表 R46／R47 的 `hazard.*`／`rewards.*` 仍 MISSING；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）。
- **本輪 `tsc --noEmit` 為 0 錯、`npx eslint .` 為 0 errors、全量 Vitest 0 failed（207 檔／1063 tests）**。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前一輪實際產物（R53：1.0.141／10141，2026-10-09）

- 腳本 `.tmp\build-apk-1.0.141.cmd`，log `.tmp\build-1.0.141.log`（`BUILD SUCCESSFUL in 17m 50s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.141-recheck.cmd`，log `.tmp\build-1.0.141-recheck.log`（`BUILD SUCCESSFUL in 2m 3s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.141-arm.apk`（`.tmp\r53-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.141-10141-arm-release.apk`（`COPY OK`，舊 1.0.140 已由腳本刪除）。
- APK 54,487,236 bytes、SHA-256[:16] `12c8254298de5493`、mtime `2026-10-09T00:07:34.342Z`；版號 `versionName=1.0.141`／`versionCode=10141`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r53-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；**重構輪專用三層檢查**：`ADDED_OK=1` 代表儀表板 12 個 i18n key 全 FOUND、`STILL_REMOVED_OK=1` 代表 R46／R47 的 `hazard.*`／`rewards.*` 仍 MISSING、`KEPT_OK=1` 代表 `training.*`／`goals.*`／`gear.*`／`routeBuilder.*`／`segments.*`／`workouts.*` 全 FOUND；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）。
- **本輪 `tsc --noEmit` 為 0 錯**（原固定 4 個既有錯誤隨死檔移除而消失）。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R52：1.0.140／10140，2026-10-08）

- 腳本 `.tmp\build-apk-1.0.140.cmd`，log `.tmp\build-1.0.140.log`（`BUILD SUCCESSFUL in 6m 2s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.140-recheck.cmd`，log `.tmp\build-1.0.140-recheck.log`（`BUILD SUCCESSFUL in 48s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.140-arm.apk`（`.tmp\r52-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.140-10140-arm-release.apk`（`COPY OK`，舊 1.0.139 已由腳本刪除）。
- APK 54,485,748 bytes、SHA-256[:16] `9c260ec275ca498a`、mtime `2026-10-08T16:41:01.564Z`；版號 `versionName=1.0.140`／`versionCode=10140`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r52-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；**重構輪專用四層檢查**：`ADDED_OK=1` 代表本輪使用的 `dashboard.energyCountdown`／`energyCountdownReadout`／`waterCountdownReadout`／`energyLossSecondary`／`waterLossSecondary` 全 FOUND、`REFACTOR_OK=1` 代表被移除的舊硬編 `能量時間` 已 MISSING、`STILL_REMOVED_OK=1` 代表 R46／R47 的 `hazard.*`／`rewards.*` 仍 MISSING、`KEPT_OK=1` 代表 `training.*`／`goals.*`／`gear.*`／`routeBuilder.*`／`segments.*`／`workouts.*` 全 FOUND；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）。
- **教訓**：重構輪若沒有新增使用者可見字串，**不可用元件名／樣式名／檔名當 `ADDED_OK` 標記**（會被 Metro／Hermes 壓縮掉）；改用「新面板引用的 i18n key 必須存在」＋「被移除的舊硬編字串必須消失」。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R51：1.0.139／10139，2026-10-08）

- 腳本 `.tmp\build-apk-1.0.139.cmd`，log `.tmp\build-1.0.139.log`（`BUILD SUCCESSFUL in 6m 29s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.139-recheck.cmd`，log `.tmp\build-1.0.139-recheck.log`（`BUILD SUCCESSFUL in 55s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.139-arm.apk`（`.tmp\r51-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.139-10139-arm-release.apk`（`COPY OK`，舊 1.0.138 已由腳本刪除）。
- APK 54,485,152 bytes、SHA-256[:16] `2fc2302f8e17e152`、mtime `2026-10-08T11:34:58.578Z`；版號 `versionName=1.0.139`／`versionCode=10139`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r51-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；**新增輪專用三層檢查**：`ADDED_OK=1` 代表本輪 `segments.*`／`workouts.*`／`分段`／`結構化課表` 全 FOUND、`STILL_REMOVED_OK=1` 代表 R46／R47 的 `hazard.*`／`rewards.*` 仍 MISSING、`KEPT_OK=1` 代表 `training.*`／`goals.*`／`gear.*`／`routeBuilder.*` 全 FOUND；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R50：1.0.138／10138，2026-10-08）

- 腳本 `.tmp\build-apk-1.0.138.cmd`，log `.tmp\build-1.0.138.log`（`BUILD SUCCESSFUL in 6m 21s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.138-recheck.cmd`，log `.tmp\build-1.0.138-recheck.log`（`BUILD SUCCESSFUL in 1m 30s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.138-arm.apk`（`.tmp\r50-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.138-10138-arm-release.apk`（`COPY OK`，舊 1.0.137 已由腳本刪除）。
- APK 54,442,080 bytes、SHA-256[:16] `aa159c0a02fce3cd`、mtime `2026-10-08T10:39:19.206Z`；版號 `versionName=1.0.138`／`versionCode=10138`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r50-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；**新增輪專用三層檢查**：`ADDED_OK=1` 代表本輪 `routeBuilder.*`／`路線建立`／`途經點` 全 FOUND、`STILL_REMOVED_OK=1` 代表 R46／R47 的 `hazard.*`／`rewards.*` 仍 MISSING、`KEPT_OK=1` 代表 `training.*`／`goals.*`／`gear.*` 全 FOUND；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R49：1.0.137／10137，2026-10-08）

- 腳本 `.tmp\build-apk-1.0.137.cmd`，log `.tmp\build-1.0.137.log`（`BUILD SUCCESSFUL in 6m 33s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.137-recheck.cmd`，log `.tmp\build-1.0.137-recheck.log`（`BUILD SUCCESSFUL in 57s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.137-arm.apk`（`.tmp\r49-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.137-10137-arm-release.apk`（`COPY OK`，舊 1.0.136 已由腳本刪除）。
- APK 54,397,400 bytes、SHA-256[:16] `7efda7129d45c1df`、mtime `2026-10-08T09:44:40.308Z`；版號 `versionName=1.0.137`／`versionCode=10137`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r49-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；**新增輪專用三層檢查**：`ADDED_OK=1` 代表本輪 `goals.*`／`gear.*`／`目標與挑戰`／`裝備與保養` 全 FOUND、`STILL_REMOVED_OK=1` 代表 R46／R47 的 `hazard.*`／`rewards.*` 仍 MISSING、`KEPT_OK=1` 代表 `training.*`／`insight.routePowerLabel`／`訓練分析` 全 FOUND；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R48：1.0.136／10136，2026-10-08）

- 腳本 `.tmp\build-apk-1.0.136.cmd`，log `.tmp\build-1.0.136.log`（`BUILD SUCCESSFUL in 12m 56s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.136-recheck.cmd`，log `.tmp\build-1.0.136-recheck.log`（`BUILD SUCCESSFUL in 1m 30s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.136-arm.apk`（`.tmp\r48-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.136-10136-arm-release.apk`（`COPY OK`，舊 1.0.135 已由腳本刪除）。
- APK 54,353,992 bytes、SHA-256[:16] `0692453e1cff6db9`、mtime `2026-10-08T08:43:35.892Z`；版號 `versionName=1.0.136`／`versionCode=10136`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r48-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；**新增輪專用三層檢查**：`ADDED_OK=1` 代表本輪 `training.*`／`訓練分析`／`功率曲線` 全 FOUND、`STILL_REMOVED_OK=1` 代表 R46／R47 的 `hazard.*`／`rewards.*` 仍 MISSING、`KEPT_OK=1` 代表 `insight.routePowerLabel`／`insight.climbAheadLabel`／`前方爬坡` 全 FOUND；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R47：1.0.135／10135，2026-10-08）

- 腳本 `.tmp\build-apk-1.0.135.cmd`，log `.tmp\build-1.0.135.log`（`BUILD SUCCESSFUL in 6m 6s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.135-recheck.cmd`，log `.tmp\build-1.0.135-recheck.log`（`BUILD SUCCESSFUL in 2m 26s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.135-arm.apk`（`.tmp\r47-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.135-10135-arm-release.apk`（`COPY OK`，舊 1.0.134 已由腳本刪除）。
- APK 54,311,100 bytes（比 1.0.134 少 21,612 bytes）、SHA-256[:16] `da3c4b424429e165`、mtime `2026-10-08T06:28:18.726Z`；版號 `versionName=1.0.135`／`versionCode=10135`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r47-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；**移除輪專用三層檢查**：`REMOVED_OK=1` 代表本輪 `rewards.*`／`完賽獎勵` 全 MISSING、`STILL_REMOVED_OK=1` 代表 R46 的 `hazard.*`／`回報路況` 仍 MISSING、`KEPT_OK=1` 代表 `insight.routePowerLabel`／`insight.climbAheadLabel`／`前方爬坡` 全 FOUND；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R46：1.0.134／10134，2026-10-08）

- 腳本 `.tmp\build-apk-1.0.134.cmd`，log `.tmp\build-1.0.134.log`（`BUILD SUCCESSFUL in 11m 2s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.134-recheck.cmd`，log `.tmp\build-1.0.134-recheck.log`（`BUILD SUCCESSFUL in 1m 55s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.134-arm.apk`（`.tmp\r46-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.134-10134-arm-release.apk`（`COPY OK`，舊 1.0.133 已由腳本刪除）。
- APK 54,332,712 bytes（比 1.0.133 少 17,508 bytes）、SHA-256[:16] `6e6a9b778e3d9362`、mtime `2026-10-08T05:28:27.898Z`；版號 `versionName=1.0.134`／`versionCode=10134`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r46-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`；**移除輪專用**：`REMOVED_OK=1` 代表 `hazard.reportTitle`／`hazard.voiceAlert`／`hazard.kindPothole`／`回報路況` 全 MISSING，`KEPT_OK=1` 代表 `insight.routePowerLabel`／`insight.climbAheadLabel`／`rewards.climbRankingTitle`／`前方爬坡` 全 FOUND；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R45：1.0.133／10133，2026-10-08）

- 腳本 `.tmp\build-apk-1.0.133.cmd`，log `.tmp\build-1.0.133.log`（`BUILD SUCCESSFUL in 7m 18s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.133-recheck.cmd`，log `.tmp\build-1.0.133-recheck.log`（`BUILD SUCCESSFUL in 1m 4s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.133-arm.apk`（`.tmp\r45-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.133-10133-arm-release.apk`（`COPY OK`，舊 1.0.132 已由腳本刪除）。
- APK 54,350,220 bytes、SHA-256[:16] `5f7c0d729330081b`、mtime `2026-10-08T03:15:47.724Z`；版號 `versionName=1.0.133`／`versionCode=10133`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r45-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、R45 標記 `hazard.reportTitle`／`hazard.voiceAlert`／`insight.routePowerLabel`／`insight.climbAheadLabel`／`rewards.climbRankingTitle`＝utf8、`回報路況`／`前方爬坡`＝utf16le；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R44：1.0.132／10132，2026-10-08）

- 腳本 `.tmp\build-apk-1.0.132.cmd`，log `.tmp\build-1.0.132.log`（`BUILD SUCCESSFUL in 5m 38s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.132-recheck.cmd`，log `.tmp\build-1.0.132-recheck.log`（`BUILD SUCCESSFUL in 47s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.132-arm.apk`（`.tmp\r44-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.132-10132-arm-release.apk`（`COPY OK`，舊 1.0.131 已由腳本刪除）。
- APK 54,302,376 bytes、SHA-256[:16] `14c872c4d74662cf`、mtime `2026-10-08T01:40:44.402Z`；版號 `versionName=1.0.132`／`versionCode=10132`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r44-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、R44 標記 `insight.staminaLabel`／`powerGuideLabel`／`climbLabel`／`climbRemaining`＝utf8、`即時體力`／`建議功率`＝utf16le；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R43：1.0.131／10131，2026-10-07）

- 腳本 `.tmp\build-apk-1.0.131.cmd`，log `.tmp\build-1.0.131.log`（`BUILD SUCCESSFUL in 15m 36s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.131-recheck.cmd`，log `.tmp\build-1.0.131-recheck.log`（`BUILD SUCCESSFUL in 2m 22s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.131-arm.apk`（`.tmp\r43-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.131-10131-arm-release.apk`（`COPY OK`，舊 1.0.130 已由腳本刪除）。
- APK 54,285,256 bytes、SHA-256[:16] `c2081aac4ce8cc98`、mtime `2026-10-07T15:28:30.774Z`；版號 `versionName=1.0.131`／`versionCode=10131`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r43-delivery-check2.cjs`（三份副本 `DISTINCT_SHA=1`、R43 標記 `energyCountdownReadout`／`waterCountdownReadout`／`energyLossSecondary`／`waterLossSecondary`／`userInteraction`＝utf8、`[Settings] 儲存本機設定失敗`／`[Feedback] 排程補給到期通知失敗`＝utf16le；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R42：1.0.130／10130，2026-10-07）

- 腳本 `.tmp\build-apk-1.0.130.cmd`，log `.tmp\build-1.0.130.log`（`BUILD SUCCESSFUL in 5m 39s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.130-recheck.cmd`，log `.tmp\build-1.0.130-recheck.log`（`BUILD SUCCESSFUL in 54s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.130-arm.apk`（`.tmp\r42-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.130-10130-arm-release.apk`（`COPY OK`，舊 1.0.129 已由腳本刪除）。
- APK 54,278,620 bytes、SHA-256[:16] `2e42695b38fc072d`、mtime `2026-10-07T04:52:04.726Z`；版號 `versionName=1.0.130`／`versionCode=10130`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r42-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、R42 標記 `dashboard.rainChance`／`routes.automaticFtpDefault`／`history.movingAvgSpeedUnit`＝utf8、`近 7 日 {{sport}} 統計`／`移動均速`＝utf16le；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R41：1.0.129／10129，2026-10-07）

- 腳本 `.tmp\build-apk-1.0.129.cmd`，log `.tmp\build-1.0.129.log`（`BUILD SUCCESSFUL in 5m 33s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.129-recheck.cmd`，log `.tmp\build-1.0.129-recheck.log`（`BUILD SUCCESSFUL in 53s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.129-arm.apk`（`.tmp\r41-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.129-10129-arm-release.apk`（`COPY OK`，舊 1.0.128 已由腳本刪除）。
- APK 54,275,716 bytes、SHA-256[:16] `9747d68abfd39224`、mtime `2026-10-06T18:17:46.837Z`；版號 `versionName=1.0.129`／`versionCode=10129`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r41-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、R41 標記 `[RideContext] 儲存騎乘紀錄失敗`／`[BackgroundLocation] 停止背景狀態失敗`／`[Feedback] 顯示騎乘常駐通知失敗`／`[Settings] 讀取本機設定失敗` 全 `FOUND(utf16le)`；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R40：1.0.128／10128，2026-10-06）

- 腳本 `.tmp\build-apk-1.0.128.cmd`，log `.tmp\build-1.0.128.log`（`BUILD SUCCESSFUL in 8m 44s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.128-recheck.cmd`，log `.tmp\build-1.0.128-recheck.log`（`BUILD SUCCESSFUL in 1m 42s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.128-arm.apk`（`.tmp\r40-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.128-10128-arm-release.apk`（`COPY OK`，舊 1.0.127 已由腳本刪除）。
- APK 54,271,576 bytes、SHA-256[:16] `e32ddf71b54d448d`、mtime `2026-10-06T12:46:45.722Z`；版號 `versionName=1.0.128`／`versionCode=10128`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r40-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、R40 標記 `[BackgroundLocation] Tracking mode restore failed`／`[BackgroundLocation] Idle monitor attempt failed`／`[RouteService] Brouter HTTP error`／`bike-assistant-riding-status`／`ride_status` 全 `FOUND(utf8)`；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R39：1.0.127／10127，2026-10-06）

- 腳本 `.tmp\build-apk-1.0.127.cmd`，log `.tmp\build-1.0.127.log`（`BUILD SUCCESSFUL in 5m 35s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.127-recheck.cmd`，log `.tmp\build-1.0.127-recheck.log`（`BUILD SUCCESSFUL in 54s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.127-arm.apk`（`.tmp\r39-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.127-10127-arm-release.apk`（`COPY OK`，舊 1.0.126 已由腳本刪除）。
- APK 54,269,416 bytes、SHA-256[:16] `b7da56c7d19f4853`、mtime `2026-10-06T07:25:55.594Z`；版號 `versionName=1.0.127`／`versionCode=10127`；arm64-v8a＋armeabi-v7a、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r39-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、R39 標記 `bike-assistant-riding-status`／`ride_status`／`SUPPLY_REMINDER_WATER`＝utf8、`已補水`／`騎乘進行中`＝utf16le；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R38：1.0.126／10126，2026-10-06）

- 腳本 `.tmp\build-apk-1.0.126.cmd`，log `.tmp\build-1.0.126.log`（`BUILD SUCCESSFUL in 6m 7s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.126-recheck.cmd`，log `.tmp\build-1.0.126-recheck.log`（`BUILD SUCCESSFUL in 1m 13s`，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.126-arm.apk`（`.tmp\r38-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.126-10126-arm-release.apk`（`COPY OK`，舊 1.0.125 已由腳本刪除）。
- APK 54,268,144 bytes、SHA-256[:16] `f26963ab01e8a948`、mtime `2026-10-06T03:58:26.559Z`；版號 `versionName=1.0.126`／`versionCode=10126`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（必做）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 一致性工具：`.tmp\r38-delivery-check.cjs`（三份副本 `DISTINCT_SHA=1`、R38 字串 `FOUND(utf16le)`；**Hermes 非 ASCII 字串為 UTF-16，比對需同時試 UTF-8 與 UTF-16LE**）、`.tmp\r34-freshness.cjs`（`NEWER_THAN_APK=0`）。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R37：1.0.125／10125）

- 腳本 `.tmp\build-apk-1.0.125.cmd`，log `.tmp\build-1.0.125.log`（`BUILD SUCCESSFUL in 7m 28s`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.125-recheck.cmd`，log `.tmp\build-1.0.125-recheck.log`（49 秒，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- **建置前必做**：`set "PATH=C:\nvm4w\nodejs;%PATH%"`（本機 PATH 內 `%NVM_HOME%`／`%NVM_SYMLINK%` 未展開，否則 Gradle 以 `A problem occurred starting process 'command 'node''` 失敗）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.125-arm.apk`（`.tmp\r37-promote-apk.cjs` → `PROMOTE OK`）；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.125-10125-arm-release.apk`（`COPY OK`，舊 1.0.124 已由腳本刪除）。
- APK 54,266,796 bytes、SHA-256[:16] `9ebe689612af63ec`、mtime `2026-10-05T18:47:38Z`；版號 `versionName=1.0.125`／`versionCode=10125`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- **dex 驗證（本輪新增的關鍵步驟）**：`apkanalyzer dex code --class expo.modules.location.records.LocationTaskServiceOptions$__Pika <apk>` 必須含 `INSTANCE` 與 `__pika$IntrospectionData`；若 `INSTANCE` 消失即代表 R8 又移除了 pika 內省資料（BG-4 會復發）。
- 注意：本輪**未**使用 relocate（原位輸出成功）。

### 前次實際產物（R35：1.0.123／10123）

- 腳本 `.tmp\build-apk-1.0.123.cmd`，log `.tmp\build-1.0.123.log`（`BUILD SUCCESSFUL in 6m`、末行 `GRADLE_EXIT=0`）；凍結複核腳本 `.tmp\build-apk-1.0.123-recheck.cmd`，log `.tmp\build-1.0.123-recheck.log`（59 秒，`:app:createBundleReleaseJsAndAssets`／`:app:packageRelease`／`:app:assembleRelease` 全 `UP-TO-DATE`）。
- 原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.123-arm.apk`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.123-10123-arm-release.apk`（`COPY OK`，舊 1.0.122 已由腳本刪除）。
- APK 54,245,624 bytes、SHA-256[:16] `384bbdbe5af2f159`、mtime `2026-10-04T19:02:21.512Z`；版號 `versionName=1.0.123`／`versionCode=10123`；arm64-v8a＋armeabi-v7a（各 26 個原生庫）、minSdk 24／targetSdk 36；V2 憑證 SHA-256 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`。
- 一致性工具：`.tmp\r35-delivery-check.cjs` → 三份副本 `DISTINCT_SHA=1`、bundle 內 `[BackgroundLocation] …` 字串 FOUND；`.tmp\r34-freshness.cjs` → `NEWER_THAN_APK=0`；`.tmp\r35-clean-stale-relocate.cjs` → 刪除落後 relocate 舊 APK（1.0.118）。
- 注意：本輪**未**使用 relocate（原位輸出成功）。`android\app\build-apk\...` 僅在桌面同步程序鎖住原位目錄時才使用 `-I ..\.tmp\relocate-app-build.gradle` 產生；用完務必移除舊檔，避免誤交付。

### 前次實際產物（R31：1.0.120／10120）

- 腳本 `.tmp\build-apk-1.0.120.cmd`，log `.tmp\build-1.0.120.log`；原位 APK `android\app\build\outputs\apk\release\app-release.apk`；備援 relocate `android\app\build-apk\outputs\apk\release\app-release.apk`；備份 `.tmp\app-release-1.0.120-arm.apk`；桌面 `C:\Users\YEE\Desktop\工作表\bike_assistant-1.0.120-10120-arm-release.apk`。
- Build：`gradlew.bat assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`，在 `android\` 執行，4 個 `PLAY_UPLOAD_*`，不跑 prebuild。最後 source build 1m26s；凍結複核 57s，bundle/package/assemble 全 `UP-TO-DATE`，`GRADLE_EXIT=0`。
- APK 54,243,616 bytes、sha256[:16] `cbf5bf2f6cc5545a`；雙 ARM ABI、minSdk 24／targetSdk 36、V2 signature valid；bundle markers `StartRideButton`／`InteractionManager`／`requestAnimationFrame` FOUND；copy script 得 `COPY OK`。

- 產物路徑：
  - 原位（Gradle 預設，交付來源）：`android\app\build\outputs\apk\release\app-release.apk`
  - relocate 備援：`android\app\build-apk\outputs\apk\release\app-release.apk`
  - 專案內備份：`.tmp\app-release-<versionName>-arm.apk`（不上版控）
  - 桌面交付（§6.5 唯一例外）：`C:\Users\YEE\Desktop\工作表\bike_assistant-<versionName>-<versionCode>-arm-release.apk`
  - log／腳本：`.tmp\build-<ver>.log`（末行 `GRADLE_EXIT=0`）、`.tmp\build-apk-<ver>-relocated.cmd`、`.tmp\apk-verify-<ver>.cmd`
- 建置方法（四步）：
  1. 版號同步：`app.config.ts`（`version`／`versionCode`／`runtimeVersion`）、`android\app\build.gradle`（`versionCode`／`versionName`）＋兩個版本斷言測試。
  2. 編譯：`android\gradlew.bat -I ..\.tmp\relocate-app-build.gradle assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`（4 個 `PLAY_UPLOAD_*` 簽章環境變數缺一不可；**不跑** `expo prebuild`）。
  3. 驗證：`node scripts\verify-apk-abi.cjs <apk> --require-abi=arm64-v8a`、`aapt2 dump badging`、`apksigner verify --print-certs`（V2 SHA-256 固定 `51766319dfd24ed0ed2b9ae07f9119aa8800223ae11717196a0a0c7153a52aa6`）。
  4. 交付：`node scripts\copy-apk-to-worksheet.cjs <versionName> <versionCode>` → 需 `COPY OK`。
  5. 定案複核（原始碼凍結後）：再跑一次 `assembleRelease`，要求 `:app:createBundleReleaseJsAndAssets`／
     `:app:packageRelease`／`:app:assembleRelease` 全部 `UP-TO-DATE`（⇒ 交付 APK ＝現行原始碼產物，免重建）；
     並跑 `node .tmp\r29-delivery-check.cjs`（四份副本同 sha256＋bundle 含本輪專屬字串）與
     `node .tmp\r29-source-freshness.cjs`（`NEWER_THAN_APK=0`）。展開說明見 `memory-bank/build-and-release.md` §5.1。
- 實機驗收一律由使用者安裝 APK（§6.1 不得啟動模擬器）。

## 工作時必守的三件事（詳見 `.clinerules`）

1. §6.1 不得啟動任何模擬器／模擬器驗證；實機驗收一律交由使用者安裝 APK。
2. §6.2 不得用 PowerShell 寫檔；檔案新增／修改一律用 `editor`，指令走 `cmd /c` 或 `.tmp/*.cmd`。
3. §6.5／§8 每次 release 建置後必須複製 APK 到桌面「工作表」（`COPY OK`），並同步更新
   `.clinerules` §8 與 `memory-bank/` 全部文件的建置路徑與方法。
