# 單車助手・團騎 Relay 伺服器

房間制 WebSocket relay：**只轉發、不存檔**（in-memory）。提供隊友即時位置共享、
文字聊天、SOS 轉發、加入／離開事件，以及**唯讀追蹤頁**（親友免裝 App 用瀏覽器看全隊位置）。

## 端點

| 端點 | 說明 |
| --- | --- |
| `WS /ws` | 團騎即時轉發（協定見 `relay-core.mjs` 頂部註解） |
| `GET /api/rooms/:code` | 房間成員快照 JSON（供唯讀頁輪詢） |
| `GET /track/:code` | 唯讀追蹤頁（Leaflet，每 5 秒輪詢） |
| `GET /healthz` | 健康檢查 |

## 本機執行（LAN 測試）

```bash
cd server
npm install
npm start          # 預設 PORT=8787
```

手機與電腦同一 Wi-Fi 時，App 內「團騎」頁的 Relay 位址填：
`ws://<電腦的區網 IP>:8787/ws`（例如 `ws://192.168.1.100:8787/ws`）。
唯讀追蹤頁：`http://<電腦的區網 IP>:8787/track/<房間代碼>`。

## 雲端部署（正式使用；R136 部署就緒）

任何能跑 Node.js ≥20 的主機皆可。以下依「最快上線」排序：

### 方式 1：Render（免費，約 5 分鐘）

1. Render Dashboard → **New → Web Service** → 連接本 repo
2. **Root Directory** 填 `server`、**Build Command** 填 `npm install`、**Start Command** 填 `npm start`
3. Health Check Path 填 `/healthz` → Create Web Service
4. 完成後取得網址 `https://bike-relay-xxxx.onrender.com`
   → App 內「團騎」頁 Relay 位址填 **`wss://bike-relay-xxxx.onrender.com/ws`**
   （也可直接用 `server/render.yaml` 走 Blueprint）
- ⚠️ Free 方案閒置約 15 分鐘休眠＝房間清空；正式使用建議升級 starter（常駐）。

### 方式 2：Fly.io（常駐，約 5 分鐘）

```bash
cd server
fly launch --no-deploy     # 會依 fly.toml 帶入設定；區域選 hkg／nrt
fly deploy
fly status                 # 取得網址
```
App 內填 `wss://bike-relay-<你的app名>.fly.dev/ws`（TLS 由平台內建）。

### 方式 3：自有 VPS（PM2 + Caddy TLS）

```bash
cd server && npm install
pm2 start ecosystem.config.cjs && pm2 save && pm2 startup
# Caddy 反向代理（自動簽發 TLS）：
#   bike-relay.example.com {
#     reverse_proxy 127.0.0.1:8787
#   }
```
App 內填 `wss://bike-relay.example.com/ws`。

### 方式 4：Docker

```bash
docker build -t bike-relay ./server
docker run -d -p 8787:8787 --name bike-relay bike-relay
```

### 本機／區網測試（立即可用）

```bash
# 於專案根目錄（ws 依賴已 hoisted；正式部署請在 server/ 內 npm install 取得 8.x）
pnpm relay                 # 即 node server/index.mjs，PORT 預設 8787
```
手機與電腦同一 Wi-Fi 時，App 內「團騎」頁的 Relay 位址填：
`ws://<電腦的區網 IP>:8787/ws`（例如 `ws://192.168.1.100:8787/ws`）。
唯讀追蹤頁：`http://<電腦的區網 IP>:8787/track/<房間代碼>`。

### 相容性說明（R136 修復）

- 伺服器以 `wsPackage.WebSocketServer ?? wsPackage.Server ?? wsPackage` 三重 fallback
  取得 WebSocketServer——**ws 8.x（server/package.json 宣告）與 ws 7.5.x（root hoisted）皆可運作**。
- 正式部署時平台會依 `server/package.json` 安裝 `ws@^8.18`，行為一致。

### 安全提醒

- 此 relay 無帳號系統，知道 6 碼房間代碼即可加入；代碼空間約 36⁶（不含易混淆字元），
  對外部署建議放在反向代理後並視需要加 IP 限流。
- **TLS（wss://）是正式使用的最低要求**——未加密的 ws:// 會讓位置以明文經過網路。

## 資料與隱私

- 位置資料只在記憶體，成員 60 秒無更新即移除；房間閒置 6 小時整間回收。
- 伺服器不落盤、不記錄軌跡、不做帳號。
