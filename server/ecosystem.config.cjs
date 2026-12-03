/**
 * PM2 設定（R136；VPS 部署用）
 *
 * 使用：
 *   cd server && npm install
 *   pm2 start ecosystem.config.cjs
 *   pm2 save && pm2 startup    # 開機自啟
 */
module.exports = {
  apps: [
    {
      name: "bike-relay",
      script: "index.mjs",
      cwd: __dirname,
      env: {
        PORT: 8787,
      },
      autorestart: true,
      max_memory_restart: "300M",
      time: true,
    },
  ],
};