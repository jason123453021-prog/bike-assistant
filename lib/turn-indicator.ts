/**
 * R116：下一個路口轉彎指示器的純邏輯（Google 導航式顯示）。
 *
 * 轉彎偵測完全重用 `lib/cog-navigation.ts` 的 `findNextRouteTurn`（R87 起，
 * 已用於岔路語音與調暗喚醒放大）；本模組只負責「把 RouteTurn 轉成顯示狀態」
 * 與距離格式化，可單獨單元測試。
 */
import type { RouteTurn } from "./cog-navigation";

export interface TurnIndicatorDisplay {
  direction: "left" | "right";
  distanceM: number;
}

/** 公里與公尺的顯示分界：小於此值用公尺，否則用公里。 */
export const TURN_DISTANCE_KM_THRESHOLD_M = 1_000;

/**
 * 轉彎距離的顯示格式：小於 1 km 取整到公尺，否則取到 0.1 km。
 * 非有限值或負值一律回 0 公尺。
 */
export function formatTurnDistance(distanceM: number): {
  value: string;
  unit: "m" | "km";
} {
  if (!Number.isFinite(distanceM) || distanceM <= 0) {
    return { value: "0", unit: "m" };
  }
  if (distanceM < TURN_DISTANCE_KM_THRESHOLD_M) {
    return { value: String(Math.round(distanceM)), unit: "m" };
  }
  return { value: (distanceM / 1_000).toFixed(1), unit: "km" };
}

/**
 * 從 RouteTurn 推導顯示狀態；無轉彎、方向非法或距離非法時回 null（不顯示）。
 */
export function resolveTurnIndicatorDisplay(
  turn: RouteTurn | null,
): TurnIndicatorDisplay | null {
  if (!turn) return null;
  if (turn.direction !== "left" && turn.direction !== "right") return null;
  if (!Number.isFinite(turn.distanceM) || turn.distanceM < 0) return null;
  return { direction: turn.direction, distanceM: turn.distanceM };
}

/** 轉彎方向的箭頭符號（左轉 ↰、右轉 ↱）。 */
export function turnDirectionArrow(direction: "left" | "right"): string {
  return direction === "right" ? "↱" : "↰";
}