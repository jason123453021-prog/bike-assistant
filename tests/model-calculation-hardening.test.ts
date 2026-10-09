/**
 * R38 模型計算層強化守衛。
 *
 * 覆蓋本輪修正的 BUG（B1–B8）與等價效能改寫（O1–O7）：
 * - B1 長功率序列不再因展開運算子拋 RangeError
 * - B2 FTP 20 分鐘視窗以移動時間推估取樣間距
 * - B3 calculatePeriodStats 缺 IF 樣本時不產生 NaN
 * - B4/B5 模型更新失敗不吃掉七天重試額度、不再靜默吞錯
 * - B6 自動汗率校正使用實際身高
 * - B7 MET 坡度加成符合 20–50% 設計區間
 * - B8 內建版本帶 -rN 修訂號時仍能正確比較新舊
 * - O1–O6 等價改寫與顯示修正
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  ASPHALT_CRR,
  DEFAULT_ROAD_BIKE_MASS_KG,
  G,
  ROAD_CDA,
  calcAirDensity,
  calculateCaloriesMET,
  calculatePower,
} from "../lib/power-calc";
import { calculateNormalizedPowerFromHistory, calculatePeriodStats } from "../lib/tss-calc";
import { recommendFtp } from "../lib/ftp-recommendation";
import { deriveAutomaticSweatCalibration } from "../lib/supply-calibration";
import { estimateRouteCompletionTime } from "../lib/route-time-estimator";
import { filterTrackPointBatch, trackPointDistanceM } from "../lib/track-point-quality";
import { formatSweatRate } from "../lib/hydration-calc";
import { isModelVersionNewer } from "../lib/model-update-contract";
import { normalizeRideRecord } from "../lib/ride-record-normalizer";
import { MODEL_GOVERNANCE, SPORT_MODEL_PROFILES, getActiveModelVersion } from "../lib/model-governance";
import { checkModelUpdateOnAppLaunch } from "../lib/model-update-service";
import type { RideRecord } from "../lib/ride-context";
import type { GpxRoute } from "../lib/gpx-parser";

const MODEL_UPDATE_LAST_CHECK_KEY = "@bike_assistant/model-update/last-check-at";

const storage = vi.hoisted(() => {
  const store = new Map<string, string>();
  return {
    store,
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      store.set(key, value);
    },
  };
});

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: storage.getItem, setItem: storage.setItem },
}));

vi.mock("expo-constants", () => ({
  default: {
    expoConfig: { extra: { modelUpdateManifestUrl: "https://models.example.test/manifest.json" } },
  },
}));

vi.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  digestStringAsync: async () => "a".repeat(64),
}));

// `lib/release-safe-log.ts` 以 React Native 全域 `__DEV__` 決定是否輸出診斷；
// vitest 的 node 環境沒有這個全域，必須先補上（設為 false 等同 release 行為）。
vi.stubGlobal("__DEV__", false);

function flatRoute(pointCount: number, spacingDeg = 0.001): GpxRoute {
  const points = Array.from({ length: pointCount }, (_, index) => ({
    lat: 25 + index * spacingDeg,
    lon: 121,
    ele: 10,
  }));
  return {
    name: "測試平路",
    points,
    totalDistance: (pointCount - 1) * 111.19,
    totalAscent: 0,
    totalDescent: 0,
    estimatedDuration: 3600,
    estimatedCalories: 0,
    elevationProfile: [],
    gradientDistribution: {},
    avgGradient: 0,
    maxGradient: 0,
  };
}

function haversineReference(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const radiusM = 6_371_000;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const haversine = Math.sin(dLat / 2) ** 2
    + Math.cos((a.latitude * Math.PI) / 180) * Math.cos((b.latitude * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return radiusM * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

describe("R38 模型計算層強化（BUG 修正）", () => {
  it("B1：長功率序列不再因展開運算子拋 RangeError", () => {
    const powerHistory = Array.from({ length: 200_000 }, (_, index) => (index % 500) + 100);
    // 先證明舊寫法確實會爆，否則本測試就失去意義。
    expect(() => Math.max(...powerHistory)).toThrow(RangeError);

    const record = normalizeRideRecord({
      id: "long-ride",
      date: Date.UTC(2026, 0, 1),
      name: "長騎乘",
      duration: 7_200,
      distance: 40_000,
      avgPower: 200,
      maxPower: 0,
      powerSource: "measured",
      powerHistory,
      route: [
        { latitude: 25, longitude: 121, altitude: 10, speed: 5, timestamp: 1_000 },
        { latitude: 25.01, longitude: 121, altitude: 12, speed: 5, timestamp: 4_000 },
      ],
      calculationProfile: { riderWeightKg: 70, bikeWeightKg: 9, ftpW: 250 },
    });

    expect(record).not.toBeNull();
    expect(record?.maxPower).toBe(599);
  });

  it("B2：含暫停的騎乘以移動時間推估 20 分鐘視窗", () => {
    // 600 樣本 100 W → 600 樣本 400 W → 600 樣本 100 W。
    const powerHistory = Array.from({ length: 1_800 }, (_, index) =>
      index >= 600 && index < 1_200 ? 400 : 100,
    );
    const ride: RideRecord = {
      id: "paused-ride",
      date: Date.UTC(2026, 7, 13),
      name: "含暫停",
      duration: 3_600,
      movingTime: 1_800,
      totalPausedSec: 1_800,
      distance: 20_000,
      avgSpeed: 40,
      maxSpeed: 45,
      totalAscent: 0,
      calories: 400,
      avgPower: 150,
      maxPower: 400,
      powerZones: [0, 0, 0, 0, 0],
      powerHistory,
      route: [],
      totalSweatMl: 400,
      refillCount: 1,
    };

    const now = Date.UTC(2026, 7, 14);
    const result = recommendFtp([ride, { ...ride, id: "paused-ride-2", date: now - 2_000 }], 285, now);
    // 移動時間 1,800 s／1,800 樣本 → 1 s/樣本 → 20 分鐘視窗 = 1,200 樣本；
    // 最佳視窗 = 600 個 100 W + 600 個 400 W → 250 W → 250 × 0.95 = 237.5 → 238。
    // 若誤用含暫停的 3,600 s，視窗會縮成 600 樣本而取到 400 W（高估）。
    expect(result?.rawEstimateW).toBe(238);
  });

  it("B3：calculatePeriodStats 在缺少 IF 樣本時不產生 NaN", () => {
    const stats = calculatePeriodStats([120, 80], [], [3_600, 1_800]);
    expect(stats.totalTSS).toBe(200);
    expect(stats.averageIntensity).toBe(0);
    expect(Number.isNaN(stats.averageIntensity)).toBe(false);
    expect(Object.values(stats.intensityDistribution).every((value) => Number.isFinite(value))).toBe(true);
    expect(stats.intensityDistribution).toEqual({
      recovery: 0,
      endurance: 0,
      tempo: 0,
      threshold: 0,
      anaerobic: 0,
    });
  });

  it("B8：內建版本帶 -rN 修訂號時仍能正確比較新舊", () => {
    expect(isModelVersionNewer("2026.08.25", "2026.08.24-r3")).toBe(true);
    expect(isModelVersionNewer("2026.08.24-r4", "2026.08.24-r3")).toBe(true);
    expect(isModelVersionNewer("2026.08.24-r3", "2026.08.24-r3")).toBe(false);
    expect(isModelVersionNewer("2026.08.24", "2026.08.24-r3")).toBe(false);
    expect(isModelVersionNewer("2026.08.17", "2026.08.16")).toBe(true);
    expect(isModelVersionNewer("2026.08.16", "2026.08.16")).toBe(false);
    expect(isModelVersionNewer("2026.08.15", "2026.08.16")).toBe(false);
    expect(isModelVersionNewer("not-a-version", "2026.08.16")).toBe(false);
  });
});

describe("R38 模型計算層強化（等價改寫與顯示）", () => {
  it("B6：自動汗率校正使用實際身高，未提供時沿用 175 cm", () => {
    const automaticRide = (id: string, date: number) => ({
      id,
      date,
      duration: 75 * 60,
      movingTime: 72 * 60,
      totalSweatMl: 1_300,
      avgPower: 220,
      avgSpeed: 26,
      totalAscent: 420,
      averageGrade: 4.5,
      calculationProfile: {
        riderWeightKg: 70,
        ftpW: 240,
        environment: { averageTemperatureC: 29, averageHumidityPct: 72, averageHeadwindMs: 2 },
      },
      supplyConfirmations: [{ type: "water" as const, source: "smart" as const, recommendedWaterMl: 200 }],
    });
    const rides = [automaticRide("r3", 3), automaticRide("r2", 2), automaticRide("r1", 1)];

    const withDefault = deriveAutomaticSweatCalibration({ rides, currentMultiplier: 1, completedCalibrations: 0 });
    const with175 = deriveAutomaticSweatCalibration({ rides, currentMultiplier: 1, completedCalibrations: 0, riderHeightCm: 175 });
    const tall = deriveAutomaticSweatCalibration({ rides, currentMultiplier: 1, completedCalibrations: 0, riderHeightCm: 220 });
    const short = deriveAutomaticSweatCalibration({ rides, currentMultiplier: 1, completedCalibrations: 0, riderHeightCm: 120 });

    expect(withDefault.nextMultiplier).toBe(with175.nextMultiplier);
    expect(tall.nextMultiplier).not.toBe(short.nextMultiplier);
  });

  it("B7：MET 坡度加成符合 20–50% 的設計區間", () => {
    const flat = calculateCaloriesMET(20, 70, 3_600, 0);
    expect(calculateCaloriesMET(20, 70, 3_600, 2)).toBe(flat);
    expect(calculateCaloriesMET(20, 70, 3_600, 10) / flat).toBeCloseTo(1.3, 6);
    expect(calculateCaloriesMET(20, 70, 3_600, 20) / flat).toBeCloseTo(1.5, 6);
  });

  it("O1：功率公式改寫後與三角函式版本等價", () => {
    const maxGradePct = 28;
    const maxPowerW = 900;
    const maxPositiveAcceleration = 0.25;
    const drivetrainLoss = 0.97;
    const rotatingMassFactor = 1.05;
    const referencePower = (input: {
      speedMs: number;
      prevSpeedMs?: number;
      intervalSec?: number;
      gradePct: number;
      windSpeedMs: number;
      riderMassKg: number;
      bikeMassKg?: number;
      airDensityKgM3?: number;
    }): number => {
      const {
        speedMs,
        prevSpeedMs,
        intervalSec = 3,
        gradePct,
        windSpeedMs,
        riderMassKg,
        bikeMassKg = DEFAULT_ROAD_BIKE_MASS_KG,
        airDensityKgM3 = 1.225,
      } = input;
      if (speedMs <= 0.3 || speedMs > 25) return 0;
      const totalMass = riderMassKg + bikeMassKg;
      const clampedGrade = Math.max(-maxGradePct, Math.min(maxGradePct, gradePct));
      const slopeAngle = Math.atan(clampedGrade / 100);
      const vAir = speedMs + windSpeedMs;
      const pAero = Math.max(0, 0.5 * airDensityKgM3 * ROAD_CDA * vAir * Math.abs(vAir) * speedMs);
      const pRoll = ASPHALT_CRR * totalMass * G * Math.cos(slopeAngle) * speedMs;
      const pGrav = totalMass * G * Math.sin(slopeAngle) * speedMs;
      let pAcc = 0;
      if (prevSpeedMs !== undefined && intervalSec > 0) {
        const accel = Math.min(maxPositiveAcceleration, Math.max(-1, (speedMs - prevSpeedMs) / intervalSec));
        pAcc = totalMass * rotatingMassFactor * accel * speedMs;
      }
      return Math.max(0, Math.min(maxPowerW, Math.round((pAero + pRoll + pGrav + pAcc) / drivetrainLoss)));
    };

    for (const gradePct of [-28, -20, -10, -5, -2, 0, 2, 5, 10, 15, 20, 28]) {
      for (const speedMs of [1, 3, 5, 8, 12, 16, 20, 24]) {
        const input = {
          speedMs,
          prevSpeedMs: speedMs - 0.5,
          intervalSec: 3,
          gradePct,
          windSpeedMs: 1.5,
          riderMassKg: 70,
          bikeMassKg: 9,
          airDensityKgM3: 1.2,
        };
        expect(calculatePower(input)).toBe(referencePower(input));
      }
    }
  });

  it("O2：路線時間估算的二分搜尋仍收斂到目標功率", () => {
    const estimate = estimateRouteCompletionTime({
      route: flatRoute(20),
      ftpW: 200,
      riderWeightKg: 70,
      bikeWeightKg: 9,
    });
    const required = calculatePower({
      speedMs: estimate.movingAverageKmh / 3.6,
      gradePct: 0,
      windSpeedMs: 0,
      riderMassKg: 70,
      bikeMassKg: 9,
      airDensityKgM3: calcAirDensity(20, 60),
    });
    expect(Math.abs(required - estimate.targetPowerW)).toBeLessThanOrEqual(
      Math.max(2, estimate.targetPowerW * 0.03),
    );
  });

  it("O3：平均逆風以實際計入距離為分母", () => {
    const route = { ...flatRoute(20), totalDistance: 0 };
    const estimate = estimateRouteCompletionTime({
      route,
      ftpW: 200,
      riderWeightKg: 70,
      windSpeedKmh: 20,
      windDirection: 0,
    });
    expect(estimate.averageHeadwindMs).toBeGreaterThan(0);
  });

  it("O4：NP 計算結果與舊版（filter + reduce）一致", () => {
    const history = [100, 200, 300, 0, 150, 250, 180, 220, 90, 310, Number.NaN, -5];
    const movingTime = 300;
    const samples = history.filter((power) => Number.isFinite(power) && power >= 0);
    const average = samples.reduce((sum, power) => sum + power, 0) / samples.length;
    const secondsPerSample = movingTime / samples.length;
    const windowSize = Math.max(1, Math.round(30 / Math.max(secondsPerSample, 0.1)));
    let windowSum = 0;
    let fourthPowerSum = 0;
    let rollingCount = 0;
    for (let index = 0; index < samples.length; index += 1) {
      windowSum += samples[index];
      if (index >= windowSize) windowSum -= samples[index - windowSize];
      if (index >= windowSize - 1) {
        fourthPowerSum += (windowSum / windowSize) ** 4;
        rollingCount += 1;
      }
    }
    const reference = rollingCount > 0
      ? Math.round((fourthPowerSum / rollingCount) ** 0.25)
      : Math.round(average);
    expect(calculateNormalizedPowerFromHistory(history, movingTime)).toBe(reference);
  });

  it("O5：短距離近似誤差 < 0.1%，長距離回退精確 Haversine", () => {
    const origin = { latitude: 25.0478, longitude: 121.5319 };
    for (const meters of [1, 5, 20, 100, 500, 900]) {
      const target = { latitude: origin.latitude + meters / 111_194.9, longitude: origin.longitude };
      const approximate = trackPointDistanceM(origin, target);
      const exact = haversineReference(origin, target);
      expect(Math.abs(approximate - exact) / exact).toBeLessThan(0.001);
    }
    const far = { latitude: 25.1478, longitude: 121.5319 };
    expect(trackPointDistanceM(origin, far)).toBe(haversineReference(origin, far));
  });

  it("O5b：已排序的背景批次不會被重新排序，且原陣列不被改動", () => {
    const sorted = [
      { latitude: 25.0478, longitude: 121.5319, timestamp: 1_000, accuracy: 8 },
      { latitude: 25.048, longitude: 121.5319, timestamp: 4_000, accuracy: 8 },
      { latitude: 25.0482, longitude: 121.5319, timestamp: 7_000, accuracy: 8 },
    ];
    expect(filterTrackPointBatch(sorted, null).map((point) => point.timestamp)).toEqual([1_000, 4_000, 7_000]);
    expect(sorted.map((point) => point.timestamp)).toEqual([1_000, 4_000, 7_000]);

    const unsorted = [sorted[2], sorted[0], sorted[1]];
    expect(filterTrackPointBatch(unsorted, null).map((point) => point.timestamp)).toEqual([1_000, 4_000, 7_000]);
    expect(unsorted.map((point) => point.timestamp)).toEqual([7_000, 1_000, 4_000]);
  });

  it("O6：formatSweatRate 不再有重複分支", () => {
    expect(formatSweatRate(Number.NaN)).toBe("低");
    expect(formatSweatRate(80)).toBe("低");
    expect(formatSweatRate(320.4)).toBe("320 ml/h");
    expect(formatSweatRate(1_200)).toBe("1.2 L/h");
  });
});

describe("R38 模型更新服務（B4／B5）", () => {
  beforeEach(() => {
    storage.store.clear();
  });

  it("B4：離線失敗不寫入檢查時間，下一次啟動仍會重試", async () => {
    // 必須用「距 epoch 超過七天」的時間戳，否則 lastCheckAt 缺值（0）本身就會觸發節流。
    const now = Date.parse("2026-08-25T01:00:00.000Z");
    const failingFetch = vi.fn(async () => {
      throw new Error("offline");
    });
    globalThis.fetch = failingFetch as unknown as typeof fetch;
    expect(await checkModelUpdateOnAppLaunch(now)).toBe("offline-fallback");
    expect(storage.store.has(MODEL_UPDATE_LAST_CHECK_KEY)).toBe(false);

    const reachableFetch = vi.fn(async () => ({ ok: false, json: async () => ({}) }));
    globalThis.fetch = reachableFetch as unknown as typeof fetch;
    expect(await checkModelUpdateOnAppLaunch(now)).toBe("offline-fallback");
    expect(reachableFetch).toHaveBeenCalledTimes(1);
  });

  it("B4：成功取得回應後才寫入檢查時間，並在七天內節流", async () => {
    const manifest = {
      schemaVersion: 1,
      issuedAt: "2026-08-25T00:00:00.000Z",
      model: {
        version: "2026.09.01",
        sourceIds: MODEL_GOVERNANCE.sources.map((source) => source.id),
        profiles: SPORT_MODEL_PROFILES,
      },
      payloadSha256: "a".repeat(64),
    };
    const now = Date.parse("2026-08-25T01:00:00.000Z");
    globalThis.fetch = vi.fn(async () => ({ ok: true, json: async () => manifest })) as unknown as typeof fetch;

    expect(await checkModelUpdateOnAppLaunch(now)).toBe("updated");
    expect(storage.store.get(MODEL_UPDATE_LAST_CHECK_KEY)).toBe(String(now));
    expect(getActiveModelVersion()).toBe("2026.09.01");

    const throttledFetch = vi.fn();
    globalThis.fetch = throttledFetch as unknown as typeof fetch;
    expect(await checkModelUpdateOnAppLaunch(now + 1_000)).toBe("throttled");
    expect(throttledFetch).not.toHaveBeenCalled();
  });
});
