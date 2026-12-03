/**
 * 團騎 WebSocket 傳輸層測試（本輪新增；以注入的假 socket 驗證狀態機）
 */
import { describe, expect, it } from "vitest";
import {
  decodeServerFrame,
  encodeJoin,
  encodeLeave,
  encodeMessage,
  encodePublish,
  GroupRideWebSocketTransport,
  type GroupRideSocketLike,
} from "../lib/group-ride-transport-ws";
import { createGroupRideMessage, type GroupRideMember } from "../lib/group-ride";

function member(overrides: Partial<GroupRideMember> = {}): GroupRideMember {
  return {
    id: "m1",
    name: "阿明",
    role: "leader",
    latitude: 25.03,
    longitude: 121.56,
    speedKmh: 20,
    distanceM: 1_000,
    updatedAtMs: 1_700_000_000_000,
    ...overrides,
  };
}

/** 可程式化的假 socket。 */
function makeFakeSocket() {
  const sent: string[] = [];
  const socket: GroupRideSocketLike & { sent: string[] } = {
    readyState: 1,
    sent,
    send(data: string) {
      sent.push(data);
    },
    close() {
      socket.onclose?.();
    },
    onopen: null,
    onmessage: null,
    onclose: null,
    onerror: null,
  };
  return socket;
}

describe("協定編碼", () => {
  it("join / publish / message / leave 的 JSON 外框", () => {
    expect(JSON.parse(encodeJoin("ABC234", { id: "u1", name: "阿明" }))).toEqual({
      type: "join",
      room: "ABC234",
      self: { id: "u1", name: "阿明" },
    });
    expect(JSON.parse(encodePublish({ id: "u1", name: "阿明", latitude: 25 })).type).toBe("publish");
    const msg = createGroupRideMessage({
      id: "x",
      senderId: "u1",
      senderName: "阿明",
      text: "hi",
      sentAtMs: 1,
      kind: "sos",
    })!;
    expect(JSON.parse(encodeMessage(msg)).message.kind).toBe("sos");
    expect(JSON.parse(encodeLeave()).type).toBe("leave");
  });
});

describe("協定解碼", () => {
  it("members / joined / message / event / error / pong", () => {
    const membersFrame = decodeServerFrame({ type: "members", members: [member()] });
    expect(membersFrame?.type).toBe("members");
    if (membersFrame?.type === "members") {
      expect(membersFrame.members[0].role).toBe("leader");
    }
    const joined = decodeServerFrame({
      type: "joined",
      room: "ABC234",
      selfId: "u1",
      members: [],
    });
    expect(joined?.type).toBe("joined");
    const message = decodeServerFrame({
      type: "message",
      message: { id: "m", senderId: "u1", senderName: "n", text: "hi", sentAtMs: 1 },
    });
    expect(message?.type).toBe("message");
    const sos = decodeServerFrame({
      type: "event",
      event: { kind: "sos", memberId: "u1", atMs: 1 },
    });
    expect(sos?.type).toBe("event");
    expect(decodeServerFrame({ type: "error", code: "room_full" })?.type).toBe("error");
    expect(decodeServerFrame({ type: "pong", serverTimeMs: 5 })?.type).toBe("pong");
    // 壞資料
    expect(decodeServerFrame(null)).toBeNull();
    expect(decodeServerFrame({ type: "unknown" })).toBeNull();
    expect(decodeServerFrame({ type: "message", message: { text: "" } })).toBeNull();
    expect(decodeServerFrame({ type: "event", event: { kind: "hack" } })).toBeNull();
  });
});

describe("GroupRideWebSocketTransport 狀態機", () => {
  it("connect 成功後收到 joined；publish 與 message 走 socket", async () => {
    const socket = makeFakeSocket();
    const transport = new GroupRideWebSocketTransport("ws://test/ws", () => socket);
    const receivedMembers: GroupRideMember[][] = [];
    transport.subscribe({
      onMembers: (m) => receivedMembers.push(m),
      onMessage: () => undefined,
      onError: () => undefined,
    });
    const pending = transport.connect("ABC234", { id: "u1", name: "阿明" });
    socket.onopen?.();
    // 模擬伺服器回 joined
    socket.onmessage?.({
      data: JSON.stringify({
        type: "joined",
        room: "ABC234",
        selfId: "u1",
        members: [member()],
      }),
    });
    await pending;
    expect(transport.getStatus()).toBe("connected");
    // join 外框已送出
    expect(JSON.parse(socket.sent[0]).type).toBe("join");
    await transport.publishSelf(member());
    expect(JSON.parse(socket.sent[1]).type).toBe("publish");
    // 伺服器廣播 members → handler 收到
    socket.onmessage?.({ data: JSON.stringify({ type: "members", members: [member({ id: "m2" })] }) });
    expect(receivedMembers.at(-1)?.map((m) => m.id)).toEqual(["m2"]);
    await transport.disconnect();
    expect(transport.getStatus()).toBe("idle");
    expect(JSON.parse(socket.sent.at(-1)!).type).toBe("leave");
  });

  it("連線失敗（close before joined）→ connect 拒絕", async () => {
    const socket = makeFakeSocket();
    const transport = new GroupRideWebSocketTransport("ws://test/ws", () => socket);
    const pending = transport.connect("ABC234", { id: "u1", name: "n" });
    socket.onopen?.();
    socket.onclose?.();
    await expect(pending).rejects.toThrow("group-ride-ws-closed-before-joined");
  });

  it("未連線時 publishSelf 不拋錯（靜默略過）", async () => {
    const transport = new GroupRideWebSocketTransport("ws://test/ws", () => makeFakeSocket());
    await expect(transport.publishSelf(member())).resolves.toBeUndefined();
  });
});
