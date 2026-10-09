import { describe, expect, it } from "vitest";
import {
  buildTrailUpdate,
  toLeafletSegments,
  type TrailSyncPoint,
} from "../lib/leaflet-trail-sync";

function points(count: number, startSegment = false): TrailSyncPoint[] {
  const list: TrailSyncPoint[] = [];
  for (let index = 0; index < count; index += 1) {
    list.push({
      latitude: 25 + index * 0.0001,
      longitude: 121 + index * 0.0001,
      segmentStart: startSegment && index === 0,
    });
  }
  return list;
}

describe("leaflet trail sync", () => {
  it("把 segmentStart 的點切成多段折線", () => {
    const segments = toLeafletSegments([
      { latitude: 1, longitude: 2 },
      { latitude: 3, longitude: 4 },
      { latitude: 5, longitude: 6, segmentStart: true },
    ]);
    expect(segments).toEqual([
      [
        [1, 2],
        [3, 4],
      ],
      [[5, 6]],
    ]);
  });

  it("空軌跡回傳空陣列", () => {
    expect(toLeafletSegments(undefined)).toEqual([]);
    expect(toLeafletSegments([])).toEqual([]);
    expect(toLeafletSegments([{ latitude: 1, longitude: 2, segmentStart: true }])).toEqual([
      [[1, 2]],
    ]);
  });

  it("第一次同步要求整段重建", () => {
    const next = toLeafletSegments(points(3));
    expect(buildTrailUpdate(null, next)).toEqual({ mode: "replace", segments: next });
  });

  it("單純往後追加時只送出新增點", () => {
    const previous = toLeafletSegments(points(3));
    const next = toLeafletSegments(points(4));
    const update = buildTrailUpdate(previous, next);
    expect(update).toEqual({
      mode: "append",
      additions: [
        {
          segmentIndex: 0,
          coords: [[next[0][3][0], next[0][3][1]]],
        },
      ],
    });
  });

  it("新增斷點時同時回報舊段尾端與新段", () => {
    const previous = toLeafletSegments(points(3));
    const next: TrailSyncPoint[] = [
      ...points(4),
      { latitude: 30, longitude: 130, segmentStart: true },
    ];
    const update = buildTrailUpdate(previous, toLeafletSegments(next));
    expect(update.mode).toBe("append");
    if (update.mode !== "append") return;
    expect(update.additions).toHaveLength(2);
    expect(update.additions[0].segmentIndex).toBe(0);
    expect(update.additions[0].coords).toHaveLength(1);
    expect(update.additions[1]).toEqual({
      segmentIndex: 1,
      coords: [[30, 130]],
    });
  });

  it("軌跡內容不是前綴延伸時要求整段重建", () => {
    const previous = toLeafletSegments(points(4));
    const replaced = toLeafletSegments([
      { latitude: 99, longitude: 99 },
      { latitude: 98, longitude: 98 },
      { latitude: 97, longitude: 97 },
    ]);
    expect(buildTrailUpdate(previous, replaced)).toEqual({
      mode: "replace",
      segments: replaced,
    });
  });

  it("軌跡被清空時要求整段重建（清空後不再重複送出）", () => {
    const previous = toLeafletSegments(points(4));
    expect(buildTrailUpdate(previous, [])).toEqual({ mode: "replace", segments: [] });
    expect(buildTrailUpdate([], [])).toEqual({ mode: "append", additions: [] });
  });

  it("段數變少時要求整段重建", () => {
    const previous = toLeafletSegments([
      ...points(3),
      { latitude: 30, longitude: 130, segmentStart: true },
    ]);
    const next = toLeafletSegments(points(3));
    expect(buildTrailUpdate(previous, next)).toEqual({ mode: "replace", segments: next });
  });

  it("沒有新資料時回報空增量而非重建", () => {
    const previous = toLeafletSegments(points(5));
    const update = buildTrailUpdate(previous, toLeafletSegments(points(5)));
    expect(update).toEqual({ mode: "append", additions: [] });
  });
});
