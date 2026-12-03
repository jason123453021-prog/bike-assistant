import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  isSmartSupplyCountdownReached,
  resolveSmartSupplyCountdownRestore,
} from "../lib/background-supply-recovery";

const mapSource = readFileSync(
  resolve(process.cwd(), "app/(tabs)/map.tsx"),
  "utf8",
)
  .replace(/\s+/g, " ")
  .replace(/\(\s+/g, "(")
  .replace(/\{\s+/g, "{")
  .replace(/,\s*\}/g, "}")
  .replace(/,\s*\)/g, ")");

const backgroundSource = readFileSync(
  resolve(process.cwd(), "lib/background-location.ts"),
  "utf8",
).replace(/\s+/g, " ");


const backgroundStateSource = readFileSync(resolve(process.cwd(), "lib/background-state.ts"), "utf8");

const DUE_AT_MS = 1_700_000_000_000;

describe("補給提醒倒數單一真相（倒數制 R43）", () => {
  it("只有到期時間已過才視為到期", () => {
    expect(
      isSmartSupplyCountdownReached({
        dueAtMs: DUE_AT_MS,
        nowMs: DUE_AT_MS - 1,
      }),
    ).toBe(false);
    expect(
      isSmartSupplyCountdownReached({ dueAtMs: DUE_AT_MS, nowMs: DUE_AT_MS }),
    ).toBe(true);
    expect(
      isSmartSupplyCountdownReached({
        dueAtMs: DUE_AT_MS,
        nowMs: DUE_AT_MS + 60_000,
      }),
    ).toBe(true);
  });

  it("到期時間缺值或非法時一律視為未到期", () => {
    expect(
      isSmartSupplyCountdownReached({ dueAtMs: null, nowMs: DUE_AT_MS }),
    ).toBe(false);
    expect(
      isSmartSupplyCountdownReached({ dueAtMs: undefined, nowMs: DUE_AT_MS }),
    ).toBe(false);
    expect(
      isSmartSupplyCountdownReached({ dueAtMs: Number.NaN, nowMs: DUE_AT_MS }),
    ).toBe(false);
    expect(
      isSmartSupplyCountdownReached({ dueAtMs: DUE_AT_MS, nowMs: Number.NaN }),
    ).toBe(false);
  });

  it("回到前景時只有到期且前景沒有待確認彈窗才恢復", () => {
    expect(
      resolveSmartSupplyCountdownRestore({
        dueAtMs: DUE_AT_MS,
        nowMs: DUE_AT_MS + 1,
        pendingInForeground: false,
      }),
    ).toBe(true);
    expect(
      resolveSmartSupplyCountdownRestore({
        dueAtMs: DUE_AT_MS,
        nowMs: DUE_AT_MS - 1,
        pendingInForeground: false,
      }),
    ).toBe(false);
    expect(
      resolveSmartSupplyCountdownRestore({
        dueAtMs: DUE_AT_MS,
        nowMs: DUE_AT_MS + 1,
        pendingInForeground: true,
      }),
    ).toBe(false);
  });

  it("map.tsx 以本輪到期時間判定，並清除未到期時殘留的背景旗標", () => {
    expect(mapSource).toContain(
      "const liveRound = supplyCountdownRoundRef.current;",
    );
    expect(mapSource).toContain(
      "dueAtMs: bgState.smartCalorieCountdownDueAtMs",
    );
    expect(mapSource).toContain("dueAtMs: bgState.smartWaterCountdownDueAtMs");
    expect(mapSource).toContain("} else if (bgState.calorieReminderSent) {");
    expect(mapSource).toContain("} else if (bgState.waterReminderSent) {");
    expect(mapSource).toContain(
      'void setBackgroundSupplyReminderPending("calorie", false);',
    );
    expect(mapSource).toContain(
      'void setBackgroundSupplyReminderPending("water", false);',
    );
  });

  it("背景間隔提醒只有在前景 tracker 也判定到期時才恢復", () => {
    expect(mapSource).toContain("const dueIntervalKinds = new Set");
    expect(mapSource).toContain("getDueSupplyIntervals(");
    expect(mapSource).toContain(
      "void clearBackgroundSupplyIntervalPending(kind);",
    );
    expect(backgroundStateSource).toContain(
      "export async function clearBackgroundSupplyIntervalPending",
    );
  });

  it("背景與前景的時間型間隔使用同一個碼表時鐘", () => {
    expect(backgroundSource).toContain(
      "const elapsedSecForInterval = state.movingTimeSec ?? elapsedSec;",
    );
    expect(backgroundStateSource).toContain("Math.round(state.movingTimeSec ?? 0)");
    expect(backgroundSource).not.toContain(
      "const elapsedSec = Math.max( 0, Math.floor((Date.now() - (state.rideStartedAt",
    );
  });
});