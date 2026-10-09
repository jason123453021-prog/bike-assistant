import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * R25 門檻制守衛：補給／補水彈窗的行為契約。
 *
 * 使用者規則：
 *   1. 按下「已補水／已補給」後，必須重新累積到本輪門檻才會再彈窗
 *      （確認時歸零本輪累計流失量，並以當下天氣與個人檔案重鎖門檻）。
 *   2. 未按確認時持續顯示，且不得開始下一輪計算。
 */
const mapSource = readFileSync(
  resolve(process.cwd(), "app/(tabs)/map.tsx"),
  "utf8",
)
  .replace(/\s+/g, " ")
  .replace(/,\s*\)/g, ")");

describe("補給彈窗確認後的行為（門檻制）", () => {
  it("確認時歸零本輪累計流失並重鎖門檻，不再使用任何時間抑制點", () => {
    expect(mapSource).toContain(
      "const suppressSupplyUntilNextRound = useCallback(",
    );
    expect(mapSource).toContain("supplySnoozedUntilRef.current[kind] = 0");
    // 舊版把「本輪到期時間」寫進抑制窗口；門檻制下不該再出現 dueAtMs 參數。
    expect(mapSource).not.toContain(
      "supplySnoozedUntilRef.current[kind] = dueAtMs",
    );
    expect(mapSource).not.toContain('suppressSupplyUntilNextRound("calorie", null)');
    // 智慧與自訂模式都必須歸零累計流失，否則讀值會永遠停在「已達標」。
    expect(mapSource).toContain('dispatch({ type: "CONSUME_CALORIES" });');
    expect(mapSource).toContain('dispatch({ type: "CONSUME_WATER" });');
  });

  it("能量與補水確認都以該類別的最新計畫重算本輪倒數", () => {
    expect(mapSource).toContain(
      'restartSupplyCountdownRound( supplyCountdownRoundRef.current, "calorie"',
    );
    expect(mapSource).toContain(
      'restartSupplyCountdownRound( supplyCountdownRoundRef.current, "water"',
    );
    expect(mapSource).toContain('suppressSupplyUntilNextRound("calorie");');
    expect(mapSource).toContain('suppressSupplyUntilNextRound("water");');
  });

  it("間隔提醒與智慧門檻共用同一個彈窗，確認後從現在重新起算", () => {
    expect(mapSource).toContain(
      "intervalSnoozedUntilRef.current[intervalKind] = 0",
    );
    expect(mapSource).toContain(
      "intervalSupplyTrackerRef.current[intervalKind] =",
    );
    expect(mapSource).toContain('["energy-time", "energy-distance"]');
    expect(mapSource).toContain('["water-time", "water-distance"]');
  });

  it("行程被回收重建時沿用背景保存的本輪倒數與到期點，不重新起算新的一輪", () => {
    expect(mapSource).toContain("seedSupplyCountdownRoundFromBackground(");
    expect(mapSource).toContain(
      "durationSec: bgState.smartCalorieCountdownDurationSec",
    );
    expect(mapSource).toContain(
      "durationSec: bgState.smartWaterCountdownDurationSec",
    );
    expect(mapSource).toContain(
      "dueAtMs: bgState.smartCalorieCountdownDueAtMs",
    );
    expect(mapSource).toContain("dueAtMs: bgState.smartWaterCountdownDueAtMs");
    expect(mapSource).toContain(
      "startedElapsedSec: bgState.smartCalorieRoundStartedElapsedSec",
    );
    expect(mapSource).toContain(
      "startedElapsedSec: bgState.smartWaterRoundStartedElapsedSec",
    );
  });
});
