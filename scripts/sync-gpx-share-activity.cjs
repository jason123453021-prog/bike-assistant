#!/usr/bin/env node
/**
 * 把 config plugin 產生的 `GpxShareActivity.kt` 同步到現有的 `android/` 專案。
 *
 * `npx expo prebuild` 會依 `plugins/with-gpx-share-intent.cjs` 產生這個檔案；
 * 但本專案的 release APK 直接以既有 `android/` 專案建置（不跑 prebuild），
 * 因此修改 plugin 後必須執行本腳本，讓原生專案與 plugin 保持一致。
 *
 * 用法：node scripts/sync-gpx-share-activity.cjs
 */
const fs = require("node:fs");
const path = require("node:path");

// 以 module.filename 取代 __dirname，避免本專案 ESLint 設定的 no-undef 對 .cjs 檔誤判。
const projectRoot = path.resolve(path.dirname(module.filename), "..");
const plugin = require(path.join(projectRoot, "plugins", "with-gpx-share-intent.cjs"));

const PACKAGE_NAME = "com.jason123453021.bikeassistant";

const target = path.join(
  projectRoot,
  "android",
  "app",
  "src",
  "main",
  "java",
  ...PACKAGE_NAME.split("."),
  `${plugin.ACTIVITY_NAME}.kt`,
);

fs.writeFileSync(target, plugin.buildActivitySource(PACKAGE_NAME), "utf8");
console.log(`已同步 ${path.relative(projectRoot, target)}`);
