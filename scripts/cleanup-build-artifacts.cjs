/**
 * 每輪完成後的建置產物清理（.clinerules §7.6）
 *
 * 用法：node scripts/cleanup-build-artifacts.cjs [--keep=檔名1,檔名2,...]
 *
 * 清理項目：
 * 1. `android/app/build/intermediates`（Gradle 快取，下次建置自動重建，約 5–6 GB）。
 * 2. `.tmp` 白名單制清理：保留常用工具與 `--keep` 傳入的當輪檔案，其餘刪除。
 *
 * 前提：當輪產物已交付（COPY OK／ZIP OK）才可執行；`outputs`（APK／AAB 原位）不清。
 */
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const tmpDir = path.join(root, ".tmp");

// ── 參數：--keep=檔名1,檔名2（當輪建置 log／cmd 與驗證腳本） ──
const keepArg = process.argv.find((arg) => arg.startsWith("--keep="));
const keepFromArgs = keepArg
  ? keepArg.slice("--keep=".length).split(",").filter(Boolean)
  : [];

// 常用工具（每輪交付驗證會重用）。
const BASE_KEEP = new Set([
  "r55-pika-check.cjs",
  "r34-freshness.cjs",
  "relocate-app-build.gradle",
  "restore-apk-to-default-dir.cjs",
  "r108-verify-apks.cjs",
]);
const KEEP = new Set([...BASE_KEEP, ...keepFromArgs]);

function dirSize(dir) {
  let total = 0;
  try {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) total += dirSize(full);
      else total += fs.statSync(full).size;
    }
  } catch {}
  return total;
}

const mb = (bytes) => (bytes / 1024 / 1024).toFixed(1);
let freedBytes = 0;

// ── 1. intermediates ──
const intermediates = path.join(root, "android", "app", "build", "intermediates");
if (fs.existsSync(intermediates)) {
  const size = dirSize(intermediates);
  fs.rmSync(intermediates, { recursive: true, force: true });
  freedBytes += size;
  console.log(`INTERMEDIATES_REMOVED=${mb(size)} MB`);
} else {
  console.log("INTERMEDIATES_ALREADY_ABSENT");
}

// ── 2. .tmp 白名單清理 ──
if (fs.existsSync(tmpDir)) {
  for (const entry of fs.readdirSync(tmpDir, { withFileTypes: true })) {
    if (KEEP.has(entry.name)) continue;
    if (entry.name.startsWith("cleanup-")) continue;
    const full = path.join(tmpDir, entry.name);
    const stat = fs.statSync(full);
    const size = entry.isDirectory() ? dirSize(full) : stat.size;
    fs.rmSync(full, { recursive: true, force: true });
    freedBytes += size;
  }
}
console.log(`TMP_CLEANED (kept ${KEEP.size} whitelisted files)`);
console.log(`TOTAL_FREED=${mb(freedBytes)} MB`);
console.log("CLEANUP_OK");
