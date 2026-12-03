/**
 * ETA 配速表純邏輯測試（本輪新增）
 */
import { describe, expect, it } from "vitest";
import {
  applyEtaCorrection,
  buildEtaCorrectionProposal,
  computeSegmentTargets,
  createEtaPlan,
  createEtaRestStop,
  dayMinFromDate,
  formatEtaClock,
  normalizeEtaCorrectionMode,
  normalizeEtaPlans,
  parseClockToMin,
  resolveEtaStatus,
  resolveNextStop,
  shouldProposeEtaCorrection,
  undoLastEtaCorrection,
  validateEtaPlanSequence,
  ETA_MAX_STOPS,
  type EtaPlan,
} from "../lib/eta-pacing";

function makeStop(
  id: string,
  distanceM: number,
  targetMin: number | null,
  overrides: Partial<{ name: string; dwellMin: number; locked: boolean }> = {},
) {
  return createEtaRestStop({
    id,
    name: overrides.name ?? id,
    cumulativeDistanceM: distanceM,
    targetArrivalMin: targetMin,
    dwellMin: overrides.dwellMin ?? 0,
    locked: overrides.locked ?? false,
  })!;
}

function makePlan(overrides: Partial<EtaPlan> = {}): EtaPlan {
  return createEtaPlan({
    id: "p1",
    name: "測試",
    startTimeMin: 8 * 60,
    stops: [
      makeStop("s0", 0, 8 * 60),
      makeStop("s1", 20_000, 9 * 60),
      makeStop("s2", 40_000, 10 * 60),
    ],
    ...overrides,
  })!;
}

describe("時間工具", () => {
  it("parseClockToMin 只接受合法 HH:mm", () => {
    expect(parseClockToMin("08:30")).toBe(510);
    expect(parseClockToMin("8:05")).toBe(485);
    expect(parseClockToMin("24:00")).toBeNull();
    expect(parseClockToMin("8:5")).toBeNull();
    expect(parseClockToMin("abc")).toBeNull();
    expect(parseClockToMin(510)).toBeNull();
  });

  it("formatEtaClock 與跨日夾制", () => {
    expect(formatEtaClock(510)).toBe("08:30");
    expect(formatEtaClock(0)).toBe("00:00");
    expect(formatEtaClock(1_440 + 30)).toBe("00:30");
    expect(formatEtaClock(-30)).toBe("23:30");
    expect(formatEtaClock(Number.NaN)).toBe("");
  });

  it("dayMinFromDate 取當地當日分鐘", () => {
    expect(dayMinFromDate(new Date(2026, 0, 1, 10, 5))).toBe(10 * 60 + 5);
  });
});

describe("正規化", () => {
  it("未知修正模式回 suggest（最安全預設）", () => {
    expect(normalizeEtaCorrectionMode("weird")).toBe("suggest");
    expect(normalizeEtaCorrectionMode("auto")).toBe("auto");
    expect(normalizeEtaCorrectionMode(undefined)).toBe("suggest");
  });

  it("休息點依距離排序、壞資料略過", () => {
    const stops = [
      makeStop("b", 30_000, null),
      makeStop("a", 10_000, null),
      { id: "bad" },
      null,
    ];
    const normalized = createEtaPlan({ id: "p", stops })!.stops;
    expect(normalized.map((s) => s.id)).toEqual(["a", "b"]);
    expect(ETA_MAX_STOPS).toBeGreaterThan(0);
  });

  it("normalizeEtaPlans 略過壞資料並保留欄位", () => {
    const plans = normalizeEtaPlans([makePlan(), { id: "" }, "nope"]);
    expect(plans).toHaveLength(1);
    expect(plans[0].correctionMode).toBe("suggest");
    expect(plans[0].alertThresholdMin).toBe(5);
  });
});

describe("順序與可行性檢查", () => {
  it("目標時間早於前一點（含停留）→ timeOrder 問題", () => {
    const plan = makePlan({
      stops: [
        makeStop("s0", 0, 8 * 60, { dwellMin: 30 }),
        makeStop("s1", 20_000, 8 * 60 + 20),
      ],
    });
    const issues = validateEtaPlanSequence(plan);
    expect(issues).toHaveLength(1);
    expect(issues[0].kind).toBe("timeOrder");
  });

  it("距離未遞增 → distanceOrder 問題", () => {
    const plan = makePlan({
      stops: [makeStop("s0", 10_000, null), makeStop("s1", 10_050, null)],
    });
    expect(validateEtaPlanSequence(plan)[0].kind).toBe("distanceOrder");
  });

  it("區段推算：可用時間與所需均速；能力不足 → 不可行", () => {
    const plan = makePlan({
      capabilitySpeedKmh: 20,
      stops: [makeStop("s0", 0, 8 * 60), makeStop("s1", 20_000, 9 * 60)],
    });
    const segments = computeSegmentTargets(plan);
    expect(segments).toHaveLength(1);
    expect(segments[0].availableMin).toBe(60);
    expect(segments[0].requiredSpeedKmh).toBeCloseTo(20, 5);
    expect(segments[0].feasible).toBe(true);

    const hard = makePlan({
      capabilitySpeedKmh: 15,
      stops: [makeStop("s0", 0, 8 * 60), makeStop("s1", 20_000, 9 * 60)],
    });
    expect(computeSegmentTargets(hard)[0].feasible).toBe(false);
  });
});

describe("即時狀態", () => {
  it("下一個未通過的休息點", () => {
    const plan = makePlan();
    expect(resolveNextStop(plan, 5_000)?.id).toBe("s1");
    expect(resolveNextStop(plan, 19_000)?.id).toBe("s1");
    expect(resolveNextStop(plan, 20_000)?.id).toBe("s2");
    expect(resolveNextStop(plan, 50_000)).toBeNull();
  });

  it("預測 ETA 與落後判定", () => {
    const plan = makePlan({ alertThresholdMin: 5 });
    // 08:50，距 s1（09:00 目標）剩 10 km，近期均速 20 km/h → 預測 09:20 → 落後 20 分
    const status = resolveEtaStatus(plan, {
      nowMin: 8 * 60 + 50,
      distanceM: 10_000,
      projectedSpeedKmh: 20,
    })!;
    expect(status.stop.id).toBe("s1");
    expect(status.predictedMin).toBe(9 * 60 + 20);
    expect(status.diffMin).toBe(20);
    expect(status.status).toBe("behind");
    expect(status.shouldAlert).toBe(true);
    // 追趕：剩 10 分鐘騎 10 km → 60 km/h
    expect(status.requiredSpeedKmh).toBeCloseTo(60, 5);
  });

  it("超前判定與無法預測", () => {
    const plan = makePlan({ alertThresholdMin: 5 });
    const ahead = resolveEtaStatus(plan, {
      nowMin: 8 * 60 + 30,
      distanceM: 10_000,
      projectedSpeedKmh: 40,
    })!;
    expect(ahead.status).toBe("ahead");
    const unknown = resolveEtaStatus(plan, {
      nowMin: 8 * 60 + 30,
      distanceM: 10_000,
      projectedSpeedKmh: 0,
    })!;
    expect(unknown.predictedMin).toBeNull();
    expect(unknown.diffMin).toBeNull();
    expect(unknown.shouldAlert).toBe(false);
  });
});

describe("滾動修正", () => {
  it("模式閘門：off 與 predictOnly 不提案", () => {
    const plan = makePlan({ correctionMode: "off" });
    const status = resolveEtaStatus(plan, {
      nowMin: 8 * 60 + 50,
      distanceM: 10_000,
      projectedSpeedKmh: 20,
    })!;
    expect(shouldProposeEtaCorrection(plan, status, 0, 1_000_000)).toBe(false);
    const predictOnly = makePlan({ correctionMode: "predictOnly" });
    expect(shouldProposeEtaCorrection(predictOnly, status, 0, 1_000_000)).toBe(false);
  });

  it("門檻與防抖：冷卻內不提案", () => {
    const plan = makePlan({ correctionMode: "suggest", correctionThresholdMin: 10 });
    const small = resolveEtaStatus(plan, {
      nowMin: 8 * 60 + 53,
      distanceM: 10_000,
      projectedSpeedKmh: 20,
    })!;
    // 預測 09:23 → 落後 23 分 ≥ 10 → 可提案
    expect(shouldProposeEtaCorrection(plan, small, 0, 1_000_000)).toBe(true);
    // 冷卻內（10 分鐘 = 600_000 ms）
    expect(
      shouldProposeEtaCorrection(plan, small, 1_000_000, 1_000_000 + 60_000),
    ).toBe(false);
  });

  it("鎖定的休息點不提案", () => {
    const plan = makePlan({
      correctionMode: "suggest",
      stops: [
        makeStop("s0", 0, 8 * 60),
        makeStop("s1", 20_000, 9 * 60, { locked: true }),
        makeStop("s2", 40_000, 10 * 60),
      ],
    });
    const status = resolveEtaStatus(plan, {
      nowMin: 8 * 60 + 50,
      distanceM: 10_000,
      projectedSpeedKmh: 20,
    })!;
    expect(shouldProposeEtaCorrection(plan, status, 0, 1_000_000)).toBe(false);
    expect(buildEtaCorrectionProposal(plan, status)).toBeNull();
  });

  it("建議值＝原目標＋偏差", () => {
    const plan = makePlan({ correctionMode: "suggest" });
    const status = resolveEtaStatus(plan, {
      nowMin: 8 * 60 + 50,
      distanceM: 10_000,
      projectedSpeedKmh: 20,
    })!;
    const proposal = buildEtaCorrectionProposal(plan, status)!;
    expect(proposal.suggestedTargetMin).toBe(9 * 60 + 20);
  });

  it("套用修正：next 只修此點；remaining 順延後續；鎖定點不動", () => {
    const plan = makePlan({ correctionMode: "auto" });
    const { plan: nextOnly } = applyEtaCorrection(plan, {
      stopId: "s1",
      deltaMin: 20,
      scope: "next",
      reason: "測試",
      nowMs: 1_000,
    });
    expect(nextOnly.stops[1].targetArrivalMin).toBe(9 * 60 + 20);
    expect(nextOnly.stops[2].targetArrivalMin).toBe(10 * 60);

    const { plan: remaining } = applyEtaCorrection(plan, {
      stopId: "s1",
      deltaMin: 20,
      scope: "remaining",
      reason: "測試",
      nowMs: 1_000,
    });
    expect(remaining.stops[1].targetArrivalMin).toBe(9 * 60 + 20);
    expect(remaining.stops[2].targetArrivalMin).toBe(10 * 60 + 20);
    expect(remaining.corrections).toHaveLength(1);
    expect(remaining.corrections[0].oldTargetMin).toBe(9 * 60);

    const lockedPlan = makePlan({
      stops: [
        makeStop("s0", 0, 8 * 60),
        makeStop("s1", 20_000, 9 * 60, { locked: true }),
        makeStop("s2", 40_000, 10 * 60),
      ],
    });
    const { plan: lockedFixed, record } = applyEtaCorrection(lockedPlan, {
      stopId: "s1",
      deltaMin: 20,
      scope: "remaining",
      reason: "測試",
      nowMs: 1_000,
    });
    expect(lockedFixed.stops[1].targetArrivalMin).toBe(9 * 60);
    expect(lockedFixed.stops[2].targetArrivalMin).toBe(10 * 60 + 20);
    expect(record?.stopId).toBe("s2");
  });

  it("復原最後一筆修正", () => {
    const plan = makePlan();
    const { plan: fixed } = applyEtaCorrection(plan, {
      stopId: "s1",
      deltaMin: 20,
      scope: "remaining",
      reason: "測試",
      nowMs: 1_000,
    });
    const restored = undoLastEtaCorrection(fixed, 2_000);
    expect(restored.stops[1].targetArrivalMin).toBe(9 * 60);
    expect(restored.stops[2].targetArrivalMin).toBe(10 * 60);
    expect(restored.corrections).toHaveLength(0);
    // 沒有修正時原樣返回
    expect(undoLastEtaCorrection(plan, 2_000)).toBe(plan);
  });
});
