import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const mapSource = readFileSync(resolve(process.cwd(), "app/(tabs)/map.tsx"), "utf8");
const backgroundSource = readFileSync(resolve(process.cwd(), "lib/background-location.ts"), "utf8");
const leafletSource = readFileSync(resolve(process.cwd(), "components/leaflet-map.tsx"), "utf8");
const trailSyncSource = readFileSync(resolve(process.cwd(), "lib/leaflet-trail-sync.ts"), "utf8");
const trailContinuitySource = readFileSync(resolve(process.cwd(), "lib/background-trail-continuity.ts"), "utf8");

describe("ride persistence batching", () => {
  it("batches foreground recovery snapshots and flushes the newest state before ride cleanup", () => {
    expect(mapSource).toContain("const pendingRecoverySnapshotRef");
    expect(mapSource).toContain("const recoverySnapshotTimerRef");
    // R19：主 key 的寫入間隔隨軌跡點數拉長，避免長騎乘時每 3 秒固定序列化數 MB。
    expect(mapSource).toContain("resolveRecoverySnapshotFlushDelayMs(");
    expect(mapSource).toContain(
      "flushDelayMs - (Date.now() - lastRecoverySnapshotAtRef.current)",
    );
    expect(mapSource).toContain("queueRecoverySnapshot(recoverySession)");
    expect(mapSource).toContain("await flushRecoverySnapshot();");
  });

  it("keeps a bounded background track cache instead of reading and rewriting all points per callback", () => {
    expect(backgroundSource).toContain("BG_TRACK_FLUSH_INTERVAL_MS = 5_000");
    expect(backgroundSource).toContain("backgroundTrackCache");
    expect(backgroundSource).toContain("appendBackgroundTrackBatch");
    expect(backgroundSource).toContain("const acceptedLocations");
    expect(backgroundSource).toContain("evaluateTrackPoint(qualityAnchor");
    expect(backgroundSource).toMatch(
      /acceptedLocations\s*\.filter\(\(point\)\s*=>\s*!point\.isStationary\)\s*\.map/,
    );
    expect(backgroundSource).not.toContain("const trackStr = await AsyncStorage.getItem(BG_TRACK_KEY)");
  });

  it("rechecks background points when returning to foreground and preserves visual safety breaks", () => {
    // R18：合併與品質檢核抽成純函式模組，App 只負責把結果套進軌跡與統計。
    expect(mapSource).toContain("resolveBackgroundTrailMerge(");
    expect(trailContinuitySource).toContain("filterTrackPointBatch(candidates");
    expect(mapSource).toContain("lastAcceptedTrackPointRef");
    expect(mapSource).toContain("segmentStart: point.segmentStart");
    // 軌跡分段邏輯已抽成純函式模組，供 App 與 WebView 兩側共用。
    expect(trailSyncSource).toContain("export function toLeafletSegments");
    expect(trailSyncSource).toContain("export function buildTrailUpdate");
    expect(leafletSource).toContain("renderLiveTrailSegments(msg.segments || []);");
    expect(leafletSource).toContain('type: "setLiveTrail"');
    // 騎乘期間只送新增點，避免每秒用整段軌跡重建折線。
    expect(leafletSource).toContain('type: "appendLiveTrail"');
    expect(leafletSource).toContain("layer.addLatLng(coords[i])");
  });
});
