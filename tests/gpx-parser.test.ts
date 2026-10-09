import { describe, expect, it } from "vitest";

import {
  GPX_MAX_PLAUSIBLE_SPEED_KMH,
  GPX_SEGMENT_SELECTION_STRATEGY,
  mergeGpxSegments,
  parseGpx,
  parseGpxPointElements,
  parseGpxTrackSegments,
  resolveGpxRouteName,
  selectPrimaryGpxSegment,
  splitGpxSegmentOnDistanceJumps,
} from "../lib/gpx-parser";
import { haversineDistance } from "../lib/power-calc";

const MIXED_GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="test">
  <metadata><name>中繼資料名稱</name></metadata>
  <wpt lat="22.6273" lon="120.3014"><name>高雄航點</name></wpt>
  <trk>
    <name>台北河濱主段</name>
    <trkseg>
      <trkpt lat="25.0478" lon="121.5319"><ele>5</ele></trkpt>
      <trkpt lat="25.0481" lon="121.5322"><ele>6</ele></trkpt>
      <trkpt lat="25.0484" lon="121.5325"><ele>7</ele></trkpt>
    </trkseg>
    <trkseg>
      <trkpt lat="25.0601" lon="121.5401"><ele>7</ele></trkpt>
      <trkpt lat="25.0602" lon="121.5402"><ele>8</ele></trkpt>
    </trkseg>
  </trk>
</gpx>`;

const SELF_CLOSING_GPX = `<gpx><trk><trkseg>
<trkpt lon="121.5000" lat="25.0000"/>
<trkpt lat="25.0010" lon="121.5010"/>
</trkseg></trk></gpx>`;

const ROUTE_ONLY_GPX = `<gpx><rte><name>規劃路線</name>
<rtept lat="25.0000" lon="121.5000"/><rtept lat="25.0100" lon="121.5000"/></rte></gpx>`;

/** 折線總長（公尺）；用於驗證多段合併後的路線距離。 */
function polylineLength(points: readonly { lat: number; lon: number }[]): number {
  let distance = 0;
  for (let index = 1; index < points.length; index++) {
    distance += haversineDistance(
      points[index - 1].lat,
      points[index - 1].lon,
      points[index].lat,
      points[index].lon,
    );
  }
  return distance;
}

describe("GPX 解析：路徑穿腸修正", () => {
  it("排除 <wpt> 航點，且完整合併同一個 <trk> 內的所有 <trkseg>", () => {
    const route = parseGpx(MIXED_GPX);

    expect(route).not.toBeNull();
    // 兩個 <trkseg> 共 5 點全部匯入，不再只留最長的一段（使用者反映的「路徑不完全」）。
    expect(route?.points).toHaveLength(5);
    expect(route?.points.every((point) => point.lat > 25 && point.lon > 121)).toBe(true);
    // 併入同一個 <trk> 的第二段後總長約 1.6 km；若把 300 km 外的高雄 <wpt> 串入會暴增到數百公里。
    expect(route?.totalDistance).toBeLessThan(5_000);
    expect(route?.points[0].lat).toBeCloseTo(25.0478, 4);
    expect(route?.points[4].lon).toBeCloseTo(121.5402, 4);
  });

  it("多段 <trkseg> 全部匯入：總距離大於單一最長路段", () => {
    const segments = parseGpxTrackSegments(MIXED_GPX);
    const merged = mergeGpxSegments(segments);
    const route = parseGpx(MIXED_GPX);

    expect(segments).toHaveLength(2);
    expect(route?.points).toHaveLength(5);
    // 總距離等於合併後折線的長度（含段落之間的接縫），可證明沒有只取最長的一段。
    expect(route?.totalDistance).toBeCloseTo(polylineLength(merged), 6);
    expect(route?.totalDistance).toBeGreaterThan(polylineLength(segments[1]));
  });

  it("合併時保留原始順序，段落接縫的重複點只保留一次", () => {
    const merged = mergeGpxSegments([
      [
        { lat: 25.0, lon: 121.5, ele: 0 },
        { lat: 25.1, lon: 121.5, ele: 0 },
      ],
      [
        { lat: 25.1, lon: 121.5, ele: 0 },
        { lat: 25.2, lon: 121.5, ele: 0 },
      ],
    ]);

    expect(merged.map((point) => point.lat)).toEqual([25.0, 25.1, 25.2]);
  });

  it("多路段時以累積距離最長者作為主要路線（合併失敗時的後備策略）", () => {
    const segments = parseGpxTrackSegments(MIXED_GPX);
    expect(segments).toHaveLength(2);
    expect(GPX_SEGMENT_SELECTION_STRATEGY).toBe("merge_all_segments");

    const primary = selectPrimaryGpxSegment(segments);
    expect(primary).toHaveLength(3);
    expect(primary[2].lon).toBeCloseTo(121.5325, 4);
  });

  it("支援自動閉合標籤與任意屬性順序，不漏點也不跨界配對", () => {
    const route = parseGpx(SELF_CLOSING_GPX);

    expect(route).not.toBeNull();
    expect(route?.points).toHaveLength(2);
    expect(route?.points[0].lat).toBeCloseTo(25.0, 4);
    expect(route?.points[0].lon).toBeCloseTo(121.5, 4);
    expect(route?.points[1].lat).toBeCloseTo(25.001, 4);
    expect(route?.points[1].lon).toBeCloseTo(121.501, 4);
  });

  it("路線名稱取自 <trk>，不採用 <wpt> 內的航點名稱", () => {
    expect(resolveGpxRouteName(MIXED_GPX)).toBe("台北河濱主段");

    const waypointNameOnly = `<gpx><metadata><name>文件名稱</name></metadata>
      <wpt lat="25" lon="121"><name>便利商店</name></wpt>
      <trk><trkseg><trkpt lat="25" lon="121"/><trkpt lat="25.001" lon="121.001"/></trkseg></trk></gpx>`;
    expect(resolveGpxRouteName(waypointNameOnly)).toBe("文件名稱");
  });

  it("沒有 trkseg 時可退回 <rte>／<rtept>", () => {
    const route = parseGpx(ROUTE_ONLY_GPX);

    expect(route).not.toBeNull();
    expect(route?.points).toHaveLength(2);
    expect(route?.name).toBe("規劃路線");
  });

  it("無時間戳時不切段，避免誤殺稀疏的規劃路線", () => {
    const sparsePlanned = splitGpxSegmentOnDistanceJumps([
      { lat: 25.0, lon: 121.5, ele: 0 },
      { lat: 25.05, lon: 121.5, ele: 0 },
    ]);
    expect(sparsePlanned).toHaveLength(1);

    // 兩點相距約 111 km 亦不切段：缺少時間戳時無法證明是路線中斷。
    const untimedFarApart = splitGpxSegmentOnDistanceJumps([
      { lat: 25.0, lon: 121.5, ele: 0 },
      { lat: 24.0, lon: 121.5, ele: 0 },
    ]);
    expect(untimedFarApart).toHaveLength(1);
  });

  it("有時間戳佐證的速度超過合理上限時切段", () => {
    const reasonable = splitGpxSegmentOnDistanceJumps([
      { lat: 25.0, lon: 121.5, ele: 0, time: "2026-01-01T00:00:00Z" },
      { lat: 25.05, lon: 121.5, ele: 0, time: "2026-01-01T00:20:00Z" },
    ]);
    expect(reasonable).toHaveLength(1);

    const teleport = splitGpxSegmentOnDistanceJumps([
      { lat: 25.0, lon: 121.5, ele: 0, time: "2026-01-01T00:00:00Z" },
      { lat: 25.05, lon: 121.5, ele: 0, time: "2026-01-01T00:00:20Z" },
    ]);
    expect(teleport).toHaveLength(2);
    expect(GPX_MAX_PLAUSIBLE_SPEED_KMH).toBe(120);
  });

  it("丟棄缺座標或超出範圍的點，並將非法海拔歸零", () => {
    const points = parseGpxPointElements(
      `<trkpt lat="25.0"></trkpt><trkpt lat="999" lon="121"/><trkpt lat="25.1" lon="121.5"><ele>abc</ele></trkpt>`
    );

    expect(points).toHaveLength(1);
    expect(points[0].lat).toBeCloseTo(25.1, 4);
    expect(points[0].ele).toBe(0);
  });

  it("有效路線點少於兩點或非 GPX 內容時回傳 null", () => {
    expect(parseGpx(`<gpx><trk><trkseg><trkpt lat="25" lon="121"/></trkseg></trk></gpx>`)).toBeNull();
    expect(parseGpx("<not-gpx/>")).toBeNull();
  });
});
