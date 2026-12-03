import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import {





  createLiveGradeState,
  LIVE_GRADE_MAX_PCT,
  LIVE_GRADE_MIN_DISTANCE_M,
  LIVE_GRADE_OUTLIER_MAD_FACTOR,
  LIVE_GRADE_OUTLIER_MIN_M,
  LIVE_GRADE_OUTLIER_MIN_SAMPLES,
  LIVE_GRADE_STALE_MS,
  LIVE_GRADE_WINDOW_M,
  pushLiveGradeSample,
  resetLiveGradeWindow,
  type LiveGradeState,
} from "../lib/live-grade";

const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8");





const projectRoot = resolve(__dirname, "..");
const mapSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/map.tsx"),
  "utf8",
);
const backgroundSource = readFileSync(
  resolve(projectRoot, "lib/background-location.ts"),
  "utf8",
);

interface FeedOptions {
  count: number;
  /** 每個樣本的水平距離（m）。 */
  stepM: number;
  /** 依（累計距離, 索引）給出海拔；可用索引注入雜訊。 */
  altitudeOf: (distanceM: number, index: number) => number;
  startTimestampMs?: number;
  stepMs?: number;
}

/** 以固定節距推入一連串樣本，回傳每次的輸出坡度（null＝本筆不輸出）。 */
function feed(
  state: LiveGradeState,
  options: FeedOptions,
): (number | null)[] {
  const start = options.startTimestampMs ?? 0;
  const stepMs = options.stepMs ?? 1_000;
  const readings: (number | null)[] = [];
  for (let index = 0; index < options.count; index += 1) {
    const distanceM = options.stepM * (index + 1);
    const reading = pushLiveGradeSample(state, {
      distanceM: options.stepM,
      altitudeM: options.altitudeOf(distanceM, index),
      timestampMs: start + stepMs * index,
    });
    readings.push(reading ? reading.gradePct : null);
  }
  return readings;
}

function emitted(readings: (number | null)[]): number[] {
  return readings.filter((value): value is number => value !== null);
}

describe("即時坡度估計（距離窗＋海拔平滑）", () => {
  it("即時坡度估計（距離窗＋海拔平滑）", () => {
    expect(LIVE_GRADE_WINDOW_M).toBeGreaterThan(LIVE_GRADE_MIN_DISTANCE_M);
    expect(LIVE_GRADE_MIN_DISTANCE_M).toBeGreaterThanOrEqual(20);
    expect(LIVE_GRADE_MAX_PCT).toBeGreaterThanOrEqual(25);
    expect(LIVE_GRADE_STALE_MS).toBeGreaterThan(0);
    // MAD 離群剔除：樣本數門檻高於「至少 2 筆才能迴歸」，倍數為穩健統計常用值。
    expect(LIVE_GRADE_OUTLIER_MIN_SAMPLES).toBeGreaterThanOrEqual(5);
    expect(LIVE_GRADE_OUTLIER_MAD_FACTOR).toBeGreaterThan(0);
    expect(LIVE_GRADE_OUTLIER_MIN_M).toBeGreaterThan(0);
  });





  it("單一 GPS 海拔跳點不再把真實坡度拉爆（MAD 剔除）", () => {
    const state = createLiveGradeState();
    // 穩定 8% 上坡（每 10 m 一點），但在窗內插入一個 +10 m 的垂直跳點。
    // 50 m 窗內的真實高度差只有 4 m——不剔除時這一筆就足以把坡度變成 20% 以上。
    const values = emitted(
      feed(state, {
        count: 12,
        stepM: 10,
        altitudeOf: (distanceM, index) =>
          index === 5
            ? 100 + distanceM * 0.08 + 10
            : 100 + distanceM * 0.08,
      }),
    );
    expect(values.length).toBeGreaterThan(0);
    for (const value of values) {
      // 輸出必須仍落在真實坡度附近，不得因跳點暴衝到 15% 以上。
      expect(value).toBeGreaterThan(6);
      expect(value).toBeLessThan(15);
    }
  });



  it("樣本數不足 MAD 門檻時不剔除，仍以普通最小平方輸出", () => {
    const state = createLiveGradeState();
    // 只有 4 個樣本（< LIVE_GRADE_OUTLIER_MIN_SAMPLES）→ 不剔除，行為與舊版一致。
    const values = emitted(
      feed(state, {
        count: 4,
        stepM: 10,
        altitudeOf: (distanceM) => 100 + distanceM * 0.08,
      }),
    );
    expect(values.length).toBeGreaterThan(0);
    for (const value of values) {
      expect(value).toBeGreaterThan(7);
      expect(value).toBeLessThan(9);
    }
  });



  it("視窗距離不足時不輸出（取代舊的 6 m 基線直接相減）", () => {
    const state = createLiveGradeState();
    const readings = feed(state, {
      count: 4,
      stepM: 5,
      altitudeOf: (distanceM) => 100 + distanceM * 0.08,
    });
    // 5 m × 4 = 20 m < 25 m 最小輸出距離 → 全程沒有輸出。
    expect(readings.every((value) => value === null)).toBe(true);
  });



  it("平地雜訊不再被放大成坡度：輸出遠小於舊的 6 m 基線算法", () => {
    const state = createLiveGradeState();
    // ±1.5 m 的劇烈高度抖動（GPS 垂直誤差量級），真實地形是平的。
    const noise = [1.5, -1.5, 1, -1, 1.5, -1.5, 1, -1, 1.5, -1.5, 1, -1];
    const values = emitted(
      feed(state, {
        count: noise.length,
        stepM: 10,
        altitudeOf: (_distanceM, index) => 100 + noise[index % noise.length],
      }),
    );
    expect(values.length).toBeGreaterThan(0);

    // 舊實作在 6 m 基線上：1.5 m 抖動＝25% 的「坡度」。
    // 新實作以 25–40 m 距離窗推導，輸出必須顯著小於此。
    for (const value of values) {
      expect(Math.abs(value)).toBeLessThan(10);
    }
  });



  it("穩定 8% 上坡輸出接近 8%", () => {
    const state = createLiveGradeState();
    const values = emitted(
      feed(state, {
        count: 20,
        stepM: 10,
        altitudeOf: (distanceM) => 100 + distanceM * 0.08,
      }),
    );
    expect(values.length).toBeGreaterThan(0);
    for (const value of values) {
      expect(value).toBeGreaterThan(7);
      expect(value).toBeLessThan(9);
    }
  });



  it("真實陡坡（20%）不會被 ±20% 離群硬拒丟棄", () => {
    const state = createLiveGradeState();
    const values = emitted(
      feed(state, {
        count: 20,
        stepM: 10,
        altitudeOf: (distanceM) => 100 + distanceM * 0.2,
      }),
    );
    expect(values.length).toBeGreaterThan(0);
    for (const value of values) {
      expect(value).toBeGreaterThan(18);
      expect(value).toBeLessThanOrEqual(LIVE_GRADE_MAX_PCT);
    }
  });



  it("下坡為負值，並夾制在 ±30% 內", () => {
    const gentle = createLiveGradeState();
    const gentleValues = emitted(
      feed(gentle, {
        count: 20,
        stepM: 10,
        altitudeOf: (distanceM) => 100 - distanceM * 0.1,
      }),
    );
    expect(gentleValues.length).toBeGreaterThan(0);
    for (const value of gentleValues) {
      expect(value).toBeLessThan(-8);
      expect(value).toBeGreaterThan(-11);
    }

    const extreme = createLiveGradeState();
    const extremeValues = emitted(
      feed(extreme, {
        count: 12,
        stepM: 10,
        altitudeOf: (distanceM) => 100 - distanceM * 2,
      }),
    );
    for (const value of extremeValues) {
      expect(value).toBeGreaterThanOrEqual(-LIVE_GRADE_MAX_PCT);
    }
  });



  it("長時間沒有新樣本後重設視窗，停等飄移不污染恢復後的第一筆坡度", () => {
    const state = createLiveGradeState();
    feed(state, {
      count: 10,
      stepM: 10,
      altitudeOf: (distanceM) => 100 + distanceM * 0.08,
      startTimestampMs: 0,
      stepMs: 1_000,
    });

    const base = 100 + 100 * 0.08;

    // 停等 90 秒（紅綠燈）後，GPS 漂移把高度抬高 6 m。
    const drifted = pushLiveGradeSample(state, {
      distanceM: 10,
      altitudeM: base + 6,
      timestampMs: 90_000,
    });

    // 視窗已重設：第一筆只是新的基準，不輸出（也不會把 6 m 漂移算成坡度）。
    expect(drifted).toBeNull();



    // 恢復後沿著原本 8% 的坡前進，累積到最小視窗距離後才輸出，且必須接近 8%
    //（不可把停等期間的 6 m 飄移算進坡度）。
    const resumed = feed(
      state,
      {
        count: 4,
        stepM: 10,
        altitudeOf: (_distanceM, index) => base + 6 + (index + 1) * 0.8,
        startTimestampMs: 90_000,
        stepMs: 1_000,
      },
    );
    const values = emitted(resumed);
    expect(values.length).toBeGreaterThan(0);
    for (const value of values) {
      expect(value).toBeGreaterThan(7);
      expect(value).toBeLessThan(9);
    }
  });


  it("稀疏取樣（單筆超過視窗）仍以淨高度差÷距離輸出，不會沒有坡度", () => {
    const state = createLiveGradeState();
    const first = pushLiveGradeSample(state, {
      distanceM: 10,
      altitudeM: 100,
      timestampMs: 0,
    });
    expect(first).toBeNull();
    const sparse = pushLiveGradeSample(state, {
      distanceM: 125,
      altitudeM: 110,
      timestampMs: 15_000,
    });
    expect(sparse).not.toBeNull();
    expect(sparse!.gradePct).toBeGreaterThan(7);
    expect(sparse!.gradePct).toBeLessThan(9);
    expect(sparse!.windowDistanceM).toBe(125);
  });



  it("海拔缺值不更新高度基準，但距離仍計入水平進展", () => {
    const state = createLiveGradeState();
    pushLiveGradeSample(state, {
      distanceM: 10,
      altitudeM: 100 + 0.08 * 10,
      timestampMs: 0,
    });
    const missing = pushLiveGradeSample(state, {
      distanceM: 10,
      altitudeM: null,
      timestampMs: 1_000,
    });
    expect(missing).toBeNull();
    // 缺值那段只有水平進展；恢復後沿同一條 8% 的坡前進，視窗距離以累計距離計算。
    const resumed: (number | null)[] = [];
    for (let index = 1; index <= 4; index += 1) {
      const reading = pushLiveGradeSample(state, {
        distanceM: 10,
        altitudeM: 100 + 0.08 * (20 + index * 10),
        timestampMs: 1_000 + index * 1_000,
      });
      resumed.push(reading ? reading.gradePct : null);
    }
    const values = emitted(resumed);
    expect(values.length).toBeGreaterThan(0);
    for (const value of values) {
      expect(value).toBeGreaterThan(7);
      expect(value).toBeLessThan(9);
    }
  });


  it("resetLiveGradeWindow 清空視窗與平滑緩衝，但保留累計距離單調性", () => {
    const state = createLiveGradeState();
    feed(state, {
      count: 6,
      stepM: 10,
      altitudeOf: (distanceM) => 100 + distanceM * 0.08,
    });
    const before = state.cumulativeDistanceM;
    resetLiveGradeWindow(state);
    expect(state.samples).toHaveLength(0);
    expect(state.lastTimestampMs).toBeNull();
    expect(state.cumulativeDistanceM).toBe(before);
  });


  it("map.tsx 即時坡度改走距離窗估計器，舊的 6 m 基線與 ±20% 硬拒已移除", () => {
    expect(gpsHandlerSource).toContain("pushLiveGradeSample(refs.gradeWindowRef.current");
    expect(gpsHandlerSource).toContain(
      "startTransition(() => setCurrentGrade(nextGrade));",
    );
    expect(gpsHandlerSource).not.toContain("Math.abs(rawGrade) <= 20");
    // 舊的 6 m 基線（以 prevAltRef.current 直接相減）不得在任何一層殘留。
    expect(gpsHandlerSource).not.toContain("if (d >= 6)");
    expect(mapSource).not.toContain("prevAltRef.current -");
    expect(gpsHandlerSource).not.toContain("prevAltRef.current -");
  });



  it("背景任務坡度與前景共用同一估計器，不再使用未平滑的單樣本 calcGrade", () => {
    expect(backgroundSource).toContain(
      "pushLiveGradeSample(backgroundGradeState",
    );
    expect(backgroundSource).toContain(
      "backgroundGradeState = createLiveGradeState();",
    );
    expect(backgroundSource).not.toContain("calcGrade(");
  });
});
