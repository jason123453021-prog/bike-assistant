import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  calculateCourseOverGround,
  findNearestRoutePoint,
  findNextRouteTurn,
  resolveNavigationCog,
  stabilizeCogHeading,
  shouldWakeForUpcomingTurn,
} from "../lib/cog-navigation";

/** 計算子字串在原始碼中出現的次數；用於確認每個呼叫點都已帶入提示。 */
function sourceMatchCount(source: string, needle: string): number {
  return source.split(needle).length - 1;
}


describe("純 GPS COG 軌跡導航", () => {
  it("使用最近三秒的 GPS 軌跡計算 COG，而非硬體 heading", () => {
    const cog = calculateCourseOverGround([
      { lat: 25, lon: 121, timestamp: 1_000 },
      { lat: 25.0001, lon: 121, timestamp: 2_000 },
      { lat: 25.0002, lon: 121, timestamp: 4_000 },
    ]);
    expect(cog).not.toBeNull();
    expect(cog!).toBeLessThan(5);
  });

  it("在路線上採用前方路線方位，偏離超過 20 公尺時回退自由騎乘 COG", () => {
    const route = [
      { lat: 25, lon: 121 },
      { lat: 25.0005, lon: 121 },
      { lat: 25.0005, lon: 121.0005 },
    ];
    const onTrack = resolveNavigationCog({
      position: { lat: 25.00005, lon: 121 },
      route,
      fallbackCog: 280,
    });
    const offTrack = resolveNavigationCog({
      position: { lat: 25.01, lon: 121.01 },
      route,
      fallbackCog: 280,
    });
    expect(onTrack.onTrack).toBe(true);
    expect(onTrack.heading).toBeLessThan(15);
    expect(offTrack.onTrack).toBe(false);
    expect(offTrack.heading).toBe(280);
  });

  it("忽略小幅 GPS 航向跳動，並限制單次較大方向偏差以避免地圖頻繁抖動", () => {
    expect(stabilizeCogHeading(90, 96)).toBe(90);
    expect(stabilizeCogHeading(90, 84)).toBe(90);

    const firstTurn = stabilizeCogHeading(0, 150);
    expect(firstTurn).toBeCloseTo(18.9, 5);
    expect(firstTurn).toBeLessThan(45);
    expect(stabilizeCogHeading(355, 2)).toBe(355);
  });

  it("在連續可信樣本下仍可平順追上真正的轉彎方向", () => {
    let heading = 0;
    for (let index = 0; index < 8; index += 1) {
      heading = stabilizeCogHeading(heading, 90);
    }
    expect(heading).toBeGreaterThan(80);
    expect(heading).toBeLessThanOrEqual(90);
  });

  it("依相鄰 GPX 向量的有號夾角正確辨識左轉／右轉並於 100 公尺內喚醒", () => {
    const rightRoute = [
      { lat: 25, lon: 121 },
      { lat: 25.0002, lon: 121 },
      { lat: 25.0002, lon: 121.0002 },
    ];
    const leftRoute = [
      { lat: 25, lon: 121 },
      { lat: 25.0002, lon: 121 },
      { lat: 25.0002, lon: 120.9998 },
    ];
    const rightTurn = findNextRouteTurn(rightRoute, 0);
    const leftTurn = findNextRouteTurn(leftRoute, 0);
    expect(rightTurn?.direction).toBe("right");
    expect(leftTurn?.direction).toBe("left");
    expect(shouldWakeForUpcomingTurn(rightTurn)).toBe(true);
  });


  it("地圖頁僅以 GPS COG 與 GPX 幾何進行旋轉及導航，不讀取硬體羅盤航向", () => {
    const hookSource = readFileSync("lib/use-gps-handler.ts", "utf8");
    expect(hookSource).toContain("calculateCourseOverGround");
    expect(hookSource).toContain("resolveNavigationCog");
    expect(hookSource).toContain("stabilizeCogHeading");
    expect(hookSource).not.toContain("coords.heading");
    expect(hookSource).not.toContain("Magnetometer");
    expect(hookSource).not.toContain("DeviceOrientation");
    // 畫面層不得直接讀取硬體航向。
    const mapSource = readFileSync("app/(tabs)/map.tsx", "utf8");
    expect(mapSource).not.toContain("Magnetometer");
    expect(mapSource).not.toContain("DeviceOrientation");
  });

  it("帶入提示索引時只掃描視窗，且與完整掃描結果完全等價（R20）", () => {
    const route = Array.from({ length: 400 }, (_, index) => ({
      lat: 25 + index * 0.0002,
      lon: 121,
    }));
    const position = { lat: 25 + 200 * 0.0002 + 0.00001, lon: 121 };
    const full = findNearestRoutePoint(position, route);
    expect(full?.index).toBe(200);
    expect(findNearestRoutePoint(position, route, { hintIndex: 200 })).toEqual(
      full,
    );
    // 提示過期（例如剛切換路線）：視窗內最佳點落在邊界 → 必須退回完整掃描。
    expect(findNearestRoutePoint(position, route, { hintIndex: 5 })).toEqual(
      full,
    );
  });


  it("沿線滾動提示時，視窗搜尋每一步都與完整掃描一致（R20）", () => {
    const route = Array.from({ length: 500 }, (_, index) => ({
      lat: 25 + index * 0.0002,
      lon: 121 + Math.sin(index / 12) * 0.0004,
    }));
    let hint: number | null = null;
    for (let index = 0; index < 500; index += 7) {
      const position = {
        lat: route[index].lat + 0.00002,
        lon: route[index].lon - 0.00001,
      };
      const windowed = findNearestRoutePoint(position, route, {
        hintIndex: hint,
      });
      expect(windowed).toEqual(findNearestRoutePoint(position, route));
      hint = windowed?.index ?? null;
    }
  });


  it("resolveNavigationCog 接受提示索引，仍能判定在線／偏離（R20）", () => {
    const route = Array.from({ length: 300 }, (_, index) => ({
      lat: 25 + index * 0.0002,
      lon: 121,
    }));
    const onTrack = resolveNavigationCog({
      position: { lat: 25 + 150 * 0.0002, lon: 121 },
      route,
      fallbackCog: 280,
      hintIndex: 150,
    });
    expect(onTrack.onTrack).toBe(true);
    expect(onTrack.nearestIndex).toBe(150);
    const offTrack = resolveNavigationCog({
      position: { lat: 25.5, lon: 121.5 },
      route,
      fallbackCog: 280,
      hintIndex: 150,
    });
    expect(offTrack.onTrack).toBe(false);
    expect(offTrack.heading).toBe(280);
  });

  it("地圖頁每個取樣的路線掃描都帶入提示索引，不再整條 GPX 重掃（R20）", () => {
    const mapSource = readFileSync("app/(tabs)/map.tsx", "utf8");
    const hookSource = readFileSync("lib/use-gps-handler.ts", "utf8");
    // 兩個呼叫點：GPS 回呼的 COG 導航（hook）與 GPX 路線進度（map 的 updateRouteProgress）。
    expect(
      sourceMatchCount(hookSource, "hintIndex: refs.nearestRouteIndexRef.current"),
    ).toBe(1);
    expect(
      sourceMatchCount(mapSource, "hintIndex: nearestRouteIndexRef.current"),
    ).toBe(1);
    expect(hookSource).toContain(
      "refs.nearestRouteIndexRef.current = routeCog.nearestIndex;",
    );
    expect(mapSource).toContain(
      "nearestRouteIndexRef.current = nearest?.index ?? null;",
    );
    // 不得留下未帶提示的整條路線掃描。
    expect(mapSource).not.toContain(
      "findNearestRoutePoint({ lat, lon }, points);",
    );
    expect(hookSource).not.toContain(
      "findNearestRoutePoint({ lat, lon }, points);",
    );
  });
});
