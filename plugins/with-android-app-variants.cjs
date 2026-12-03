const {
  createRunOncePlugin,
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
} = require("./load-config-plugins.cjs").loadConfigPlugins();
const fs = require("node:fs");
const path = require("node:path");

const ADMOB_APPLICATION_ID_META_NAME = "com.google.android.gms.ads.APPLICATION_ID";
// 正式 AdMob App ID（R107 起替換 Google 官方測試 ID；同步更新現行 android/app/src/main/AndroidManifest.xml 與 lib/app-variant.ts）。
const ADMOB_APPLICATION_ID = "ca-app-pub-8921484876808342~1723510666";

const FLAVORS_BLOCK = [
  "    // 三種付費模式變體：paid（一次付費版，無廣告，正式套件）與 free（免費版，.free 後綴，有廣告）、",
  "    // subscription（訂閱版，.subscription 後綴，無廣告）。",
  "    // app_name 改由各 flavor 的 resValue 提供（values/strings.xml 不得再定義，避免資源重複）。",
  '    flavorDimensions "distribution"',
  "    productFlavors {",
  "        paid {",
  '            dimension "distribution"',
  '            resValue "string", "app_name", "單車助手（付費版）"',
  "        }",
  "        free {",
  '            dimension "distribution"',
  '            applicationIdSuffix ".free"',
  '            resValue "string", "app_name", "單車助手（免費版）"',
  "        }",
  "        subscription {",
  '            dimension "distribution"',
  '            applicationIdSuffix ".subscription"',
  '            resValue "string", "app_name", "單車助手（訂閱版）"',
  "        }",
  "    }",
].join("\n");

/**
 * 在 build.gradle 的 defaultConfig 之後（signingConfigs 之前）插入 product flavors。
 * 冪等：已存在 flavorDimensions 時原樣返回。
 */
function applyProductFlavors(buildGradle) {
  if (buildGradle.includes('flavorDimensions "distribution"')) return buildGradle;
  const anchor = /\r?\n(\s*)signingConfigs \{/;
  if (!anchor.test(buildGradle)) {
    throw new Error("找不到 build.gradle 的 signingConfigs 區塊（變體 plugin 無法插入 flavors）。");
  }
  return buildGradle.replace(anchor, `\n${FLAVORS_BLOCK}\n$1signingConfigs {`);
}

/**
 * 加入 flavors 後，RN gradle plugin 的 debuggableVariants 預設（["debug"]）不再比對任何變體，
 * 會導致 debug 變體也嘗試打包 JS bundle；明確列出兩個 debug 變體。
 */
function applyDebuggableVariants(buildGradle) {
  const marker = 'debuggableVariants = ["paidDebug", "freeDebug", "subscriptionDebug"]';
  if (buildGradle.includes(marker)) return buildGradle;
  const anchor = "    /* Bundling */";
  if (!buildGradle.includes(anchor)) {
    throw new Error("找不到 build.gradle 的 Bundling 註解錨點（變體 plugin 無法插入 debuggableVariants）。");
  }
  return buildGradle.replace(
    anchor,
    `    // 三種付費模式 flavors——debug 變體名稱改為 paidDebug／freeDebug／subscriptionDebug（release 不受影響）。\n    ${marker}\n\n${anchor}`,
  );
}

/**
 * app_name 改由 flavor 的 resValue 提供；values/strings.xml 的同名定義必須移除（否則資源重複）。
 */
function stripMainAppName(stringsXml) {
  return stringsXml.replace(/\r?\n?\s*<string name="app_name">[^<]*<\/string>/, "");
}

/**
 * 在 <application> 加入 AdMob APPLICATION_ID meta-data（SDK 初始化的必要條件；
 * 實際初始化只發生在 ad 變體的 JS 端）。冪等。
 */
function addAdMobApplicationId(manifest) {
  const application = manifest?.manifest?.application?.[0];
  if (!application) throw new Error("AndroidManifest 缺少 <application> 節點。");
  if (!Array.isArray(application["meta-data"])) application["meta-data"] = [];
  const exists = application["meta-data"].some(
    (entry) => entry?.$?.["android:name"] === ADMOB_APPLICATION_ID_META_NAME,
  );
  if (!exists) {
    application["meta-data"].push({
      $: {
        "android:name": ADMOB_APPLICATION_ID_META_NAME,
        "android:value": ADMOB_APPLICATION_ID,
        // 廣告 SDK 函式庫 manifest 也宣告了空的 APPLICATION_ID，必須以 tools:replace 覆寫。
        "tools:replace": "android:value",
      },
    });
  }
  return manifest;
}

function withAndroidAppVariants(config) {
  const withGradle = withAppBuildGradle(config, (modConfig) => {
    if (modConfig.modResults.language !== "groovy") {
      throw new Error("僅支援 Expo 產生的 Groovy Android build.gradle。");
    }
    let contents = applyProductFlavors(modConfig.modResults.contents);
    contents = applyDebuggableVariants(contents);
    modConfig.modResults.contents = contents;
    return modConfig;
  });
  const withManifest = withAndroidManifest(withGradle, (modConfig) => {
    modConfig.modResults.manifest = addAdMobApplicationId(modConfig.modResults.manifest);
    return modConfig;
  });
  return withDangerousMod(withManifest, "android", (modConfig) => {
    const stringsPath = path.join(
      modConfig.modRequest.platformProjectRoot,
      "app",
      "src",
      "main",
      "res",
      "values",
      "strings.xml",
    );
    if (fs.existsSync(stringsPath)) {
      fs.writeFileSync(stringsPath, stripMainAppName(fs.readFileSync(stringsPath, "utf8")));
    }
    return modConfig;
  });
}

module.exports = createRunOncePlugin(
  withAndroidAppVariants,
  "bike-assistant-android-app-variants",
  "1.0.0",
);
module.exports.applyProductFlavors = applyProductFlavors;
module.exports.applyDebuggableVariants = applyDebuggableVariants;
module.exports.stripMainAppName = stripMainAppName;
module.exports.addAdMobApplicationId = addAdMobApplicationId;
module.exports.ADMOB_APPLICATION_ID_META_NAME = ADMOB_APPLICATION_ID_META_NAME;
module.exports.ADMOB_APPLICATION_ID = ADMOB_APPLICATION_ID;