#!/usr/bin/env node
"use strict";

/**
 * 建置後把 release APK 複製一份到桌面「工作表」資料夾（`.clinerules` §6.5）。
 *
 * 背景：使用者明示要求「以後建置出來的 APK 產物，複製一份到 C:\Users\YEE\Desktop\工作表」。
 * 這是專案資料夾邊界（§6.4）唯一的寫入例外，且**只限 APK 產物**；為避免用 PowerShell
 * `Copy-Item`（§6.2 嚴禁），一律以本腳本（Node `node:fs/promises`）執行。
 *
 * 用法：
 *   node scripts/copy-apk-to-worksheet.cjs
 *   node scripts/copy-apk-to-worksheet.cjs 1.0.113 10113
 *   node scripts/copy-apk-to-worksheet.cjs --source=android/app/build-apk/outputs/apk/release/app-release.apk
 *   node scripts/copy-apk-to-worksheet.cjs --abi=arm --destination-dir=D:\apk
 *
 * 參數：
 *   1) versionName（省略時讀 Gradle `output-metadata.json`）
 *   2) versionCode（省略時同上）
 *   --source=<apk>           指定來源 APK（預設依序找預設輸出目錄、relocate 的 build-apk）
 *   --abi=<標籤>             檔名中的 ABI 標籤（預設 `arm`）
 *   --destination-dir=<dir>  覆寫目的地（預設 `%USERPROFILE%\Desktop\工作表`；亦可用環境變數 `APK_WORKSHEET_DIR`）
 *
 * 離開碼：0 = 複製完成且來源／目的地 bytes、sha256 一致；1 = 失敗（含雜湊不一致）。
 */

const { createHash } = require("node:crypto");
const { createReadStream } = require("node:fs");
const { copyFile, mkdir, readFile, stat, readdir, unlink } = require("node:fs/promises");
const { homedir } = require("node:os");
const { basename, join, resolve } = require("node:path");

/** 檔名前綴，方便在共用的「工作表」資料夾辨識來源專案。 */
const APP_NAME = "bike_assistant";

/** Gradle 預設輸出目錄；同步程序鎖檔時曾以 init script 把 `:app` 的 buildDir 移到 `build-apk`。 */
const RELEASE_DIR_CANDIDATES = [
  "android/app/build/outputs/apk/release",
  "android/app/build-apk/outputs/apk/release",
];

/** 目的地：桌面「工作表」（使用者指定；可用 `APK_WORKSHEET_DIR` 覆寫以便測試）。 */
const DEFAULT_DESTINATION_DIR =
  process.env.APK_WORKSHEET_DIR || join(homedir(), "Desktop", "工作表");

async function pathExists(target) {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

function messageOf(error) {
  return error instanceof Error ? error.message : String(error);
}

async function sha256(file) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}

/** 從 AGP 產出的 `output-metadata.json` 取得版號（內容只有相對路徑，與 buildDir 無關）。 */
async function readVersionFromMetadata() {
  for (const directory of RELEASE_DIR_CANDIDATES) {
    const metadataPath = resolve(directory, "output-metadata.json");
    if (!(await pathExists(metadataPath))) continue;
    try {
      const parsed = JSON.parse(await readFile(metadataPath, "utf8"));
      const element = Array.isArray(parsed && parsed.elements)
        ? parsed.elements[0]
        : undefined;
      if (
        element &&
        element.versionName !== undefined &&
        element.versionCode !== undefined
      ) {
        return {
          versionName: String(element.versionName),
          versionCode: String(element.versionCode),
          metadataPath,
        };
      }
    } catch (error) {
      console.error(`讀取 ${metadataPath} 失敗：${messageOf(error)}`);
    }
  }
  return null;
}

async function findSourceApk(override) {
  if (override) {
    const absolute = resolve(override);
    if (!(await pathExists(absolute))) {
      throw new Error(`--source 指定的 APK 不存在：${absolute}`);
    }
    return absolute;
  }
  for (const directory of RELEASE_DIR_CANDIDATES) {
    const candidate = resolve(directory, "app-release.apk");
    if (await pathExists(candidate)) return candidate;
  }
  throw new Error(
    `找不到 release APK，已找過：${RELEASE_DIR_CANDIDATES.map((directory) =>
      resolve(directory, "app-release.apk"),
    ).join("、")}`,
  );
}

function parseArguments(argv) {
  const positional = [];
  const options = { source: null, abi: "arm", destinationDir: null };
  for (const argument of argv) {
    if (argument.startsWith("--source=")) {
      options.source = argument.slice("--source=".length).trim() || null;
      continue;
    }
    if (argument.startsWith("--abi=")) {
      options.abi = argument.slice("--abi=".length).trim() || options.abi;
      continue;
    }
    if (argument.startsWith("--destination-dir=")) {
      options.destinationDir =
        argument.slice("--destination-dir=".length).trim() || null;
      continue;
    }
    positional.push(argument);
  }
  return { options, positional };
}

/** 刪除目的地資料夾內所有舊版 `bike_assistant-*-arm-release.apk`。 */
async function deleteOldApks(destinationDir) {
  try {
    const entries = await readdir(destinationDir);
    const oldApks = entries.filter((name) =>
      /^bike_assistant-.*-arm-release\.apk$/.test(name)
    );
    for (const file of oldApks) {
      await unlink(join(destinationDir, file));
      console.log(`已刪除舊 APK：${file}`);
    }
    if (oldApks.length === 0) {
      console.log("無舊版 APK 需清理");
    }
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error(`清理舊 APK 失敗：${error.message}`);
    }
  }
}

async function main() {
  const { options, positional } = parseArguments(process.argv.slice(2));

  const source = await findSourceApk(options.source);
  // 預設輸出目錄才是「原位」；落到備援路徑時必須提醒（桌面同步程序曾把 APK 搬走）。
  if (source !== resolve(RELEASE_DIR_CANDIDATES[0], "app-release.apk")) {
    console.log(
      `提醒　：${resolve(RELEASE_DIR_CANDIDATES[0], "app-release.apk")} 不存在，改用備援來源。`,
    );
    console.log(
      "　　　　（可能為桌面同步程序搬移；可跑 node .tmp/restore-apk-to-default-dir.cjs 還原）",
    );
  }
  const metadata = await readVersionFromMetadata();
  const versionName = positional[0] || (metadata ? metadata.versionName : "");
  const versionCode = positional[1] || (metadata ? metadata.versionCode : "");
  if (!versionName || !versionCode) {
    throw new Error(
      "無法判定版號：請傳入 <versionName> <versionCode>，或先完成一次 release 建置（讀 output-metadata.json）。",
    );
  }

  const destinationDir = resolve(
    options.destinationDir || DEFAULT_DESTINATION_DIR,
  );
  const fileName = `${APP_NAME}-${versionName}-${versionCode}-${options.abi}-release.apk`;
  const destination = join(destinationDir, fileName);

  console.log("=== APK 交付複製（.clinerules §6.5） ===");
  console.log(`來源　：${source}`);
  console.log(`目的地：${destination}`);
  console.log(`版本　：${versionName}（${versionCode}）；ABI 標籤：${options.abi}`);

  await mkdir(destinationDir, { recursive: true });
  // 先清理同資料夾內所有舊版 APK（依 .clinerules §6.5 新增規定）
  await deleteOldApks(destinationDir);

  const previousHash = (await pathExists(destination))
    ? await sha256(destination)
    : null;
  if (previousHash) {
    console.log("備註　：目的地已有同名檔案，將覆寫（同版號重複建置的情形）");
  }

  await copyFile(source, destination);

  const sourceStats = await stat(source);
  const destinationStats = await stat(destination);
  const sourceHash = await sha256(source);
  const destinationHash = await sha256(destination);
  const identical =
    sourceStats.size === destinationStats.size && sourceHash === destinationHash;

  console.log(
    `來源　：bytes=${sourceStats.size} sha256[:16]=${sourceHash.slice(0, 16)}`,
  );
  console.log(
    `目的地：bytes=${destinationStats.size} sha256[:16]=${destinationHash.slice(0, 16)}`,
  );
  if (previousHash && previousHash !== destinationHash) {
    console.log(
      `　　　（覆寫前舊檔 sha256[:16]=${previousHash.slice(0, 16)}）`,
    );
  }

  if (!identical) {
    console.error(
      "結果：COPY MISMATCH ❌（來源與目的地不一致，請重試；若為同步程序干擾請依 §6.3 上報）",
    );
    process.exitCode = 1;
    return;
  }
  console.log(`結果：COPY OK ✅（${basename(destination)}）`);
}

main().catch((error) => {
  console.error(`複製失敗：${messageOf(error)}`);
  process.exitCode = 1;
});
