import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("address navigation enhancements", () => {
  it("offers candidate destinations before planning a route, without a recent-search list", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "app", "(tabs)", "map.tsx"),
      "utf8",
    );
    // R57：釘選地址覆蓋層已抽離到 `components/pin-address-overlay.tsx`。
    const overlaySource = fs.readFileSync(
      path.join(process.cwd(), "components", "pin-address-overlay.tsx"),
      "utf8",
    );

    expect(source).toContain(
      "const [pinAddressCandidates, setPinAddressCandidates]",
    );
    expect(overlaySource).toContain('t("audit.chooseDestination")');
    expect(overlaySource).toContain("onSelectCandidate(candidate)");
    // R63：使用者回報「最近搜尋」清單會擋住地圖，已完整移除（UI ＋ 持久化）。
    expect(overlaySource).not.toContain('t("audit.recentSearches")');
    expect(overlaySource).not.toContain("recentSearches");
    expect(source).not.toContain("loadRecentAddressSearches");
    expect(source).not.toContain("saveRecentAddressSearches");
  });

  it("refreshes visible map tiles and explains that construction closures need route recomputation", () => {
    const mapSource = fs.readFileSync(
      path.join(process.cwd(), "app", "(tabs)", "map.tsx"),
      "utf8",
    );
    // R56：釘選地點卡片已抽離到 `components/pin-location-card.tsx`。
    const pinCardSource = fs.readFileSync(
      path.join(process.cwd(), "components", "pin-location-card.tsx"),
      "utf8",
    );
    const leafletSource = fs.readFileSync(
      path.join(process.cwd(), "components", "leaflet-map.tsx"),
      "utf8",
    );

    expect(mapSource).toContain("handleRefreshPinMapData");
    expect(pinCardSource).toContain('t("audit.mapDataNotice")');
    expect(pinCardSource).toContain('t("audit.refreshMapData")');
    expect(pinCardSource).toContain("formatNavigationDataFreshness");
    expect(leafletSource).toContain("refreshBaseTiles");
    expect(leafletSource).toContain(
      "baseTileLayer.setUrl(baseTileUrl + '?refresh=' + Date.now())",
    );
  });
});
