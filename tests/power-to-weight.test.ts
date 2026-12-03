/**
 * R108：推力比（功率體重比，W/kg）功能測試。
 *
 * 涵蓋：
 * 1. `lib/power-to-weight.ts` 純函式（計算／FTP W/kg／能力等級／格式化）。
 * 2. 原始碼守衛：儀表板 `DashMetric` 必須處理 `showPowerToWeight`、
 *    設定頁欄位標籤必須含推力比、預設欄位排序必須含推力比。
 * 3. i18n 守衛：13 個語系檔都必須有 `settingsDetail.ftpWkg` 與 6 個等級鍵。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  calculatePowerToWeightWkg,
  formatPowerToWeightWkg,
  resolveFtpWkg,
  resolvePowerToWeightLevel,
} from "../lib/power-to-weight";

const projectRoot = resolve(__dirname, "..");

describe("R108：推力比純函式", () => {
  it("300 W／75 kg ＝ 4.00 W/kg（規格書範例）", () => {
    expect(calculatePowerToWeightWkg(300, 75)).toBeCloseTo(4, 10);
  });

  it("350 W／95 kg ≈ 3.68 W/kg，低於 300 W／75 kg 的 4.0（爬坡劣勢）", () => {
    const heavy = calculatePowerToWeightWkg(350, 95);
    const light = calculatePowerToWeightWkg(300, 75);
    expect(heavy).not.toBeNull();
    expect(light).not.toBeNull();
    expect(heavy!).toBeCloseTo(3.6842, 3);
    expect(light! > heavy!).toBe(true);
  });

  it("體重超出安全範圍（<20 或 >250 kg）回 null", () => {
    expect(calculatePowerToWeightWkg(200, 19)).toBeNull();
    expect(calculatePowerToWeightWkg(200, 251)).toBeNull();
  });

  it("NaN／Infinity／負功率／超上限功率回 null", () => {
    expect(calculatePowerToWeightWkg(Number.NaN, 70)).toBeNull();
    expect(calculatePowerToWeightWkg(200, Number.NaN)).toBeNull();
    expect(calculatePowerToWeightWkg(Number.POSITIVE_INFINITY, 70)).toBeNull();
    expect(calculatePowerToWeightWkg(-1, 70)).toBeNull();
    expect(calculatePowerToWeightWkg(3001, 70)).toBeNull();
  });

  it("FTP W/kg：250 W／70 kg ≈ 3.57 W/kg", () => {
    expect(resolveFtpWkg(250, 70)).toBeCloseTo(3.5714, 3);
    expect(resolveFtpWkg(Number.NaN, 70)).toBeNull();
  });

  it("能力等級門檻（Garmin 式量表）", () => {
    expect(resolvePowerToWeightLevel(1.9)?.key).toBe(
      "settingsDetail.levelUntrained",
    );
    expect(resolvePowerToWeightLevel(2.0)?.key).toBe(
      "settingsDetail.levelBeginner",
    );
    expect(resolvePowerToWeightLevel(3.4)?.key).toBe(
      "settingsDetail.levelIntermediate",
    );
    expect(resolvePowerToWeightLevel(4.2)?.key).toBe(
      "settingsDetail.levelAdvanced",
    );
    expect(resolvePowerToWeightLevel(5.5)?.key).toBe(
      "settingsDetail.levelExpert",
    );
    expect(resolvePowerToWeightLevel(6.0)?.key).toBe("settingsDetail.levelPro");
  });

  it("等級對無效輸入回 null", () => {
    expect(resolvePowerToWeightLevel(null)).toBeNull();
    expect(resolvePowerToWeightLevel(Number.NaN)).toBeNull();
    expect(resolvePowerToWeightLevel(-0.1)).toBeNull();
  });

  it("格式化：null 顯示 --、數值保留 2 位", () => {
    expect(formatPowerToWeightWkg(null)).toBe("--");
    expect(formatPowerToWeightWkg(Number.NaN)).toBe("--");
    expect(formatPowerToWeightWkg(4)).toBe("4.00");
    expect(formatPowerToWeightWkg(3.6842)).toBe("3.68");
  });
});

describe("R108：原始碼守衛", () => {
  const panelSource = readFileSync(
    resolve(projectRoot, "components/ride-dashboard-panel.tsx"),
    "utf8",
  );
  const settingsSource = readFileSync(
    resolve(projectRoot, "app/(tabs)/settings.tsx"),
    "utf8",
  );
  const defaultsSource = readFileSync(
    resolve(projectRoot, "lib/navigation-dashboard-defaults.ts"),
    "utf8",
  );

  it("DashMetric 必須處理 showPowerToWeight（前 session 缺漏會渲染空白格）", () => {
    expect(panelSource).toContain('case "showPowerToWeight"');
    expect(panelSource).toContain("calculatePowerToWeightWkg");
    expect(panelSource).toContain("formatPowerToWeightWkg");
    // DashMetric 必須取得體重（推力比分母）。
    expect(panelSource).toContain("weightKg={settings.weight}");
  });

  it("設定頁 FIELD_LABELS 與 SIMP_FIELD_LABELS 必須含 showPowerToWeight", () => {
    const matches = settingsSource.match(
      /showPowerToWeight: t\("settingsDetail\.fieldPowerToWeight"\)/g,
    );
    expect(matches?.length).toBe(2);
    // 設定頁必須顯示 FTP 推力比與等級。
    expect(settingsSource).toContain('t("settingsDetail.ftpWkg"');
    expect(settingsSource).toContain("resolvePowerToWeightLevel");
  });

  it("預設欄位排序必須含 showPowerToWeight（展開面板溢位格）", () => {
    expect(defaultsSource).toContain('"showPowerToWeight"');
  });
});

describe("R108：i18n 守衛（13 語系）", () => {
  const locales = [
    "ar-SA",
    "de-DE",
    "en-US",
    "es-ES",
    "fr-FR",
    "it-IT",
    "ja-JP",
    "ko-KR",
    "nl-NL",
    "pt-BR",
    "ru-RU",
    "zh-CN",
    "zh-TW",
  ];

  it("每個語系的 settingsDetail 都必須有 ftpWkg 與 6 個等級鍵", () => {
    const requiredKeys = [
      "ftpWkg",
      "levelUntrained",
      "levelBeginner",
      "levelIntermediate",
      "levelAdvanced",
      "levelExpert",
      "levelPro",
    ];
    for (const locale of locales) {
      const raw = readFileSync(
        resolve(projectRoot, `lib/i18n/locales/core-ui.${locale}.json`),
        "utf8",
      );
      const data = JSON.parse(raw) as {
        settingsDetail?: Record<string, unknown>;
      };
      for (const key of requiredKeys) {
        expect(
          typeof data.settingsDetail?.[key] === "string" &&
            (data.settingsDetail?.[key] as string).length > 0,
          `${locale} 缺少 settingsDetail.${key}`,
        ).toBe(true);
      }
    }
  });
});
