import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";


const projectRoot = resolve(__dirname, "..");
const readSource = (relativePath: string) =>
  readFileSync(resolve(projectRoot, relativePath), "utf8");
const mapSource = readSource("app/(tabs)/map.tsx");
const leafletSource = readSource("components/leaflet-map.tsx");

/** 取出兩個錨點之間的原始碼片段（原始換行與縮排保留）。 */
function sourceBetween(source: string, startAnchor: string, endAnchor: string) {
  const startIndex = source.indexOf(startAnchor);
  expect(startIndex).toBeGreaterThanOrEqual(0);
  const endIndex = source.indexOf(endAnchor, startIndex);
  expect(endIndex).toBeGreaterThan(startIndex);
  return source.slice(startIndex, endIndex);
}

describe("R86：釘選導航——黃點預覽與計算路線後的沿途軌跡", () => {
  it("leaflet-map 具備釘選目的地黃點與預覽軌跡的 props 與訊息處理", () => {
    expect(leafletSource).toContain("pinnedDestination?:");
    expect(leafletSource).toContain("pinRoutePolyline?:");
    expect(leafletSource).toContain("case 'setPinnedDestination':");
    expect(leafletSource).toContain("case 'setPinRoutePolyline':");
    // 黃點與釘選模式的中心圖釘同款（黃色圓點）。
    expect(leafletSource).toContain("pinnedDestinationMarker = L.marker");
    expect(leafletSource).toContain("makeCircleIcon('#FFD60A', 20, '#fff')");
    // 預覽軌跡以 polyline 繪製，空座標時移除圖層。
    expect(leafletSource).toContain("pinRoutePolylineLayer = L.polyline");
    expect(leafletSource).toContain(
      "if (pinRoutePolylineLayer) { map.removeLayer(pinRoutePolylineLayer); pinRoutePolylineLayer = null; }",
    );
  });

  it("map.tsx 把釘選目的地與預覽軌跡傳入地圖（黃點在卡片顯示期間持續可見）", () => {
    expect(mapSource).toContain(
      "pinnedDestination={showPinCard ? pinnedLocation : null}",
    );
    expect(mapSource).toContain("pinRoutePolyline={pinRoutePolyline}");
    expect(mapSource).toContain("const pinRoutePolyline = useMemo");
  });

  it("計算路線成功後鏡頭 fit 到整條路線，讓沿途軌跡完整可見", () => {
    const calculateRouteBlock = sourceBetween(
      mapSource,
      "const handlePinCalculateRoute = useCallback",
      "const handlePinStartNavigation = useCallback",
    );
    expect(calculateRouteBlock).toContain("mapRef.current?.fitToCoordinates(");
    expect(calculateRouteBlock).toContain("edgePadding:");
  });

  it("導航正式開始後清空釘選預覽軌跡，讓位給正式導航圖層", () => {
    const startNavigationBlock = sourceBetween(
      mapSource,
      "const handlePinStartNavigation = useCallback",
      "const handleTouchGuardUserInteraction = useCallback",
    );
    expect(startNavigationBlock).toContain("setPinRouteInfo(null);");
    expect(startNavigationBlock).toContain("setShowPinCard(false);");
  });

  it("地址搜尋流程不再出現置中的系統對話框（提示一律顯示於上方覆蓋層）", () => {
    const resolveBlock = sourceBetween(
      mapSource,
      "const handleResolvePinAddress = useCallback",
      "// ── 自訂補給品追蹤 ──",
    );
    expect(resolveBlock).not.toContain("Alert.alert");
    expect(resolveBlock).toContain("setPinAddressNotice(");
    // 覆蓋層本身固定在畫面上方（頂部安全區下方）。
    const overlaySource = readSource("components/pin-address-overlay.tsx");
    expect(overlaySource).toContain("top: insetsTop + 10");
  });
});
