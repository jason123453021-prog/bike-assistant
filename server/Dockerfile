# 單車助手・團騎 Relay 伺服器（R136 部署就緒）
# 建置：docker build -t bike-relay ./server
# 執行：docker run -p 8787:8787 bike-relay
FROM node:22-alpine

WORKDIR /app

# 先複製 package.json 安裝依賴（利用 Docker layer 快取）
COPY package.json ./
RUN npm install --omit=dev

COPY index.mjs relay-core.mjs ./

ENV PORT=8787
EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s \
  CMD wget -qO- http://127.0.0.1:${PORT}/healthz || exit 1

CMD ["node", "index.mjs"]