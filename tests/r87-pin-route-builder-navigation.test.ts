import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {






  CYCLEWAY_MAX_DETOUR_RATIO,
  selectBikeRouteCandidate,
  shouldProbeRoadSignals,
} from "../lib/route-service";

const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8");





const projectRoot = resolve(__dirname, "..");
const readSource = (relativePath: string) =>
 
 
readFileSync(resolve(projectRoot, relativePath), "utf8");
const mapSource = readSource("app/(tabs)/map.tsx");
const navigateSource = readSource("app/(tabs)/navigate.tsx");
const leafletSource = readSource("components/leaflet-map.tsx");
const routeBuilderPageSource = readSource("app/route-builder.tsx");
const overlaySource = readSource("components/pin-address-overlay.tsx");
const feedbackSource = readSource("lib/feedback-service.ts");
const routeServiceSource = readSource("lib/route-service.ts");
const localeDir = resolve(projectRoot, "lib/i18n/locales");
const coreUiFiles = readdirSync(localeDir).filter(
  (name) => name.startsWith("core-ui.") && name.endsWith(".json"),
);

function routeResult(distanceM: number, durationSec: number) {
  return {
    coordinates: [{ latitude: 0, longitude: 0 }],
    distanceM,
    durationSec,
    steps: [],
    source: "brouter" as const,
  };
}

describe("R91：路線建立入口重構（釘選只跳轉；主要功能在路線頁）", () => {
  it("路線頁有「路線建立」快速動作，進入 /route-builder 主要功能頁", () => {
    expect(navigateSource).toContain('router.push("/route-builder")');
    expect(navigateSource).toContain('t("routeBuilder.entry")');
    expect(navigateSource).toContain("handleImportGpx");
  });

  it("釘選覆蓋層的「路線建立」按鈕只提供跳轉（到路線頁）", () => {
    expect(overlaySource).toContain("onOpenRouteBuilder");
    expect(overlaySource).toContain('t("routeBuilder.entry")');
    expect(mapSource).toContain("handleOpenRouteBuilder");
    expect(mapSource).toContain('router.push("/navigate")');
  });

  it("地圖頁不再有路線建立彈窗與其狀態（功能已移回 /route-builder 頁）", () => {
    expect(mapSource).not.toContain("RouteBuilderModal");
    expect(mapSource).not.toContain("routeBuilderVisible");
    expect(mapSource).not.toContain("fetchBikeRouteViaWaypoints");
    // R87 的途經點編號 marker 隨 modal 一併移除。
    expect(leafletSource).not.toContain("routeWaypoints");
    expect(leafletSource).not.toContain("setRouteWaypoints");
    expect(leafletSource).not.toContain("route-waypoint-marker");
  });

  it("主要功能頁（/route-builder）具備途經點管理、地址搜尋、建立與儲存", () => {
    expect(routeBuilderPageSource).toContain("fetchBikeRouteViaWaypoints");
    expect(routeBuilderPageSource).toContain("Location.geocodeAsync");
    expect(routeBuilderPageSource).toContain("appendRouteWaypoint");
    expect(routeBuilderPageSource).toContain("upsertSavedRoute");
    expect(routeBuilderPageSource).toContain("KeyboardAvoidingView");
    expect(routeBuilderPageSource).toContain('keyboardShouldPersistTaps="handled"');
  });
});

describe("R87 需求 14：岔路語音＋調暗喚醒放大＋偏離提醒", () => {
  it("語音走獨立函式（不得使用舊導航轉向語音）", () => {
    expect(feedbackSource).toContain("export async function speakTurnAlert");
    expect(feedbackSource).toContain("export async function speakOffRouteAlert");
    expect(mapSource).not.toContain("speakNavigationGuidance");
    expect(gpsHandlerSource).not.toContain("speakNavigationGuidance");
  });

  it("轉彎偵測：50m 語音（同一彎去重）、100m 喚醒亮度並放大鏡頭、過彎恢復預設縮放", () => {
    expect(gpsHandlerSource).toContain("findNextRouteTurn(");
    expect(gpsHandlerSource).toContain("TURN_SPEAK_DISTANCE_M");
    expect(gpsHandlerSource).toContain("shouldWakeForUpcomingTurn(upcomingTurn)");
    expect(gpsHandlerSource).toContain("refs.powerSavingManagerRef.current.wakeUp()");
    expect(gpsHandlerSource).toContain("zoom: TURN_ZOOM_BOOST");
    expect(gpsHandlerSource).toContain("refs.lastSpokenTurnIndexRef");
    expect(gpsHandlerSource).toContain("refs.turnZoomBoostActiveRef");
    expect(gpsHandlerSource).toContain("DEFAULT_FOLLOW_ZOOM");
  });


  it("偏離路線：語音＋彈窗含「本次騎乘暫停偏離提醒」選項，且有冷卻與重置", () => {
    expect(gpsHandlerSource).toContain("refs.offRouteAlertSuppressedRef");
    expect(gpsHandlerSource).toContain("OFF_ROUTE_ALERT_COOLDOWN_MS");
    expect(gpsHandlerSource).toContain('t("nav.offRouteSuppress")');
    expect(gpsHandlerSource).toContain('t("nav.offRouteDismiss")');
    // 新騎乘開始時重置（「本次暫停」僅對該次騎乘有效）——重置寫在畫面層（map.tsx）。
    expect(mapSource).toContain("offRouteAlertSuppressedRef.current = false;");
  });


  it("13 個語系的 nav 區塊鍵齊全", () => {
    expect(coreUiFiles.length).toBe(13);
    for (const file of coreUiFiles) {
      const parsed = JSON.parse(
        readFileSync(resolve(localeDir, file), "utf8"),
      ) as { nav?: Record<string, string> };
      for (const key of [
        "turnRight",
        "turnLeft",
        "offRouteTitle",
        "offRouteBody",
        "offRouteSuppress",
        "offRouteDismiss",
      ]) {
        expect(parsed.nav?.[key], `${file} 缺少 nav.${key}`).toBeTruthy();
      }
    }
  });
});


describe("R87 需求 13：路徑規劃對標 Strava（不無謂繞路）", () => {
  it("繞路門檻收緊至 1.15，且繞路必須「沒有換到更快」才算無謂", () => {
    expect(CYCLEWAY_MAX_DETOUR_RATIO).toBe(1.15);
    expect(routeServiceSource).toContain(
      "distanceRatio > CYCLEWAY_MAX_DETOUR_RATIO && durationRatio >= 1",
    );
  });


  it("繞路但更快的自行車道仍被採用（內湖→新莊實測案例）", () => {
    const cycleway = routeResult(17_690, 3_120);
    const road = routeResult(15_230, 4_140);
    expect(shouldProbeRoadSignals(cycleway, road)).toBe(false);
    expect(selectBikeRouteCandidate(cycleway, road, null)).toBe(cycleway);
  });

  it("繞路 16% 且沒有變快時改走一般道路", () => {
    const cycleway = routeResult(11_600, 2_000);
    const road = routeResult(10_000, 2_000);
    expect(shouldProbeRoadSignals(cycleway, road)).toBe(true);
    expect(selectBikeRouteCandidate(cycleway, road, null)).toBe(road);
  });

  it("小幅繞路（≤15%）仍維持自行車道優先", () => {
    const cycleway = routeResult(11_000, 2_100);
    const road = routeResult(10_000, 1_900);
    expect(selectBikeRouteCandidate(cycleway, road, null)).toBe(cycleway);
  });
});
