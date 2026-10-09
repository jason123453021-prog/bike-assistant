import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  fetchBikeRouteViaWaypoints,
  hasUsableRouteEndpoints,
  hasUsableRouteWaypoints,
  selectBikeRouteCandidate,
  shouldProbeRoadSignals,
  type RouteCoordinate,
  type RouteResult,
} from "../lib/route-service";

// `lib/release-safe-log.ts` 以 React Native 全域 `__DEV__` 決定是否輸出診斷；
// vitest 的 node 環境沒有這個全域，必須先補上（設為 false 等同 release 行為）。
vi.stubGlobal("__DEV__", false);

const from: RouteCoordinate = { latitude: 25.0478, longitude: 121.5319 };
const to: RouteCoordinate = { latitude: 25.052, longitude: 121.538 };

describe("route endpoint accessibility", () => {
  it("accepts a route that starts and ends near the selected coordinates", () => {
    const route = [
      { latitude: 25.04785, longitude: 121.53186 },
      { latitude: 25.0501, longitude: 121.5342 },
      { latitude: 25.05204, longitude: 121.53796 },
    ];

    expect(hasUsableRouteEndpoints(route, from, to)).toBe(true);
  });

  it("rejects a route whose destination snaps too far from the selected pin", () => {
    const route = [
      from,
      { latitude: 25.056, longitude: 121.545 },
    ];

    expect(hasUsableRouteEndpoints(route, from, to)).toBe(false);
  });

  it("rejects an invalid route with fewer than two coordinates", () => {
    expect(hasUsableRouteEndpoints([from], from, to)).toBe(false);
  });
});

const routeResult = (distanceM: number, durationSec: number): RouteResult => ({
  coordinates: [from, to],
  distanceM,
  durationSec,
  steps: [],
});

describe("cycleway-first route selection", () => {
  it("keeps the cycleway-first candidate when its detour remains reasonable", () => {
    const cycleway = routeResult(11_000, 2_100);
    const road = routeResult(10_000, 1_900);

    expect(selectBikeRouteCandidate(cycleway, road)).toBe(cycleway);
  });

  it("uses the general bicycle route when the cycleway option is over 30% longer", () => {
    const cycleway = routeResult(13_100, 2_400);
    const road = routeResult(10_000, 2_000);

    expect(selectBikeRouteCandidate(cycleway, road)).toBe(road);
  });

  it("uses the general bicycle route when the cycleway route is both longer and materially slower", () => {
    const cycleway = routeResult(11_500, 2_500);
    const road = routeResult(10_000, 2_000);

    expect(selectBikeRouteCandidate(cycleway, road)).toBe(road);
  });

  it("falls back to the available engine when the other candidate cannot be routed", () => {
    const road = routeResult(10_000, 2_000);
    expect(selectBikeRouteCandidate(null, road)).toBe(road);
    expect(selectBikeRouteCandidate(road, null)).toBe(road);
  });
});

describe("R40：號誌探針只在會影響決策時才抓", () => {
  it("自行車道候選沒有明顯繞路時不需要探針", () => {
    // 內湖 → 新莊實測：自行車道 17.69 km／52 min、一般道路 15.23 km／69 min。
    const cycleway = routeResult(17_690, 3_120);
    const road = routeResult(15_230, 4_140);

    expect(shouldProbeRoadSignals(cycleway, road)).toBe(false);
    // 沒有探針資料時仍必須維持自行車道優先（與有探針時相同）。
    expect(selectBikeRouteCandidate(cycleway, road, null)).toBe(cycleway);
  });

  it("自行車道明顯繞路時才需要探針", () => {
    const cycleway = routeResult(13_100, 2_400);
    const road = routeResult(10_000, 2_000);

    expect(shouldProbeRoadSignals(cycleway, road)).toBe(true);
  });

  it("自行車道同時更遠且更慢時才需要探針", () => {
    const cycleway = routeResult(11_500, 2_500);
    const road = routeResult(10_000, 2_000);

    expect(shouldProbeRoadSignals(cycleway, road)).toBe(true);
  });

  it("缺少任一候選時不需要探針", () => {
    const road = routeResult(10_000, 2_000);
    expect(shouldProbeRoadSignals(null, road)).toBe(false);
    expect(shouldProbeRoadSignals(road, null)).toBe(false);
  });
});

describe("R40：Brouter 暫時性失敗會退避重試", () => {
  const routeServiceSource = readFileSync(
    resolve(process.cwd(), "lib/route-service.ts"),
    "utf8",
  ).replace(/\s+/g, " ");

  it("HTTP 錯誤與逾時視為可重試，查無路線不重試", () => {
    expect(routeServiceSource).toContain("const BROUTER_MAX_ATTEMPTS = 2;");
    expect(routeServiceSource).toContain("const BROUTER_RETRY_DELAY_MS = 700;");
    expect(routeServiceSource).toContain(
      'reportRecoverableIssue("[RouteService] Brouter HTTP error", response.status); return { route: null, retryable: true };',
    );
    expect(routeServiceSource).toContain(
      'reportRecoverableIssue("[RouteService] Brouter no route found"); return { route: null, retryable: false };',
    );
    expect(routeServiceSource).toContain(
      "if (!retryable || attempt + 1 >= BROUTER_MAX_ATTEMPTS) return null;",
    );
  });

  it("主要候選先併行取得，號誌探針改為需要時才抓", () => {
    expect(routeServiceSource).toContain(
      "const [cyclewayRoute, roadRoute] = await Promise.all([ fetchBrouterRoute(from, to), fetchOsrmRoute(from, to), ]);",
    );
    expect(routeServiceSource).toContain(
      "const roadSignalProbe = shouldProbeRoadSignals(cyclewayRoute, roadRoute) ? await fetchBrouterRoute(from, to, BROUTER_ROAD_PROFILE) : null;",
    );
  });
});

describe("多點路線（R50）", () => {
  const routeServiceSource = readFileSync(
    resolve(process.cwd(), "lib/route-service.ts"),
    "utf8",
  ).replace(/\s+/g, " ");

  const waypoints: RouteCoordinate[] = [
    { latitude: 25.0478, longitude: 121.5319 },
    { latitude: 25.05, longitude: 121.535 },
    { latitude: 25.052, longitude: 121.538 },
  ];

  it("hasUsableRouteWaypoints 需要首尾都吸附在合理距離內", () => {
    const route = [
      { latitude: 25.04785, longitude: 121.53186 },
      { latitude: 25.05, longitude: 121.535 },
      { latitude: 25.05204, longitude: 121.53796 },
    ];
    expect(hasUsableRouteWaypoints(route, waypoints)).toBe(true);
    expect(
      hasUsableRouteWaypoints([waypoints[0], { latitude: 25.09, longitude: 121.6 }], waypoints),
    ).toBe(false);
    expect(hasUsableRouteWaypoints([waypoints[0]], waypoints)).toBe(false);
    expect(hasUsableRouteWaypoints(route, [waypoints[0]])).toBe(false);
  });

  it("少於兩點時直接回 null（不發出請求）", async () => {
    const originalFetch = globalThis.fetch;
    let called = 0;
    globalThis.fetch = (async () => {
      called += 1;
      throw new Error("should not be called");
    }) as typeof fetch;
    try {
      expect(await fetchBikeRouteViaWaypoints([waypoints[0]])).toBeNull();
      expect(called).toBe(0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("Brouter 以單次 lonlats 請求串接所有途經點", async () => {
    const originalFetch = globalThis.fetch;
    const urls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      urls.push(url);
      if (url.includes("brouter.de")) {
        return {
          ok: true,
          json: async () => ({
            features: [
              {
                properties: {
                  "track-length": "5000",
                  "total-time": "900",
                  messages: [],
                },
                geometry: {
                  coordinates: waypoints.map((w) => [w.longitude, w.latitude]),
                },
              },
            ],
          }),
        } as unknown as Response;
      }
      return {
        ok: true,
        json: async () => ({
          code: "Ok",
          routes: [
            {
              distance: 5_200,
              duration: 950,
              geometry: "",
              legs: [],
            },
          ],
        }),
      } as unknown as Response;
    }) as typeof fetch;

    try {
      const route = await fetchBikeRouteViaWaypoints(waypoints);
      const brouterUrl = urls.find((url) => url.includes("brouter.de")) ?? "";
      expect(brouterUrl).toContain(
        "lonlats=121.5319,25.0478|121.535,25.05|121.538,25.052",
      );
      expect(brouterUrl).toContain("profile=trekking");
      // 自行車道候選距離合理時應被採用。
      expect(route?.distanceM).toBe(5_000);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("preferCycleway = false 時只走 OSRM 並以分號串接座標", async () => {
    const originalFetch = globalThis.fetch;
    const urls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      urls.push(url);
      return {
        ok: true,
        json: async () => ({
          code: "Ok",
          routes: [{ distance: 5_200, duration: 950, geometry: "", legs: [] }],
        }),
      } as unknown as Response;
    }) as typeof fetch;

    try {
      await fetchBikeRouteViaWaypoints(waypoints, false);
      expect(urls).toHaveLength(1);
      expect(urls[0]).toContain("routing.openstreetmap.de");
      expect(urls[0]).toContain("121.5319,25.0478;121.535,25.05;121.538,25.052");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("route-service 原始碼含多點函式與端點檢查", () => {
    expect(routeServiceSource).toContain("export async function fetchBikeRouteViaWaypoints(");
    expect(routeServiceSource).toContain("export function hasUsableRouteWaypoints(");
    expect(routeServiceSource).toContain("function buildBrouterLonLats(");
    expect(routeServiceSource).toContain("function buildOsrmCoordinates(");
  });
});
