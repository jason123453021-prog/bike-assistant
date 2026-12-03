/**
 * ETA 配速表 UI 守衛測試（本輪新增）
 *
 * 契約：
 * - 橫幅是 memo 葉節點（自行訂閱 useRideLiveReadings、無 setInterval）。
 * - 語音走獨立的 speakEtaStatus；map.tsx 不得出現 speakNavigationGuidance。
 * - map.tsx 在地圖上方渲染橫幅；navigate.tsx 有入口；_layout.tsx 有註冊路由。
 * - 13 個語系檔都有 eta 區塊的關鍵鍵。
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");

const bannerSource = read("components/eta-pacing-banner.tsx");
const mapSource = read("app/(tabs)/map.tsx");
const navigateSource = read("app/(tabs)/navigate.tsx");
const layoutSource = read("app/_layout.tsx");
const feedbackSource = read("lib/feedback-service.ts");
const pageSource = read("app/eta-plan.tsx");

describe("EtaPacingBanner 葉節點契約", () => {
  it("必須是 memo 葉節點且不得有 setInterval", () => {
    expect(bannerSource).toContain("memo(EtaPacingBannerInner)");
    expect(bannerSource).toContain("useRideLiveReadings()");
    expect(bannerSource).not.toContain("setInterval(");
  });

  it("語音走獨立函式 speakEtaStatus（不觸碰導航語音守衛）", () => {
    expect(feedbackSource).toContain("export async function speakEtaStatus");
    expect(bannerSource).toContain("speakEtaStatus");
    expect(mapSource).not.toContain("speakNavigationGuidance");
  });

  it("滾動修正建議必須有保持原目標選項（預設不自動改手動目標）", () => {
    expect(bannerSource).toContain("eta.correctionKeep");
    expect(bannerSource).toContain("shouldProposeEtaCorrection");
    expect(bannerSource).toContain("buildEtaCorrectionProposal");
  });
});

describe("接線", () => {
  it("map.tsx 在地圖上方渲染橫幅並讓位", () => {
    expect(mapSource).toContain("<EtaPacingBanner");
    expect(mapSource).toContain("isActive={isActive}");
    expect(mapSource).toContain("topOffset=");
  });

  it("navigate.tsx 有配速表入口；_layout.tsx 有註冊路由", () => {
    expect(navigateSource).toContain('router.push("/eta-plan")');
    expect(navigateSource).toContain("eta.entry");
    expect(layoutSource).toContain('name="eta-plan"');
  });

  it("編輯頁使用純函式（計算不在 UI）", () => {
    expect(pageSource).toContain("computeSegmentTargets");
    expect(pageSource).toContain("validateEtaPlanSequence");
    expect(pageSource).toContain("undoLastEtaCorrection");
  });
});

describe("i18n：13 語系 eta 鍵齊全", () => {
  const files = [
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
  const requiredKeys = [
    "entry",
    "title",
    "targetEta",
    "predictedEta",
    "behind",
    "ahead",
    "requiredSpeed",
    "correctionTitle",
    "correctionKeep",
    "correctionNextOnly",
    "correctionRemaining",
    "mode_off",
    "mode_predictOnly",
    "mode_suggest",
    "mode_auto",
    "mode_hybrid",
    "voiceBehind",
    "voiceAhead",
  ];

  it.each(files)("core-ui.%s.json 含 eta 區塊與關鍵鍵", (locale) => {
    const data = JSON.parse(
      read(`lib/i18n/locales/core-ui.${locale}.json`),
    ) as Record<string, Record<string, string>>;
    expect(data.eta).toBeDefined();
    for (const key of requiredKeys) {
      expect(typeof data.eta[key]).toBe("string");
      expect(data.eta[key].length).toBeGreaterThan(0);
    }
  });
});
