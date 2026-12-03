/**
 * 團騎（GroupRide）資料層 — R45
 *
 * @internal 目前**無 UI 消費者**（後端 relay 未導入，使用者 2026-10-07 決定維持本機版）。
 * 依「門面移除、底層保留」慣例保留純邏輯與型別，僅供 `tests/group-ride.test.ts` 驗證；
 * 未來接上後端時再實作 `GroupRideTransport` 並接線 UI。
 *
 * ⚠️ **重要範圍說明（請務必先讀）**
 *
 * 「即時看到隊友位置」與「車對車訊息發送」**需要後端 relay 服務**（帳號、房間、
 * 訊息轉發、位置廣播）。本專案是**純本機 App**，沒有伺服器，因此本模組只提供：
 *
 * 1. **資料模型**（`GroupRideMember`／`GroupRideMessage`）— 可直接序列化上傳。
 * 2. **傳輸介面**（`GroupRideTransport`）— 未來接上後端時只需實作這個介面。
 * 3. **純邏輯**（合併隊友狀態、訊息去重與排序、過期判定）— 可單獨單元測試。
 *
 * **本模組不會、也不能自行連線**；沒有設定後端端點時，UI 必須顯示「未連線」，
 * 不得以假資料模擬隊友或訊息。
 */

/** 隊友狀態多久沒更新就視為離線（ms）。 */
export const GROUP_RIDE_MEMBER_STALE_MS = 60_000;
/** 本機保留的訊息上限。 */
export const GROUP_RIDE_MAX_MESSAGES = 200;
/** 單則訊息長度上限。 */
export const GROUP_RIDE_MESSAGE_MAX_LENGTH = 200;
/** 房間代碼長度。 */
export const GROUP_RIDE_ROOM_CODE_LENGTH = 6;

export type GroupRideRole = "leader" | "mid" | "sweep" | "support";

/** 合法角色清單（領騎／中間／壓隊／保障車）。 */
export const GROUP_RIDE_ROLES: readonly GroupRideRole[] = [
  "leader",
  "mid",
  "sweep",
  "support",
];

/** 正規化角色；未知值回 "mid"。 */
export function normalizeGroupRideRole(value: unknown): GroupRideRole {
  return typeof value === "string" && (GROUP_RIDE_ROLES as readonly string[]).includes(value)
    ? (value as GroupRideRole)
    : "mid";
}

export interface GroupRideMember {
  id: string;
  name: string;
  /** 隊伍角色（本輪新增；舊資料缺此欄位視為 "mid"）。 */
  role: GroupRideRole;
  latitude: number;
  longitude: number;
  /** 目前速度（km/h）。 */
  speedKmh: number;
  /** 累計距離（m）。 */
  distanceM: number;
  /** 最後更新時間（ms）。 */
  updatedAtMs: number;
}

export type GroupRideMessageKind = "text" | "sos";

export interface GroupRideMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  sentAtMs: number;
  /** 訊息類型（本輪新增）；"sos" 為緊急求助，接收端需彈窗警示。 */
  kind: GroupRideMessageKind;
}


/** 傳輸層介面；實作需接上後端 relay（WebSocket／HTTP 輪詢皆可）。 */
export interface GroupRideTransport {
  /** 連線到指定房間（self 為自己的狀態）。 */
  connect(roomCode: string, self: GroupRideSelfState): Promise<void>;
  /** 斷線並釋放資源。 */
  disconnect(): Promise<void>;
  /** 廣播自己的狀態。 */
  publishSelf(member: GroupRideMember): Promise<void>;
  /** 發送一則訊息。 */
  sendMessage(message: GroupRideMessage): Promise<void>;
  /** 訂閱隊友狀態與訊息；回傳取消訂閱函式。 */
  subscribe(handlers: {
    onMembers: (members: GroupRideMember[]) => void;
    onMessage: (message: GroupRideMessage) => void;
    onError: (error: unknown) => void;
  }): () => void;
}

/** 加入房間時的自我狀態（transport 與伺服器協定共用）。 */
export interface GroupRideSelfState {
  id: string;
  name?: string;
  role?: string;
  latitude?: number;
  longitude?: number;
  speedKmh?: number;
  distanceM?: number;
}

function finiteOr(value: unknown, fallback: number): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

/** 房間代碼正規化（大寫英數，長度固定）；不合法時回 `null`。 */
export function normalizeRoomCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cleaned.length !== GROUP_RIDE_ROOM_CODE_LENGTH) return null;
  return cleaned;
}

/** 解析隊友清單；任何壞資料一律略過。 */
export function normalizeGroupRideMembers(value: unknown): GroupRideMember[] {
  if (!Array.isArray(value)) return [];
  const result: GroupRideMember[] = [];
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) continue;
    const record = entry as Record<string, unknown>;
    const id = record.id;
    const latitude = Number(record.latitude);
    const longitude = Number(record.longitude);
    if (
      typeof id !== "string" ||
      !id ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      continue;
    }
    result.push({
      id,
      name: typeof record.name === "string" ? record.name : id,
      role: normalizeGroupRideRole(record.role),
      latitude,
      longitude,
      speedKmh: finiteOr(record.speedKmh, 0),
      distanceM: finiteOr(record.distanceM, 0),
      updatedAtMs: finiteOr(record.updatedAtMs, 0),
    });
  }
  return result;
}

/** 隊友狀態是否已過期（視為離線）。 */
export function isGroupRideMemberStale(
  member: GroupRideMember,
  nowMs: number,
  staleMs: number = GROUP_RIDE_MEMBER_STALE_MS,
): boolean {
  if (!Number.isFinite(nowMs)) return false;
  return nowMs - member.updatedAtMs > staleMs;
}

/**
 * 合併隊友狀態：同一 id 以**較新**的更新時間勝出，並移除過期成員。
 *
 * 回傳值依 id 排序，確保 UI 不會因為陣列順序跳動而閃爍。
 */
export function mergeGroupRideMembers(
  existing: GroupRideMember[],
  incoming: GroupRideMember[],
  nowMs: number,
  staleMs: number = GROUP_RIDE_MEMBER_STALE_MS,
): GroupRideMember[] {
  const byId = new Map<string, GroupRideMember>();
  for (const member of [...existing, ...incoming]) {
    const current = byId.get(member.id);
    if (!current || member.updatedAtMs >= current.updatedAtMs) {
      byId.set(member.id, member);
    }
  }
  return [...byId.values()]
    .filter((member) => !isGroupRideMemberStale(member, nowMs, staleMs))
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** 建立一則訊息（自動截斷過長文字）；文字為空時回 `null`。 */
export function createGroupRideMessage(input: {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  sentAtMs: number;
  kind?: unknown;
}): GroupRideMessage | null {
  const text = input.text.trim().slice(0, GROUP_RIDE_MESSAGE_MAX_LENGTH);
  if (!text) return null;
  return {
    id: input.id,
    senderId: input.senderId,
    senderName: input.senderName,
    text,
    sentAtMs: finiteOr(input.sentAtMs, 0),
    kind: input.kind === "sos" ? "sos" : "text",
  };
}

/** 解析訊息清單；任何壞資料一律略過。 */
export function normalizeGroupRideMessages(value: unknown): GroupRideMessage[] {
  if (!Array.isArray(value)) return [];
  const result: GroupRideMessage[] = [];
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) continue;
    const record = entry as Record<string, unknown>;
    const message = createGroupRideMessage({
      id: typeof record.id === "string" ? record.id : "",
      senderId: typeof record.senderId === "string" ? record.senderId : "",
      senderName: typeof record.senderName === "string" ? record.senderName : "",
      text: typeof record.text === "string" ? record.text : "",
      sentAtMs: Number(record.sentAtMs),
      kind: record.kind,
    });
    if (message && message.id) result.push(message);
  }
  return result;
}

/**
 * 追加訊息：以 id 去重、依時間排序，並限制總數（保留最新）。
 */
export function appendGroupRideMessage(
  messages: GroupRideMessage[],
  message: GroupRideMessage,
  maxCount: number = GROUP_RIDE_MAX_MESSAGES,
): GroupRideMessage[] {
  const byId = new Map<string, GroupRideMessage>();
  for (const entry of [...messages, message]) {
    byId.set(entry.id, entry);
  }
  const limit = Math.max(1, Math.floor(maxCount));
  return [...byId.values()]
    .sort((a, b) => a.sentAtMs - b.sentAtMs)
    .slice(-limit);
}
