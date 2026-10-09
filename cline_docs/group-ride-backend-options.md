# 團騎後端方案評估與決策紀錄

- 建立時間：2026-10-07（R45 後續）
- 狀態：**已決策 — 暫不導入後端，維持本機版**
- 決策者：使用者

## 一、決策

**暫不導入後端。** 團騎的「車對車訊息發送」與「隊友即時位置」維持**未實作**，
只保留 R45 已交付的資料層（`lib/group-ride.ts`）。

理由（使用者選擇）：目前不需要，且導入後端會帶來帳號、隱私政策與維運成本。

## 二、目前程式狀態（不需任何改動）

- `lib/group-ride.ts` 已提供：
  - 資料模型：`GroupRideMember`、`GroupRideMessage`
  - 傳輸介面：`GroupRideTransport`（`connect`／`disconnect`／`publishSelf`／`sendMessage`／`subscribe`）
  - 純邏輯：`normalizeRoomCode`、`normalizeGroupRideMembers`、`isGroupRideMemberStale`、
    `mergeGroupRideMembers`、`createGroupRideMessage`、`normalizeGroupRideMessages`、`appendGroupRideMessage`
- 測試：`tests/group-ride.test.ts`（8 tests，全通過）
- **UI 未實作**：App 內沒有任何團騎畫面，也不會以假資料模擬隊友或訊息（依 `.clinerules` §4.2 與
  `memory-bank/systemPatterns.md` 的「本機 vs 後端的界線」）。
- **未來接後端時只需實作 `GroupRideTransport` 介面**，其餘（資料模型、純邏輯、測試）不需改動。

## 三、免費方案調查結果（2026-10-07 查證，額度會變動，使用前請重新確認）

| 方案 | 免費額度（查證當下） | 需要使用者做的事 | 是否需改原生 | 隱私 |
| --- | --- | --- | --- | --- |
| **Cloudflare Workers + Durable Objects** | 10 萬請求/日；WebSocket 訊息以 **1/20** 計（≈200 萬則/日）；**閒置且可 Hibernation 的 DO 不計 duration**；免費方案僅支援 SQLite 後端 | 註冊 Cloudflare ＋ `wrangler deploy` | ❌ 不用（RN 內建 `fetch`／`WebSocket`） | 僅自家 Worker 可見 |
| **Firebase Realtime Database** | 1 GB 儲存、**360 MB/日**下載（≈10 GB/月）；Blaze 含 Spark 的免額度 | 註冊 Google ＋ 建專案 ＋ 放 `google-services.json` | ⚠️ **要**（`@react-native-firebase` 為原生模組 → 必須 `expo prebuild`） | Google 伺服器 |
| **Ably** | **600 萬則訊息/月**、200 並行連線、500 則/秒；**Ably Chat（群聊）＋ Ably Spaces（成員位置）含在免費方案** | 註冊 Ably ＋ 取得 API key | ❌ 不用（純 JS SDK） | Ably 伺服器；⚠️ **API key 為密鑰**，放進 App 有外洩風險 |
| **Supabase Realtime** | 500 MB DB、5 GB 流量、5 萬 MAU、2 個專案；⚠️ **免費專案閒置 1 週會被暫停** | 註冊 Supabase ＋ 建表 ＋ RLS | ❌ 不用 | Supabase 伺服器 |
| **ntfy.sh／公開 MQTT**（零註冊） | 無需註冊；官方文件明言「**topic 本身就是密碼**」 | 無 | ❌ 不用 | ❌ **主題公開**，猜中即可讀取位置 |

### 若未來要選，建議順序

1. **Cloudflare Workers + Durable Objects** — 本專案刻意不跑 `expo prebuild`，此方案不需改原生；
   免費額度對團騎用途綽綽有餘（5 人 × 每 5 秒 × 4 小時 ≈ 1.4 萬則訊息 ≈ 免費額度 0.7%）；
   App 內不需放任何密鑰（Worker 網址公開，房間代碼即共享秘密）。
2. **Ably** — 免費方案直接內建群聊與成員位置，開發最快；但 API key 需放進 App（建議改用 token auth）。
3. **Firebase RTDB** — 程式碼最少，但會逼出 `expo prebuild`（會刪除 `android/` 的簽章設定，見 `.clinerules` §8.2）。
4. **ntfy.sh／公開 MQTT** — 零註冊可立即實作，但**主題公開**，位置資料有被讀取風險，不建議用於真實位置共享。

## 四、導入後端時必須一併處理的事項

1. **隱私政策**：位置資料離開裝置；上架 Google Play 需附隱私政策與資料安全表單。
2. **房間代碼**：`normalizeRoomCode` 已限定 6 碼大寫英數；後端需驗證房間存在與人數上限。
3. **資料保存**：位置與訊息應在騎乘結束後自動清除（後端 TTL），不得長期留存。
4. **速率限制**：後端需限制每房間的訊息頻率，避免免費額度被單一使用者耗盡。
5. **失敗處理**：依 `.clinerules` §4.2，連線失敗一律以 `reportRecoverableIssue` 回報，不得靜默忽略。
6. **UI 誠實性**：未連線時必須顯示「未連線」，**不得**以假資料模擬隊友或訊息。
