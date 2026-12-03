# 任務計畫 (plan.md)

| # | 步驟 | 狀態 |
|---|------|------|
| 1 | R136 盤點：R127 熱門路線三來源＋R111 relay server 現況（已讀 lib/popular-routes*、server/*、navigate.tsx） | DONE |
| 2 | R136 環境檢查：Node 版本＋ws 依賴（root hoisted／server/node_modules）→ 決定 relay 本機實測方式 |  |
| 3 | R136 relay 本機實測：啟動 server + 整合測試（join/publish/message/sos/track/healthz，.tmp/r136-relay-test.cjs） |  |
| 4 | R136 relay 部署就緒：Dockerfile／.dockerignore／fly.toml／render.yaml／ecosystem.config.cjs（PM2）＋README 部署章節（Render／Fly／VPS+TLS）＋根 package.json relay script |  |
| 5 | R136 精選路線幾何驗證：scripts/fetch-popular-routes.cjs（Brouter trekking 逐條驗證風櫃嘴／環大台北等 ~9 條的途經點 snap＋實距離） |  |
| 6 | R136 lib/popular-routes-curated.ts：精選路線資料＋匹配純函式；PopularRouteSource 加 "curated"（popular-routes.ts） |  |
| 7 | R136 聚合接線：popular-route-sources.ts 加入 curated 來源（首位、無網路、skippedReason 皆無） |  |
| 8 | R136 navigate.tsx：載入即自動列出精選路線；切換運動重列；點選精選 → fetchBikeRouteViaWaypoints 產生實際幾何 → 既有 parseGpx 流程；來源標籤＋載入中指示 |  |
| 9 | R136 i18n：13 語系 core-ui 新增 routes.popularSourceCurated／popularCuratedHint／popularCuratedLoading（冪等 Node 腳本） |  |
| 10 | R136 測試：新增 tests/popular-routes-curated.test.ts；更新 tests/popular-routes.test.ts 守衛（curated 接線＋13 語系鍵） |  |
| 11 | R136 驗證批次：tsc --noEmit／eslint .／vitest 全量／expo export web |  |
| 12 | R136 版號 bump 1.0.205/10205 → 1.0.206/10206（六處＋r108-verify-apks 斷言） |  |
| 13 | R136 三變體六任務建置（分離啟動＋守候腳本）→ VERIFY_ALL_OK／pika ×3 |  |
| 14 | R136 交付：APK COPY OK ×3＋zip ZIP OK ×3＋AAB COPY OK ×3＋凍結複核 UP-TO-DATE |  |
| 15 | R136 收尾：§7.6 清理＋§7.7 盤點＋記憶庫＋.clinerules §8.7x |  |
