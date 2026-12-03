import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { resolveAppVariant, resolveIsFreeVariant } from "../lib/app-variant";

const bannerSource = readFileSync(
  resolve(process.cwd(), "components/ad-banner.tsx"),
  "utf8",
);
const bannerWebSource = readFileSync(
  resolve(process.cwd(), "components/ad-banner.web.tsx"),
  "utf8",
);
const layoutSource = readFileSync(
  resolve(process.cwd(), "app/(tabs)/_layout.tsx"),
  "utf8",
);

describe("付費模式變體閘門（R105：paid／free／subscription）", () => {
  it("resolveAppVariant：.free＝免費版、.subscription＝訂閱版、其餘（含基底套件）＝付費版", () => {
    expect(resolveAppVariant("com.jason123453021.bikeassistant.free")).toBe("free");
    expect(resolveAppVariant("com.jason123453021.bikeassistant.subscription")).toBe(
      "subscription",
    );
    expect(resolveAppVariant("com.jason123453021.bikeassistant")).toBe("paid");
    expect(resolveAppVariant(null)).toBe("paid");
    expect(resolveAppVariant(undefined)).toBe("paid");
    expect(resolveAppVariant("")).toBe("paid");
    // 長度不足的後綴不得誤判為免費版
    expect(resolveAppVariant(".free")).toBe("paid");
  });

  it("resolveIsFreeVariant：只有免費版回 true（paid／subscription／未知一律不顯示廣告）", () => {
    expect(resolveIsFreeVariant("com.jason123453021.bikeassistant.free")).toBe(true);
    expect(resolveIsFreeVariant("com.jason123453021.bikeassistant")).toBe(false);
    expect(resolveIsFreeVariant("com.jason123453021.bikeassistant.subscription")).toBe(
      false,
    );
    expect(resolveIsFreeVariant(null)).toBe(false);
  });

  it("橫幅元件必須以 resolveIsFreeVariant 閘門：付費版／訂閱版不得初始化 SDK、不得渲染 BannerAd", () => {
    expect(bannerSource).toContain("resolveIsFreeVariant");
    // 初始化與渲染都必須在閘門之後（R106 起另受無廣告獎勵閘門保護）
    expect(bannerSource).toMatch(/if \(!isFreeVariant \|\| adFreeActive\) return null;/);
    expect(bannerSource.indexOf("resolveIsFreeVariant")).toBeLessThan(
      bannerSource.indexOf("MobileAds()"),
    );
    // 廣告單元 ID 一律來自 lib/app-variant（不得在元件內硬編）
    expect(bannerSource).toContain("ADMOB_BANNER_UNIT_ID");
    expect(bannerSource).not.toContain("ca-app-pub-");
  });

  it("web stub 存在且不引用廣告 SDK（web bundle 不得打包 react-native-google-mobile-ads）", () => {
    expect(bannerWebSource).not.toMatch(/from ["']react-native-google-mobile-ads["']/);
    expect(bannerWebSource).not.toMatch(/require\(["']react-native-google-mobile-ads["']\)/);
    expect(bannerWebSource).toContain("return null");
  });

  it("分頁佈局已掛載 AdBanner（免費版顯示橫幅；付費版／訂閱版／web 渲染 null）", () => {
    expect(layoutSource).toContain("AdBanner");
    expect(layoutSource).toContain('from "@/components/ad-banner"');
  });
});