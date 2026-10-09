/**
 * RideLiveReadings
 *
 * 高頻即時讀數葉節點元件，獨立訂閱 ride-context 的高頻切片，
 * 避免 8,403 行的 map.tsx 主頁面每 GPS 取樣（約 3 秒）整體重繪。
 *
 * 只接收高頻變更的欄位：speed、power、distance、elapsed、calories、
 * sweat、altitude、ascent/descent、sportType、intensityLabel 等。
 */
import React, { memo, useContext, useMemo } from "react";
import {
  RideLiveReadingsContext,
  type LocationPoint,
} from "@/lib/ride-context";
import type { SportType } from "@/lib/sport-metrics";

export interface RideLiveReadingsData {
  // 即時速度與功率
  speed: number; // km/h
  power: number; // watts
  avgPower: number;
  maxPower: number;

  // 距離與時間
  distance: number; // meters
  elapsed: number; // seconds

  // 海拔與爬升
  altitude: number; // meters
  totalAscent: number;
  totalDescent: number;

  // 卡路里與水分
  calories: number; // 本輪累計
  totalCalories: number; // 全程累計
  sweatSinceLastRefill: number; // ml
  totalSweatMl: number;
  currentSweatRatePerHour: number; // ml/h

  // 運動狀態
  sportType: SportType;
  intensityLabel: string;
  status: "idle" | "active" | "paused" | "finished";

  // 軌跡（用於 VAM、Pace 等衍生計算）
  //
  // R53：改為直接沿用 `RideLiveReadingsContext` 的 `LocationPoint[]`。
  // 原本每次更新都逐點複製成新物件（3 小時騎乘約 3,600 點 → 每次取樣配置 3,600 個物件），
  // 是純粹的浪費；消費者只讀 `altitude`／`timestamp`／`speed`，結構完全相容。
  route: LocationPoint[];
}

interface RideLiveReadingsProps {
  /** 子元件渲染函數，接收高頻讀數物件 */
  children: (data: RideLiveReadingsData) => React.ReactNode;
}

/**
 * 內部消費者：從 RideLiveReadingsContext 取得高頻切片並渲染 children。
 * 以 useMemo 穩定回傳物件參考，避免父層不必要的重繪。
 */
function RideLiveReadingsConsumer({ children }: RideLiveReadingsProps) {
  const ctx = useContext(RideLiveReadingsContext);
  if (!ctx) {
    throw new Error("RideLiveReadings must be used within RideProvider");
  }

  const data = useMemo<RideLiveReadingsData>(
    () => ({
      speed: ctx.currentSpeed,
      power: ctx.currentPower,
      avgPower: ctx.avgPower,
      maxPower: ctx.maxPower,
      distance: ctx.distance,
      elapsed: ctx.elapsed,
      altitude: ctx.currentAltitude,
      totalAscent: ctx.totalAscent,
      totalDescent: ctx.totalDescent,
      calories: ctx.calories,
      totalCalories: ctx.totalCalories,
      sweatSinceLastRefill: ctx.sweatSinceLastRefill,
      totalSweatMl: ctx.totalSweatMl,
      currentSweatRatePerHour: ctx.currentSweatRatePerHour,
      sportType: ctx.sportType,
      intensityLabel: ctx.intensityLabel,
      status: ctx.status,
      route: ctx.route,
    }),
    [
      ctx.currentSpeed,
      ctx.currentPower,
      ctx.avgPower,
      ctx.maxPower,
      ctx.distance,
      ctx.elapsed,
      ctx.currentAltitude,
      ctx.totalAscent,
      ctx.totalDescent,
      ctx.calories,
      ctx.totalCalories,
      ctx.sweatSinceLastRefill,
      ctx.totalSweatMl,
      ctx.currentSweatRatePerHour,
      ctx.sportType,
      ctx.intensityLabel,
      ctx.status,
      ctx.route,
    ],
  );

  return <>{children(data)}</>;
}

/**
 * 外部導出：React.memo 包裝，父層重繪時不會傳遞新 props，
 * 只有 RideLiveReadingsContext 值真正變更時才會重新渲染。
 */
export const RideLiveReadings = memo(RideLiveReadingsConsumer);
RideLiveReadings.displayName = "RideLiveReadings";

/**
 * Hook 版本：在任意元件內直接取得高頻讀數物件。
 * 回傳值以 useMemo 穩定參考，僅在高頻欄位實際變更時更新。
 */
export function useRideLiveReadings(): RideLiveReadingsData {
  const ctx = useContext(RideLiveReadingsContext);
  if (!ctx) {
    throw new Error("useRideLiveReadings must be used within RideProvider");
  }
  return useMemo<RideLiveReadingsData>(
    () => ({
      speed: ctx.currentSpeed,
      power: ctx.currentPower,
      avgPower: ctx.avgPower,
      maxPower: ctx.maxPower,
      distance: ctx.distance,
      elapsed: ctx.elapsed,
      altitude: ctx.currentAltitude,
      totalAscent: ctx.totalAscent,
      totalDescent: ctx.totalDescent,
      calories: ctx.calories,
      totalCalories: ctx.totalCalories,
      sweatSinceLastRefill: ctx.sweatSinceLastRefill,
      totalSweatMl: ctx.totalSweatMl,
      currentSweatRatePerHour: ctx.currentSweatRatePerHour,
      sportType: ctx.sportType,
      intensityLabel: ctx.intensityLabel,
      status: ctx.status,
      route: ctx.route,
    }),
    [
      ctx.currentSpeed,
      ctx.currentPower,
      ctx.avgPower,
      ctx.maxPower,
      ctx.distance,
      ctx.elapsed,
      ctx.currentAltitude,
      ctx.totalAscent,
      ctx.totalDescent,
      ctx.calories,
      ctx.totalCalories,
      ctx.sweatSinceLastRefill,
      ctx.totalSweatMl,
      ctx.currentSweatRatePerHour,
      ctx.sportType,
      ctx.intensityLabel,
      ctx.status,
      ctx.route,
    ],
  );
}