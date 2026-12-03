import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8");

const mapScreenSource = readFileSync(
  resolve(process.cwd(), "app/(tabs)/map.tsx"),
  "utf8",
);
// R55：右側工具列已抽離到 `components/map-toolbar.tsx`。
const mapToolbarSource = readFileSync(
  resolve(process.cwd(), "components/map-toolbar.tsx"),
  "utf8",
);
const leafletSource = readFileSync(
  resolve(process.cwd(), "components/leaflet-map.tsx"),
  "utf8",
);
const simplifiedNavigationSource = readFileSync(
  resolve(process.cwd(), "components/simplified-nav-overlay.tsx"),
  "utf8",
);

describe("導航頁使用者地圖方向守門", () => {
  it("僅以最近 GPS COG 與 GPX 前視航向平滑地圖朝前，不使用硬體羅盤", () => {
    expect(gpsHandlerSource).toContain("calculateCourseOverGround");
    expect(gpsHandlerSource).toContain("resolveNavigationCog");
    expect(gpsHandlerSource).toContain("stabilizeCogHeading");
    expect(gpsHandlerSource).toContain(
      "shouldApplyCogRotation(refs.locationCameraModeRef.current)",
    );
    expect(gpsHandlerSource).toContain(
      'applyBearingForLocationMode("heading-up", hdg)',
    );
    expect(mapScreenSource).not.toContain("coords.heading");
    expect(mapScreenSource).not.toContain("stabilizeMapHeading(");
    expect(gpsHandlerSource).not.toContain("stabilizeMapHeading(");
  });

  it("目前位置以高可見度圓形標記呈現，航向不再改變定位圖示形狀", () => {
    expect(leafletSource).toContain("makeCircleIcon('#007AFF', 18, '#fff')");
    expect(leafletSource).toContain(
      "Position marker is intentionally a circular blue dot",
    );
    expect(leafletSource).not.toContain('d="M16 2 L28 28 L16 22 L4 28 Z"');
  });


  it("提供 COG 朝前、自由角度與正北置中三種定位模式，手動操作後依現行模式歸位", () => {
    // 旋轉結束的處理必須是穩定身分的 callback（地圖 props 需維持穩定，React.memo 才有效）。
    expect(mapScreenSource).toContain("const handleMapRotateEnd = useCallback(");
    expect(mapScreenSource).toContain("onMapRotateEnd={handleMapRotateEnd}");
    expect(mapScreenSource).toContain(
      "Date.now() < programmaticBearingUntilRef.current",
    );
    expect(mapScreenSource).toContain(
      "nextLocationCameraMode(locationCameraModeRef.current)",
    );
    // R29：「開始騎乘」時只切換模式——ref 與 state 統一由 selectLocationCameraMode 更新，
    // 再靠 options.deferRecenter 讓這一步不下鏡頭命令；鏡頭延遲 500ms 才對準
    // （scheduleRideStartCameraRecenter → recenterForLocationMode("heading-up")），
    // 避免與 expo-location 首次定位回傳的鏡頭命令同幀互搶（兩個動畫會互相 cancel）。
    expect(mapScreenSource).toContain(
      'selectLocationCameraMode("heading-up", { deferRecenter: true });',
    );
    // R81：deferRecenter 以外的呼叫會把 resetZoom 傳遞給 recenterForLocationMode
    // （只有指北／車頭朝前按鈕帶 resetZoom: true）。
    expect(mapScreenSource).toContain(
      "recenterForLocationMode(nextMode, {",
    );
    expect(mapScreenSource).toContain(
      "resetZoom: options?.resetZoom }",
    );
    expect(mapScreenSource).toContain(
      "locationCameraModeRef.current = nextMode;",
    );
    expect(mapScreenSource).toContain("setLocationCameraMode(nextMode);");
    expect(mapScreenSource).toContain("scheduleRideStartCameraRecenter();");
    expect(mapScreenSource).toContain('recenterForLocationMode("heading-up");');
    expect(mapScreenSource).not.toContain(
      'selectLocationCameraMode("heading-up");',
    );
    expect(mapScreenSource).toContain('label: t("map.freeHeading")');
    expect(mapScreenSource).toContain('label: t("map.northUp")');
    expect(mapScreenSource).toContain(
      'backgroundColor: colorScheme === "dark" ? "#2C2C2E" : "#FFFFFF"',
    );
    expect(mapToolbarSource).toContain("styles.freeHeadingToolBtn");
    expect(mapScreenSource).toContain("setFollowUser(false);");
    expect(mapScreenSource).toContain("setFollowUser(true);");
    expect(mapScreenSource).not.toContain("applyResponsiveMapBearing(");
    expect(mapScreenSource).not.toContain("watchHeadingAsync");
    expect(leafletSource).toContain("map.on('rotateend'");
    expect(leafletSource).toContain("type: 'mapRotateEnd'");
    expect(leafletSource).toContain("onMapRotateEnd?.(msg.bearing)");
    expect(leafletSource).not.toContain("map.setBearing(msg.heading)");
    expect(leafletSource).toContain("map.setBearing(currentBearing)");
  });


  it("R87 恢復岔路語音與轉彎偵醒，但仍不得使用舊的導航轉向語音與轉彎橫幅", () => {
    // R45 契約：舊的導航轉向語音與預測轉彎橫幅不得回歸。
    expect(mapScreenSource).not.toContain("speakNavigationGuidance");
    expect(mapScreenSource).not.toContain("{isNavigating && turnDirection");
    expect(mapScreenSource).not.toContain("{isNavigating && !turnDirection");
    expect(simplifiedNavigationSource).not.toContain("directionPlaceholder");
    expect(simplifiedNavigationSource).not.toContain("directionIcon");
    expect(simplifiedNavigationSource).toContain("showDirection: false");
    // R87：岔路語音走獨立函式（speakTurnAlert／speakOffRouteAlert），
    // 轉彎偵測重用 cog-navigation 的 findNextRouteTurn／shouldWakeForUpcomingTurn。
    expect(gpsHandlerSource).toContain("findNextRouteTurn");
    expect(gpsHandlerSource).toContain("shouldWakeForUpcomingTurn");
    expect(gpsHandlerSource).toContain("speakTurnAlert");
    expect(gpsHandlerSource).toContain("speakOffRouteAlert");
    expect(gpsHandlerSource).toContain("refs.offRouteAlertSuppressedRef");
    expect(gpsHandlerSource).toContain("updateRouteProgress");
  });

  it("本機儲存成功後清除當次路線、標記與即時軌跡圖層", () => {
    expect(mapScreenSource).toContain("clearAllNavigationLayers(true);");
    expect(mapScreenSource).toContain("setLiveTrail([]);");
    expect(leafletSource).toContain(
      "if (clearLiveTrail) renderLiveTrailSegments([]);",
    );
  });
});
