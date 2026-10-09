import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = resolve(__dirname, "..");

describe("專業碼表導航安全與高頻渲染邊界", () => {
  it("結束騎乘使用標準二鍵確認，不保留長按 Modal 或延遲計時器", () => {
    const mapSource = readFileSync(
      resolve(projectRoot, "app/(tabs)/map.tsx"),
      "utf8",
    )
      .replace(/\s+/g, " ")
      .replace(/\(\s+/g, "(");

    expect(mapSource).toContain('Alert.alert("確認結束騎乘"');
    expect(mapSource).toContain('text: "結束並儲存"');
    expect(mapSource).toContain("void finalizeStopRide();");
    expect(mapSource).not.toContain("stopConfirmVisible");
    expect(mapSource).not.toContain("長按確認結束騎乘");
    expect(mapSource).not.toContain("startStopConfirmHold");
  });

  it("保留 Leaflet WebView 局部訊息邊界，並 memo 化高頻儀表格", () => {
    const mapSource = readFileSync(
      resolve(projectRoot, "app/(tabs)/map.tsx"),
      "utf8",
    );
    // R53：儀表格已移入葉節點，主畫面不再於頂層訂閱高頻讀數（B2 效能破口已關閉）。
    const dashboardPanelSource = readFileSync(
      resolve(projectRoot, "components/ride-dashboard-panel.tsx"),
      "utf8",
    );
    const leafletSource = readFileSync(
      resolve(projectRoot, "components/leaflet-map.tsx"),
      "utf8",
    );

    expect(dashboardPanelSource).toContain(
      "const MemoizedDashMetric = React.memo(DashMetric);",
    );
    expect(dashboardPanelSource).toContain("<MemoizedDashMetric");
    expect(dashboardPanelSource).toContain("memo(RideDashboardPanelInner)");
    // 主畫面不得再有 `const live = useRideLiveReadings();` 這種頂層訂閱。
    expect(mapSource).not.toContain("const live = useRideLiveReadings();");
    expect(leafletSource).toContain("React.memo");
    expect(leafletSource).toContain("postMessage");
  });
});
