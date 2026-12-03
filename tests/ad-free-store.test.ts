import { describe, expect, it } from "vitest";
import { isAdFreeActive, resolveGrantedAdFreeUntil } from "../lib/ad-free-store";
import { AD_FREE_REWARD_MS, INTERSTITIAL_COOLDOWN_MS } from "../lib/app-variant";

describe("無廣告獎勵（R106）", () => {
  it("isAdFreeActive：until > now 才生效；null／NaN／過期／恰好到期一律 false", () => {
    const now = 1_700_000_000_000;
    expect(isAdFreeActive(now + 1_000, now)).toBe(true);
    expect(isAdFreeActive(now, now)).toBe(false);
    expect(isAdFreeActive(now - 1_000, now)).toBe(false);
    expect(isAdFreeActive(null, now)).toBe(false);
    expect(isAdFreeActive(undefined, now)).toBe(false);
    expect(isAdFreeActive(Number.NaN, now)).toBe(false);
  });

  it("resolveGrantedAdFreeUntil：無現有獎勵時從 now 起算", () => {
    const now = 1_700_000_000_000;
    expect(resolveGrantedAdFreeUntil(null, now, AD_FREE_REWARD_MS)).toBe(
      now + AD_FREE_REWARD_MS,
    );
    expect(resolveGrantedAdFreeUntil(now - 10_000, now, AD_FREE_REWARD_MS)).toBe(
      now + AD_FREE_REWARD_MS,
    );
  });

  it("resolveGrantedAdFreeUntil：現有獎勵未過期時疊加（不浪費已賺取的時間）", () => {
    const now = 1_700_000_000_000;
    const current = now + 20 * 60 * 1000; // 還剩 20 分鐘
    expect(resolveGrantedAdFreeUntil(current, now, AD_FREE_REWARD_MS)).toBe(
      current + AD_FREE_REWARD_MS,
    );
  });

  it("獎勵為 1 小時；插頁冷卻為 15 分鐘（AdMob 政策友善的頻率上限）", () => {
    expect(AD_FREE_REWARD_MS).toBe(60 * 60 * 1000);
    expect(INTERSTITIAL_COOLDOWN_MS).toBe(15 * 60 * 1000);
  });
});