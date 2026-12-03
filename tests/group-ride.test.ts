import { describe, expect, it } from "vitest";
import {
  appendGroupRideMessage,
  createGroupRideMessage,
  isGroupRideMemberStale,
  mergeGroupRideMembers,
  normalizeGroupRideMembers,
  normalizeGroupRideMessages,
  normalizeRoomCode,
  GROUP_RIDE_MAX_MESSAGES,
  GROUP_RIDE_MEMBER_STALE_MS,
  GROUP_RIDE_MESSAGE_MAX_LENGTH,
  type GroupRideMember,
  type GroupRideMessage,
} from "../lib/group-ride";

const T0 = 1_700_000_000_000;

function member(overrides: Partial<GroupRideMember> = {}): GroupRideMember {
  return {
    id: "m1",
    name: "小明",
    role: "mid",
    latitude: 25.033,
    longitude: 121.5654,
    speedKmh: 25,
    distanceM: 1_000,
    updatedAtMs: T0,
    ...overrides,
  };
}

function message(overrides: Partial<GroupRideMessage> = {}): GroupRideMessage {
  return {
    id: "msg1",
    senderId: "m1",
    senderName: "小明",
    text: "前方左轉",
    sentAtMs: T0,
    kind: "text",
    ...overrides,
  };
}

describe("團騎資料層（R45；需後端 relay 才能實際連線）", () => {
  it("房間代碼正規化為 6 碼大寫英數", () => {
    expect(normalizeRoomCode(" ab12cd ")).toBe("AB12CD");
    expect(normalizeRoomCode("ab-12-cd")).toBe("AB12CD");
    expect(normalizeRoomCode("abc")).toBeNull();
    expect(normalizeRoomCode("abcdefg")).toBeNull();
    expect(normalizeRoomCode(123)).toBeNull();
  });

  it("解析隊友清單時略過壞資料", () => {
    expect(normalizeGroupRideMembers(null)).toEqual([]);
    expect(
      normalizeGroupRideMembers([
        member(),
        { id: "bad", latitude: "x", longitude: 0 },
        { latitude: 0, longitude: 0 },
        null,
      ]),
    ).toHaveLength(1);
  });

  it("隊友狀態超過門檻視為離線", () => {
    expect(isGroupRideMemberStale(member(), T0 + GROUP_RIDE_MEMBER_STALE_MS)).toBe(
      false,
    );
    expect(
      isGroupRideMemberStale(member(), T0 + GROUP_RIDE_MEMBER_STALE_MS + 1),
    ).toBe(true);
    expect(isGroupRideMemberStale(member(), Number.NaN)).toBe(false);
  });

  it("合併隊友時同一 id 以較新的更新時間勝出，並移除過期成員", () => {
    const merged = mergeGroupRideMembers(
      [member({ id: "a", updatedAtMs: T0, speedKmh: 20 })],
      [
        member({ id: "a", updatedAtMs: T0 + 5_000, speedKmh: 30 }),
        member({ id: "b", updatedAtMs: T0 }),
        member({ id: "old", updatedAtMs: T0 - GROUP_RIDE_MEMBER_STALE_MS - 1 }),
      ],
      T0 + 5_000,
    );
    expect(merged.map((entry) => entry.id)).toEqual(["a", "b"]);
    expect(merged[0].speedKmh).toBe(30);
  });

  it("合併結果依 id 排序，避免 UI 閃爍", () => {
    const merged = mergeGroupRideMembers(
      [],
      [member({ id: "c" }), member({ id: "a" }), member({ id: "b" })],
      T0,
    );
    expect(merged.map((entry) => entry.id)).toEqual(["a", "b", "c"]);
  });

  it("建立訊息時截斷過長文字，空白文字回 null", () => {
    const long = createGroupRideMessage({
      id: "x",
      senderId: "m1",
      senderName: "小明",
      text: "a".repeat(500),
      sentAtMs: T0,
    });
    expect(long?.text.length).toBe(GROUP_RIDE_MESSAGE_MAX_LENGTH);
    expect(
      createGroupRideMessage({
        id: "y",
        senderId: "m1",
        senderName: "小明",
        text: "   ",
        sentAtMs: T0,
      }),
    ).toBeNull();
  });

  it("解析訊息清單時略過壞資料", () => {
    expect(normalizeGroupRideMessages("nope")).toEqual([]);
    expect(
      normalizeGroupRideMessages([
        message(),
        { id: "bad", text: "" },
        { text: "沒有 id" },
      ]),
    ).toHaveLength(1);
  });

  it("追加訊息會去重、依時間排序並限制總數", () => {
    const first = appendGroupRideMessage([], message({ id: "a", sentAtMs: T0 }));
    const second = appendGroupRideMessage(
      first,
      message({ id: "b", sentAtMs: T0 + 1_000 }),
    );
    expect(second.map((entry) => entry.id)).toEqual(["a", "b"]);

    // 同 id 覆寫，不重複。
    const overwritten = appendGroupRideMessage(
      second,
      message({ id: "a", text: "更新後", sentAtMs: T0 }),
    );
    expect(overwritten).toHaveLength(2);
    expect(overwritten.find((entry) => entry.id === "a")?.text).toBe("更新後");

    // 超過上限時保留最新。
    let many: GroupRideMessage[] = [];
    for (let index = 0; index < GROUP_RIDE_MAX_MESSAGES + 10; index += 1) {
      many = appendGroupRideMessage(
        many,
        message({ id: `m${index}`, sentAtMs: T0 + index }),
      );
    }
    expect(many).toHaveLength(GROUP_RIDE_MAX_MESSAGES);
    expect(many[many.length - 1].id).toBe(`m${GROUP_RIDE_MAX_MESSAGES + 9}`);
  });
});
