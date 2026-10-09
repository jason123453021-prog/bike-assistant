#!/usr/bin/env node
/**
 * 修補 expo-location 上游遺漏的 `@OptimizedRecord`（R37）。
 *
 * 背景：`expo-location` 的 `LocationTaskOptions` 是該檔唯一沒有標註
 * `@OptimizedRecord` 的 record（`LocationOptions`、`LocationTaskServiceOptions`
 * 等全都有；expo main 分支亦同）。缺少此標註時，expo-modules-core 的 pika
 * 內省資料（`$__Pika`）不會產生，`RecordTypeConverter` 會退回
 * `ReflectionRecordConversionStrategy`，其 `property.javaField!!` 取不到
 * JVM backing field → 拋出 NullPointerException，使
 * `Location.startLocationUpdatesAsync()` 100% 失敗（使用者可見的 BG-4）。
 *
 * 本腳本冪等地在 `LocationTaskOptions` 前補上 `@OptimizedRecord`；找不到預期
 * 樣式時以非零碼結束（大聲失敗），避免靜默失效。
 *
 * 用法：
 *   node scripts/patch-expo-location-records.cjs          套用修補（已套用則略過）
 *   node scripts/patch-expo-location-records.cjs --check  只檢查，未套用時以非零碼結束
 */
const fs = require("node:fs");
const path = require("node:path");

// 以 module.filename 取代 __dirname，避免本專案 ESLint 設定的 no-undef 對 .cjs 檔誤判。
const projectRoot = path.resolve(path.dirname(module.filename), "..");

const TARGET_RELATIVE = path.join(
  "node_modules",
  "expo-location",
  "android",
  "src",
  "main",
  "java",
  "expo",
  "modules",
  "location",
  "records",
  "LocationArguments.kt",
);

const ANNOTATION = "@OptimizedRecord";
const DECLARATION = "internal class LocationTaskOptions(";
const PATCHED_DECLARATION = `${ANNOTATION}\n${DECLARATION}`;

function main() {
  const checkOnly = process.argv.includes("--check");
  const target = path.join(projectRoot, TARGET_RELATIVE);

  if (!fs.existsSync(target)) {
    console.error(`[patch-expo-location] 找不到目標檔：${TARGET_RELATIVE}`);
    console.error("[patch-expo-location] 請先安裝依賴（pnpm install）。");
    process.exit(1);
  }

  const source = fs.readFileSync(target, "utf8");

  if (source.includes(PATCHED_DECLARATION)) {
    console.log(
      "[patch-expo-location] 已套用：LocationTaskOptions 具備 @OptimizedRecord。",
    );
    return;
  }

  if (!source.includes(DECLARATION)) {
    console.error("[patch-expo-location] 找不到預期宣告，expo-location 版本可能已變更。");
    console.error(`  預期字串：${DECLARATION}`);
    console.error("  請確認上游是否已自行補上 @OptimizedRecord，或調整本腳本。");
    process.exit(1);
  }

  if (checkOnly) {
    console.error("[patch-expo-location] 尚未套用修補（--check 模式不寫檔）。");
    process.exit(1);
  }

  fs.writeFileSync(target, source.replace(DECLARATION, PATCHED_DECLARATION), "utf8");
  console.log(`[patch-expo-location] 已套用修補：${TARGET_RELATIVE}`);
  console.log("[patch-expo-location] 請重新建置 Android 產物（Gradle assembleRelease）。");
}

main();
