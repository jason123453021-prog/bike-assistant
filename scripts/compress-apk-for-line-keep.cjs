#!/usr/bin/env node
"use strict";

/**
 * 建置後把 release APK 壓縮成 zip，交付到桌面「工作表」資料夾（`.clinerules` §6.6）。
 *
 * 背景：使用者明示要求「把建置的檔案壓縮後傳到 LINE 的 Keep 筆記裡，加入規則」。
 * LINE Keep 沒有公開 API，無法程式化上傳，因此本腳本只負責「壓縮並放到約定位置」；
 * 上傳 LINE Keep 由使用者手動完成（以 LINE App／電腦版開啟 Keep 加入檔案）。
 *
 * 為遵守 §6.2（嚴禁 PowerShell 寫檔），壓縮一律使用 Windows 內建 `tar.exe`
 * （bsdtar；`-a` 依副檔名自動產出 zip 格式），不依賴任何外部壓縮套件。
 *
 * 用法：
 *   node scripts/compress-apk-for-line-keep.cjs
 *   node scripts/compress-apk-for-line-keep.cjs 1.0.157 10157
 *   node scripts/compress-apk-for-line-keep.cjs --source=android/app/build/outputs/apk/release/app-release.apk
 *   node scripts/compress-apk-for-line-keep.cjs --destination-dir=D:\backup
 *
 * 參數：
 *   1) versionName（省略時讀 Gradle `output-metadata.json`）
 *   2) versionCode（省略時同上）
 *   --source=<apk>           指定來源 APK（預設優先取「工作表」已交付的版本化 APK，
 *                            不存在時退回 Gradle 預設輸出目錄）
 *   --destination-dir=<dir>  覆寫目的地（預設 `%USERPROFILE%\Desktop\工作表`；
 *                            亦可用環境變數 `APK_LINE_KEEP_DIR`）
 *
 * 離開碼：0 = 壓縮完成且 zip 可列出 APK 條目；1 = 失敗。
 */

const { execFile } = require("node:child_process");
const { mkdir, readdir, readFile, stat, unlink } = require("node:fs/promises");
const { basename, join, resolve } = require("node:path");
const { promisify } = require("node:util");

const execFileAsync = promisify(execFile);

/** 檔名前綴，方便在共用的「工作表」資料夾辨識來源專案。 */
const APP_NAME = "bike_assistant";

/**
 * R105：三種付費模式變體——paid（一次付費版，無廣告，前綴 `bike_assistant-`）、
 * free（免費版，有廣告，前綴 `bike_assistant-free-`）、subscription（訂閱版，前綴 `bike_assistant-subscription-`）。
 * 三個變體的 zip 都必須產出（.clinerules §9）。
 */
const VARIANTS = ["paid", "free", "subscription"];

/** 各變體的檔名前綴。 */
const VARIANT_PREFIX = {
  paid: APP_NAME,
  free: `${APP_NAME}-free`,
  subscription: `${APP_NAME}-subscription`,
};

/** 各變體的來源 APK 搜尋順序（含 relocate 備援）。 */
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

/** 目的地：`D:\工作表`（使用者指定 2026-10-29；可用 `APK_LINE_KEEP_DIR` 覆寫以便測試）。 */
const DEFAULT_DESTINATION_DIR =
  process.env.APK_LINE_KEEP_DIR || "D:\\工作表";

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
        };
      }
    } catch (error) {
      console.error(`讀取 ${metadataPath} 失敗：${messageOf(error)}`);
    }
  }
  return null;
}


function parseArguments(argv) {
  const options = { source: null, destinationDir: null, variant: "all" };
  const positional = [];
  for (const argument of argv) {
    if (argument.startsWith("--source=")) {
      options.source = argument.slice("--source=".length).trim() || null;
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

/** 刪除目的地資料夾內所有舊版 `bike_assistant-*-release.zip`（§6.6：避免版本混淆）。 */
async function deleteOldZips(destinationDir) {
  try {
    const entries = await readdir(destinationDir);
    const oldZips = entries.filter((name) =>
      /^bike_assistant-.*-release\.zip$/.test(name),
    );
    for (const file of oldZips) {
      await unlink(join(destinationDir, file));
      console.log(`已刪除舊 zip：${file}`);
    }
    if (oldZips.length === 0) {
      console.log("無舊版 zip 需清理");
    }
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error(`清理舊 zip 失敗：${error.message}`);
    }
  }
}

/** 壓縮單一變體；回傳是否成功。 */
async function compressOne(variant, versionName, versionCode, options, destinationDir) {
  // 來源優先序：① 工作表已交付的版本化 APK（§6.5 的產物，條目名稱即版本化檔名）
  //            ② --source 指定 ③ Gradle 輸出目錄（依變體搜尋順序）。
  const deliveredApk = join(
    destinationDir,
    `${VARIANT_PREFIX[variant]}-${versionName}-${versionCode}-arm-release.apk`,
  );
  let source = null;
  if (options.source) {
    source = resolve(options.source);
    if (!(await pathExists(source))) {
      throw new Error(`--source 指定的 APK 不存在：${source}`);
    }
  } else if (await pathExists(deliveredApk)) {
    source = deliveredApk;
  } else {
    for (const { dir, file } of RELEASE_SOURCE_CANDIDATES[variant]) {
      const candidate = resolve(dir, file);
      if (await pathExists(candidate)) {
        source = candidate;
        break;
      }
    }
    if (!source) {
      throw new Error(
        `找不到 ${variant} 變體的來源 APK：${deliveredApk} 與 Gradle 輸出目錄皆不存在。請先執行 scripts/copy-apk-to-worksheet.cjs。`,
      );
    }
  }

  const zipName = `${VARIANT_PREFIX[variant]}-${versionName}-${versionCode}-release.zip`;
  const zipPath = join(destinationDir, zipName);

  console.log(`--- 變體：${variant} ---`);
  console.log(`來源　：${source}`);
  console.log(`目的地：${zipPath}`);

  // bsdtar：`-a` 依副檔名（.zip）自動選擇 zip 格式；`-C` 讓壓縮檔內條目只含檔名。
  const sourceDir = resolve(source, "..");
  const sourceName = basename(source);
  await execFileAsync("tar", [
    "-a",
    "-cf",
    zipPath,
    "-C",
    sourceDir,
    sourceName,
  ]);

  const zipStats = await stat(zipPath);
  if (zipStats.size <= 0) {
    throw new Error(`壓縮後 zip 大小為 0：${zipPath}`);
  }

  // 驗證：zip 必須可列出 APK 條目。
  const { stdout } = await execFileAsync("tar", ["-tf", zipPath]);
  const listed = stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!listed.includes(sourceName)) {
    throw new Error(
      `zip 條目驗證失敗：預期 ${sourceName}，實際 ${JSON.stringify(listed)}`,
    );
  }

  console.log(`大小　：${zipStats.size} bytes（來源 APK：${sourceName}）`);
  console.log(`結果：ZIP OK ✅（${zipName}）`);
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

  console.log("=== APK 壓縮交付（.clinerules §6.6／§9 三變體，LINE Keep 備份） ===");
  console.log(`版本　：${versionName}（${versionCode}）；變體：${variants.join("／")}`);

  await mkdir(destinationDir, { recursive: true });
  await deleteOldZips(destinationDir);

  for (const variant of variants) {
    await compressOne(variant, versionName, versionCode, options, destinationDir);
  }

  console.log(
    "提醒　：LINE Keep 無公開 API，請以 LINE App／電腦版手動上傳各 zip 到 Keep。",
  );
}

main().catch((error) => {
  console.error(`壓縮失敗：${messageOf(error)}`);
  process.exitCode = 1;
});
