import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";


const projectRoot = resolve(__dirname, "..");
const bannerSource = readFileSync(
  resolve(projectRoot, "components/climb-pro-banner.tsx"),
  "utf8",
);
const mapSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/map.tsx"),
  "utf8",
);
const localeDir = resolve(projectRoot, "lib/i18n/locales");
const localeFiles = readdirSync(localeDir).filter(
  (name) => name.startsWith("core-ui.") && name.endsWith(".json"),
);

describe("R84：ClimbPro 爬坡橫幅（地圖上方，Garmin 式）", () => {
  it("必須是 memo 葉節點、自行訂閱高頻讀數且不得自帶 setInterval", () => {
    expect(bannerSource).toContain("export const ClimbProBanner = memo(");
    expect(bannerSource).toContain("useRideLiveReadings()");
    expect(bannerSource).not.toContain("setInterval(");
  });

  it("偵測完全重用 lib/climb-pro 純函式與 RideInsightPanel 的取樣常數", () => {
    expect(bannerSource).toContain("resolveActiveClimb(");
    expect(bannerSource).toContain("resolveUpcomingClimbInfo(");
    expect(bannerSource).toContain("detectClimbs(buildClimbProfile(");
    expect(bannerSource).toContain("CLIMB_PROFILE_SAMPLE_M");
    expect(bannerSource).toContain("CLIMB_DETECT_INTERVAL_M");
    expect(bannerSource).toContain("CLIMB_PROFILE_MAX_POINTS");
  });

  it("顯示分級、剩餘距離、剩餘爬升與剩餘坡度（Garmin ClimbPro 欄位）", () => {
    expect(bannerSource).toContain('t("insight.climbLabel")');
    expect(bannerSource).toContain('t("insight.climbCategory"');
    expect(bannerSource).toContain('t("insight.climbRemaining"');
    expect(bannerSource).toContain('t("insight.climbRemainingAscent"');
    expect(bannerSource).toContain("activeClimb.remainingAscentM");
    expect(bannerSource).toContain("activeClimb.remainingGradePct");
    expect(bannerSource).toContain("activeClimb.progressRatio");
    // 前方爬坡預告（無需預先匯入路線）。
    expect(bannerSource).toContain('t("insight.climbAheadLabel")');
    expect(bannerSource).toContain('t("insight.climbAhead"');
  });

  it("主畫面在地圖上方渲染橫幅，課表作用中時往下讓位", () => {
    expect(mapSource).toContain("<ClimbProBanner");
    expect(mapSource).toContain("topOffset=");
    // R116：課表卡片改為「有轉彎橫幅時下移 56px」的動態讓位。
    expect(mapSource).toContain("insets.top + 8 + (turnIndicator ? 56 : 0)");
    // 橫幅本身為 absolute 浮動（left 16、right 76 避開右側工具列）。
    expect(bannerSource).toContain('left: 16,');
    expect(bannerSource).toContain('right: 76,');
    expect(bannerSource).toContain('zIndex: 36,');
  });

  it("所有語系都提供 insight.climbRemainingAscent 且插值變數齊全", () => {
    expect(localeFiles.length).toBe(13);
    for (const file of localeFiles) {
      const parsed = JSON.parse(
        readFileSync(resolve(localeDir, file), "utf8"),
      ) as { insight?: Record<string, string> };
      expect(
        parsed.insight?.climbRemainingAscent,
        `${file} 缺少 insight.climbRemainingAscent`,
      ).toBeTruthy();
      expect(parsed.insight?.climbRemainingAscent).toContain("{{ascent}}");
    }
  });
});
