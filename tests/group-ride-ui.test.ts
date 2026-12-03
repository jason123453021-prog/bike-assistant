/**
 * 團騎 UI 守衛測試（本輪新增）
 *
 * 契約：
 * - 團騎頁不得以假資料模擬隊友（未連線顯示提示）。
 * - 連線邏輯集中在 lib/use-group-ride-session.ts；畫面不直接碰 WebSocket。
 * - leaflet-map 有 groupMembers prop 與 setGroupMembers 訊息；map.tsx 接線。
 * - 13 語系 groupRide 鍵齊全；settings 有 relay 位址欄位。
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";


const root = resolve(__dirname, "..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");

const pageSource = read("app/group-ride.tsx");
const mapSource = read("app/(tabs)/map.tsx");
const navigateSource = read("app/(tabs)/navigate.tsx");
const layoutSource = read("app/_layout.tsx");
const leafletSource = read("components/leaflet-map.tsx");
const hookSource = read("lib/use-group-ride-session.ts");
const settingsSource = read("lib/settings-context.tsx");
const serverIndex = read("server/index.mjs");

describe("團騎頁契約", () => {
  it("不得以假資料模擬隊友（未連線顯示提示）", () => {
    expect(pageSource).toContain("groupRide.offlineHint");
    expect(pageSource).toContain("useGroupRideSession()");
    // 頁面不得直接 new WebSocket（連線集中在 transport）
    expect(pageSource).not.toContain("new WebSocket");
  });

  it("SOS 走確認彈窗且訊息 kind 為 sos", () => {
    expect(pageSource).toContain("groupRide.sosConfirmTitle");
    expect(pageSource).toContain('sendMessage(t("groupRide.sosDefaultText"), "sos")');
  });

  it("路由已註冊且 navigate 有入口", () => {
    expect(layoutSource).toContain('name="group-ride"');
    expect(navigateSource).toContain('router.push("/group-ride")');
  });
});

describe("地圖接線", () => {
  it("leaflet-map 有 groupMembers prop 與 setGroupMembers 訊息", () => {
    expect(leafletSource).toContain("groupMembers?:");
    expect(leafletSource).toContain("case 'setGroupMembers':");
    expect(leafletSource).toContain('type: "setGroupMembers"');
  });

  it("map.tsx 訂閱工作階段、publish 位置並傳入 markers", () => {
    expect(mapSource).toContain("useGroupRideSession()");
    expect(mapSource).toContain("groupRidePublishRef");
    expect(mapSource).toContain("groupMembers={groupRideMarkers}");
    expect(mapSource).toContain("isGroupRideMemberStale");
  });
});

describe("relay 伺服器", () => {
  it("提供 WS、REST 快照與唯讀追蹤頁", () => {
    expect(serverIndex).toContain('path: "/ws"');
    expect(serverIndex).toContain("/api/rooms/");
    expect(serverIndex).toContain("/track/");
    expect(serverIndex).toContain("buildTrackPage");
  });
});

describe("設定欄位", () => {
  it("settings 有 groupRideRelayUrl 與 groupRideDisplayName", () => {
    expect(settingsSource).toContain("groupRideRelayUrl");
    expect(settingsSource).toContain("groupRideDisplayName");
  });
});

describe("i18n：13 語系 groupRide 鍵齊全", () => {
  const files = [
    "ar-SA",
    "de-DE",
    "en-US",
    "es-ES",
    "fr-FR",
    "it-IT",
    "ja-JP",
    "ko-KR",
    "nl-NL",
    "pt-BR",
    "ru-RU",
    "zh-CN",
    "zh-TW",
  ];
  const requiredKeys = [
    "entry",
    "title",
    "join",
    "createRoom",
    "leave",
    "sosButton",
    "sosConfirmTitle",
    "chatLabel",
    "membersLabel",
    "shareLink",
    "roleLeader",
    "roleSweep",
    "offlineHint",
  ];

  it.each(files)("core-ui.%s.json 含 groupRide 區塊與關鍵鍵", (locale) => {
    const data = JSON.parse(
      read(`lib/i18n/locales/core-ui.${locale}.json`),
    ) as Record<string, Record<string, string>>;
    expect(data.groupRide).toBeDefined();
    for (const key of requiredKeys) {
      expect(typeof data.groupRide[key]).toBe("string");
      expect(data.groupRide[key].length).toBeGreaterThan(0);
    }
  });
});

describe("工作階段 hook", () => {
  it("連線／斷線／publish／sendMessage 都在 hook 內", () => {
    expect(hookSource).toContain("useGroupRideSession");
    expect(hookSource).toContain("GroupRideWebSocketTransport");
    expect(hookSource).toContain("saveGroupRideSession");
    expect(hookSource).toContain("clearGroupRideSession");
  });
});
