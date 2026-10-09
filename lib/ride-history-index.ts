/**
 * 騎乘歷史逐日索引（R48）
 *
 * 純函式、零 I/O：把 `RideRecord[]` 聚合成逐日統計，供訓練負荷（CTL／ATL／TSB）
 * 與年度統計共用。日期一律以**本機時區的當日 00:00** 為鍵，與
 * `lib/local-activity-insights.ts` 的連續騎乘天數算法一致。
 *
 * 依 `.clinerules` §3.1：顯式型別、不使用 `any`。
 */

import type { RideRecord } from "./ride-context";
import type { SportType } from "./sport-metrics";
import { resolveRecordMovingTimeSec } from "./activity-stats";
import type { TrainingLoadInput } from "./training-load";

export const MS_PER_DAY = 24 * 60 * 60 * 1_000;

export interface DailyRideAggregate {
  /** 當日 00:00 的本機時間戳（ms）。 */
  dayStartMs: number;
  /** 當日總 TSS。 */
  tss: number;
  /** 當日總距離（m）。 */
  distanceM: number;
  /** 當日總移動時間（秒）。 */
  movingTimeSec: number;
  /** 當日總爬升（m）。 */
  elevationGainM: number;
  /** 當日活動筆數。 */
  rideCount: number;
}

/** 取本機時區當日 00:00 的時間戳；無法解析時回 `NaN`。 */
export function startOfLocalDayMs(value: number | Date): number {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return Number.NaN;
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export interface BuildDailyRideAggregatesOptions {
  /** 只統計指定運動類型；未指定時統計全部。 */
  sportType?: SportType;
}

/**
 * 把紀錄聚合成逐日統計（依日期升冪）。
 *
 * 非有限日期、非有限數值的紀錄會被安全略過，不讓單筆壞資料污染整條序列。
 */
export function buildDailyRideAggregates(
  records: readonly RideRecord[],
  options: BuildDailyRideAggregatesOptions = {},
): DailyRideAggregate[] {
  const byDay = new Map<number, DailyRideAggregate>();
  for (const record of records) {
    if (
      options.sportType &&
      (record.sportType ?? "cycling") !== options.sportType
    ) {
      continue;
    }
    const dayStartMs = startOfLocalDayMs(record.date);
    if (!Number.isFinite(dayStartMs)) continue;
    const current = byDay.get(dayStartMs) ?? {
      dayStartMs,
      tss: 0,
      distanceM: 0,
      movingTimeSec: 0,
      elevationGainM: 0,
      rideCount: 0,
    };
    current.tss += Math.max(0, finiteOr(record.tss, 0));
    current.distanceM += Math.max(0, finiteOr(record.distance, 0));
    current.movingTimeSec += resolveRecordMovingTimeSec(record);
    current.elevationGainM += Math.max(0, finiteOr(record.totalAscent, 0));
    current.rideCount += 1;
    byDay.set(dayStartMs, current);
  }
  return [...byDay.values()].sort((a, b) => a.dayStartMs - b.dayStartMs);
}

/** 轉成 `lib/training-load.ts` 的輸入格式。 */
export function toTrainingLoadInput(
  aggregates: readonly DailyRideAggregate[],
): TrainingLoadInput[] {
  return aggregates.map((aggregate) => ({
    dayStartMs: aggregate.dayStartMs,
    tss: aggregate.tss,
  }));
}

/** 逐日序列是否含有可用的 TSS（用於判斷是否顯示訓練負荷圖表）。 */
export function hasTrainingLoadData(
  aggregates: readonly DailyRideAggregate[],
): boolean {
  return aggregates.some((aggregate) => aggregate.tss > 0);
}

/** 取指定期間（含頭不含尾）的逐日統計；用於年度／月度統計卡。 */
export function sliceDailyAggregatesByRange(
  aggregates: readonly DailyRideAggregate[],
  startMs: number,
  endMs: number,
): DailyRideAggregate[] {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return [];
  }
  return aggregates.filter(
    (aggregate) => aggregate.dayStartMs >= startMs && aggregate.dayStartMs < endMs,
  );
}

export interface DailyAggregateTotals {
  distanceM: number;
  movingTimeSec: number;
  elevationGainM: number;
  tss: number;
  rideCount: number;
}

/** 加總逐日統計；空陣列回全零。 */
export function sumDailyAggregates(
  aggregates: readonly DailyRideAggregate[],
): DailyAggregateTotals {
  const totals: DailyAggregateTotals = {
    distanceM: 0,
    movingTimeSec: 0,
    elevationGainM: 0,
    tss: 0,
    rideCount: 0,
  };
  for (const aggregate of aggregates) {
    totals.distanceM += aggregate.distanceM;
    totals.movingTimeSec += aggregate.movingTimeSec;
    totals.elevationGainM += aggregate.elevationGainM;
    totals.tss += aggregate.tss;
    totals.rideCount += aggregate.rideCount;
  }
  return totals;
}
