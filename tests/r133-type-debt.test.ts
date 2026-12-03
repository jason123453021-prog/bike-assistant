import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import path from "node:path";

/**
 * R133：型別債清零守衛（§3.1 嚴禁 any）＋生命週期區塊位置契約固化。
 *
 * 生命週期耦合區塊（watchdog／AppState handler／背景軌跡補抓）經 R133 只讀審計
 * 證實無效能瓶頸（每秒 O(1)／低頻事件／清理配對齊全），結構抽離維持緩辦——
 * 本測試固化「這些區塊刻意保留於 map.tsx」與「GPS handler 介面必須使用具名型別」
 * 的契約，防止未來誤判或回退為 any。
 */

function readSource(relativePath: string): string {
  return readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

/** 掃描型別位置的 any（排除行註解與字串內容，避免 R110 的註解誤命中教訓）。 */
function findTypePositionAny(source: string): string[] {
  const bad: string[] = [];
  source.split(/\r?\n/).forEach((line, index) => {
    const code = line
      .replace(/\/\/.*$/, "")
      .replace(/'[^']*'/g, '""')
      .replace(/"[^"]*"/g, '""')
      .replace(/`[^`]*`/g, '""');
    if (/:\s*any\b|<any>|as any\b|\bany\[\]/.test(code)) {
      bad.push(`L${index + 1}: ${line.trim().slice(0, 90)}`);
    }
  });
  return bad;
}

describe("R133 型別債清零（§3.1）", () => {
  const targets = [
    "app/(tabs)/map.tsx",
    "lib/use-gps-handler.ts",
    "app/(tabs)/navigate.tsx",
    "components/ride-summary-modal.tsx",
    "lib/ride-recovery/ride-session-recovery.ts",
    "lib/route-service.ts",
    "src/globals.d.ts",
  ];

  it.each(targets)("%s 不得殘留型別位置的 any", (file) => {
    const bad = findTypePositionAny(readSource(file));
    expect(bad, `${file} 殘留：\n${bad.join("\n")}`).toEqual([]);
  });

  it("GPS handler 介面契約必須使用具名型別（AppSettings／SupplyPlan／RideSession 等）", () => {
    const hook = readSource("lib/use-gps-handler.ts");
    expect(hook).toContain("settings: AppSettings");
    expect(hook).toContain("type LiveTrailPoint");
    expect(hook).toContain("type SupplyItemTracker");
    expect(hook).toContain("(round: SupplyCountdownRound | null) => void");
    expect(hook).toContain("plan: SupplyPlan) => void");
    expect(hook).toContain("(item: SupplyItem) => void");
    expect(hook).toContain("session: RideSession) => void");
    expect(hook).toContain("point: RideTrackPoint,");
    expect(hook).toContain("dispatch: React.Dispatch<RideAction>");
    expect(hook).toContain(
      "calorieAnim: { setValue: (value: number) => void }",
    );
    expect(hook).not.toContain("MutableRefObject<any>");
  });

  it("ride-context 必須匯出 RideAction（GPS handler 介面依賴）", () => {
    const context = readSource("lib/ride-context.tsx");
    expect(context).toContain("export type RideAction");
  });
});

describe("R133 生命週期區塊位置契約（結構抽離維持緩辦的固化）", () => {
  it("watchdog／AppState／背景軌跡補抓必須保留在 map.tsx（與 GPS handler 共用 refs）", () => {
    const map = readSource("app/(tabs)/map.tsx");
    expect(map).toContain("shouldRunMissingSampleWatchdog({");
    expect(map).toContain("AppState.addEventListener(");
    expect(map).toContain("const clearBackgroundTrailCatchUp = useCallback");
    expect(map).toContain(
      "const scheduleBackgroundTrailCatchUp = useCallback",
    );
  });

  it("GPS handler 內的語音開關必須是 ttsEnabled（R129 誤植 voiceGuidanceEnabled 的防回歸）", () => {
    const hook = readSource("lib/use-gps-handler.ts");
    expect(hook).toContain('speakArrivalAlert(t("nav.arrivedTitle"), settings.ttsEnabled)');
    expect(hook).not.toContain("settings.voiceGuidanceEnabled");
  });
});
