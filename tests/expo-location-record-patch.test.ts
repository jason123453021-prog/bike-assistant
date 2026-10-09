import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

const LOCATION_ARGUMENTS =
  "node_modules/expo-location/android/src/main/java/expo/modules/location/records/LocationArguments.kt";

describe("expo-location LocationTaskOptions 內省資料修補（R37）", () => {
  it("LocationTaskOptions 已標註 @OptimizedRecord（上游遺漏）", () => {
    const source = read(LOCATION_ARGUMENTS);
    expect(source).toMatch(
      /@OptimizedRecord\r?\ninternal class LocationTaskOptions\(/,
    );
  });

  it("同檔其他 record 仍保有 @OptimizedRecord，未誤傷", () => {
    const source = read(LOCATION_ARGUMENTS);
    expect(source).toMatch(
      /@OptimizedRecord\r?\ninternal open class LocationOptions\(/,
    );
    expect(source).toMatch(
      /@OptimizedRecord\r?\ninternal class LocationTaskServiceOptions\(/,
    );
  });

  it("修補腳本存在且 --check 通過（冪等）", () => {
    const script = resolve(
      process.cwd(),
      "scripts/patch-expo-location-records.cjs",
    );
    expect(() =>
      execFileSync(process.execPath, [script, "--check"], { stdio: "pipe" }),
    ).not.toThrow();
  });

  it("package.json 具備 postinstall 掛鉤，重新安裝後仍會套用修補", () => {
    const pkg = JSON.parse(read("package.json")) as {
      scripts?: Record<string, string>;
    };
    expect(pkg.scripts?.postinstall).toBe(
      "node scripts/patch-expo-location-records.cjs",
    );
  });

  it("ProGuard 保留 pika 內省資料，避免 R8 移除後退回反射路徑", () => {
    const rules = read("android/app/proguard-rules.pro");
    expect(rules).toContain("-keep class **$__Pika { *; }");
    expect(rules).toContain(
      "-keep class expo.modules.location.records.** { *; }",
    );
    expect(rules).toContain("-keep class kotlin.Metadata { *; }");
  });
});
