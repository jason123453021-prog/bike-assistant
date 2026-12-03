import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  FAMILIARITY_CELL_SCALE,
  FAMILIARITY_MAX_RECORDS,
  FAMILIARITY_SAMPLE_STRIDE,
  FAMILIARITY_SWITCH_RATIO,
  buildFamiliarCells,
  familiarCellKey,
  routeFamiliarityRatio,
} from "../lib/route-familiarity";
import { selectBikeRouteCandidate } from "../lib/route-service";
import type { RideRecord } from "../lib/ride-context";


const projectRoot = resolve(__dirname, "..");
const mapSource = readFileSync(resolve(projectRoot, "app/(tabs)/map.tsx"), "utf8");
const routeServiceSource = readFileSync(
  resolve(projectRoot, "lib/route-service.ts"),
  "utf8",
);

/** 建立只含軌跡的最小 RideRecord。 */
function makeRecord(
  id: string,
  route: { latitude: number; longitude: number }[],
): RideRecord {
  return {
    id,
    date: 0,
    name: id,
    duration: 0,
    distance: 0,
    avgSpeed: 0,
    maxSpeed: 0,
    totalAscent: 0,
    calories: 0,
    avgPower: 0,
    maxPower: 0,
    powerZones: [],
    route: route as RideRecord["route"],
    totalSweatMl: 0,
    refillCount: 0,
  } as unknown as RideRecord;
}

function routeResult(
  distanceM: number,
  durationSec: number,
  coordinates: { latitude: number; longitude: number }[],
) {
  return {
    coordinates,
    distanceM,
    durationSec,
    steps: [],
    source: "brouter" as const,
  };
}

describe("R88：歷史軌跡熟悉度（車友熱門度的本機等效）", () => {
  it("familiarCellKey 以固定尺度網格化座標", () => {
    expect(FAMILIARITY_CELL_SCALE).toBe(3_700);
    expect(familiarCellKey(25.0, 121.5)).toBe(
      familiarCellKey(25.0 + 1e-5, 121.5 + 1e-5),
    );
    expect(familiarCellKey(25.0, 121.5)).not.toBe(
      familiarCellKey(25.01, 121.5),
    );
  });

  it("buildFamiliarCells 依抽稀間距取點、上限最近 N 筆、空紀錄回空集合", () => {
    expect(buildFamiliarCells([]).size).toBe(0);
    // 8 個相異點、stride 4 → 只取 index 0 與 4。
    const points = Array.from({ length: 8 }, (_, i) => ({
      latitude: 25 + i * 0.001,
      longitude: 121,
    }));
    const cells = buildFamiliarCells([makeRecord("r1", points)]);
    expect(cells.size).toBe(2);
    // maxRecords 上限：25 筆只採計前 20 筆。
    const many = Array.from({ length: 25 }, (_, i) =>
      makeRecord(`r${i}`, [{ latitude: 40 + i, longitude: 120 }]),
    );
    const capped = buildFamiliarCells(many);
    expect(capped.size).toBe(FAMILIARITY_MAX_RECORDS);
    expect(FAMILIARITY_SAMPLE_STRIDE).toBe(4);
  });

  it("routeFamiliarityRatio：完全重疊＝1、不相交＝0、空輸入＝0", () => {
    const cells = buildFamiliarCells(
      [
        makeRecord("r1", [
          { latitude: 25.0, longitude: 121.0 },
          { latitude: 25.001, longitude: 121.001 },
        ]),
      ],
      { sampleStride: 1 },
    );
    expect(
      routeFamiliarityRatio(
        [
          { latitude: 25.0, longitude: 121.0 },
          { latitude: 25.001, longitude: 121.001 },
        ],
        cells,
      ),
    ).toBe(1);
    expect(
      routeFamiliarityRatio([{ latitude: 26, longitude: 122 }], cells),
    ).toBe(0);
    expect(routeFamiliarityRatio([], cells)).toBe(0);
    expect(
      routeFamiliarityRatio([{ latitude: 25, longitude: 121 }], null),
    ).toBe(0);
    expect(
      routeFamiliarityRatio([{ latitude: 25, longitude: 121 }], new Set()),
    ).toBe(0);
  });

  it("候選選擇：門檻內且一般道路顯著更熟悉時改走之；熟悉度接近則維持自行車道", () => {
    const familiarRoad = [
      { latitude: 25.0, longitude: 121.0 },
      { latitude: 25.001, longitude: 121.001 },
    ];
    const unfamiliarCycleway = [
      { latitude: 25.1, longitude: 121.1 },
      { latitude: 25.101, longitude: 121.101 },
    ];
    const cells = buildFamiliarCells([makeRecord("r1", familiarRoad)]);
    // 兩候選距離/時間都在門檻內（10% 差距內）。
    const cycleway = routeResult(10_000, 2_000, unfamiliarCycleway);
    const road = routeResult(10_500, 2_000, familiarRoad);
    // 不帶 cells：維持自行車道優先（向後相容）。
    expect(selectBikeRouteCandidate(cycleway, road, null)).toBe(cycleway);
    // 帶 cells：一般道路熟悉度 1、自行車道 0，差距 ≥ 門檻 → 改走一般道路。
    expect(selectBikeRouteCandidate(cycleway, road, null, cells)).toBe(road);
    expect(FAMILIARITY_SWITCH_RATIO).toBe(0.15);
    // 熟悉度差距不足（兩候選都熟悉）→ 維持自行車道。
    const familiarCycleway = routeResult(10_000, 2_000, familiarRoad);
    expect(
      selectBikeRouteCandidate(familiarCycleway, road, null, cells),
    ).toBe(familiarCycleway);
  });

  it("候選選擇：繞路門檻外的行為不受熟悉度影響", () => {
    const familiarRoad = [{ latitude: 25.0, longitude: 121.0 }];
    const cells = buildFamiliarCells([makeRecord("r1", familiarRoad)]);
    // 繞路 25% 且沒有變快 → 門檻外，一律改走一般道路（與熟悉度無關）。
    const detourCycleway = routeResult(12_500, 2_000, [
      { latitude: 26, longitude: 122 },
    ]);
    const road = routeResult(10_000, 2_000, familiarRoad);
    expect(
      selectBikeRouteCandidate(detourCycleway, road, null, cells),
    ).toBe(road);
    // 繞路但明顯更快 → 有時間效益，維持自行車道（即使不熟悉）。
    const fasterCycleway = routeResult(12_500, 1_500, [
      { latitude: 26, longitude: 122 },
    ]);
    expect(
      selectBikeRouteCandidate(fasterCycleway, road, null, cells),
    ).toBe(fasterCycleway);
  });

  it("原始碼守衛：map 層建立熟悉網格並傳入兩個規劃入口", () => {
    expect(mapSource).toContain("buildFamiliarCells(state.records)");
    expect(mapSource).toContain("familiarCells,");
    expect(routeServiceSource).toContain("routeFamiliarityRatio(");
    expect(routeServiceSource).toContain("FAMILIARITY_SWITCH_RATIO");
  });
});
