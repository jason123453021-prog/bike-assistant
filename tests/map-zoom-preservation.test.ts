import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8");

const projectRoot = resolve(__dirname, "..");
const rawMapSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/map.tsx"),
  "utf8",
);
const leafletSource = readFileSync(
  resolve(projectRoot, "components/leaflet-map.tsx"),
  "utf8",
);
// map.tsx 為 CRLF；多行斷言先正規化為 LF。
const mapSource = rawMapSource.replace(/\r\n/g, "\n");

/** 取特定函式本體的原始碼切片。 */
function functionBody(source: string, signature: string, endMarker: string) {
  const start = source.indexOf(signature);
  expect(start).toBeGreaterThan(-1);
  const end = source.indexOf(endMarker, start);
  expect(end).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("R81：手勢縮放保留——只有指北／車頭朝前按鈕回預設縮放", () => {
  it("GPS 跟隨置中命令不得帶 zoom（保持使用者手勢縮放）", () => {
    // 根因：跟隨命令原本每次都帶 zoom: 17，使用者捏合縮放後
    // 下一個通過節流的 GPS 樣本就把縮放動畫回 17。
    const followStart = gpsHandlerSource.indexOf("shouldCommandCameraMove({");
    expect(followStart).toBeGreaterThan(-1);
    const followEnd = gpsHandlerSource.indexOf(
      "followUser &&\n            candidateHeading",
      followStart,
    );
    expect(followEnd).toBeGreaterThan(followStart);
    const followBody = gpsHandlerSource.slice(followStart, followEnd);
    expect(followBody).toContain("mapRef.current?.animateCamera(");
    expect(followBody).toContain("{ center: { latitude, longitude } }");
    expect(followBody).not.toContain("zoom: 17");
    // Leaflet 端不帶 zoom 時必須沿用目前縮放。
    expect(leafletSource).toContain("msg.zoom || map.getZoom()");
  });

  it("recenterForLocationMode 預設不重設縮放，resetZoom 才帶預設值", () => {
    const body = functionBody(
      mapSource,
      "const recenterForLocationMode = useCallback(",
      "const scheduleAutoRecenter = useCallback(",
    );
    expect(body).toContain("options?: { resetZoom?: boolean }");
    expect(body).toContain(
      "...(options?.resetZoom ? { zoom: DEFAULT_FOLLOW_ZOOM } : {})",
    );
    expect(mapSource).toContain("const DEFAULT_FOLLOW_ZOOM = 17;");
  });


  it("指北／車頭朝前按鈕（cycleLocationCameraMode）帶 resetZoom: true", () => {
    const body = functionBody(
      mapSource,
      "const cycleLocationCameraMode = useCallback(() => {",
      "useEffect(() => {",
    );
    expect(body).toContain("{ resetZoom: true }");
  });


  it("自動回置與騎乘開始對準都不得重設縮放", () => {
    // 拖曳後的自動回置：recenterForLocationMode() 不帶參數 → 保持縮放。
    const autoRecenterBody = functionBody(
      mapSource,
      "const scheduleAutoRecenter = useCallback(() => {",
      "useEffect(() => {",
    );
    expect(autoRecenterBody).toContain("recenterForLocationMode();");
    expect(autoRecenterBody).not.toContain("resetZoom");
    // 騎乘開始 500ms 後的對準：recenterForLocationMode("heading-up") 不帶 resetZoom。
    const rideStartBody = functionBody(
      mapSource,
      "const scheduleRideStartCameraRecenter = useCallback(() => {",
      "}, [recenterForLocationMode]);",
    );
    expect(rideStartBody).toContain('recenterForLocationMode("heading-up");');
    expect(rideStartBody).not.toContain("resetZoom");
  });
});
