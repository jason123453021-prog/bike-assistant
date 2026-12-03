/**
 * 單車助手團騎 Relay — 純邏輯核心（無 I/O，可單獨單元測試）
 *
 * 房間制 WebSocket relay：隊友以 6 碼房間代碼加入，伺服器只負責
 * 「轉發」——不做帳號、不存歷史（in-memory）、不解析內容。
 *
 * 訊息協定（JSON over WS）：
 * - C→S：join / publish / message / leave / ping
 * - S→C：joined / members / message / event(join|leave|sos) / error / pong
 *
 * 依 `.clinerules` §3.2：Node 內建模組優先、明確型別（JSDoc）、
 * 所有輸入一律驗證與夾制，壞資料拒絕而不拋錯崩潰。
 */

/** 房間代碼長度。 */
export const ROOM_CODE_LENGTH = 6;
/** 每房間人數上限。 */
export const MAX_MEMBERS_PER_ROOM = 20;
/** 隊友狀態多久沒更新視為離線（ms）。 */
export const MEMBER_STALE_MS = 60_000;
/** 訊息文字長度上限。 */
export const MAX_MESSAGE_LENGTH = 200;
/** 每房間訊息速率限制：每視窗最多幾則。 */
export const MESSAGE_RATE_LIMIT = 10;
export const MESSAGE_RATE_WINDOW_MS = 10_000;
/** 成員顯示名稱長度上限。 */
export const MAX_NAME_LENGTH = 32;
/** 房間閒置多久後整間回收（ms）。 */
export const ROOM_IDLE_TTL_MS = 6 * 60 * 60 * 1000;

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * 產生 6 碼房間代碼（去除易混淆字元 I/O/0/1）。
 * @param {() => number} [random] 隨機數來源（測試可注入）。
 */
export function createRoomCode(random = Math.random) {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    code += ROOM_CODE_ALPHABET[Math.floor(random() * ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

/**
 * 正規化房間代碼：大寫英數、長度固定；不合法回 null。
 * @param {unknown} value
 */
export function normalizeRoomCode(value) {
  if (typeof value !== "string") return null;
  const cleaned = value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cleaned.length !== ROOM_CODE_LENGTH) return null;
  return cleaned;
}

/**
 * 建立空房間。
 * @param {string} code
 * @param {number} nowMs
 */
export function createRelayRoom(code, nowMs) {
  return {
    code,
    createdAtMs: nowMs,
    lastActivityAtMs: nowMs,
    members: new Map(),
    /** 每成員的訊息時間戳（速率限制用）。 */
    messageTimes: new Map(),
  };
}

function finiteOr(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clampName(value) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, MAX_NAME_LENGTH);
}

/** 合法角色；未知回 "mid"。 */
export function normalizeRole(value) {
  return value === "leader" || value === "sweep" || value === "support" ? value : "mid";
}

/**
 * 驗證並正規化成員狀態；不合法回 null。
 * @param {unknown} raw
 * @param {string} fallbackId
 * @param {number} nowMs
 */
export function normalizeMemberState(raw, fallbackId, nowMs) {
  if (!raw || typeof raw !== "object") return null;
  const rec = /** @type {Record<string, unknown>} */ (raw);
  const id = typeof rec.id === "string" && rec.id ? rec.id : fallbackId;
  if (!id) return null;
  const lat = Number(rec.latitude ?? rec.lat);
  const lon = Number(rec.longitude ?? rec.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return {
    id,
    name: clampName(rec.name) || id,
    role: normalizeRole(rec.role),
    latitude: lat,
    longitude: lon,
    speedKmh: Math.max(0, finiteOr(rec.speedKmh, 0)),
    distanceM: Math.max(0, finiteOr(rec.distanceM, 0)),
    updatedAtMs: nowMs,
  };
}

/**
 * 加入或更新成員；房間滿員且是新成員時回 "full"。
 * @param {{ members: Map<string, unknown>, lastActivityAtMs: number }} room
 * @param {unknown} raw
 * @param {string} fallbackId
 * @param {number} nowMs
 */
export function upsertMember(room, raw, fallbackId, nowMs) {
  const member = normalizeMemberState(raw, fallbackId, nowMs);
  if (!member) return "invalid";
  if (!room.members.has(member.id) && room.members.size >= MAX_MEMBERS_PER_ROOM) {
    return "full";
  }
  room.members.set(member.id, member);
  room.lastActivityAtMs = nowMs;
  return "ok";
}

/**
 * 移除成員；存在回 true。
 * @param {{ members: Map<string, unknown>, lastActivityAtMs: number }} room
 * @param {string} memberId
 * @param {number} nowMs
 */
export function removeMember(room, memberId, nowMs) {
  const existed = room.members.delete(memberId);
  if (existed) room.lastActivityAtMs = nowMs;
  return existed;
}

/**
 * 清除過期成員；回傳被移除的 id 清單。
 * @param {{ members: Map<string, unknown> }} room
 * @param {number} nowMs
 * @param {number} [staleMs]
 */
export function pruneStaleMembers(room, nowMs, staleMs = MEMBER_STALE_MS) {
  const removed = [];
  for (const [id, member] of room.members) {
    const m = /** @type {{ updatedAtMs: number }} */ (member);
    if (nowMs - m.updatedAtMs > staleMs) {
      room.members.delete(id);
      removed.push(id);
    }
  }
  return removed;
}

/**
 * 房間成員快照（依 id 排序，避免 UI 閃爍）。
 * @param {{ members: Map<string, unknown> }} room
 */
export function roomSnapshot(room) {
  return [...room.members.values()]
    .map((m) => {
      const member = /** @type {Record<string, unknown>} */ (m);
      return {
        id: member.id,
        name: member.name,
        role: member.role,
        latitude: member.latitude,
        longitude: member.longitude,
        speedKmh: member.speedKmh,
        distanceM: member.distanceM,
        updatedAtMs: member.updatedAtMs,
      };
    })
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));
}

/**
 * 驗證並正規化聊天／SOS 訊息；不合法回 null。
 * @param {unknown} raw
 * @param {string} senderId
 * @param {string} senderName
 * @param {number} nowMs
 */
export function normalizeRelayMessage(raw, senderId, senderName, nowMs) {
  if (!raw || typeof raw !== "object") return null;
  const rec = /** @type {Record<string, unknown>} */ (raw);
  const text = typeof rec.text === "string" ? rec.text.trim().slice(0, MAX_MESSAGE_LENGTH) : "";
  if (!text) return null;
  const kind = rec.kind === "sos" ? "sos" : "text";
  const id =
    typeof rec.id === "string" && rec.id
      ? rec.id.slice(0, 64)
      : `m-${nowMs.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
  return { id, senderId, senderName, text, kind, sentAtMs: nowMs };
}

/**
 * 訊息速率限制（每成員每視窗最多 MESSAGE_RATE_LIMIT 則）。
 * @param {{ messageTimes: Map<string, number[]> }} room
 * @param {string} memberId
 * @param {number} nowMs
 */
export function isMessageRateLimited(room, memberId, nowMs) {
  const times = (room.messageTimes.get(memberId) ?? []).filter(
    (ts) => nowMs - ts < MESSAGE_RATE_WINDOW_MS,
  );
  if (times.length >= MESSAGE_RATE_LIMIT) {
    room.messageTimes.set(memberId, times);
    return true;
  }
  times.push(nowMs);
  room.messageTimes.set(memberId, times);
  return false;
}

/**
 * 房間是否閒置過久應回收。
 * @param {{ lastActivityAtMs: number }} room
 * @param {number} nowMs
 */
export function isRoomIdleExpired(room, nowMs) {
  return nowMs - room.lastActivityAtMs > ROOM_IDLE_TTL_MS;
}

/**
 * 驗證 C→S 訊息外框；不合法回 null。
 * @param {unknown} raw
 */
export function normalizeIncomingFrame(raw) {
  if (!raw || typeof raw !== "object") return null;
  const rec = /** @type {Record<string, unknown>} */ (raw);
  if (typeof rec.type !== "string") return null;
  const allowed = ["join", "publish", "message", "leave", "ping"];
  if (!allowed.includes(rec.type)) return null;
  return /** @type {{ type: string, [key: string]: unknown }} */ (rec);
}

