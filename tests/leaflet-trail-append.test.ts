import { describe, expect, it } from "vitest";
import {
  buildTrailAppendUpdate,
  toLeafletSegments,
} from "../lib/leaflet-trail-sync";
import type {
  LeafletSegments,
  TrailSyncPoint,
} from "../lib/leaflet-trail-sync";

/** 產生與 `app/(tabs)/map.tsx` 相同形狀的軌跡點。 */
function point(
  latitude: number,
  longitude: number,
  segmentStart = false,
): TrailSyncPoint {
  return segmentStart
    ? { latitude, longitude, segmentStart: true }
    : { latitude, longitude };
}

describe("buildTrailAppendUpdate（R23 純追加快路徑）", () => {
  it("尚未同步（mirror 為 null）時要求呼叫端整段重建", () => {
    expect(buildTrailAppendUpdate([], null, [point(25, 121)])).toBeNull();
  });

  it("縮短（重設或換路線）時要求整段重建", () => {
    const points = [point(25, 121), point(25.1, 121.1)];
    const mirror = toLeafletSegments(points);
    expect(buildTrailAppendUpdate(points, mirror, [point(25, 121)])).toBeNull();
  });

  it("長度相同但最後一點被換掉（前綴被改寫）時要求整段重建", () => {
    const points = [point(25, 121)];
    const mirror = toLeafletSegments(points);
    expect(buildTrailAppendUpdate(points, mirror, [point(25, 121)])).toBeNull();
  });

  it("沒有新點時回傳空增量，不做任何轉換", () => {
    const points = [point(25, 121), point(25.1, 121.1)];
    const mirror = toLeafletSegments(points);
    expect(buildTrailAppendUpdate(points, mirror, points)).toEqual([]);
  });

  it("追加一點時只轉換新增點，並就地更新鏡像", () => {
    const first = point(25, 121);
    const second = point(25.001, 121.001);
    const points = [first];
    const mirror = toLeafletSegments(points);

    const additions = buildTrailAppendUpdate(points, mirror, [first, second]);

    expect(additions).toEqual([
      { segmentIndex: 0, coords: [[25.001, 121.001]] },
    ]);
    expect(mirror).toEqual([
      [
        [25, 121],
        [25.001, 121.001],
      ],
    ]);
  });

  it("segmentStart 會另起一段，且索引與整段重建一致", () => {
    const first = point(25, 121);
    const second = point(25.001, 121.001, true);
    const points = [first];
    const mirror = toLeafletSegments(points);

    const additions = buildTrailAppendUpdate(points, mirror, [first, second]);

    expect(additions).toEqual([
      { segmentIndex: 1, coords: [[25.001, 121.001]] },
    ]);
    expect(mirror).toEqual(toLeafletSegments([first, second]));
  });

  it("同一則增量同時跨段時，索引與整段重建一致", () => {
    const first = point(25, 121);
    const points = [first];
    const mirror = toLeafletSegments(points);
    const extended = [
      first,
      point(25.001, 121.001),
      point(25.002, 121.002, true),
      point(25.003, 121.003),
    ];

    const additions = buildTrailAppendUpdate(points, mirror, extended);

    expect(additions).toEqual([
      { segmentIndex: 0, coords: [[25.001, 121.001]] },
      {
        segmentIndex: 1,
        coords: [
          [25.002, 121.002],
          [25.003, 121.003],
        ],
      },
    ]);
    expect(mirror).toEqual(toLeafletSegments(extended));
  });

  it("連續追加 300 點（含多次安全斷點）時，鏡像永遠等於整段重建結果", () => {
    let points: TrailSyncPoint[] = [];
    let mirror: LeafletSegments | null = null;
    let appendedCoords = 0;

    for (let index = 0; index < 300; index += 1) {
      const next = point(
        25 + index * 0.0005,
        121 + index * 0.0005,
        index > 0 && index % 40 === 0,
      );
      const previous = points;
      const extended = [...points, next];
      if (mirror) {
        const additions = buildTrailAppendUpdate(previous, mirror, extended);
        expect(additions).not.toBeNull();
        appendedCoords += (additions ?? []).reduce(
          (total, item) => total + item.coords.length,
          0,
        );
      } else {
        mirror = toLeafletSegments(extended);
      }
      points = extended;
      expect(mirror).toEqual(toLeafletSegments(points));
    }

    // 299 個新點都必須被送出，不能因為走快路徑而漏送。
    expect(appendedCoords).toBe(299);
    expect(points.length).toBe(300);
  });
});
