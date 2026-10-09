const {
  createRunOncePlugin,
  withAndroidManifest,
} = require("./load-config-plugins.cjs").loadConfigPlugins();

/**
 * Android 安裝相容性修正（R14-1）。
 *
 * 實測證據（`aapt2 dump badging`，release APK）：
 *   uses-feature: name='android.hardware.camera'
 *   uses-implied-feature: ... reason='requested android.permission.CAMERA permission'
 *
 * App 只使用 `ImagePicker.launchImageLibraryAsync`（相簿），**從未使用相機鏡頭**，
 * 但 `expo-image-picker` 在自身 AndroidManifest 宣告 `android.permission.CAMERA`，
 * 合併後即隱含 `android.hardware.camera`（required 預設為 true）。
 * Google Play 與部分 OEM 安裝程式會依 uses-feature 過濾裝置，回報「與您的手機不相容」。
 *
 * 本 plugin 以 `tools:node="remove"` 移除該權限，並把所有非必要硬體明確標為
 * `android:required="false"`，同時清掉任何殘留的 app 層級 `maxSdkVersion`
 * （舊版 Android 會直接判定不相容）。
 */
const PLUGIN_NAME = "bike-assistant-android-device-compatibility";

const REMOVED_PERMISSIONS = ["android.permission.CAMERA"];

/** App 功能不依賴這些硬體；標為非必要可避免任何裝置被相容性篩選排除。 */
const OPTIONAL_FEATURES = [
  "android.hardware.camera",
  "android.hardware.camera.autofocus",
  "android.hardware.camera.flash",
  "android.hardware.microphone",
  "android.hardware.telephony",
  "android.hardware.telephony.cdma",
  "android.hardware.telephony.gsm",
  "android.hardware.bluetooth",
  "android.hardware.bluetooth_le",
  "android.hardware.location",
  "android.hardware.location.gps",
  "android.hardware.location.network",
  "android.hardware.sensor.accelerometer",
  "android.hardware.sensor.barometer",
  "android.hardware.sensor.compass",
  "android.hardware.sensor.gyroscope",
];

/** 以 tools:node="remove" 移除不需要的權限（重複套用不會產生重複宣告）。 */
function ensurePermissionRemoval(manifest) {
  const permissions = manifest["uses-permission"] ?? [];
  const present = new Set(permissions.map((entry) => entry?.$?.["android:name"]));
  REMOVED_PERMISSIONS.forEach((name) => {
    if (present.has(name)) return;
    permissions.push({ $: { "android:name": name, "tools:node": "remove" } });
  });
  manifest["uses-permission"] = permissions;
}

/** 把所有非必要硬體標成 required="false"；既有宣告只改必要欄位。 */
function ensureOptionalFeatures(manifest) {
  const features = manifest["uses-feature"] ?? [];
  const byName = new Map(features.map((entry) => [entry?.$?.["android:name"], entry]));
  OPTIONAL_FEATURES.forEach((name) => {
    const existing = byName.get(name);
    if (existing) {
      existing.$["android:required"] = "false";
      return;
    }
    const entry = { $: { "android:name": name, "android:required": "false" } };
    features.push(entry);
    byName.set(name, entry);
  });
  manifest["uses-feature"] = features;
}

/** 移除 app 層級的 maxSdkVersion（本 App 不限制最高 SDK）。 */
function removeAppLevelMaxSdkVersion(manifest) {
  if (!Array.isArray(manifest["uses-sdk"])) return;
  const remaining = manifest["uses-sdk"].filter(
    (entry) => !entry?.$?.["android:maxSdkVersion"],
  );
  if (remaining.length > 0) manifest["uses-sdk"] = remaining;
  else delete manifest["uses-sdk"];
}

/** 供測試與既有 `android/` 專案同步使用：直接套用到 manifest JSON。 */
function applyDeviceCompatibility(manifest) {
  ensurePermissionRemoval(manifest);
  ensureOptionalFeatures(manifest);
  removeAppLevelMaxSdkVersion(manifest);
  return manifest;
}

function withAndroidDeviceCompatibility(config) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults?.manifest;
    if (!manifest) return modConfig;
    applyDeviceCompatibility(manifest);
    return modConfig;
  });
}

module.exports = createRunOncePlugin(withAndroidDeviceCompatibility, PLUGIN_NAME, "1.0.0");
module.exports.REMOVED_PERMISSIONS = REMOVED_PERMISSIONS;
module.exports.OPTIONAL_FEATURES = OPTIONAL_FEATURES;
module.exports.applyDeviceCompatibility = applyDeviceCompatibility;
