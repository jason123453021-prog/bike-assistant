import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const mapSource = readFileSync(
  resolve(process.cwd(), "app/(tabs)/map.tsx"),
  "utf8",
);
// R57：POI 資訊卡已抽離到 `components/poi-info-card.tsx`。
const poiCardSource = readFileSync(
  resolve(process.cwd(), "components/poi-info-card.tsx"),
  "utf8",
);

describe("POI 預覽圖記憶體保護", () => {
  it("以 Expo Image 在顯示尺寸預先縮放，並採磁碟快取而非常駐記憶體快取", () => {
    expect(poiCardSource).toContain('import { Image } from "expo-image"');
    expect(poiCardSource).toContain("allowDownscaling");
    expect(poiCardSource).toContain("enforceEarlyResizing");
    expect(poiCardSource).toContain('cachePolicy="disk"');
    expect(poiCardSource).toContain('contentFit="cover"');
    expect(poiCardSource).toContain("recyclingKey={poi.id}");
  });
});
