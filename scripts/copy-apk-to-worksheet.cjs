#!/usr/bin/env node
"use strict";

/**
 * 建置後把 release APK 複製一份到桌面「工作表」資料夾（`.clinerules` §6.5）。
 *
 * 背景：使用者明示要求「以後建置出來的 APK 產物，複製一份到 C:\Users\YEE\Desktop\工作表」。
 * 這是專案資料夾邊界（§6.4）唯一的寫入例外，且**只限 APK 產物**；為避免用 PowerShell
 * `Copy-Item`（§6.2 嚴禁），一律以本腳本（Node `node:fs/promises`）執行。
 *
 * 用法（R105 起預設一次交付 paid＋free＋subscription 三個變體，.clinerules §9）：
 *   node scripts/copy-apk-to-worksheet.cjs
 *   node scripts/copy-apk-to-worksheet.cjs 1.0.183 10183
 *   node scripts/copy-apk-to-worksheet.cjs --variant=free
 *   node scripts/copy-apk-to-worksheet.cjs --abi=arm --destination-dir=D:\apk
 *
 * 參數：
 *   1) versionName（省略時讀 Gradle `output-metadata.json`）
 *   2) versionCode（省略時同上）
 *   --variant=<paid|free|subscription|all>  交付單一變體或全部（預設 all＝三個都交付）
 *   --source=<apk>           指定來源 APK（預設依變體依序找預設輸出目錄、relocate 的 build-apk）
 *   --abi=<標籤>             檔名中的 ABI 標籤（預設 `arm`）
 *   --destination-dir=<dir>  覆寫目的地（預設 `%USERPROFILE%\Desktop\工作表`；亦可用環境變數 `APK_WORKSHEET_DIR`）
 *
 * 離開碼：0 = 複製完成且來源／目的地 bytes、sha256 一致；1 = 失敗（含雜湊不一致）。
 */

const { createHash } = require("node:crypto");
const { createReadStream } = require("node:fs");
const { copyFile, mkdir, readFile, stat, readdir, unlink } = require("node:fs/promises");
const { basename, join, resolve } = require("node:path");

/** 檔名前綴，方便在共用的「工作表」資料夾辨識來源專案。 */
const APP_NAME = "bike_assistant";

/**
 * R105：三種付費模式變體——paid（一次付費版，無廣告，檔名前綴 `bike_assistant-`）、
 * free（免費版，有廣告，前綴 `bike_assistant-free-`）、subscription（訂閱版，前綴 `bike_assistant-subscription-`）。
 * 三個變體的 APK 都必須交付（.clinerules §9）。
 */
const VARIANTS = ["paid", "free", "subscription"];

/** 各變體的檔名前綴。 */
const VARIANT_PREFIX = {
  paid: APP_NAME,
  free: `${APP_NAME}-free`,
  subscription: `${APP_NAME}-subscription`,
};

/** 各變體的來源 APK 搜尋順序（含 relocate 備援 `build-apk`）。 */
const RELEASE_SOURCE_CANDIDATES = {
  paid: [
    { dir: "android/app/build/outputs/apk/paid/release", file: "app-paid-release.apk" },
    { dir: "android/app/build-apk/outputs/apk/paid/release", file: "app-paid-release.apk" },
  ],
  free: [
    { dir: "android/app/build/outputs/apk/free/release", file: "app-free-release.apk" },
    { dir: "android/app/build-apk/outputs/apk/free/release", file: "app-free-release.apk" },
  ],
  subscription: [
    { dir: "android/app/build/outputs/apk/subscription/release", file: "app-subscription-release.apk" },
    { dir: "android/app/build-apk/outputs/apk/subscription/release", file: "app-subscription-release.apk" },
  ],
};

/** output-metadata.json 的搜尋目錄（三變體；版號三變體相同）。 */
const METADATA_DIR_CANDIDATES = [
  "android/app/build/outputs/apk/paid/release",
  "android/app/build/outputs/apk/free/release",
  "android/app/build/outputs/apk/subscription/release",
  "android/app/build-apk/outputs/apk/paid/release",
  "android/app/build-apk/outputs/apk/free/release",
  "android/app/build-apk/outputs/apk/subscription/release",
];

/** 目的地：`D:\工作表`（使用者指定 2026-10-29；可用 `APK_WORKSHEET_DIR` 覆寫以便測試）。 */
const DEFAULT_DESTINATION_DIR =
  process.env.APK_WORKSHEET_DIR || "D:\\工作表";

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
  for (const directory of METADATA_DIR_CANDIDATES) {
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

async function findSourceApk(variant, override) {
  if (override) {
    const absolute = resolve(override);
    if (!(await pathExists(absolute))) {
      throw new Error(`--source 指定的 APK 不存在：${absolute}`);
    }
    return absolute;
  }
  const candidates = RELEASE_SOURCE_CANDIDATES[variant];
  for (const { dir, file } of candidates) {
    const candidate = resolve(dir, file);
    if (await pathExists(candidate)) return candidate;
  }
  throw new Error(
    `找不到 ${variant} 變體的 release APK，已找過：${candidates
      .map(({ dir, file }) => resolve(dir, file))
      .join("、")}`,
  );
}

function parseArguments(argv) {
  const positional = [];
  const options = { source: null, abi: "arm", destinationDir: null, variant: "all" };
  for (const argument of argv) {
    if (argument.startsWith("--source=")) {
      options.source = argument.slice("--source=".length).trim() || null;
      continue;
    }
    if (argument.startsWith("--abi=")) {
      options.abi = argument.slice("--abi=".length).trim() || options.abi;
      continue;
    }
    if (argument.startsWith("--variant=")) {
      options.variant = argument.slice("--variant=".length).trim() || "all";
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

/** 交付單一變體；回傳是否成功（bytes／sha256 一致）。 */
async function deliverOne(variant, versionName, versionCode, options, destinationDir) {
  const source = await findSourceApk(variant, options.source);
  // 預設輸出目錄才是「原位」；落到備援路徑時必須提醒（桌面同步程序曾把 APK 搬走）。
  const primary = RELEASE_SOURCE_CANDIDATES[variant][0];
  if (source !== resolve(primary.dir, primary.file)) {
    console.log(
      `提醒　：${resolve(primary.dir, primary.file)} 不存在，改用備援來源。`,
    );
    console.log(
      "　　　　（可能為桌面同步程序搬移；可跑 node .tmp/restore-apk-to-default-dir.cjs 還原）",
    );
  }
  const fileName = `${VARIANT_PREFIX[variant]}-${versionName}-${versionCode}-${options.abi}-release.apk`;
  const destination = join(destinationDir, fileName);

  console.log(`--- 變體：${variant} ---`);
  console.log(`來源　：${source}`);
  console.log(`目的地：${destination}`);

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
      `　　　　（覆寫前舊檔 sha256[:16]=${previousHash.slice(0, 16)}）`,
    );
  }

  if (!identical) {
    console.error(
      `結果：COPY MISMATCH ❌（${variant} 變體來源與目的地不一致，請重試；若為同步程序干擾請依 §6.3 上報）`,
    );
    return false;
  }
  console.log(`結果：COPY OK ✅（${basename(destination)}）`);
  return true;
}

async function main() {
  const { options, positional } = parseArguments(process.argv.slice(2));

  const metadata = await readVersionFromMetadata();
  const versionName = positional[0] || (metadata ? metadata.versionName : "");
  const versionCode = positional[1] || (metadata ? metadata.versionCode : "");
  if (!versionName || !versionCode) {
    throw new Error(
      "無法判定版號：請傳入 <versionName> <versionCode>，或先完成一次 release 建置（讀 output-metadata.json）。",
    );
  }

  const variants = options.variant === "all" ? VARIANTS : [options.variant];
  for (const variant of variants) {
    if (!VARIANTS.includes(variant)) {
      throw new Error(`未知的變體：${variant}（可用：${VARIANTS.join("／")} 或 all）`);
    }
  }

  const destinationDir = resolve(
    options.destinationDir || DEFAULT_DESTINATION_DIR,
  );

  console.log("=== APK 交付複製（.clinerules §6.5／§9 三變體） ===");
  console.log(
    `版本　：${versionName}（${versionCode}）；ABI 標籤：${options.abi}；變體：${variants.join("／")}`,
  );

  await mkdir(destinationDir, { recursive: true });
  // 先清理同資料夾內所有舊版 APK（依 .clinerules §6.5；regex 同時涵蓋 bike_assistant-ad-*）
  await deleteOldApks(destinationDir);

  let allOk = true;
  for (const variant of variants) {
    const ok = await deliverOne(variant, versionName, versionCode, options, destinationDir);
    if (!ok) allOk = false;
  }
  if (!allOk) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`複製失敗：${messageOf(error)}`);
  process.exitCode = 1;
});
