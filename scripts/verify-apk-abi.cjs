#!/usr/bin/env node
"use strict";

/**
 * 交付 APK 前的 ABI 自我檢查（唯讀，不修改任何檔案）。
 *
 * 背景：實機／模擬器曾出現「安裝到 ABI 不合的 APK」而一開啟即閃退，logcat 內容為：
 *   FATAL EXCEPTION: main ... SoLoader: couldn't find DSO to load: libreactnative.so
 *   SoSource 1: DirectApkSoSource[.../base.apk!/lib/x86_64]
 *   Native lib dir: .../lib/arm64
 * 也就是裝置（或模擬器的 ARM 轉譯模式）以 arm64 尋找原生庫，但 APK 內只有 x86_64，
 * 於是 `MainApplication.onCreate` 期間直接 FATAL。這不是應用程式碼的錯誤，而是
 * 產物／安裝對象配對錯誤，因此改以本腳本在交付前把關。
 *
 * 用法：
 *   node scripts/verify-apk-abi.cjs .tmp/app-release-1.0.109-arm.apk
 *   node scripts/verify-apk-abi.cjs <apk> --require-abi=arm64-v8a
 *
 * 參數：
 *   --require-abi=<abi>  可重複指定；APK 內若沒有該 ABI 的原生庫即判定失敗。
 *   --quiet              不列出各 ABI 的原生庫檔名。
 *
 * 離開碼：0 = 通過；1 = 有 APK 未通過檢查。
 */

const { createHash } = require("node:crypto");
const { readFileSync, statSync } = require("node:fs");
const { basename, resolve } = require("node:path");

/** 缺少這些原生庫時，App 會在 `MainApplication.onCreate` 期間直接 FATAL。 */
const REQUIRED_NATIVE_LIBS = ["libreactnative.so"];

/** `lib/<abi>/...` 目錄名稱。 */
const LIB_ENTRY_PATTERN = /^lib\/([^/]+)\/(.+)$/;

/** ARM 裝置（含模擬器的 ARM 轉譯模式）所需的 ABI 目錄。 */
const ARM_ABIS = ["arm64-v8a", "armeabi-v7a"];

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_DIRECTORY_SIGNATURE = 0x02014b50;
const EOCD_MIN_SIZE = 22;
const MAX_ZIP_COMMENT = 65535;

function findEndOfCentralDirectory(buffer) {
  const lowestOffset = Math.max(0, buffer.length - MAX_ZIP_COMMENT - EOCD_MIN_SIZE);
  for (let offset = buffer.length - EOCD_MIN_SIZE; offset >= lowestOffset; offset -= 1) {
    if (buffer.readUInt32LE(offset) === EOCD_SIGNATURE) return offset;
  }
  throw new Error("找不到 ZIP 的 End Of Central Directory，這個檔案不是有效的 APK／ZIP。");
}

/** 只讀取 ZIP 中央目錄的檔名清單，不需要解壓縮整個 APK。 */
function readCentralDirectoryNames(buffer) {
  const eocdOffset = findEndOfCentralDirectory(buffer);
  const entryCount = buffer.readUInt16LE(eocdOffset + 10);
  let offset = buffer.readUInt32LE(eocdOffset + 16);
  const names = [];
  for (let index = 0; index < entryCount; index += 1) {
    if (buffer.readUInt32LE(offset) !== CENTRAL_DIRECTORY_SIGNATURE) {
      throw new Error(`ZIP 中央目錄第 ${index + 1} 筆結構異常，無法解析。`);
    }
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    names.push(buffer.toString("utf8", offset + 46, offset + 46 + nameLength));
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return names;
}

function collectAbiLibs(names) {
  const abiLibs = new Map();
  for (const name of names) {
    const match = LIB_ENTRY_PATTERN.exec(name);
    if (!match) continue;
    const abi = match[1];
    const file = match[2];
    if (!abiLibs.has(abi)) abiLibs.set(abi, new Set());
    abiLibs.get(abi).add(file);
  }
  return abiLibs;
}

function parseArguments(argv) {
  const apkPaths = [];
  const requiredAbis = [];
  let quiet = false;
  for (const argument of argv) {
    if (argument === "--quiet") {
      quiet = true;
      continue;
    }
    if (argument.startsWith("--require-abi=")) {
      const abi = argument.slice("--require-abi=".length).trim();
      if (abi) requiredAbis.push(abi);
      continue;
    }
    apkPaths.push(argument);
  }
  return { apkPaths, requiredAbis, quiet };
}

function verifyApk(apkPath, requiredAbis, quiet) {
  const absolutePath = resolve(apkPath);
  const stats = statSync(absolutePath);
  const buffer = readFileSync(absolutePath);
  const digest = createHash("sha256").update(buffer).digest("hex").slice(0, 16);
  const abiLibs = collectAbiLibs(readCentralDirectoryNames(buffer));

  console.log(`\n=== ${basename(absolutePath)} ===`);
  console.log(`路徑：${absolutePath}`);
  console.log(`大小：${(stats.size / 1024 / 1024).toFixed(2)} MB；sha256 前 16 碼：${digest}`);

  const failures = [];
  if (abiLibs.size === 0) {
    console.log("找不到任何 lib/<abi>/ 原生庫目錄。");
    failures.push("APK 內完全沒有原生庫目錄");
  }

  const abiNames = [...abiLibs.keys()].sort((left, right) => left.localeCompare(right));
  for (const abi of abiNames) {
    const files = abiLibs.get(abi);
    const missing = REQUIRED_NATIVE_LIBS.filter((lib) => !files.has(lib));
    console.log(
      `  ${abi}：${files.size} 個原生庫` +
        (missing.length > 0 ? `；缺少必要庫 ${missing.join("、")}` : "；必要原生庫齊全"),
    );
    if (!quiet && files.size > 0) {
      console.log(`    ${[...files].sort().join(", ")}`);
    }
    if (missing.length > 0) failures.push(`${abi} 缺少 ${missing.join("、")}`);
  }

  for (const abi of requiredAbis) {
    if (!abiLibs.has(abi)) failures.push(`APK 內沒有 ${abi} 的原生庫`);
  }

  if (abiLibs.size > 0 && !ARM_ABIS.some((abi) => abiLibs.has(abi))) {
    console.log(
      "警告：這個 APK 沒有任何 ARM 原生庫，安裝在 arm64／armeabi 裝置（含 MuMu 等模擬器的 " +
        "ARM 轉譯模式）會以 \"couldn't find DSO to load: libreactnative.so\" 直接閃退。",
    );
  }

  if (failures.length > 0) {
    console.log(`結果：未通過（${failures.join("；")}）`);
    return false;
  }
  console.log("結果：通過");
  return true;
}

function main() {
  const { apkPaths, requiredAbis, quiet } = parseArguments(process.argv.slice(2));
  if (apkPaths.length === 0) {
    console.error(
      "用法：node scripts/verify-apk-abi.cjs <apk 路徑...> [--require-abi=arm64-v8a] [--quiet]",
    );
    process.exitCode = 1;
    return;
  }

  let allPassed = true;
  for (const apkPath of apkPaths) {
    try {
      if (!verifyApk(apkPath, requiredAbis, quiet)) allPassed = false;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`\n=== ${basename(apkPath)} ===\n讀取失敗：${message}`);
      allPassed = false;
    }
  }

  console.log(allPassed ? "\n總結：全部 APK 通過 ABI 檢查 ✅" : "\n總結：有 APK 未通過 ABI 檢查 ❌");
  if (!allPassed) process.exitCode = 1;
}

main();
