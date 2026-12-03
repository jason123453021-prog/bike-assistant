#!/usr/bin/env node
"use strict";

/**
 * 建置後把三種付費模式變體的 release AAB 複製到桌面「工作表」資料夾（`.clinerules` §9）。
 *
 * R105：使用者明示「三種付費模式必須分開打包成三個獨立的 AAB 與 APK」——
 * 本腳本與 copy-apk-to-worksheet.cjs 同構（Node `node:fs/promises`，嚴禁 PowerShell Copy-Item）。
 *
 * 用法（預設一次交付 paid＋free＋subscription 三個變體）：
 *   node scripts/copy-aab-to-worksheet.cjs
 *   node scripts/copy-aab-to-worksheet.cjs 1.0.183 10183
 *   node scripts/copy-aab-to-worksheet.cjs --variant=paid
 *
 * 參數：
 *   1) versionName（省略時讀 Gradle APK `output-metadata.json`——AAB 無 metadata，版號三變體相同）
 *   2) versionCode（省略時同上）
 *   --variant=<paid|free|subscription|all>  交付單一變體或全部（預設 all）
 *   --source=<aab>           指定來源 AAB
 *   --destination-dir=<dir>  覆寫目的地（預設 `%USERPROFILE%\Desktop\工作表`；亦可用 `APK_WORKSHEET_DIR`）
 *
 * 離開碼：0 = 全部複製完成且 bytes／sha256 一致；1 = 失敗。
 */

const { createHash } = require("node:crypto");
const { createReadStream } = require("node:fs");
const { copyFile, mkdir, readFile, stat, readdir, unlink } = require("node:fs/promises");
const { basename, join, resolve } = require("node:path");

/** 檔名前綴，方便在共用的「工作表」資料夾辨識來源專案。 */
const APP_NAME = "bike_assistant";

/** R105：三種付費模式變體（與 copy-apk-to-worksheet.cjs 一致）。 */
const VARIANTS = ["paid", "free", "subscription"];

const VARIANT_PREFIX = {
  paid: APP_NAME,
  free: `${APP_NAME}-free`,
  subscription: `${APP_NAME}-subscription`,
};

/** 各變體的來源 AAB 搜尋順序（含 relocate 備援 `build-apk`）。
 *  ⚠️ AGP 的 bundle 輸出是 `outputs/bundle/<variant><BuildType>/`（如 paidRelease），與 APK 的 `apk/<variant>/release/` 不同。 */
const RELEASE_SOURCE_CANDIDATES = {
  paid: [
    { dir: "android/app/build/outputs/bundle/paidRelease", file: "app-paid-release.aab" },
    { dir: "android/app/build-apk/outputs/bundle/paidRelease", file: "app-paid-release.aab" },
  ],
  free: [
    { dir: "android/app/build/outputs/bundle/freeRelease", file: "app-free-release.aab" },
    { dir: "android/app/build-apk/outputs/bundle/freeRelease", file: "app-free-release.aab" },
  ],
  subscription: [
    { dir: "android/app/build/outputs/bundle/subscriptionRelease", file: "app-subscription-release.aab" },
    { dir: "android/app/build-apk/outputs/bundle/subscriptionRelease", file: "app-subscription-release.aab" },
  ],
};

/** 版號來源：APK 的 output-metadata.json（AAB 無此檔；版號三變體相同）。 */
const METADATA_DIR_CANDIDATES = [
  "android/app/build/outputs/apk/paid/release",
  "android/app/build/outputs/apk/free/release",
  "android/app/build/outputs/apk/subscription/release",
];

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

async function findSourceAab(variant, override) {
  if (override) {
    const absolute = resolve(override);
    if (!(await pathExists(absolute))) {
      throw new Error(`--source 指定的 AAB 不存在：${absolute}`);
    }
    return absolute;
  }
  const candidates = RELEASE_SOURCE_CANDIDATES[variant];
  for (const { dir, file } of candidates) {
    const candidate = resolve(dir, file);
    if (await pathExists(candidate)) return candidate;
  }
  throw new Error(
    `找不到 ${variant} 變體的 release AAB，已找過：${candidates
      .map(({ dir, file }) => resolve(dir, file))
      .join("、")}`,
  );
}

function parseArguments(argv) {
  const positional = [];
  const options = { source: null, destinationDir: null, variant: "all" };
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

/** 刪除目的地資料夾內所有舊版 `bike_assistant-*-release.aab`（含舊單變體與雙變體時代的 AAB）。 */
async function deleteOldAabs(destinationDir) {
  try {
    const entries = await readdir(destinationDir);
    const oldAabs = entries.filter((name) =>
      /^bike_assistant-.*-release\.aab$/.test(name),
    );
    for (const file of oldAabs) {
      await unlink(join(destinationDir, file));
      console.log(`已刪除舊 AAB：${file}`);
    }
    if (oldAabs.length === 0) {
      console.log("無舊版 AAB 需清理");
    }
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error(`清理舊 AAB 失敗：${error.message}`);
    }
  }
}

/** 交付單一變體；回傳是否成功（bytes／sha256 一致）。 */
async function deliverOne(variant, versionName, versionCode, options, destinationDir) {
  const source = await findSourceAab(variant, options.source);
  const fileName = `${VARIANT_PREFIX[variant]}-${versionName}-${versionCode}-release.aab`;
  const destination = join(destinationDir, fileName);

  console.log(`--- 變體：${variant} ---`);
  console.log(`來源　：${source}`);
  console.log(`目的地：${destination}`);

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

  console.log("=== AAB 交付複製（.clinerules §9 三變體） ===");
  console.log(
    `版本　：${versionName}（${versionCode}）；變體：${variants.join("／")}`,
  );

  await mkdir(destinationDir, { recursive: true });
  await deleteOldAabs(destinationDir);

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