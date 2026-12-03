import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (relative: string) => readFileSync(resolve(root, relative), "utf8");

const interstitialSource = read("lib/interstitial-ad.ts");
const interstitialWebSource = read("lib/interstitial-ad.web.ts");
const nativeSource = read("components/native-ad-card.tsx");
const nativeWebSource = read("components/native-ad-card.web.tsx");
const rewardedSource = read("components/rewarded-ad-card.tsx");
const rewardedWebSource = read("components/rewarded-ad-card.web.tsx");
const bannerSource = read("components/ad-banner.tsx");
const mapSource = read("app/(tabs)/map.tsx");
const historySource = read("app/(tabs)/history.tsx");
const settingsSource = read("app/(tabs)/settings.tsx");

describe("四種廣告格式插入位置（R106）", () => {
  it("插頁：只在騎乘結束、結算視窗關閉後顯示（唯一呼叫點在 dispatch RESET 之後）", () => {
    // map.tsx 只允許一個呼叫點，且必須在騎乘摘要 Modal 的 onClose 內、RESET 之後
    const calls = mapSource.split("maybeShowInterstitialAfterRide").length - 1;
    expect(calls).toBe(2); // import 1 次 + 呼叫 1 次

    const callIndex = mapSource.indexOf("maybeShowInterstitialAfterRide();");
    expect(callIndex).toBeGreaterThan(-1);
    const resetIndex = mapSource.lastIndexOf('dispatch({ type: "RESET" });', callIndex);
    expect(resetIndex).toBeGreaterThan(-1);
    // 絕不在騎乘進行中：呼叫點必須在騎乘摘要 Modal 區塊之後（畫面尾端）
    const summaryIndex = mapSource.indexOf("騎乘摘要 Modal");
    expect(summaryIndex).toBeGreaterThan(-1);
    expect(callIndex).toBeGreaterThan(summaryIndex);
  });


  it("插頁閘門：free 變體＋無廣告獎勵＋15 分鐘冷卻；ID 來自 lib（不得硬編）", () => {
    expect(interstitialSource).toContain("resolveIsFreeVariant");
    expect(interstitialSource).toContain("isAdFreeActive");
    expect(interstitialSource).toContain("INTERSTITIAL_COOLDOWN_MS");
    expect(interstitialSource).toContain("ADMOB_INTERSTITIAL_UNIT_ID");
    expect(interstitialSource).not.toContain("ca-app-pub-");
  });

  it("插頁 web stub：不引用廣告 SDK（僅註解提及）", () => {
    expect(interstitialWebSource).not.toMatch(/from ["']react-native-google-mobile-ads["']/);
    expect(interstitialWebSource).not.toMatch(/require\(["']react-native-google-mobile-ads["']\)/);
    expect(interstitialWebSource).toContain("maybeShowInterstitialAfterRide");
  });

  it("原生廣告：歷史頁第三筆記錄前插入；非 free 變體 adUnitId 傳 null（不發送請求）", () => {
    expect(historySource).toContain("NATIVE_AD_POSITION = 2");
    expect(historySource).toContain("<NativeAdCard />");
    expect(nativeSource).toContain("isFreeVariant ? ADMOB_NATIVE_UNIT_ID : null");
    expect(nativeSource).toContain('t("ads.sponsored")'); // AdMob 政策：廣告標示
    expect(nativeSource).not.toContain("ca-app-pub-");
    expect(nativeWebSource).not.toMatch(/from ["']react-native-google-mobile-ads["']/);
    expect(nativeWebSource).toContain("return null");
  });

  it("獎勵影片：設定頁入口；EARNED_REWARD 才授予；獎勵事先揭露（政策）", () => {
    expect(settingsSource).toContain("<RewardedAdCard />");
    expect(rewardedSource).toContain("RewardedAdEventType.EARNED_REWARD");
    expect(rewardedSource).toContain("grantAdFree");
    expect(rewardedSource).toContain('t("ads.removeAdsHint")'); // 獎勵事先揭露
    expect(rewardedSource).toContain("resolveIsFreeVariant");
    expect(rewardedSource).not.toContain("ca-app-pub-");
    expect(rewardedWebSource).not.toMatch(/from ["']react-native-google-mobile-ads["']/);
    expect(rewardedWebSource).toContain("return null");
  });

  it("橫幅：無廣告獎勵期間隱藏（訂閱 ad-free-store）", () => {
    expect(bannerSource).toContain("subscribeAdFree");
    expect(bannerSource).toContain("isAdFreeActive");
    expect(bannerSource).toMatch(/if \(!isFreeVariant \|\| adFreeActive\) return null;/);
  });

  it("廣告單元 ID 一律集中在 lib/app-variant.ts（元件不得硬編）", () => {
    for (const source of [bannerSource, nativeSource, rewardedSource, interstitialSource]) {
      expect(source).not.toContain("ca-app-pub-");
    }
    const variantSource = read("lib/app-variant.ts");
    expect(variantSource).toContain("ADMOB_BANNER_UNIT_ID");
    expect(variantSource).toContain("ADMOB_INTERSTITIAL_UNIT_ID");
    expect(variantSource).toContain("ADMOB_REWARDED_UNIT_ID");
    expect(variantSource).toContain("ADMOB_NATIVE_UNIT_ID");
  });

  it("R107：正式 AdMob ID 已替換（lib 與 manifest 皆不得殘留 Google 官方測試 ID）", () => {
    const variantSource = read("lib/app-variant.ts");
    expect(variantSource).toContain("ca-app-pub-8921484876808342~1723510666");
    expect(variantSource).toContain("ca-app-pub-8921484876808342/9246952471");
    expect(variantSource).toContain("ca-app-pub-8921484876808342/4915368956");
    expect(variantSource).toContain("ca-app-pub-8921484876808342/8032486885");
    expect(variantSource).toContain("ca-app-pub-8921484876808342/1280657530");
    expect(variantSource).not.toContain("ca-app-pub-3940256099942544");
    const manifest = read("android/app/src/main/AndroidManifest.xml");
    expect(manifest).toContain("ca-app-pub-8921484876808342~1723510666");
    expect(manifest).not.toContain("ca-app-pub-3940256099942544");
    const pluginSource = read("plugins/with-android-app-variants.cjs");
    expect(pluginSource).toContain("ca-app-pub-8921484876808342~1723510666");
    expect(pluginSource).not.toContain("ca-app-pub-3940256099942544");
  });

  it("13 語系 ads 區塊齊全（6 鍵）", () => {
    const locales = [
      "ar-SA", "de-DE", "en-US", "es-ES", "fr-FR", "it-IT", "ja-JP",
      "ko-KR", "nl-NL", "pt-BR", "ru-RU", "zh-CN", "zh-TW",
    ];
    for (const locale of locales) {
      const parsed = JSON.parse(
        read(`lib/i18n/locales/core-ui.${locale}.json`),
      ) as { ads?: Record<string, string> };
      expect(parsed.ads, `core-ui.${locale}.json 缺 ads 區塊`).toBeDefined();
      for (const key of [
        "removeAdsTitle",
        "removeAdsHint",
        "watchVideo",
        "adFreeUntil",
        "adFreeActive",
        "sponsored",
      ]) {
        expect(parsed.ads?.[key], `core-ui.${locale}.json 缺 ads.${key}`).toBeTruthy();
      }
    }
  });
});