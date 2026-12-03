

/**
 * R109：優化輪測試。
 *
 * 涵蓋：
 * 1. `shouldAutoShowClimbModal` 純函式（ClimbPro 自動彈出觸發判定）。
 * 2. 原始碼守衛：推力比延伸（詳情頁／訓練分析／目標頁）、ClimbProModal 接線、
 *    背景追蹤維護 Hook 抽離。
 * 3. i18n 守衛：13 個 core-ui 語系檔與基礎語系檔的新鍵。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {



  CLIMB_MODAL_TRIGGER_M,
  shouldAutoShowClimbModal,
} from "../lib/climb-pro";






const projectRoot = resolve(__dirname, "..");
const read = (p: string) => readFileSync(resolve(projectRoot, p), "utf8");

describe("R109：ClimbPro 自動彈出觸發判定", () => {
  it("觸發距離常數為 400 m", () => {
    expect(CLIMB_MODAL_TRIGGER_M).toBe(400);
  });

  it("距起點 ≤ 400 m 且未彈出過 → true", () => {
    expect(
      shouldAutoShowClimbModal({
        distanceToStartM: 400,
        climbStartDistanceM: 5_000,
        lastShownClimbStartDistanceM: null,
      }),
    ).toBe(true);
    expect(
      shouldAutoShowClimbModal({
        distanceToStartM: 0,
        climbStartDistanceM: 5_000,
        lastShownClimbStartDistanceM: null,
      }),
    ).toBe(true);
  });

  it("距起點 > 400 m → false", () => {
    expect(
      shouldAutoShowClimbModal({
        distanceToStartM: 401,
        climbStartDistanceM: 5_000,
        lastShownClimbStartDistanceM: null,
      }),
    ).toBe(false);
  });

  it("同一座山（同起點距離）只彈出一次", () => {
    expect(
      shouldAutoShowClimbModal({
        distanceToStartM: 100,
        climbStartDistanceM: 5_000,
        lastShownClimbStartDistanceM: 5_000,
      }),
    ).toBe(false);
    // 不同爬坡（不同起點）仍會彈出。
    expect(
      shouldAutoShowClimbModal({
        distanceToStartM: 100,
        climbStartDistanceM: 9_000,
        lastShownClimbStartDistanceM: 5_000,
      }),
    ).toBe(true);
  });

  it("無前方爬坡或非有限值 → false", () => {
    expect(
      shouldAutoShowClimbModal({
        distanceToStartM: null,
        climbStartDistanceM: null,
        lastShownClimbStartDistanceM: null,
      }),
    ).toBe(false);
    expect(
      shouldAutoShowClimbModal({
        distanceToStartM: Number.NaN,
        climbStartDistanceM: 5_000,
        lastShownClimbStartDistanceM: null,
      }),
    ).toBe(false);
  });
});

describe("R109：原始碼守衛", () => {
  const modalSource = read("components/climb-pro-modal.tsx");
  const mapSource = read("app/(tabs)/map.tsx");
  const detailSource = read("app/ride-detail.tsx");
  const helpersSource = read("lib/ride-detail-helpers.ts");
  const trainingSource = read("app/training-analysis.tsx");
  const goalsSource = read("app/goals.tsx");

  it("ClimbProModal 必須是 memo 葉節點、重用純函式且不得自帶 setInterval", () => {
    expect(modalSource).toContain("export const ClimbProModal = memo(");
    expect(modalSource).toContain("shouldAutoShowClimbModal(");
    expect(modalSource).toContain("<ClimbProPreview");
    expect(modalSource).not.toContain("setInterval(");
  });

  it("map.tsx 必須渲染 ClimbProModal", () => {
    expect(mapSource).toContain("<ClimbProModal isActive={isActive} />");
  });

  it("騎乘詳情頁必須顯示平均推力比（核心摘要＋進階面板）", () => {
    expect(helpersSource).toContain('平均推力比: "detail.avgPowerToWeight"');
    expect(detailSource).toContain("riderWeightKg");
    expect((detailSource.match(/<CoreActivitySummaryGrid/g) ?? []).length).toBe(2);
    expect((detailSource.match(/riderWeightKg=\{record\.calculationProfile/g) ?? []).length).toBe(2);
    expect(detailSource).toContain('label="平均推力比"');
    expect(detailSource).toContain("calculatePowerToWeightWkg");
  });

  it("訓練分析頁功率曲線必須有 W/kg 欄", () => {
    expect(trainingSource).toContain("tableWkg");
    expect(trainingSource).toContain("calculatePowerToWeightWkg(point.watts, settings.weight)");
  });

  it("目標頁年度統計必須有 FTP 推力比與能力等級卡", () => {
    expect(goalsSource).toContain('t("goals.ftpWkg")');
    expect(goalsSource).toContain('t("goals.ftpLevel")');
    expect(goalsSource).toContain("resolvePowerToWeightLevel(ftpWkg)");
  });

  it("背景追蹤維護效果必須已抽離為 Hook", () => {
    const hookSource = read("lib/use-background-tracking-maintenance.ts");
    expect(hookSource).toContain("export function useBackgroundTrackingMaintenance(");
    expect(hookSource).toContain("90_000");
    expect(hookSource).toContain("Battery.getBatteryLevelAsync");
    expect(mapSource).toContain("useBackgroundTrackingMaintenance({");
    // 抽離後 map.tsx 不得再直接使用 Battery。
    expect(mapSource).not.toContain("expo-battery");
  });
});

describe("R109：i18n 守衛", () => {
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

  it("13 個 core-ui 語系檔都必須有新鍵", () => {
    for (const locale of locales) {
      const data = JSON.parse(
        read(`lib/i18n/locales/core-ui.${locale}.json`),
      ) as Record<string, Record<string, unknown>>;
      expect(typeof data.training?.powerCurveWkg, `${locale} training.powerCurveWkg`).toBe("string");
      expect(typeof data.goals?.ftpWkg, `${locale} goals.ftpWkg`).toBe("string");
      expect(typeof data.goals?.ftpLevel, `${locale} goals.ftpLevel`).toBe("string");
      expect(typeof data.insight?.climbModalHint, `${locale} insight.climbModalHint`).toBe("string");
      expect(typeof data.insight?.climbModalClose, `${locale} insight.climbModalClose`).toBe("string");
    }
  });

  it("基礎語系檔（zh-TW／en-US）必須有 detail.avgPowerToWeight", () => {
    for (const locale of ["zh-TW", "en-US"]) {
      const data = JSON.parse(
        read(`lib/i18n/locales/${locale}.json`),
      ) as Record<string, Record<string, unknown>>;
      expect(typeof data.detail?.avgPowerToWeight, `${locale} detail.avgPowerToWeight`).toBe("string");
    }
  });
});
