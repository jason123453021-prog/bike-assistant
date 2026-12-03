import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const configSource = readFileSync(resolve(process.cwd(), "app.config.ts"), "utf8");

// CommonJS export is intentional because Expo loads config plugins in Node.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const plugin = require(resolve(process.cwd(), "plugins/with-android-app-variants.cjs")) as {
  applyProductFlavors: (buildGradle: string) => string;
  applyDebuggableVariants: (buildGradle: string) => string;
  stripMainAppName: (stringsXml: string) => string;
  addAdMobApplicationId: (manifest: unknown) => unknown;
  ADMOB_APPLICATION_ID_META_NAME: string;
  ADMOB_APPLICATION_ID: string;
};

/** 模擬 Expo prebuild 產生的 build.gradle 相關區塊（錨點與實際範本一致）。 */
const BUILD_GRADLE_FIXTURE = [
  "react {",
  "    /* Variants */",
  "    /* Bundling */",
  "}",
  "android {",
  "    defaultConfig {",
  "        applicationId 'com.jason123453021.bikeassistant'",
  "    }",
  "    signingConfigs {",
  "    }",
  "}",
].join("\n");

interface ManifestFixture {
  manifest: {
    application: [
      {
        "meta-data"?: { $: Record<string, string> }[];
      },
    ];
  };
}

function buildManifestFixture(): ManifestFixture {
  return {
    manifest: {
      application: [
        {
          "meta-data": [
            {
              $: {
                "android:name":
                  "com.google.firebase.messaging.default_notification_channel_id",
                "android:value": "supply",
              },
            },
          ],
        },
      ],
    },
  };
}

describe("with-android-app-variants plugin（R104 雙變體）", () => {
  it("app.config.ts 已註冊變體 plugin", () => {
    expect(configSource).toContain('"./plugins/with-android-app-variants.cjs"');
  });

  it("applyProductFlavors 插入 paid／free／subscription 三變體且冪等", () => {
    const once = plugin.applyProductFlavors(BUILD_GRADLE_FIXTURE);
    expect(once).toContain('flavorDimensions "distribution"');
    expect(once).toContain('applicationIdSuffix ".free"');
    expect(once).toContain('applicationIdSuffix ".subscription"');
    expect(once).toContain('resValue "string", "app_name", "單車助手（付費版）"');
    expect(once).toContain('resValue "string", "app_name", "單車助手（免費版）"');
    expect(once).toContain('resValue "string", "app_name", "單車助手（訂閱版）"');
    expect(plugin.applyProductFlavors(once)).toBe(once);
  });

  it("applyDebuggableVariants 插入三個 debug 變體且冪等", () => {
    const once = plugin.applyDebuggableVariants(BUILD_GRADLE_FIXTURE);
    expect(once).toContain(
      'debuggableVariants = ["paidDebug", "freeDebug", "subscriptionDebug"]',
    );
    expect(plugin.applyDebuggableVariants(once)).toBe(once);
  });

  it("stripMainAppName 移除 values/strings.xml 的 app_name（保留其他字串）", () => {
    const source = [
      "<resources>",
      '  <string name="app_name">單車助手</string>',
      '  <string name="expo_system_ui_user_interface_style" translatable="false">automatic</string>',
      "</resources>",
    ].join("\n");
    const updated = plugin.stripMainAppName(source);
    expect(updated).not.toContain('name="app_name"');
    expect(updated).toContain("expo_system_ui_user_interface_style");
  });

  it("addAdMobApplicationId 加入 APPLICATION_ID meta-data 且冪等", () => {
    const manifest = buildManifestFixture();
    const once = plugin.addAdMobApplicationId(manifest) as ManifestFixture;
    const entries = once.manifest.application[0]["meta-data"] ?? [];
    const admob = entries.filter(
      (entry) => entry.$["android:name"] === plugin.ADMOB_APPLICATION_ID_META_NAME,
    );
    expect(admob).toHaveLength(1);
    expect(admob[0].$.value ?? admob[0].$["android:value"]).toBe(
      plugin.ADMOB_APPLICATION_ID,
    );
    plugin.addAdMobApplicationId(once);
    const after = once.manifest.application[0]["meta-data"] ?? [];
    expect(
      after.filter((entry) => entry.$["android:name"] === plugin.ADMOB_APPLICATION_ID_META_NAME),
    ).toHaveLength(1);
  });

  it("現行 android 原生檔已套用變體設定（手動同步＝plugin 產出）", () => {
    const buildGradle = readFileSync(
      resolve(process.cwd(), "android/app/build.gradle"),
      "utf8",
    );
    expect(buildGradle).toContain('flavorDimensions "distribution"');
    expect(buildGradle).toContain('applicationIdSuffix ".free"');
    expect(buildGradle).toContain('applicationIdSuffix ".subscription"');
    const strings = readFileSync(
      resolve(process.cwd(), "android/app/src/main/res/values/strings.xml"),
      "utf8",
    );
    expect(strings).not.toContain('name="app_name"');
    const manifest = readFileSync(
      resolve(process.cwd(), "android/app/src/main/AndroidManifest.xml"),
      "utf8",
    );
    expect(manifest).toContain(plugin.ADMOB_APPLICATION_ID_META_NAME);
    expect(manifest).toContain(plugin.ADMOB_APPLICATION_ID);
    // 廣告 SDK 函式庫 manifest 也宣告空的 APPLICATION_ID——必須以 tools:replace 覆寫
    expect(manifest).toContain('tools:replace="android:value"');
  });
});