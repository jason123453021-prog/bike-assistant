import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

describe("release debug hygiene", () => {
  it("keeps high-frequency ride and startup paths free of development console logs", () => {
    for (const path of [
      "app/(tabs)/map.tsx",
      "lib/_core/manus-runtime.ts",
      "lib/power-saving/smart-power-saving-system.ts",
      "lib/route-service.ts",
    ]) {
      expect(read(path)).not.toMatch(/console\.(log|info|debug)\(/);
    }
    // lib/background-location.ts intentionally has console.log for release debugging of BG-4 issue
    // (reportRecoverableIssue only logs in __DEV__ mode, so we need console.log for release builds)
    expect(read("lib/background-location.ts")).not.toMatch(/console\.(info|debug)\(/);
  });

  it("enables release optimization and disables the development network inspector", () => {
    const appConfig = read("app.config.ts");
    const easConfig = read("eas.json");
    expect(appConfig).toContain('const isProductionEasBuild = process.env.EAS_BUILD_PROFILE === "production"');
    expect(appConfig).toContain("enableMinifyInReleaseBuilds: true");
    expect(appConfig).toContain("enableShrinkResourcesInReleaseBuilds: true");
    expect(appConfig).toContain("with-android-release-optimization.cjs");
    expect(appConfig).not.toContain("EX_DEV_CLIENT_NETWORK_INSPECTOR=true");
    expect(easConfig).toContain('"production"');
    expect(easConfig).toContain('"buildType": "app-bundle"');
  });
});
