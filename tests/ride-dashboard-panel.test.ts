import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = resolve(__dirname, "..");
const mapSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/map.tsx"),
  "utf8",
);
const panelSource = readFileSync(
  resolve(projectRoot, "components/ride-dashboard-panel.tsx"),
  "utf8",
);
const supplyPanelSource = readFileSync(
  resolve(projectRoot, "components/supply-progress-panel.tsx"),
  "utf8",
);
const liveReadingsSource = readFileSync(
  resolve(projectRoot, "components/ride-live-readings.tsx"),
  "utf8",
);

/**
 * 只取 `MapScreen` 函式本體（到樣式區之前）。
 * 主畫面之外仍有兩個刻意保留的葉節點（`SimplifiedNavOverlayLive` 等），
 * 它們本來就該訂閱高頻讀數，因此斷言必須限定在 `MapScreen` 內。
 */
const mapScreenBody = mapSource.slice(
  mapSource.indexOf("export default function MapScreen()"),
  mapSource.indexOf("// ─── 樣式"),
);

describe("B2 效能重構：高頻讀數只由葉節點訂閱（R53）", () => {
  it("主畫面不再於頂層訂閱高頻讀數", () => {
    // 這是 R41 遺留的效能破口：`MapScreen` 每秒重繪 8,500 行。
    expect(mapScreenBody).not.toContain("useRideLiveReadings");
    expect(mapScreenBody).not.toContain("const live =");
    // 主畫面也不得再自行推導這些高頻衍生值。
    expect(mapScreenBody).not.toContain("const avgSpeed = useMemo");
    expect(mapScreenBody).not.toContain("const sportDashboardMetrics = useMemo");
    expect(mapScreenBody).not.toContain("const expandedPanelData = useMemo");
    expect(mapScreenBody).not.toContain("const sportSpeedKmh = useMemo");
    expect(mapScreenBody).not.toContain("const sportVam = useMemo");
    expect(mapScreenBody).not.toContain("const sportGapPace = useMemo");
    expect(mapScreenBody).not.toContain("avgSpeed={avgSpeed}");
  });

  it("儀表板葉節點自行訂閱高頻讀數並在內部完成推導", () => {
    expect(panelSource).toContain("useRideLiveReadings()");
    expect(panelSource).toContain("const avgSpeed = useMemo");
    expect(panelSource).toContain("const sportDashboardMetrics = useMemo");
    expect(panelSource).toContain("const expandedPanelData = useMemo");
    expect(panelSource).toContain("memo(RideDashboardPanelInner)");
    expect(panelSource).toContain("const MemoizedDashMetric = React.memo(DashMetric);");
    // 葉節點不得自帶每秒計時器。
    expect(panelSource).not.toContain("setInterval(");
  });

  it("主畫面改以葉節點渲染儀表板與精簡導航覆蓋層", () => {
    expect(mapScreenBody).toContain("<RideDashboardPanel");
    expect(mapScreenBody).toContain("</RideDashboardPanel>");
    expect(mapScreenBody).toContain("<SimplifiedNavOverlayLive");
    // 舊的 render-prop 儀表板與直接傳入 avgSpeed 的寫法都不得再出現。
    expect(mapScreenBody).not.toContain("<RideLiveReadings>");
    // 精簡導航覆蓋層的均速改由葉節點自行訂閱後注入（R57 抽離至獨立檔案）。
    const simplifiedNavLiveSource = readFileSync(
      resolve(process.cwd(), "components/simplified-nav-overlay-live.tsx"),
      "utf8",
    );
    expect(simplifiedNavLiveSource).toContain("avgSpeed={avgSpeed}");
    expect(simplifiedNavLiveSource).toContain(
      "function SimplifiedNavOverlayLiveInner",
    );
  });

  it("儀表格不再使用 any，且缺欄位時有安全預設值", () => {
    expect(panelSource).not.toContain("state: any;");
    expect(panelSource).toContain("export interface DashboardMetricState");
    expect(panelSource).toContain("gradeDistribution: state.gradeDistribution ?? []");
    expect(panelSource).toContain("distance: state.distance ?? 0");
  });

  it("高頻讀數模組不再逐點複製軌跡（避免每次取樣配置 N 個物件）", () => {
    expect(liveReadingsSource).not.toContain("route: ctx.route.map(");
    expect(liveReadingsSource).toContain("route: ctx.route,");
    expect(liveReadingsSource).toContain("route: LocationPoint[];");
  });

  it("補給進度葉節點仍自行訂閱高頻讀數（R52 不回歸）", () => {
    expect(supplyPanelSource).toContain("useRideLiveReadings()");
    expect(supplyPanelSource).toContain("memo(SupplyProgressPanelInner)");
  });
});
