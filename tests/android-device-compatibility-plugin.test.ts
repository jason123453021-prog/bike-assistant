import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const configSource = readFileSync(resolve(process.cwd(), "app.config.ts"), "utf8");
const manifestSource = readFileSync(
  resolve(process.cwd(), "android/app/src/main/AndroidManifest.xml"),
  "utf8",
);

interface ManifestEntry {
  $: Record<string, string>;
}

/** 對應 config plugin 內的 `modResults.manifest`（不是整包 modResults）。 */
interface ManifestRoot {
  "uses-permission"?: ManifestEntry[];
  "uses-feature"?: ManifestEntry[];
  "uses-sdk"?: ManifestEntry[];
}

/** CommonJS export is intentional because Expo loads config plugins in Node. */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const plugin = require(resolve(
  process.cwd(),
  "plugins/with-android-device-compatibility.cjs",
)) as {
  REMOVED_PERMISSIONS: string[];
  OPTIONAL_FEATURES: string[];
  applyDeviceCompatibility: (manifest: ManifestRoot) => ManifestRoot;
};

describe("Android 裝置相容性（R14-1）", () => {
  it("移除 expo-image-picker 連結進來的 CAMERA 權限（App 只用相簿）", () => {
    expect(plugin.REMOVED_PERMISSIONS).toContain("android.permission.CAMERA");
    expect(configSource).toContain('"android.permission.CAMERA"');
    expect(manifestSource).toContain(
      'android:name="android.permission.CAMERA" tools:node="remove"',
    );
  });

  it("以 tools:node=remove 移除權限，並把隱含的相機硬體需求改為非必要", () => {
    const manifest: ManifestRoot = {};
    plugin.applyDeviceCompatibility(manifest);
    const cameraPermission = manifest["uses-permission"]?.find(
      (entry) => entry.$["android:name"] === "android.permission.CAMERA",
    );
    expect(cameraPermission?.$["tools:node"]).toBe("remove");

    const cameraFeature = manifest["uses-feature"]?.find(
      (entry) => entry.$["android:name"] === "android.hardware.camera",
    );
    expect(cameraFeature?.$["android:required"]).toBe("false");
    // 非必要硬體清單必須完整宣告，避免任何裝置被相容性篩選排除。
    expect(manifest["uses-feature"]).toHaveLength(plugin.OPTIONAL_FEATURES.length);
  });

  it("重複套用不會產生重複宣告，既有 required 宣告會被改為 false", () => {
    const manifest: ManifestRoot = {
      "uses-feature": [
        { $: { "android:name": "android.hardware.camera", "android:required": "true" } },
      ],
    };
    plugin.applyDeviceCompatibility(manifest);
    plugin.applyDeviceCompatibility(manifest);

    const cameraEntries = (manifest["uses-feature"] ?? []).filter(
      (entry) => entry.$["android:name"] === "android.hardware.camera",
    );
    expect(cameraEntries).toHaveLength(1);
    expect(cameraEntries[0].$["android:required"]).toBe("false");
  });

  it("清除 app 層級 maxSdkVersion，避免新版 Android 判定裝置不相容", () => {
    const manifest: ManifestRoot = {
      "uses-sdk": [{ $: { "android:maxSdkVersion": "35" } }],
    };
    plugin.applyDeviceCompatibility(manifest);
    expect(manifest["uses-sdk"]).toBeUndefined();
  });

  it("app.config.ts 已註冊相容性 plugin 並提升 versionCode", () => {
    expect(configSource).toContain(
      '"./plugins/with-android-device-compatibility.cjs"',
    );
    // 相容性修正自 1.0.109（10109）導入；目前交付版本已提升至 1.0.148（10148），
    // 與 tests/expo-go-runtime-compat.test.ts 的版本斷言保持一致。
    expect(configSource).toContain("versionCode: 10148");
  });
});
