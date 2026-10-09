import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("address navigation enhancements", () => {
  it("offers recent searches and candidate destinations before planning a route", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "app", "(tabs)", "map.tsx"),
      "utf8",
    );
    // R57：釘選地址覆蓋層已抽離到 `components/pin-address-overlay.tsx`。
    const overlaySource = fs.readFileSync(
      path.join(process.cwd(), "components", "pin-address-overlay.tsx"),
      "utf8",
    );

    expect(source).toContain("loadRecentAddressSearches");
    expect(source).toContain("saveRecentAddressSearches");
    expect(source).toContain(
      "const [pinAddressCandidates, setPinAddressCandidates]",
    );
    expect(overlaySource).toContain('t("audit.chooseDestination")');
    expect(overlaySource).toContain('t("audit.recentSearches")');
    expect(overlaySource).toContain("onSelectCandidate(candidate)");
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
