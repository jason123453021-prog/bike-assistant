import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const leafletSource = readFileSync(
  resolve(process.cwd(), "components/leaflet-map.tsx"),
  "utf8",
);

describe("離線地圖圖磚快取（R50）", () => {
  it("以 IndexedDB 被動快取圖磚，且不批量預下載", () => {
    expect(leafletSource).toContain("var TILE_CACHE_DB = 'bike-assistant-tiles';");
    expect(leafletSource).toContain("var TILE_CACHE_STORE = 'tiles';");
    expect(leafletSource).toContain("indexedDB.open(TILE_CACHE_DB, 1)");
    expect(leafletSource).toContain("createObjectStore(TILE_CACHE_STORE)");
    // 只在使用者實際瀏覽時寫入（createTile 內），沒有預下載迴圈。
    expect(leafletSource).toContain("function writeCachedTile(url, blob)");
    expect(leafletSource).not.toContain("prefetchTiles");
    expect(leafletSource).not.toContain("downloadTilesForBounds");
  });

  it("容量有上限並會淘汰最舊的 25%", () => {
    expect(leafletSource).toContain("var TILE_CACHE_MAX_ENTRIES = 3000;");
    expect(leafletSource).toContain("function pruneTileCache(db)");
    expect(leafletSource).toContain("entries.sort(function(a, b) { return a.at - b.at; });");
    expect(leafletSource).toContain("var removeCount = Math.floor(entries.length * 0.25);");
    expect(leafletSource).toContain("if (tileCacheCount > TILE_CACHE_MAX_ENTRIES) pruneTileCache(db);");
  });

  it("以自訂 TileLayer 先查快取、未命中才連網，失敗時回退直接載入", () => {
    expect(leafletSource).toContain("var CachedTileLayer = L.TileLayer.extend({");
    expect(leafletSource).toContain("createTile: function(coords, done) {");
    expect(leafletSource).toContain("readCachedTile(url).then(function(cached) {");
    expect(leafletSource).toContain("if (cached && cached.blob) { showBlob(cached.blob); return; }");
    expect(leafletSource).toContain("fetch(url, { mode: 'cors' })");
    expect(leafletSource).toContain("tile.src = url;");
    expect(leafletSource).toContain("var baseTileLayer = new CachedTileLayer(baseTileUrl, {");
  });

  it("blob URL 在載入後釋放，且 done 只會被呼叫一次", () => {
    expect(leafletSource).toContain("var objectUrl = URL.createObjectURL(blob);");
    expect(leafletSource).toContain("URL.revokeObjectURL(objectUrl);");
    expect(leafletSource).toContain("var finished = false;");
    expect(leafletSource).toContain("if (finished) return;");
  });

  it("IndexedDB 不可用時安全回退（不阻斷地圖）", () => {
    expect(leafletSource).toContain("if (typeof indexedDB === 'undefined') { resolve(null); return; }");
    expect(leafletSource).toContain("request.onerror = function() { resolve(null); };");
  });

  it("提供清空快取的訊息通道", () => {
    expect(leafletSource).toContain("function clearTileCache()");
    expect(leafletSource).toContain("case 'clearTileCache':");
    expect(leafletSource).toContain("clearTileCache();");
  });

  it("保留既有的圖磚更新策略（移動結束才更新、keepBuffer）", () => {
    expect(leafletSource).toContain("updateWhenIdle: true,");
    expect(leafletSource).toContain("updateInterval: 300,");
    expect(leafletSource).toContain("keepBuffer: 4,");
    expect(leafletSource).toContain("crossOrigin: true,");
  });
});
