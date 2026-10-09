import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

/**
 * 守衛：`.clinerules` §6.5「APK 產物複製到桌面工作表」的規範、腳本與 package script 必須同時存在。
 * 行為測試只在專案內 `.tmp/` 沙盒執行（以 `--source=`／`--destination-dir=` 覆寫），**絕不觸及桌面**。
 */

const projectRoot = process.cwd();
const scriptPath = resolve(projectRoot, "scripts/copy-apk-to-worksheet.cjs");
const scriptSource = readFileSync(scriptPath, "utf8");
const rulesSource = readFileSync(resolve(projectRoot, ".clinerules"), "utf8");
const packageJson = JSON.parse(
  readFileSync(resolve(projectRoot, "package.json"), "utf8"),
) as { scripts?: Record<string, string> };

const sandboxDir = resolve(projectRoot, ".tmp", "test-apk-worksheet-copy");
const sandboxSource = resolve(sandboxDir, "fake-release.apk");
const sandboxDestinationDir = resolve(sandboxDir, "destination");
const sandboxFileName = "bike_assistant-9.9.999-99999-arm-release.apk";

const sha256 = (path: string): string =>
  createHash("sha256").update(readFileSync(path)).digest("hex");

afterAll(() => {
  rmSync(sandboxDir, { recursive: true, force: true });
});

describe("APK 交付複製（.clinerules §6.5）", () => {
  it("規範新增 §6.5，明定每次建置後複製 APK 到桌面工作表", () => {
    expect(rulesSource).toContain("### 6.5 APK Delivery Copy to Desktop");
    expect(rulesSource).toContain("C:\\Users\\YEE\\Desktop\\工作表");
    expect(rulesSource).toContain("scripts/copy-apk-to-worksheet.cjs");
    expect(rulesSource).toContain(
      "bike_assistant-<versionName>-<versionCode>-<abi>-release.apk",
    );
    expect(rulesSource).toContain("COPY OK");
  });

  it("§6.4、附錄 A／B／C 同步揭露「唯一例外」，不與專案邊界規範矛盾", () => {
    expect(rulesSource).toContain("**唯一例外（寫入）**");
    expect(rulesSource).toContain("| **APK 交付複製** |");
    expect(rulesSource).toContain(
      "**唯一例外**：每次建置出的 APK 產物須複製一份到 `C:\\Users\\YEE\\Desktop\\工作表`（見 §6.5）",
    );
    expect(rulesSource).toContain("APK 交付複製為 §6.5 的唯一例外");
    expect(rulesSource).toContain("5. 若本次有產出 APK：已依 **§6.5** 複製一份到");
  });

  it("腳本以 node:fs/promises 實作，且不呼叫外部指令或同步寫檔（§3.2／§6.2）", () => {
    expect(scriptSource).toContain('require("node:fs/promises")');
    expect(scriptSource).toContain("APK_WORKSHEET_DIR");
    expect(scriptSource).toContain('APP_NAME = "bike_assistant"');
    for (const forbidden of [
      "child_process",
      "execSync",
      "spawnSync",
      "writeFileSync",
      "copyFileSync",
      "mkdirSync",
      "rmSync",
    ]) {
      expect(scriptSource).not.toContain(forbidden);
    }
  });

  it("來源優先取 Gradle 預設輸出目錄，relocate 的 build-apk 僅為備援", () => {
    const arrayStart = scriptSource.indexOf("const RELEASE_DIR_CANDIDATES = [");
    const arrayEnd = scriptSource.indexOf("];", arrayStart);
    const candidates = scriptSource.slice(arrayStart, arrayEnd);
    const defaultDirIndex = candidates.indexOf(
      '"android/app/build/outputs/apk/release"',
    );
    const fallbackDirIndex = candidates.indexOf(
      '"android/app/build-apk/outputs/apk/release"',
    );
    expect(defaultDirIndex).toBeGreaterThan(-1);
    expect(fallbackDirIndex).toBeGreaterThan(defaultDirIndex);
  });

  it("package.json 提供 pnpm copy:apk-worksheet", () => {
    expect(packageJson.scripts?.["copy:apk-worksheet"]).toBe(
      "node scripts/copy-apk-to-worksheet.cjs",
    );
  });

  it("實際複製到沙盒時檔名含版號，且 bytes／sha256 與來源一致（COPY OK）", () => {
    mkdirSync(sandboxDir, { recursive: true });
    writeFileSync(sandboxSource, "fake-apk-bytes-for-copy-test");

    const output = execFileSync(
      process.execPath,
      [
        scriptPath,
        "9.9.999",
        "99999",
        `--source=${sandboxSource}`,
        `--destination-dir=${sandboxDestinationDir}`,
      ],
      {
        cwd: projectRoot,
        encoding: "utf8",
        env: { ...process.env, APK_WORKSHEET_DIR: sandboxDestinationDir },
      },
    );

    const destination = resolve(sandboxDestinationDir, sandboxFileName);
    expect(output).toContain("COPY OK");
    expect(existsSync(destination)).toBe(true);
    expect(statSync(destination).size).toBe(statSync(sandboxSource).size);
    expect(sha256(destination)).toBe(sha256(sandboxSource));
  });
});
