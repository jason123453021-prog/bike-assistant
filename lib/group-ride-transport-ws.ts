/**
 * 團騎 WebSocket 傳輸層 — 實作 `GroupRideTransport` 介面（本輪新增）
 *
 * 對接 `server/index.mjs` 的 relay（房間制、只轉發）。React Native 內建
 * `WebSocket` 即可使用，不需額外依賴。
 *
 * 協定（JSON over WS，與 relay-core.mjs 一致）：
 * - C→S：join / publish / message / leave / ping
 * - S→C：joined / members / message / event / error / pong
 *
 * 編解碼函式為**純函式**並導出，可單獨單元測試；socket 以工廠注入，
 * 測試可用假的 socket 驗證連線狀態機。
 *
 * 依 `.clinerules` §3.1：顯式型別、不使用 `any`（socket 事件以最小介面描述）。
 */
import {
  createGroupRideMessage,
  normalizeGroupRideMembers,
  type GroupRideMember,
  type GroupRideMessage,
  type GroupRideSelfState,
  type GroupRideTransport,
} from "./group-ride";
import { reportRecoverableIssue } from "./release-safe-log";

export type { GroupRideSelfState };

// ─── 協定編碼（C→S）────────────────────────────────────────────────────────

export function encodeJoin(roomCode: string, self: GroupRideSelfState): string {
  return JSON.stringify({ type: "join", room: roomCode, self });
}

export function encodePublish(self: GroupRideSelfState): string {
  return JSON.stringify({ type: "publish", state: self });
}

export function encodeMessage(message: GroupRideMessage): string {
  return JSON.stringify({ type: "message", message });
}

export function encodeLeave(): string {
  return JSON.stringify({ type: "leave" });
}

export function encodePing(): string {
  return JSON.stringify({ type: "ping" });
}

// ─── 協定解碼（S→C）────────────────────────────────────────────────────────

export type GroupRideServerEvent =
  | { kind: "join"; memberId: string; memberName?: string; atMs: number }
  | { kind: "leave"; memberId: string; reason?: string; atMs: number }
  | { kind: "sos"; memberId: string; memberName?: string; text?: string; atMs: number };

export type GroupRideServerFrame =
  | { type: "joined"; room: string; selfId: string; members: GroupRideMember[] }
  | { type: "members"; members: GroupRideMember[] }
  | { type: "message"; message: GroupRideMessage }
  | { type: "event"; event: GroupRideServerEvent }
  | { type: "error"; code: string }
  | { type: "pong"; serverTimeMs: number };

/** 解析伺服器框架；壞資料回 null（不拋錯）。 */
export function decodeServerFrame(raw: unknown): GroupRideServerFrame | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  switch (record.type) {
    case "joined":
    case "members": {
      const members = normalizeGroupRideMembers(record.members);
      if (record.type === "members") {
        return { type: "members", members };
      }
      return {
        type: "joined",
        members,
        room: typeof record.room === "string" ? record.room : "",
        selfId: typeof record.selfId === "string" ? record.selfId : "",
      };
    }
    case "message": {
      const inner = record.message;
      if (!inner || typeof inner !== "object") return null;
      const m = inner as Record<string, unknown>;
      const message = createGroupRideMessage({
        id: typeof m.id === "string" ? m.id : "",
        senderId: typeof m.senderId === "string" ? m.senderId : "",
        senderName: typeof m.senderName === "string" ? m.senderName : "",
        text: typeof m.text === "string" ? m.text : "",
        sentAtMs: Number(m.sentAtMs),
        kind: m.kind,
      });
      if (!message) return null;
      return { type: "message", message };
    }
    case "event": {
      const inner = record.event;
      if (!inner || typeof inner !== "object") return null;
      const e = inner as Record<string, unknown>;
      const kind = e.kind;
      if (kind !== "join" && kind !== "leave" && kind !== "sos") return null;
      return {
        type: "event",
        event: {
          kind,
          memberId: typeof e.memberId === "string" ? e.memberId : "",
          memberName: typeof e.memberName === "string" ? e.memberName : undefined,
          reason: typeof e.reason === "string" ? e.reason : undefined,
          text: typeof e.text === "string" ? e.text : undefined,
          atMs: Number(e.atMs) || 0,
        },
      };
    }
    case "error":
      return { type: "error", code: typeof record.code === "string" ? record.code : "unknown" };
    case "pong":
      return { type: "pong", serverTimeMs: Number(record.serverTimeMs) || 0 };
    default:
      return null;
  }
}

// ─── 最小 socket 介面（RN WebSocket 相容；測試可注入假 socket）──────────────

export interface GroupRideSocketLike {
  send(data: string): void;
  close(code?: number, reason?: string): void;
  readyState: number;
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: (() => void) | null;
  onerror: (() => void) | null;
}

export type GroupRideSocketFactory = (url: string) => GroupRideSocketLike;

/** RN 內建 WebSocket 工廠。 */
export const defaultSocketFactory: GroupRideSocketFactory = (url) => {
  const socket = new WebSocket(url);
  return socket as unknown as GroupRideSocketLike;
};

/** readyState === OPEN（RN 與瀏覽器一致）。 */
const SOCKET_OPEN = 1;

export type GroupRideConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "closed"
  | "error";

/**
 * 房間制 WebSocket transport。
 *
 * `connect()` 解析為 joined（成功）或拋出錯誤；`subscribe()` 於連線後
 * 持續接收 members／message／event。
 */
export class GroupRideWebSocketTransport implements GroupRideTransport {
  private readonly url: string;
  private readonly socketFactory: GroupRideSocketFactory;
  private socket: GroupRideSocketLike | null = null;
  private status: GroupRideConnectionStatus = "idle";
  private handlers: {
    onMembers: (members: GroupRideMember[]) => void;
    onMessage: (message: GroupRideMessage) => void;
    onError: (error: unknown) => void;
    onEvent?: (event: GroupRideServerEvent) => void;
  } | null = null;

  constructor(url: string, socketFactory: GroupRideSocketFactory = defaultSocketFactory) {
    this.url = url;
    this.socketFactory = socketFactory;
  }

  connect(roomCode: string, self: GroupRideSelfState): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.socket) {
        this.socket.close();
        this.socket = null;
      }
      this.status = "connecting";
      let settled = false;
      const socket = this.socketFactory(this.url);
      this.socket = socket;

      const fail = (error: unknown) => {
        if (settled) return;
        settled = true;
        this.status = "error";
        reject(error instanceof Error ? error : new Error(String(error)));
      };

      socket.onopen = () => {
        socket.send(encodeJoin(roomCode, self));
      };
      socket.onmessage = (event) => {
        let parsed: unknown;
        try {
          parsed = JSON.parse(typeof event.data === "string" ? event.data : String(event.data));
        } catch {
          return;
        }
        const frame = decodeServerFrame(parsed);
        if (!frame) return;
        if (frame.type === "joined") {
          settled = true;
          this.status = "connected";
          resolve();
          this.handlers?.onMembers(frame.members);
          return;
        }
        this.dispatchFrame(frame);
      };
      socket.onerror = () => {
        fail(new Error("group-ride-ws-error"));
      };
      socket.onclose = () => {
        if (this.status === "connected") {
          this.status = "closed";
          this.handlers?.onError(new Error("group-ride-ws-closed"));
        } else {
          fail(new Error("group-ride-ws-closed-before-joined"));
        }
      };
    });
  }

  private dispatchFrame(frame: GroupRideServerFrame): void {
    switch (frame.type) {
      case "members":
        this.handlers?.onMembers(frame.members);
        break;
      case "message":
        this.handlers?.onMessage(frame.message);
        break;
      case "event":
        this.handlers?.onEvent?.(frame.event);
        break;
      case "error":
        this.handlers?.onError(new Error(`group-ride-server:${frame.code}`));
        break;
      default:
        break;
    }
  }

  async publishSelf(member: GroupRideMember): Promise<void> {
    const socket = this.socket;
    if (!socket || socket.readyState !== SOCKET_OPEN) return;
    socket.send(
      encodePublish({
        id: member.id,
        name: member.name,
        role: member.role,
        latitude: member.latitude,
        longitude: member.longitude,
        speedKmh: member.speedKmh,
        distanceM: member.distanceM,
      }),
    );
  }

  async sendMessage(message: GroupRideMessage): Promise<void> {
    const socket = this.socket;
    if (!socket || socket.readyState !== SOCKET_OPEN) {
      reportRecoverableIssue("[GroupRide] 未連線無法發送訊息", new Error("not-connected"));
      return;
    }
    socket.send(encodeMessage(message));
  }

  subscribe(handlers: {
    onMembers: (members: GroupRideMember[]) => void;
    onMessage: (message: GroupRideMessage) => void;
    onError: (error: unknown) => void;
    onEvent?: (event: GroupRideServerEvent) => void;
  }): () => void {
    this.handlers = handlers;
    return () => {
      if (this.handlers === handlers) this.handlers = null;
    };
  }

  async disconnect(): Promise<void> {
    const socket = this.socket;
    this.socket = null;
    this.status = "idle";
    this.handlers = null;
    if (socket) {
      try {
        if (socket.readyState === SOCKET_OPEN) socket.send(encodeLeave());
      } catch (error) {
        reportRecoverableIssue("[GroupRide] 送出 leave 失敗", error);
      }
      socket.close();
    }
  }

  /** 目前連線狀態（供 UI 顯示）。 */
  getStatus(): GroupRideConnectionStatus {
    return this.status;
  }
}

