/**
 * 騎乘記錄詳細頁的純函式（R71 自 `app/ride-detail.tsx` 抽出）
 *
 * 這些函式不依賴 React 或任何畫面狀態，可單獨單元測試；
 * 抽離後 `ride-detail.tsx` 只保留畫面與互動邏輯。
 *
 * 注意：`lib/` 內的執行期 import 一律使用相對路徑（vitest 未設定 `@/` alias）。
 */

import type { RideRecord } from "./ride-context";
import { buildActivityStatistics } from "./activity-statistics";

/** 活動類型選項（編輯活動時使用）。 */
export const ACTIVITY_TYPES = [
  "road",
  "gravel",
  "mountain",
  "commute",
  "indoor",
] as const;

/** 由已儲存的 `RideRecord` 重建統一活動統計（移動時間、功率證據、機械功）。 */
export function buildStoredActivityStatistics(record: RideRecord) {
  const movingTimeSec =
    record.movingTime ??
    Math.max(0, record.duration - (record.totalPausedSec ?? 0));
  const hasPowerEvidence =
    record.powerSource !== "unavailable" &&
    (record.avgPower > 0 ||
      record.maxPower > 0 ||
      (record.powerHistory?.some((power) => power > 0) ?? false));
  const powerWorkJ =
    (record.totalWorkKj ?? (record.avgPower * movingTimeSec) / 1000) * 1000;
  // R85：功率取樣時間以「機械功 ÷ 紀錄平均功率」反推，保證顯示的平均功率與紀錄一致。
  // 不得直接以 movingTime 當分母——歷史塌縮紀錄的機械功（全程功率積分）與移動時間
  // 可能來自不同覆蓋，直接相除會算出數萬瓦的暴衝值。
  const declaredAveragePowerW = Math.max(0, record.avgPower);
  const powerSampleDurationSec = hasPowerEvidence
    ? declaredAveragePowerW > 0
      ? powerWorkJ / declaredAveragePowerW
      : movingTimeSec
    : 0;
  return buildActivityStatistics({
    distanceM: record.distance,
    movingTimeSec,
    pausedTimeSec: record.totalPausedSec ?? 0,
    totalAscentM: record.totalAscent,
    totalDescentM: record.totalDescent ?? 0,
    minElevationM: record.minElevation,
    maxElevationM: record.maxElevation,
    maxSpeedKmh: record.maxSpeed,
    maxPowerW: record.maxPower,
    powerWorkJ,
    powerSampleDurationSec,
    caloriesKcal: record.calories,
    powerSource: record.powerSource ?? "unavailable",
    caloriesSource: record.caloriesSource ?? "unavailable",
  });
}

/** 活動類型顯示名稱；未設定時回退為「其他」。 */
export function activityTypeLabel(
  value: RideRecord["activityType"],
  t: (key: string) => string,
): string {
  return value
    ? t(`detail.activityTypes.${value}`)
    : t("detail.activityTypes.other");
}

/** 依副檔名判斷媒體是否為影片。 */
export function isVideoMedia(uri: string): boolean {
  return /\.(mp4|mov|m4v|webm)(\?|$)/i.test(uri);
}

/** 功率區間時長格式：`45s`／`3m`／`3m20s`。 */
export function formatPowerInterval(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return remainder ? `${minutes}m${remainder}s` : `${minutes}m`;
}

/** 詳細頁統計標籤 → i18n key 對照表。 */
export const DETAIL_LABEL_KEYS: Record<string, string> = {
  距離: "share.distance",
  總爬升: "share.elevation",
  爬升海拔: "share.elevation",
  移動時間: "share.movingTime",
  平均速度: "share.averageSpeed",
  平均功率: "share.averagePower",
  平均推力比: "detail.avgPowerToWeight",
  卡路里: "share.calories",
  最高速度: "share.maxSpeed",
  最高功率: "detail.maxPower",
  活動時間: "detail.elapsedTime",
  暫停時間: "detail.pausedTime",
  平均踏頻: "detail.avgCadence",
  最大踏頻: "detail.maxCadence",
  最高海拔: "detail.maxAltitude",
  水分流失: "detail.sweatLoss",
  補水次數: "detail.refillCount",
  平均配速: "detail.avgPace",
  爬升速度: "detail.climbRate",
  自動暫停總時間: "detail.autoPausedTime",
  總爬升高度: "detail.totalAscent",
  總下降高度: "detail.totalDescent",
  最小海拔: "detail.minElevation",
  平均坡度: "detail.averageGrade",
  最高持續坡度: "detail.maxSustainedGrade",
  平均心率: "detail.avgHeartRate",
  最大心率: "detail.maxHeartRate",
  機械工作量: "detail.mechanicalWork",
  標準化功率: "detail.normalizedPower",
  訓練壓力分數: "detail.trainingStressScore",
  強度係數: "detail.intensityFactor",
  訓練效果: "detail.trainingEffect",
  訓練負荷: "detail.trainingLoad",
  負荷等級: "detail.loadLevel",
  建議恢復: "detail.recommendedRecovery",
  平均溫度: "detail.averageTemperature",
  平均濕度: "detail.averageHumidity",
  平均風速: "detail.averageWindSpeed",
  計算來源: "detail.calculationSource",
};

/** 將統計標籤轉為當前語系文字；查無對照時原樣回傳。 */
export function translatedDetailLabel(
  t: (key: string) => string,
  label: string,
): string {
  return DETAIL_LABEL_KEYS[label] ? t(DETAIL_LABEL_KEYS[label]) : label;
}
