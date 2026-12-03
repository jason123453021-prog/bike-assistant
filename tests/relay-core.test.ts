/**
 * 團騎 relay 純邏輯核心測試（本輪新增；直接測 server/relay-core.mjs）
 */
import { describe, expect, it } from "vitest";
import {
  createRelayRoom,
  createRoomCode,
  isMessageRateLimited,
  isRoomIdleExpired,
  MAX_MEMBERS_PER_ROOM,
  MEMBER_STALE_MS,
  normalizeIncomingFrame,
  normalizeMemberState,
  normalizeRelayMessage,
  normalizeRoomCode,
  pruneStaleMembers,
  removeMember,
  roomSnapshot,
  upsertMember,
  ROOM_CODE_LENGTH,
} from "../server/relay-core.mjs";

const T0 = 1_700_000_000_000;

function memberState(overrides: Record<string, unknown> = {}) {
  return {
    id: "m1",
    name: "阿明",
    role: "leader",
    latitude: 25.033,
    longitude: 121.565,
    speedKmh: 22,
    distanceM: 1_500,
    ...overrides,
  };
}

describe("房間代碼", () => {
  it("createRoomCode 產生 6 碼且不含易混淆字元", () => {
    for (let i = 0; i < 50; i += 1) {
      const code = createRoomCode();
      expect(code).toHaveLength(ROOM_CODE_LENGTH);
      expect(code).not.toMatch(/[IO01]/);
    }
  });

  it("normalizeRoomCode 只接受 6 碼英數", () => {
    expect(normalizeRoomCode("abc-234")).toBe("ABC234");
    expect(normalizeRoomCode("ABC23")).toBeNull();
    expect(normalizeRoomCode("ABC2345")).toBeNull();
    expect(normalizeRoomCode(123456)).toBeNull();
  });
});

describe("成員管理", () => {
  it("normalizeMemberState 驗證座標與夾制", () => {
    expect(normalizeMemberState(memberState(), "fb", T0)?.name).toBe("阿明");
    expect(normalizeMemberState({ ...memberState(), latitude: 999 }, "fb", T0)).toBeNull();
    expect(normalizeMemberState({ ...memberState(), longitude: "x" }, "fb", T0)).toBeNull();
    expect(normalizeMemberState(null, "fb", T0)).toBeNull();
    // 缺 id 時用 fallback
    expect(normalizeMemberState({ latitude: 1, longitude: 2 }, "fb", T0)?.id).toBe("fb");
    // 未知角色回 mid
    expect(normalizeMemberState({ ...memberState(), role: "x" }, "fb", T0)?.role).toBe("mid");
  });

  it("upsertMember：加入、更新、滿員拒絕", () => {
    const room = createRelayRoom("ABC234", T0);
    expect(upsertMember(room, memberState(), "", T0)).toBe("ok");
    expect(upsertMember(room, memberState({ speedKmh: 30 }), "", T0 + 1_000)).toBe("ok");
    expect(room.members.get("m1")?.speedKmh).toBe(30);
    for (let i = 0; i < MAX_MEMBERS_PER_ROOM - 1; i += 1) {
      upsertMember(room, memberState({ id: `x${i}` }), "", T0);
    }
    expect(upsertMember(room, memberState({ id: "newbie" }), "", T0)).toBe("full");
    expect(upsertMember(room, memberState({ latitude: "bad" }), "", T0)).toBe("invalid");
  });

  it("removeMember 回報是否存在", () => {
    const room = createRelayRoom("ABC234", T0);
    upsertMember(room, memberState(), "", T0);
    expect(removeMember(room, "m1", T0 + 1)).toBe(true);
    expect(removeMember(room, "m1", T0 + 2)).toBe(false);
  });

  it("pruneStaleMembers 移除過期成員", () => {
    const room = createRelayRoom("ABC234", T0);
    upsertMember(room, memberState(), "", T0);
    upsertMember(room, memberState({ id: "m2" }), "", T0 + MEMBER_STALE_MS - 1_000);
    const removed = pruneStaleMembers(room, T0 + MEMBER_STALE_MS + 1);
    expect(removed).toEqual(["m1"]);
    expect(roomSnapshot(room).map((m) => m.id)).toEqual(["m2"]);
  });

  it("roomSnapshot 依 id 排序", () => {
    const room = createRelayRoom("ABC234", T0);
    upsertMember(room, memberState({ id: "c" }), "", T0);
    upsertMember(room, memberState({ id: "a" }), "", T0);
    upsertMember(room, memberState({ id: "b" }), "", T0);
    expect(roomSnapshot(room).map((m) => m.id)).toEqual(["a", "b", "c"]);
  });
});

describe("訊息", () => {
  it("normalizeRelayMessage：截斷、kind、空文字拒絕", () => {
    const msg = normalizeRelayMessage({ id: "x", text: "  hi  ", kind: "sos" }, "m1", "阿明", T0);
    expect(msg).toEqual({
      id: "x",
      senderId: "m1",
      senderName: "阿明",
      text: "hi",
      kind: "sos",
      sentAtMs: T0,
    });
    expect(normalizeRelayMessage({ text: "   " }, "m1", "阿明", T0)).toBeNull();
    expect(normalizeRelayMessage("nope", "m1", "阿明", T0)).toBeNull();
    const long = normalizeRelayMessage({ text: "a".repeat(500) }, "m1", "阿明", T0);
    expect(long?.text).toHaveLength(200);
    // 缺 id 時自動產生
    expect(normalizeRelayMessage({ text: "hi" }, "m1", "阿明", T0)?.id).toBeTruthy();
  });

  it("速率限制：視窗內超過上限則拒絕", () => {
    const room = createRelayRoom("ABC234", T0);
    for (let i = 0; i < 10; i += 1) {
      expect(isMessageRateLimited(room, "m1", T0 + i)).toBe(false);
    }
    expect(isMessageRateLimited(room, "m1", T0 + 11)).toBe(true);
    // 視窗過後恢復
    expect(isMessageRateLimited(room, "m1", T0 + 10_001)).toBe(false);
    // 不同成員互不影響
    expect(isMessageRateLimited(room, "m2", T0 + 12)).toBe(false);
  });
});

describe("外框與回收", () => {
  it("normalizeIncomingFrame 只允許已知 type", () => {
    expect(normalizeIncomingFrame({ type: "join" })?.type).toBe("join");
    expect(normalizeIncomingFrame({ type: "hack" })).toBeNull();
    expect(normalizeIncomingFrame({})).toBeNull();
    expect(normalizeIncomingFrame("str")).toBeNull();
  });

  it("isRoomIdleExpired", () => {
    const room = createRelayRoom("ABC234", T0);
    expect(isRoomIdleExpired(room, T0 + 1_000)).toBe(false);
    expect(isRoomIdleExpired(room, T0 + 6 * 60 * 60 * 1000 + 1)).toBe(true);
  });
});
