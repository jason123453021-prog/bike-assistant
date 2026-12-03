/**
 * 精選熱門路線幾何驗證（R136，建置期工具）
 *
 * 對候選精選路線（風櫃嘴／環大台北等）逐條呼叫 Brouter（trekking），
 * 驗證：①每個途經點是否吸附到道路（waypoint → 折線最近點距離）
 *       ②實際距離／時間（寫回 curated 資料的 distanceM 提示值）。
 *
 * 執行：`node scripts/fetch-popular-routes.cjs`
 * 輸出：`.tmp/r136-popular-routes-result.json`
 *
 * 注意：Brouter 公開端點有限流，路線間固定間隔 2 秒、不重試
 *（§0.5：429 不重複發送；失敗／吸附過遠的路線人工修正座標後再跑）。
 */
const fs = require("node:fs/promises");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const OUT_FILE = path.join(ROOT, ".tmp", "r136-popular-routes-result.json");
const BROUTER_HOST = "https://brouter.de/brouter";
const PROFILE = "trekking";
const INTER_ROUTE_DELAY_MS = 2000;
const REQUEST_TIMEOUT_MS = 45000;
/** waypoint 吸附門檻：超過視為座標不準，需人工修正。 */
const SNAP_WARN_M = 200;

/** @type {{ id: string, name: string, waypoints: { name: string, lat: number, lon: number }[] }[]} */
const ROUTES = [
  {
    id: "fengguizui-neihu",
    name: "風櫃嘴（內湖→風櫃嘴）",
    waypoints: [
      { name: "捷運內湖站", lat: 25.0714, lon: 121.5872 },
      { name: "大湖公園", lat: 25.0855, lon: 121.5883 },
      { name: "大湖山莊街底", lat: 25.0935, lon: 121.5935 },
      { name: "安泰路", lat: 25.105, lon: 121.602 },
      { name: "風櫃嘴", lat: 25.1272, lon: 121.6101 },
    ],
  },
  {
    id: "fengguizui-full",
    name: "風櫃嘴全線（內湖→風櫃嘴→萬里）",
    waypoints: [
      { name: "捷運內湖站", lat: 25.0714, lon: 121.5872 },
      { name: "大湖公園", lat: 25.0855, lon: 121.5883 },
      { name: "安泰路", lat: 25.105, lon: 121.602 },
      { name: "風櫃嘴", lat: 25.1272, lon: 121.6101 },
      { name: "萬里市區", lat: 25.177, lon: 121.696 },
    ],
  },
  {
    id: "round-taipei",
    name: "環大台北一圈（社子→北海岸→基隆→汐止）",
    waypoints: [
      { name: "社子大橋", lat: 25.103, lon: 121.497 },
      { name: "關渡大橋", lat: 25.12, lon: 121.456 },
      { name: "淡水老街", lat: 25.169, lon: 121.44 },
      { name: "三芝市區", lat: 25.227, lon: 121.5 },
      { name: "石門", lat: 25.29, lon: 121.567 },
      { name: "金山", lat: 25.224, lon: 121.637 },
      { name: "萬里", lat: 25.177, lon: 121.696 },
      { name: "大武崙", lat: 25.154, lon: 121.714 },
      { name: "基隆火車站", lat: 25.131, lon: 121.74 },
      { name: "八堵", lat: 25.101, lon: 121.729 },
      { name: "汐止", lat: 25.065, lon: 121.661 },
      { name: "南港", lat: 25.052, lon: 121.608 },
      { name: "內湖", lat: 25.07, lon: 121.592 },
    ],
  },
  {
    id: "maokong-loop",
    name: "貓空環線（木柵→政大→貓空→深坑）",
    waypoints: [
      { name: "木柵動物園", lat: 25.041, lon: 121.581 },
      { name: "政治大學", lat: 25.0243, lon: 121.5868 },
      { name: "貓空纜車站", lat: 25.0275, lon: 121.595 },
      { name: "貓空", lat: 25.0255, lon: 121.5975 },
      { name: "深坑老街", lat: 25.0023, lon: 121.6155 },
      { name: "木柵動物園", lat: 25.041, lon: 121.581 },
    ],
  },
  {
    id: "beiyi-pinglin",
    name: "北宜公路（新店→坪林）",
    waypoints: [
      { name: "新店北宜路口", lat: 24.977, lon: 121.549 },
      { name: "小格頭", lat: 24.959, lon: 121.599 },
      { name: "坪林", lat: 24.937, lon: 121.711 },
    ],
  },
  {
    id: "yangjin",
    name: "陽金公路（陽明山→金山）",
    waypoints: [
      { name: "陽明山總站", lat: 25.1554, lon: 121.5532 },
      { name: "馬槽橋", lat: 25.175, lon: 121.585 },
      { name: "八煙", lat: 25.196, lon: 121.606 },
      { name: "金山", lat: 25.224, lon: 121.637 },
    ],
  },
  {
    id: "guanyinshan",
    name: "觀音山爬坡（五股→觀音山）",
    waypoints: [
      { name: "五股成泰路", lat: 25.087, lon: 121.447 },
      { name: "凌雲路一段", lat: 25.105, lon: 121.437 },
      { name: "觀音山遊客中心", lat: 25.125, lon: 121.431 },
    ],
  },
  {
    id: "danshui-riverbank",
    name: "淡水河濱（大稻埕→社子→關渡→淡水）",
    waypoints: [
      { name: "大稻埕碼頭", lat: 25.053, lon: 121.507 },
      { name: "社子島堤外", lat: 25.089, lon: 121.487 },
      { name: "關渡宮", lat: 25.119, lon: 121.459 },
      { name: "竹圍", lat: 25.132, lon: 121.445 },
      { name: "淡水金色水岸", lat: 25.167, lon: 121.441 },
    ],
  },
  {
    id: "wuzhishan",
    name: "五指山公路（汐止→五指山→風櫃嘴）",
    waypoints: [
      { name: "汐止車站", lat: 25.065, lon: 121.661 },
      { name: "汐萬路", lat: 25.095, lon: 121.636 },
      { name: "五指山", lat: 25.117, lon: 121.618 },
      { name: "風櫃嘴", lat: 25.1272, lon: 121.6101 },
    ],
  },
];

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Haversine 距離（m）。 */
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function fetchBrouterGeojson(route) {
  const lonlats = route.waypoints.map((wp) => `${wp.lon},${wp.lat}`).join("|");
  const url =
    `${BROUTER_HOST}?lonlats=${lonlats}` +
    `&profile=${PROFILE}&alternativeidx=0&format=geojson`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function verifyRoute(route) {
  try {
    const data = await fetchBrouterGeojson(route);
    const feature = data?.features?.[0];
    if (!feature) return { id: route.id, ok: false, error: "no feature" };
    const coords = feature.geometry?.coordinates ?? [];
    if (coords.length < 2) return { id: route.id, ok: false, error: "too few points" };
    const distanceM = Number.parseInt(feature.properties?.["track-length"] ?? "0", 10);
    const durationSec = Number.parseInt(feature.properties?.["total-time"] ?? "0", 10);
    const snaps = route.waypoints.map((wp) => {
      let best = Number.POSITIVE_INFINITY;
      for (const coord of coords) {
        const distance = haversine(wp.lat, wp.lon, coord[1], coord[0]);
        if (distance < best) best = distance;
      }
      return {
        name: wp.name,
        lat: wp.lat,
        lon: wp.lon,
        snapM: Math.round(best),
        warn: best > SNAP_WARN_M,
      };
    });
    return {
      id: route.id,
      ok: true,
      distanceM,
      durationSec,
      pointCount: coords.length,
      snaps,
      snapWarnCount: snaps.filter((s) => s.warn).length,
    };
  } catch (error) {
    return {
      id: route.id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

async function main() {
  const results = [];
  for (let index = 0; index < ROUTES.length; index += 1) {
    const route = ROUTES[index];
    if (index > 0) await delay(INTER_ROUTE_DELAY_MS);
    const result = await verifyRoute(route);
    results.push(result);
    if (result.ok) {
      console.log(
        `[OK] ${route.id}: ${(result.distanceM / 1000).toFixed(1)} km / ` +
          `${Math.round(result.durationSec / 60)} min / ${result.pointCount} pts / ` +
          `snapWarn=${result.snapWarnCount}`,
      );
      for (const snap of result.snaps) {
        if (snap.warn) {
          console.log(`     WARN snap ${snap.snapM}m: ${snap.name} (${snap.lat},${snap.lon})`);
        }
      }
    } else {
      console.log(`[FAIL] ${route.id}: ${result.error}`);
    }
  }
  const summary = {
    generatedAt: new Date().toISOString(),
    profile: PROFILE,
    snapWarnThresholdM: SNAP_WARN_M,
    results,
  };
  await fs.writeFile(OUT_FILE, JSON.stringify(summary, null, 2), "utf8");
  const okCount = results.filter((r) => r.ok).length;
  const warnCount = results.filter((r) => r.ok && r.snapWarnCount > 0).length;
  console.log(`SUMMARY ok=${okCount}/${results.length} warnRoutes=${warnCount}`);
  console.log(`BROUTER_VERIFY_DONE=1`);
}

main().catch((error) => {
  console.error("BROUTER_VERIFY_FATAL", error);
  process.exitCode = 1;
});