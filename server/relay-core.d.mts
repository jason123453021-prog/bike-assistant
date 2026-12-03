/**
 * `server/relay-core.mjs` 的型別宣告（供 tests/*.test.ts 匯入）。
 */
export declare const ROOM_CODE_LENGTH: number;
export declare const MAX_MEMBERS_PER_ROOM: number;
export declare const MEMBER_STALE_MS: number;
export declare const MAX_MESSAGE_LENGTH: number;
export declare const MESSAGE_RATE_LIMIT: number;
export declare const MESSAGE_RATE_WINDOW_MS: number;
export declare const MAX_NAME_LENGTH: number;
export declare const ROOM_IDLE_TTL_MS: number;

export declare function createRoomCode(random?: () => number): string;
export declare function normalizeRoomCode(value: unknown): string | null;

export interface RelayRoom {
  code: string;
  createdAtMs: number;
  lastActivityAtMs: number;
  members: Map<string, RelayMember>;
  messageTimes: Map<string, number[]>;
}

export interface RelayMember {
  id: string;
  name: string;
  role: "leader" | "mid" | "sweep" | "support";
  latitude: number;
  longitude: number;
  speedKmh: number;
  distanceM: number;
  updatedAtMs: number;
}

export declare function createRelayRoom(code: string, nowMs: number): RelayRoom;
export declare function normalizeRole(value: unknown): "leader" | "mid" | "sweep" | "support";
export declare function normalizeMemberState(
  raw: unknown,
  fallbackId: string,
  nowMs: number,
): RelayMember | null;
export declare function upsertMember(
  room: RelayRoom,
  raw: unknown,
  fallbackId: string,
  nowMs: number,
): "ok" | "full" | "invalid";
export declare function removeMember(
  room: RelayRoom,
  memberId: string,
  nowMs: number,
): boolean;
export declare function pruneStaleMembers(
  room: RelayRoom,
  nowMs: number,
  staleMs?: number,
): string[];
export declare function roomSnapshot(room: RelayRoom): RelayMember[];
export declare function normalizeRelayMessage(
  raw: unknown,
  senderId: string,
  senderName: string,
  nowMs: number,
): {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  kind: "text" | "sos";
  sentAtMs: number;
} | null;
export declare function isMessageRateLimited(
  room: RelayRoom,
  memberId: string,
  nowMs: number,
): boolean;
export declare function isRoomIdleExpired(room: RelayRoom, nowMs: number): boolean;
export declare function normalizeIncomingFrame(
  raw: unknown,
): { type: string; [key: string]: unknown } | null;
