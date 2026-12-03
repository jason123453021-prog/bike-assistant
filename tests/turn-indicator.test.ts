import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  formatTurnDistance,
  resolveTurnIndicatorDisplay,
  turnDirectionArrow,
  TURN_DISTANCE_KM_THRESHOLD_M,
} from "../lib/turn-indicator";

const mapScreenSource = readFileSync(
  resolve(process.cwd(), "app", "(tabs)", "map.tsx"),
  "utf8",
);
const gpsHandlerSource = readFileSync(
  resolve(process.cwd(), "lib", "use-gps-handler.ts"),
  "utf8",
);
const bannerSource = readFileSync(
  resolve(process.cwd(), "components", "turn-indicator-banner.tsx"),
  "utf8",
);
const simplifiedOverlaySource = readFileSync(
  resolve(process.cwd(), "components", "simplified-nav-overlay.tsx"),
  "utf8",
);

describe("R116 turn-indicator 純函式", () => {
  it("formatTurnDistance：小於 1 km 用公尺（四捨五入），以上用公里（1 位小數）", () => {
    expect(formatTurnDistance(0)).toEqual({ value: "0", unit: "m" });
    expect(formatTurnDistance(42.4)).toEqual({ value: "42", unit: "m" });
    expect(formatTurnDistance(42.6)).toEqual({ value: "43", unit: "m" });
    expect(formatTurnDistance(TURN_DISTANCE_KM_THRESHOLD_M - 1)).toEqual({
      value: "999",
      unit: "m",
    });
    expect(formatTurnDistance(1_000)).toEqual({ value: "1.0", unit: "km" });
    expect(formatTurnDistance(1_250)).toEqual({ value: "1.3", unit: "km" });
  });



  it("formatTurnDistance：非有限值與負值一律回 0 公尺", () => {
    expect(formatTurnDistance(-5)).toEqual({ value: "0", unit: "m" });
    expect(formatTurnDistance(Number.NaN)).toEqual({ value: "0", unit: "m" });
    expect(formatTurnDistance(Number.POSITIVE_INFINITY)).toEqual({
      value: "0",
      unit: "m",
    });
  });


  it("resolveTurnIndicatorDisplay：null／非法方向／非法距離回 null", () => {
    expect(resolveTurnIndicatorDisplay(null)).toBeNull();
    expect(
      resolveTurnIndicatorDisplay({
        index: 0,
        direction: "straight" as never,
        angleDeg: 10,
        distanceM: 100,
      }),
    ).toBeNull();
    expect(
      resolveTurnIndicatorDisplay({
        index: 0,
        direction: "left",
        angleDeg: -40,
        distanceM: Number.NaN,
      }),
    ).toBeNull();
    expect(
      resolveTurnIndicatorDisplay({
        index: 0,
        direction: "right",
        angleDeg: 40,
        distanceM: -1,
      }),
    ).toBeNull();
  });


  it("resolveTurnIndicatorDisplay：合法左右轉原樣帶出", () => {
    expect(
      resolveTurnIndicatorDisplay({
        index: 3,
        direction: "right",
        angleDeg: 45,
        distanceM: 120,
      }),
    ).toEqual({ direction: "right", distanceM: 120 });
    expect(
      resolveTurnIndicatorDisplay({
        index: 5,
        direction: "left",
        angleDeg: -60,
        distanceM: 2_400,
      }),
    ).toEqual({ direction: "left", distanceM: 2_400 });
  });


  it("turnDirectionArrow：右轉 ↱、左轉 ↰", () => {
    expect(turnDirectionArrow("right")).toBe("↱");
    expect(turnDirectionArrow("left")).toBe("↰");
  });
});


describe("R116 原始碼守衛", () => {
  it("TurnIndicatorBanner 是 memo 葉節點：無 state、無 setInterval、pointerEvents none", () => {
    expect(bannerSource).toContain("React.memo");
    expect(bannerSource).not.toContain("useState");
    expect(bannerSource).not.toContain("setInterval(");
    expect(bannerSource).toContain('pointerEvents="none"');
    // 轉彎偵測重用 cog-navigation 的 findNextRouteTurn（不重複實作）。
    expect(bannerSource).toContain("turn-indicator");
  });


  it("橫幅 zIndex 必須高於精簡導航覆蓋層（9999）——精簡模式也要看得到", () => {
    const overlayZ = Number(
      simplifiedOverlaySource.match(/zIndex:\s*(\d+)/)?.[1] ?? "0",
    );
    const bannerZ = Number(
      bannerSource.match(/zIndex:\s*(\d+)/)?.[1] ?? "0",
    );
    expect(overlayZ).toBeGreaterThan(0);
    expect(bannerZ).toBeGreaterThan(overlayZ);
  });


  it("map.tsx 接線：state/ref、≥5m 去重、渲染橫幅、精簡模式讓位", () => {
    expect(gpsHandlerSource).toContain(
      'from "@/lib/turn-indicator"',
    );
    expect(gpsHandlerSource).toContain("resolveTurnIndicatorDisplay");
    expect(gpsHandlerSource).toContain("turnIndicatorRef.current = resolveTurnIndicatorDisplay");
    // 畫面層以 ref 讀取（ref 不觸發重繪；騎乘中每秒 tick 會帶出最新值）。
    expect(mapScreenSource).toContain("const turnIndicator = turnIndicatorRef.current;");
    expect(mapScreenSource).toContain("<TurnIndicatorBanner");
    // 去重：hook 直接寫 ref（ref 不觸發重繪，畫面每秒 tick 讀 ref）——
    // 舊的「≥5m 才 setState」去重已由 ref 寫入設計天然取代。
    expect(gpsHandlerSource).toContain(
      "refs.turnIndicatorRef.current = resolveTurnIndicatorDisplay(upcomingTurn)",
    );
    // 精簡模式時 topOffset 讓位（避開覆蓋層的剩餘距離區塊）。
    expect(mapScreenSource).toContain(
      "simplifiedNavVisible ? insets.top + 170 : insets.top + 8",
    );
  });
});

describe("R116 i18n 守衛", () => {
  const LOCALES = [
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
  ] as const;

  it("13 個語系的 nav 區塊都必須有 turnDistanceKm／turnDistanceM", () => {
    for (const locale of LOCALES) {
      const raw = readFileSync(
        resolve(
          process.cwd(),
          "lib",
          "i18n",
          "locales",
          `core-ui.${locale}.json`,
        ),
        "utf8",
      );
      const data = JSON.parse(raw) as {
        nav?: Record<string, unknown>;
      };
      expect(typeof data.nav?.turnDistanceKm, locale).toBe("string");
      expect(typeof data.nav?.turnDistanceM, locale).toBe("string");
      expect(String(data.nav?.turnDistanceKm)).toContain("{{value}}");
      expect(String(data.nav?.turnDistanceM)).toContain("{{value}}");
    }
  });
});
