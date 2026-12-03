import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  isSupplyLossThresholdReached,
  projectSupplyRoundEtaSec,
  resolveSupplyLossThresholds,
  SUPPLY_LOSS_TARGET_RANGE,
  supplyLossRatio,
  supplyLossRemaining,
} from "../lib/supply-loss-readout";
import {
  createSupplyLossRound,
  restartSupplyLossRound,
} from "../lib/supply-loss-round";
import type { SupplyPlan } from "../lib/smart-supply-plan";

const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8").replace(/\s+/g, " ");

/** 依型別建立完整的計畫測試資料；智慧模式門檻一律由天氣與個人檔案推導。 */
const basePlan = (overrides: Partial<SupplyPlan> = {}): SupplyPlan => ({
  calorieTriggerKcal: 240,
  waterTriggerMl: 180,
  energyCountdownSec: 45 * 60,
  waterCountdownSec: 20 * 60,
  energyRecommendationKcal: 200,
  carbohydrateRecommendationG: 40,
  carbohydrateHourlyLimitG: 60,
  carbohydrateHourlyLimitMode: "science",
  waterRecommendationMl: 200,
  source: "smart",
  reason: "test-plan",
  ...overrides,
});

describe("supply loss readout（流失量儀表）", () => {
  it("以本輪鎖定的門檻為準，並限制在科學區間", () => {
    const plan = basePlan();
    expect(
      resolveSupplyLossThresholds(
        { calorieTargetKcal: 220, waterTargetMl: 150 },
        plan,
      ),
    ).toEqual({ calorieTargetKcal: 220, waterTargetMl: 150 });
    // 超出科學區間一律箝制，避免任何來源把門檻放大成單次大量補給。
    expect(
      resolveSupplyLossThresholds(
        { calorieTargetKcal: 900, waterTargetMl: 9_000 },
        plan,
      ),
    ).toEqual({
      calorieTargetKcal: SUPPLY_LOSS_TARGET_RANGE.energyKcal.max,
      waterTargetMl: SUPPLY_LOSS_TARGET_RANGE.waterMl.max,
    });
    // 尚未鎖定（例如自背景還原）時，以目前這份計畫（含最新天氣與個人檔案）重算。
    expect(resolveSupplyLossThresholds(null, plan)).toEqual({
      calorieTargetKcal: 240,
      waterTargetMl: 180,
    });
    expect(
      resolveSupplyLossThresholds(
        { calorieTargetKcal: 0, waterTargetMl: null },
        plan,
      ),
    ).toEqual({ calorieTargetKcal: 240, waterTargetMl: 180 });
  });

  it("不同天氣與個人負荷會得到不同門檻，證明每輪都會重算", () => {
    const hot = resolveSupplyLossThresholds(
      null,
      basePlan({ waterTriggerMl: 250, calorieTriggerKcal: 280 }),
    );
    const cold = resolveSupplyLossThresholds(
      null,
      basePlan({ waterTriggerMl: 100, calorieTriggerKcal: 160 }),
    );
    expect(hot.waterTargetMl).toBeGreaterThan(cold.waterTargetMl);
    expect(hot.calorieTargetKcal).toBeGreaterThan(cold.calorieTargetKcal);
  });

  it("只有實際流失量達到門檻才觸發，且缺門檻時不得觸發", () => {
    expect(isSupplyLossThresholdReached(179, 180)).toBe(false);
    expect(isSupplyLossThresholdReached(180, 180)).toBe(true);
    expect(isSupplyLossThresholdReached(240, 180)).toBe(true);
    expect(isSupplyLossThresholdReached(500, null)).toBe(false);
    expect(isSupplyLossThresholdReached(500, undefined)).toBe(false);
    expect(isSupplyLossThresholdReached(500, 0)).toBe(false);
    expect(isSupplyLossThresholdReached(Number.NaN, 180)).toBe(false);
  });

  it("比例與剩餘量以門檻為分母，並在門檻無效時退化為 0", () => {
    expect(supplyLossRatio(90, 180)).toBeCloseTo(0.5, 10);
    expect(supplyLossRatio(360, 180)).toBe(1);
    expect(supplyLossRatio(90, 0)).toBe(0);
    expect(supplyLossRemaining(90, 180)).toBe(90);
    expect(supplyLossRemaining(200, 180)).toBe(0);
  });

  it("依剩餘比例推估距門檻時間，達標時為 0 秒", () => {
    expect(projectSupplyRoundEtaSec(0, 180, 1_200)).toBe(1_200);
    expect(projectSupplyRoundEtaSec(90, 180, 1_200)).toBe(600);
    expect(projectSupplyRoundEtaSec(180, 180, 1_200)).toBe(0);
    expect(projectSupplyRoundEtaSec(90, 180, 0)).toBeNull();
    expect(projectSupplyRoundEtaSec(90, 0, 1_200)).toBeNull();
  });

  it("本輪建立時鎖定門檻，重啟時以新計畫重算該類別門檻", () => {
    const started = createSupplyLossRound(
      basePlan({ calorieTriggerKcal: 260, waterTriggerMl: 220 }),
      0,
      1_700_000_000_000,
    );
    expect(started.calorieTargetKcal).toBe(260);
    expect(started.waterTargetMl).toBe(220);

    const restartedWater = restartSupplyLossRound(
      started,
      "water",
      basePlan({ calorieTriggerKcal: 260, waterTriggerMl: 120 }),
      900,
      1_700_000_900_000,
    );
    expect(restartedWater.waterTargetMl).toBe(120);
    // 另一類別的門檻不得被別輪的重啟覆蓋。
    expect(restartedWater.calorieTargetKcal).toBe(260);

    const restartedCalorie = restartSupplyLossRound(
      restartedWater,
      "calorie",
      basePlan({ calorieTriggerKcal: 180, waterTriggerMl: 120 }),
      1_800,
      1_700_001_800_000,
    );
    expect(restartedCalorie.calorieTargetKcal).toBe(180);
    expect(restartedCalorie.waterTargetMl).toBe(120);
  });

  it("地圖頁以本輪倒數顯示並以倒數歸零觸發彈窗", () => {
    const mapSource = readFileSync(
      resolve(process.cwd(), "app/(tabs)/map.tsx"),
      "utf8",
    ).replace(/\s+/g, " ");
    // isSupplyCountdownDue 在 use-gps-handler.ts 中用 2 參數版本（預設 nowMs）
    expect(gpsHandlerSource).toContain("isSupplyCountdownDue(nextRound, \"calorie\")");
    expect(gpsHandlerSource).toContain("isSupplyCountdownDue(nextRound, \"water\")");
    // map.tsx 中用 3 參數版本（傳入 nowMs）
    expect(mapSource).toContain("isSupplyCountdownDue(round, \"calorie\", nowMs)");
    expect(mapSource).toContain("isSupplyCountdownDue(round, \"water\", nowMs)");
    // R52：補給進度區塊已抽成葉節點（`components/supply-progress-panel.tsx`），
    // 流失量讀值與標籤改由該元件呈現，主畫面不再因高頻讀數重繪。
    const panelSource = readFileSync(
      resolve(process.cwd(), "components/supply-progress-panel.tsx"),
      "utf8",
    ).replace(/\s+/g, " ");
    expect(panelSource).toContain("lossText={calorieLossText}");
    expect(panelSource).toContain("lossText={waterLossText}");
    expect(panelSource).toContain('t("dashboard.energyLossLabel")');
    expect(panelSource).toContain('t("dashboard.waterLossLabel")');
    expect(panelSource).toContain('t("dashboard.energyCountdownReadout", {');
    expect(panelSource).toContain('t("dashboard.waterCountdownReadout", {');
    expect(panelSource).toContain('t("dashboard.energyLossSecondary", {');
    expect(panelSource).toContain('t("dashboard.waterLossSecondary", {');
  });

  it("地圖頁只在輪邊界以「上一輪強度」重算下一輪倒數，騎乘中不得改動本輪倒數", () => {
    const mapSource = readFileSync(
      resolve(process.cwd(), "app/(tabs)/map.tsx"),
      "utf8",
    ).replace(/\s+/g, " ");
    // 每個 GPS 樣本只累加強度，不重算倒數（在 use-gps-handler.ts 中）。
    expect(gpsHandlerSource).toContain("accumulateRoundEffort(");
    expect(gpsHandlerSource).toContain("refs.roundEffortRef.current = accumulateRoundEffort(");
    // 倒數仍以本輪已鎖定值為準；只有確認補給／補水時才以回顧摘要開下一輪。
    // 在 use-gps-handler.ts 中：`currentRound ?? createSupplyCountdownRound(supplyPlan, currentState.elapsed)`
    expect(gpsHandlerSource).toContain("currentRound ?? createSupplyCountdownRound(supplyPlan, currentState.elapsed)");
    expect(mapSource).toContain(
      "const roundEffort = resolveRoundEffortSummary(roundEffortRef.current);",
    );
    expect(mapSource).toContain("buildNextRoundSupplyPlan(roundEffort)");
    expect(mapSource).toContain("roundEffortRef.current = EMPTY_ROUND_EFFORT;");
    expect(mapSource).toContain("roundEffort,");
  });

  it("葉節點元件只以流失量顯示，且不含任何每秒計時器", () => {
    const componentSource = readFileSync(
      resolve(process.cwd(), "components/supply-loss-text.tsx"),
      "utf8",
    );
    expect(componentSource).toContain("lossText: string | null;");
    expect(componentSource).toContain("lossHintText?: string | null;");
    expect(componentSource).toContain("if (lossText) {");
    expect(componentSource).toContain("React.memo(SupplyLossText)");
    expect(componentSource).not.toContain("countdown");
    expect(componentSource).not.toContain("setInterval");
  });

  it("所有語系都提供流失量標籤、讀值與距門檻文案", () => {
    const localeDir = resolve(process.cwd(), "lib/i18n/locales");
    const localeFiles = readdirSync(localeDir).filter(
      (name) => name.startsWith("core-ui.") && name.endsWith(".json"),
    );
    expect(localeFiles.length).toBe(13);
    for (const file of localeFiles) {
      const parsed = JSON.parse(
        readFileSync(resolve(localeDir, file), "utf8"),
      ) as { dashboard: Record<string, string> };
      for (const key of [
        "energyLossLabel",
        "waterLossLabel",
        "energyLossReadout",
        "waterLossReadout",
        "lossEta",
      ]) {
        expect(parsed.dashboard[key], `${file} 缺少 dashboard.${key}`).toBeTruthy();
      }
      expect(parsed.dashboard.energyLossReadout).toContain("{{lost}}");
      expect(parsed.dashboard.energyLossReadout).toContain("{{target}}");
      expect(parsed.dashboard.waterLossReadout).toContain("{{lost}}");
      expect(parsed.dashboard.waterLossReadout).toContain("{{target}}");
      expect(parsed.dashboard.lossEta).toContain("{{time}}");
    }
  });
});
