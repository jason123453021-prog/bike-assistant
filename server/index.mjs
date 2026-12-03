/**
 * 單車助手團騎 Relay 伺服器（Node.js，無框架）
 *
 * 端點：
 * - WS `/ws`：團騎即時轉發（join / publish / message / leave）
 * - GET `/api/rooms/:code`：房間成員快照（JSON，供唯讀頁輪詢）
 * - GET `/track/:code`：唯讀追蹤頁（Leaflet CDN，親友免裝 App 即可看全隊位置）
 * - GET `/healthz`：健康檢查
 *
 * 啟動：`node server/index.mjs`（環境變數 PORT，預設 8787）
 * 依 `.clinerules` §3.2：node: 內建模組、async/await、不靜默吞錯。
 */
import { createServer } from "node:http";
// `ws` 是 CommonJS 套件，且不同版本匯出形狀不同：
// - ws 8.x：具名匯出 WebSocketServer（CJS 具名匯入在 Node 22+/24 偵測會失敗）
// - ws 7.x：module.exports 就是 WebSocket 類別本身（無 WebSocketServer 具名屬性）
// 因此一律預設匯入後以「優先取 WebSocketServer、退回模組本身」雙版本相容。
import wsPackage from "ws";
const WebSocketServer = wsPackage.WebSocketServer ?? wsPackage.Server ?? wsPackage;
import {
  createRelayRoom,
  isMessageRateLimited,
  isRoomIdleExpired,
  normalizeIncomingFrame,
  normalizeRelayMessage,
  normalizeRoomCode,
  pruneStaleMembers,
  removeMember,
  roomSnapshot,
  upsertMember,
} from "./relay-core.mjs";

const PORT = Number(process.env.PORT) || 8_787;

/** @type {Map<string, ReturnType<typeof createRelayRoom>>} */
const rooms = new Map();
/** @type {Map<string, Set<import("ws").WebSocket>>} */
const roomSockets = new Map();

function getOrCreateRoom(code, nowMs) {
  let room = rooms.get(code);
  if (!room) {
    room = createRelayRoom(code, nowMs);
    rooms.set(code, room);
    roomSockets.set(code, new Set());
  }
  return room;
}

function broadcast(roomCode, payload) {
  const sockets = roomSockets.get(roomCode);
  if (!sockets) return;
  const data = JSON.stringify(payload);
  for (const socket of sockets) {
    if (socket.readyState === socket.OPEN) {
      socket.send(data);
    }
  }
}

function sendTo(socket, payload) {
  if (socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
}

/** 週期清理：過期成員與閒置房間。 */
function sweep(nowMs) {
  for (const [code, room] of rooms) {
    const removed = pruneStaleMembers(room, nowMs);
    for (const memberId of removed) {
      broadcast(code, {
        type: "event",
        event: { kind: "leave", memberId, reason: "stale", atMs: nowMs },
      });
    }
    if (isRoomIdleExpired(room, nowMs)) {
      rooms.delete(code);
      roomSockets.delete(code);
      console.log(`[relay] 房間 ${code} 閒置回收`);
    }
  }
}
const sweepTimer = setInterval(() => sweep(Date.now()), 30_000);
// 允許 process 正常退出（計時器不阻止）。
sweepTimer.unref?.();

const httpServer = createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  res.setHeader("Access-Control-Allow-Origin", "*");

  if (req.method === "GET" && url.pathname === "/healthz") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }

  const apiMatch = /^\/api\/rooms\/([A-Za-z0-9]{6})$/.exec(url.pathname);
  if (req.method === "GET" && apiMatch) {
    const code = apiMatch[1].toUpperCase();
    const room = rooms.get(code);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        code,
        members: room ? roomSnapshot(room) : [],
        serverTimeMs: Date.now(),
      }),
    );
    return;
  }

  const trackMatch = /^\/track\/([A-Za-z0-9]{6})$/.exec(url.pathname);
  if (req.method === "GET" && trackMatch) {
    const code = trackMatch[1].toUpperCase();
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(buildTrackPage(code));
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not Found");
});

const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

wss.on("connection", (socket) => {
  /** @type {string | null} */
  let joinedRoom = null;
  /** @type {string | null} */
  let selfId = null;
  let selfName = "";

  socket.on("message", (data) => {
    let raw;
    try {
      raw = JSON.parse(String(data));
    } catch {
      sendTo(socket, { type: "error", code: "bad_json" });
      return;
    }
    const frame = normalizeIncomingFrame(raw);
    if (!frame) {
      sendTo(socket, { type: "error", code: "bad_frame" });
      return;
    }
    const nowMs = Date.now();

    if (frame.type === "ping") {
      sendTo(socket, { type: "pong", serverTimeMs: nowMs });
      return;
    }

    if (frame.type === "join") {
      const code = normalizeRoomCode(frame.room);
      if (!code) {
        sendTo(socket, { type: "error", code: "bad_room" });
        return;
      }
      const room = getOrCreateRoom(code, nowMs);
      const result = upsertMember(room, frame.self, "", nowMs);
      if (result === "full") {
        sendTo(socket, { type: "error", code: "room_full" });
        return;
      }
      if (result === "invalid") {
        sendTo(socket, { type: "error", code: "bad_self" });
        return;
      }
      // 換房時先從舊房移除。
      if (joinedRoom && joinedRoom !== code && selfId) {
        detachSocket(joinedRoom, selfId, socket, nowMs);
      }
      joinedRoom = code;
      const self = /** @type {Record<string, unknown> | undefined} */ (frame.self);
      const requestedId = typeof self?.id === "string" ? self.id : "";
      const member = requestedId ? room.members.get(requestedId) : undefined;
      selfId = member ? member.id : "";
      selfName = member ? member.name : "";
      roomSockets.get(code)?.add(socket);
      sendTo(socket, { type: "joined", room: code, selfId, members: roomSnapshot(room) });
      broadcast(code, { type: "members", members: roomSnapshot(room) });
      broadcast(code, {
        type: "event",
        event: { kind: "join", memberId: selfId, memberName: selfName, atMs: nowMs },
      });
      return;
    }

    if (!joinedRoom || !selfId) {
      sendTo(socket, { type: "error", code: "not_joined" });
      return;
    }
    const room = rooms.get(joinedRoom);
    if (!room) {
      sendTo(socket, { type: "error", code: "room_gone" });
      return;
    }

    if (frame.type === "publish") {
      const result = upsertMember(
        room,
        { ...(frame.state ?? {}), id: selfId, name: selfName },
        selfId,
        nowMs,
      );
      if (result === "ok") {
        broadcast(joinedRoom, { type: "members", members: roomSnapshot(room) });
      }
      return;
    }

    if (frame.type === "message") {
      if (isMessageRateLimited(room, selfId, nowMs)) {
        sendTo(socket, { type: "error", code: "rate_limited" });
        return;
      }
      const message = normalizeRelayMessage(frame.message, selfId, selfName, nowMs);
      if (!message) {
        sendTo(socket, { type: "error", code: "bad_message" });
        return;
      }
      broadcast(joinedRoom, { type: "message", message });
      if (message.kind === "sos") {
        broadcast(joinedRoom, {
          type: "event",
          event: {
            kind: "sos",
            memberId: selfId,
            memberName: selfName,
            text: message.text,
            atMs: nowMs,
          },
        });
      }
      return;
    }

    if (frame.type === "leave") {
      detachSocket(joinedRoom, selfId, socket, nowMs);
      joinedRoom = null;
      selfId = null;
    }
  });

  socket.on("close", () => {
    if (joinedRoom && selfId) {
      detachSocket(joinedRoom, selfId, socket, Date.now());
    }
  });
});

function detachSocket(roomCode, memberId, socket, nowMs) {
  const room = rooms.get(roomCode);
  roomSockets.get(roomCode)?.delete(socket);
  if (!room) return;
  const existed = removeMember(room, memberId, nowMs);
  if (existed) {
    broadcast(roomCode, { type: "members", members: roomSnapshot(room) });
    broadcast(roomCode, {
      type: "event",
      event: { kind: "leave", memberId, reason: "disconnect", atMs: nowMs },
    });
  }
}

/** 唯讀追蹤頁（Leaflet CDN＋5 秒輪詢；親友免裝 App）。 */
function buildTrackPage(code) {
  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>單車助手・團騎追蹤 ${code}</title>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
  html, body, #map { height: 100%; margin: 0; }
  #bar { position: absolute; top: 8px; left: 8px; z-index: 1000; background: rgba(20,24,32,.85);
         color: #fff; padding: 6px 10px; border-radius: 8px; font: 13px/1.4 system-ui; }
</style>
</head>
<body>
<div id="bar">房間 ${code}・每 5 秒更新</div>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  const map = L.map('map');
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '© OpenStreetMap contributors'
  }).addTo(map);
  const layer = L.layerGroup().addTo(map);
  let fitted = false;
  async function refresh() {
    try {
      const res = await fetch('/api/rooms/${code}');
      const data = await res.json();
      layer.clearLayers();
      const bounds = [];
      for (const m of data.members) {
        const marker = L.circleMarker([m.latitude, m.longitude], {
          radius: 9, color: '#007AFF', fillColor: '#007AFF', fillOpacity: 0.9, weight: 2
        }).addTo(layer);
        marker.bindTooltip(m.name + '（' + m.role + '）', { permanent: true, direction: 'top' });
        bounds.push([m.latitude, m.longitude]);
      }
      if (bounds.length && !fitted) { map.fitBounds(bounds, { padding: [40, 40] }); fitted = true; }
      else if (bounds.length) { map.panTo(bounds[0]); }
    } catch (e) { /* 下一次輪詢再試 */ }
  }
  refresh();
  setInterval(refresh, 5000);
</script>
</body>
</html>`;
}

httpServer.listen(PORT, () => {
  console.log(`[relay] 單車助手團騎 relay 已啟動：http://0.0.0.0:${PORT}`);
  console.log(`[relay] WS 端點：ws://<host>:${PORT}/ws`);
  console.log(`[relay] 唯讀追蹤頁：http://<host>:${PORT}/track/<房間代碼>`);
});


