import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { calculateAgeFromBirthday, normalizeBirthday } from "./personal-profile";
import {
  DEFAULT_NAVIGATION_FIELD_ORDER,
  migrateLegacyNavigationDashboardDefaults,
  type NavigationDashboardFieldKey,
} from "./navigation-dashboard-defaults";
import {
  DEFAULT_TOUCH_GUARD_UNLOCK_HOLD_MS,
  TOUCH_GUARD_UNLOCK_HOLD_PRESETS,
} from "./live-ride-readings";
import {
  DEFAULT_THRESHOLD_PACE_SEC_PER_KM,
  normalizeThresholdPaceSecPerKm,
} from "./workout-builder";
import { DEFAULT_ROAD_BIKE_MASS_KG } from "./power-calc";
import type { SportType } from "./sport-metrics";
import { isLanguagePreference, type LanguagePreference } from "./i18n/types";
import { reportRecoverableIssue } from "./release-safe-log";

export const MIN_BIKE_WEIGHT_KG = 3;
export const MAX_BIKE_WEIGHT_KG = 35;
export const AUTO_LAP_DISTANCE_PRESETS_KM = [1, 5, 10] as const;
export type AppearanceMode = "system" | "light" | "dark";
const SPORT_TYPES: SportType[] = ["cycling", "running", "hiking", "trail_running"];

/**
 * 設定持久化去抖（R43）。
 *
 * 滑桿與數字輸入會連續觸發 `updateSettings`；舊版每個 tick 都寫一次 AsyncStorage，
 * 造成大量非必要的 I/O 與 JSON 序列化。改為停止操作後才寫一次，並在 App 進入背景
 * 或 Provider 卸載時強制 flush，確保不會遺失。
 */
const SETTINGS_PERSIST_DEBOUNCE_MS = 400;

function normalizeDefaultSportType(value: unknown): SportType {
  return typeof value === "string" && SPORT_TYPES.includes(value as SportType)
    ? value as SportType
    : "cycling";
}

/** 將舊版或任意輸入收斂為儀表板可讀、可驗證的常用自動計圈距離。 */
export function normalizeAutoLapDistanceKm(value: unknown): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 5;
  return AUTO_LAP_DISTANCE_PRESETS_KM.reduce((nearest, preset) => (
    Math.abs(preset - numeric) < Math.abs(nearest - numeric) ? preset : nearest
  ));
}

/** 將舊設定、手動輸入與重設流程收斂至適用於公路車、通勤車與輕型電輔車的安全範圍。 */
export function normalizeBikeWeightKg(value: unknown): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return DEFAULT_ROAD_BIKE_MASS_KG;
  return Math.min(MAX_BIKE_WEIGHT_KG, Math.max(MIN_BIKE_WEIGHT_KG, Math.round(numeric * 10) / 10));
}

/** 臨界功率（W）安全範圍；未設定或非法值回 `undefined`（由 FTP 近似）。 */
export const MIN_CRITICAL_POWER_W = 60;
export const MAX_CRITICAL_POWER_W = 600;

export function normalizeCriticalPowerW(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return undefined;
  return Math.round(
    Math.min(MAX_CRITICAL_POWER_W, Math.max(MIN_CRITICAL_POWER_W, numeric)),
  );
}

/** 無氧工作容量（J）安全範圍；未設定或非法值回 `undefined`（由 FTP 估算）。 */
export const MIN_W_PRIME_J = 5_000;
export const MAX_W_PRIME_J = 40_000;

export function normalizeWPrimeJ(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return undefined;
  return Math.round(Math.min(MAX_W_PRIME_J, Math.max(MIN_W_PRIME_J, numeric)));
}

// 正常導航模式可顯示的欄位
export interface NormalModeFields {
  showElapsed: boolean;   // 騎乘時間
  showSpeed: boolean;     // 速度
  showDistance: boolean;  // 距離
  showGrade: boolean;     // 坡度
  showPower: boolean;     // 功率
  showPowerToWeight: boolean; // 推力比 (W/kg)
  showAvgSpeed: boolean;  // 均速
  showCalories: boolean;  // 卡路里
  showPausedTime: boolean; // 暫停時間
  showTotalAscent: boolean; // 累計爬升
  showCurrentAltitude: boolean; // 目前海拔
  showGradeDistribution: boolean; // 坡度分布
}

// 精簡導航模式可顯示的欄位（與正常模式一致）
export interface SimplifiedModeFields {
  showSpeed: boolean;        // 速度（主要大字）
  showDistance: boolean;     // 距離
  showElapsed: boolean;      // 騎乘時間
  showCurrentTime: boolean;  // 現在時間
  showRemaining: boolean;    // 剩餘距離（導航中）
  showDirection: boolean;    // 方向指引
  showGrade: boolean;        // 坡度
  showPower: boolean;        // 功率
  showPowerToWeight: boolean; // 推力比 (W/kg)
  showAvgSpeed: boolean;     // 均速
  showCalories: boolean;     // 卡路里
  showPausedTime: boolean;   // 暫停時間
  showTotalAscent: boolean;  // 累計爬升
  showCurrentAltitude: boolean; // 目前海拔
}

// 儀表板欄位 key 型別
export type NormalFieldKey = NavigationDashboardFieldKey;
export type SimplifiedFieldKey = keyof SimplifiedModeFields;

// 預設欄位排序（與 NormalModeFields key 對應）
export const DEFAULT_FIELD_ORDER: NormalFieldKey[] = [
  ...DEFAULT_NAVIGATION_FIELD_ORDER,
];

// 精簡模式欄位預設排序
export const DEFAULT_SIMPLIFIED_FIELD_ORDER: SimplifiedFieldKey[] = [
  "showDirection",
  "showRemaining",
  "showSpeed",
  "showDistance",
  "showElapsed",
  "showCurrentTime",
  "showGrade",
  "showPower",
  "showPowerToWeight",
  "showAvgSpeed",
  "showCalories",
  "showPausedTime",
  "showTotalAscent",
  "showCurrentAltitude",
];

// 補給品項目型別
export interface SupplyItem {
  id: string;                    // 唯一識別符
  name: string;                  // 補給品名稱
  target: "energy" | "water";   // 併入既有能量或補水提醒流程
  triggerType: "time" | "distance"; // 觸發方式：時間或距離
  triggerValue?: number;         // 觸發值（公里）- 距離觸發用
  triggerHours?: number;         // 時（時間觸發用）
  triggerMinutes?: number;       // 分（時間觸發用）
  triggerSeconds?: number;       // 秒（時間觸發用）
  enabled: boolean;              // 是否啟用
}

function normalizeSupplyItems(value: unknown): SupplyItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): SupplyItem[] => {
    if (!item || typeof item !== "object") return [];
    const legacy = item as Record<string, unknown>;
    if (typeof legacy.id !== "string" || typeof legacy.name !== "string") return [];
    const triggerType = legacy.triggerType === "distance" ? "distance" : "time";
    return [{
      id: legacy.id,
      name: legacy.name.trim() || "自訂補給品",
      target: legacy.target === "water" ? "water" : "energy",
      triggerType,
      triggerValue: triggerType === "distance" && typeof legacy.triggerValue === "number" ? legacy.triggerValue : undefined,
      triggerHours: triggerType === "time" && typeof legacy.triggerHours === "number" ? legacy.triggerHours : undefined,
      triggerMinutes: triggerType === "time" && typeof legacy.triggerMinutes === "number" ? legacy.triggerMinutes : undefined,
      triggerSeconds: triggerType === "time" && typeof legacy.triggerSeconds === "number" ? legacy.triggerSeconds : undefined,
      enabled: legacy.enabled !== false,
    }];
  });
}

export type SupplyCalculationMode = "smart" | "custom";

export interface AppSettings {
  // Personal
  weight: number;       // kg 騎手體重
  height: number;       // cm
  /** 使用者唯一需填寫的出生日期；年齡每次由此值即時計算。 */
  birthday?: string;
  age: number;          // 騎手年齡（用於推算最大心率 MHR）
  ftp: number;          // Functional Threshold Power (watts)
  bikeWeight: number;   // kg 自行車與隨車裝備總重
  /** 全域自動計圈主開關；關閉時不建立距離分段。 */
  lapEnabled: boolean;
  /** 每次累計達此距離（km）自動建立一筆分段。 */
  autoLapDistanceKm: number;
  /** 下次開始騎乘時預先選取的運動類型；不會改寫進行中的活動。 */
  defaultSportType: SportType;
  /** 跟隨系統、固定淺色或固定深色的全域外觀偏好。 */
  appearanceMode: AppearanceMode;
  /** Local-First 語言偏好；system 會在 App 回前景時重新讀取裝置語系。 */
  languagePreference: LanguagePreference;
  /** 預設使用本機歷史推定 FTP 與心率基準；關閉後才完全採用手動數值。 */
  autoPersonalMetricsEnabled: boolean;
  /** 騎乘完成後自動寫入 App 推定 RPE；使用者仍可於活動編輯手動覆寫。 */
  autoRpeEnabled: boolean;
  // 心率區間校準
  maxHeartRate?: number;      // 最大心率（自動偵測或手動設定）
  restingHeartRate?: number;  // 靜息心率（自動估算或手動設定）
  /** 內部安全預設，僅供非智慧相容流程使用；不對使用者開放輸入。 */
  calorieThreshold: number;
  /** 內部安全預設，僅供非智慧相容流程使用；不對使用者開放輸入。 */
  waterThreshold: number;
  /** smart：依個人、騎乘與環境資料全自動調整提醒；custom：採用保守本機預設。 */
  supplyCalculationMode: SupplyCalculationMode;
  /** 智慧能量倒數的獨立開關；可與智慧補水分別使用。 */
  smartEnergySupplyEnabled: boolean;
  /** 智慧補水倒數的獨立開關；可與智慧能量分別使用。 */
  smartWaterSupplyEnabled: boolean;
  /** 補給與補水提醒的總開關；關閉時保留所有偏好設定但不再觸發任何提醒。 */
  supplyReminderEnabled: boolean;
  /** 由本機多次有效騎乘與智慧補水確認自動更新的汗率倍率，限制為保守範圍。 */
  sweatRateCalibrationMultiplier: number;
  sweatRateCalibrationCount: number;
  /** 防止同一筆已完成活動重複觸發自動汗率校正。 */
  sweatRateCalibrationLastRideId?: string;
  /** 唯一的未確認補給重複提醒設定：0 = 關閉；>0 = 每幾秒重複提醒。 */
  supplyReminderRepeatSec: number;
  // 手動能量提醒：可依騎乘時間、距離或兩者提醒。
  supplyEnergyTimeIntervalEnabled: boolean;
  supplyEnergyTimeIntervalMinutes: number;
  supplyEnergyDistanceIntervalEnabled: boolean;
  supplyEnergyDistanceIntervalKm: number;
  // 手動補水提醒：可依騎乘時間、距離或兩者提醒。
  supplyWaterTimeIntervalEnabled: boolean;
  supplyWaterTimeIntervalMinutes: number;
  supplyWaterDistanceIntervalEnabled: boolean;
  supplyWaterDistanceIntervalKm: number;
  // 卡路里高級設定
  calorieAutoDismissSeconds?: number;    // 自動關閉延遲（秒）
  // 水分高級設定
  waterAutoDismissSeconds?: number;      // 自動關閉延遲（秒）
  supplyItems: SupplyItem[];   // 自訂補給品清單
  /** TDX 運輸資料平台的 ClientId（熱門路線來源；免費申請，留空停用該來源）。 */
  tdxClientId: string;
  /** TDX 運輸資料平台的 ClientSecret（本機儲存，不上傳）。 */
  tdxClientSecret: string;
  /** 熱門路線自訂資料網址（TDX 式 JSON／GeoJSON／GPX；涵蓋 data.gov.tw 直連資料集與自有 API）。 */
  popularRouteCustomUrl: string;
  // Feedback
  vibrationEnabled: boolean;
  ttsEnabled: boolean;
  soundEnabled: boolean;
  notificationEnabled: boolean;
  // 精簡導航模式
  simplifiedNavMode: "off" | "manual" | "auto"; // off=關閉, manual=手動, auto=自動
  simplifiedNavIdleSec: number; // 自動模式開啟前的閒置秒數（預設 30 秒）
  /** 使用者平移或旋轉地圖後，多久自動回到目前位置；不改變使用者選擇的方向。 */
  autoRecenterSec: number;
  /** 是否在地圖顯示公開資料已標記為可飲用／免費補水的候選點。 */
  showWaterRefillSpots: boolean;
  /** 是否在地圖顯示公開資料已標記為觀景、山頂或地標的拍照候選點。 */
  showPhotoScenicSpots: boolean;
  // 騎乘防誤觸：鎖定時仍可直接閱讀資訊，僅阻擋地圖與控制誤觸
  touchGuardEnabled: boolean;
  /** 長按此毫秒數後解除騎乘防誤觸；設定頁僅提供 400、800、1200 ms。 */
  touchGuardUnlockHoldMs: number;
  /** 用來區分早期 1200 ms 預設與使用者後續手動選擇的自訂時間。 */
  touchGuardUnlockHoldMsSchemaVersion: number;
  /** 解鎖後重新自動鎖定的秒數；只在騎乘進行中生效。 */
  touchGuardAutoRelockSec: number;
  /** 用來區分「自動再次上鎖」與「閒置自動置中」的舊預設（3 秒／12 秒）與使用者手動選擇。 */
  rideIdleSecondsSchemaVersion: number;
  /** 一包能量補給品可提供的碳水克數，供智慧能量倒數與路線攜帶規劃共用。 */
  energyServingCarbohydrateG: number;
  /** 每小時碳水上限可由科學建議推導或由使用者手動設定。 */
  energyCarbohydrateHourlyLimitMode: "science" | "manual";
  /** 手動模式的每小時碳水上限；科學模式保留此值以便隨時切回手動。 */
  energyCarbohydrateHourlyLimitG: number;
  // 背景 GPS 精度
  gpsAccuracy: "power_saving" | "standard" | "high_accuracy"; // 背景 GPS 更新頻率
  // R95：前景自動暫停總開關（僅前台生效；背景任務永遠連續記錄不自動暫停）。
  idleAutoPauseEnabled: boolean;
  // 自訂顯示欄位
  normalModeFields: NormalModeFields;
  simplifiedModeFields: SimplifiedModeFields;
  // 儀表板欄位排序（key 陣列，決定渲染順序）
  normalModeFieldOrder: NormalFieldKey[];
  // 精簡模式欄位排序
  simplifiedModeFieldOrder: SimplifiedFieldKey[];
  // ─── R44 核心騎乘洞察 ───────────────────────────────────────────────────────
  /** 臨界功率（W）；未設定時以 FTP 近似。 */
  criticalPowerW?: number;
  /** 無氧工作容量（J）；未設定時由 FTP 估算（`estimateWPrimeJ`）。 */
  wPrimeJ?: number;
  /**
   * 閾值配速（秒/公里，R67）；跑步課表的配速目標依此換算。
   * 預設 300（5:00/km），範圍 150–600（2:30–10:00/km）。
   */
  thresholdPaceSecPerKm: number;
  /** ClimbPro 爬坡規劃開關。 */
  climbProEnabled: boolean;
  /** ClimbPro 偵測靈敏度：all(1500) / medium(3500) / high(8000)（分數＝長度 m × 坡度 %）。 */
  climbProSensitivity: "all" | "medium" | "high";
  /** ClimbPro 使用模式：navigation(僅導航時) / always(始終)。 */
  climbProUsageMode: "navigation" | "always";
  /** ClimbPro 接近爬坡提醒開關。 */
  climbProAlertEnabled: boolean;
  /** 適應性訓練計畫開關。 */
  adaptiveTrainingEnabled: boolean;
  /** 團騎 relay WS 位址（ws(s)://…/ws）；空字串＝未設定（團騎頁顯示未連線）。 */
  groupRideRelayUrl: string;
  /** 團騎顯示名稱（分享給隊友的名字；空字串時以自我 id 顯示）。 */
  groupRideDisplayName: string;
}

const DEFAULT_NORMAL_FIELDS: NormalModeFields = {
  showElapsed: true,
  showSpeed: true,
  showDistance: true,
  showGrade: true,
  showPower: true,
  showPowerToWeight: true,
  showAvgSpeed: false,
  showCalories: false,
  showPausedTime: false,
  showTotalAscent: true,
  showCurrentAltitude: false,
  showGradeDistribution: false,
};

const DEFAULT_SIMPLIFIED_FIELDS: SimplifiedModeFields = {
  showSpeed: true,
  showDistance: true,
  showElapsed: true,
  showCurrentTime: true,
  showRemaining: true,
  showDirection: true,
  showGrade: false,
  showPower: false,
  showPowerToWeight: false,
  showAvgSpeed: false,
  showCalories: false,
  showPausedTime: false,
  showTotalAscent: false,
  showCurrentAltitude: false,
};

const DEFAULT_SETTINGS: AppSettings = {
  weight: 70,
  height: 175,
  age: 32,
  ftp: 200,
  bikeWeight: DEFAULT_ROAD_BIKE_MASS_KG,
  // R1：自動計圈已移除使用者介面，預設即永久停用，避免舊資料殘留造成自動分段。
  lapEnabled: false,
  autoLapDistanceKm: 5,
  defaultSportType: "cycling",
  appearanceMode: "system",
  languagePreference: "system",
  autoPersonalMetricsEnabled: true,
  autoRpeEnabled: true,
  maxHeartRate: 200,
  restingHeartRate: 60,
  calorieThreshold: 300,
  waterThreshold: 500,
  // 新安裝預設使用全自動智慧計畫；舊自訂值只保留供相容性遷移，永不影響智慧模式。
  supplyCalculationMode: "smart",
  smartEnergySupplyEnabled: true,
  smartWaterSupplyEnabled: true,
  supplyReminderEnabled: true,
  sweatRateCalibrationMultiplier: 1,
  sweatRateCalibrationCount: 0,
  // R2：未確認時的重複提醒已移除使用者介面，預設為 0（關閉）。
  supplyReminderRepeatSec: 0,
  // 升級後預設不主動開啟，須由使用者依自身補給策略各自啟用。
  supplyEnergyTimeIntervalEnabled: false,
  supplyEnergyTimeIntervalMinutes: 45,
  supplyEnergyDistanceIntervalEnabled: false,
  supplyEnergyDistanceIntervalKm: 20,
  supplyWaterTimeIntervalEnabled: false,
  supplyWaterTimeIntervalMinutes: 20,
  supplyWaterDistanceIntervalEnabled: false,
  supplyWaterDistanceIntervalKm: 10,
  supplyItems: [],
  vibrationEnabled: true,
  ttsEnabled: true,
  soundEnabled: true,
  notificationEnabled: true,
  simplifiedNavMode: "off",
  simplifiedNavIdleSec: 30,
  autoRecenterSec: 10,
  // R5／R6：免費補水點與拍照景點圖層已移除使用者介面，預設不再顯示。
  showWaterRefillSpots: false,
  showPhotoScenicSpots: false,
  touchGuardEnabled: true,
  touchGuardUnlockHoldMs: DEFAULT_TOUCH_GUARD_UNLOCK_HOLD_MS,
  touchGuardUnlockHoldMsSchemaVersion: 2,
  touchGuardAutoRelockSec: 10,
  rideIdleSecondsSchemaVersion: 1,
  energyServingCarbohydrateG: 25,
  energyCarbohydrateHourlyLimitMode: "science",
  energyCarbohydrateHourlyLimitG: 60,
  gpsAccuracy: "standard",
  idleAutoPauseEnabled: true,
  normalModeFields: DEFAULT_NORMAL_FIELDS,
  simplifiedModeFields: DEFAULT_SIMPLIFIED_FIELDS,
  normalModeFieldOrder: DEFAULT_FIELD_ORDER,
  simplifiedModeFieldOrder: DEFAULT_SIMPLIFIED_FIELD_ORDER,
  // R44：核心騎乘洞察預設全部開啟（純本機計算，不影響既有騎乘流程）。
  // R83：即時體力已移除。R100：建議功率顯示已移除。
  climbProEnabled: true,
  climbProSensitivity: "medium",
  climbProUsageMode: "always",
  climbProAlertEnabled: true,
  adaptiveTrainingEnabled: true,
  groupRideRelayUrl: "",
  groupRideDisplayName: "",
  // R67：跑步課表的配速目標依此換算（預設 5:00/km）。
  thresholdPaceSecPerKm: DEFAULT_THRESHOLD_PACE_SEC_PER_KM,
  // R127：熱門路線資料來源（TDX 金鑰與自訂資料網址；留空時該來源停用）。
  tdxClientId: "",
  tdxClientSecret: "",
  popularRouteCustomUrl: "",
};

function createDefaultSettings(): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    supplyItems: [],
    normalModeFields: { ...DEFAULT_SETTINGS.normalModeFields },
    simplifiedModeFields: { ...DEFAULT_SETTINGS.simplifiedModeFields },
    normalModeFieldOrder: [...DEFAULT_SETTINGS.normalModeFieldOrder],
    simplifiedModeFieldOrder: [...DEFAULT_SETTINGS.simplifiedModeFieldOrder],
  };
}

const SETTINGS_KEY = "@bike_settings";
export const TOUCH_GUARD_UNLOCK_HOLD_MS_SCHEMA_VERSION = 2;

/**
 * 舊版預設值曾是 1200 ms；僅未標記新版設定的資料才會遷移至 400 ms。
 * 目前設定頁只允許三個快速選項，既有的任意數值會安全收斂至最接近的選項。
 */
export function migrateTouchGuardUnlockHoldMs(value: unknown, schemaVersion?: unknown): number {
  const normalized = Number(value);
  if (Number(schemaVersion) !== TOUCH_GUARD_UNLOCK_HOLD_MS_SCHEMA_VERSION && normalized === 1200) {
    return DEFAULT_TOUCH_GUARD_UNLOCK_HOLD_MS;
  }
  if (!Number.isFinite(normalized)) return DEFAULT_TOUCH_GUARD_UNLOCK_HOLD_MS;
  return TOUCH_GUARD_UNLOCK_HOLD_PRESETS.reduce((nearest, preset) => (
    Math.abs(preset - normalized) < Math.abs(nearest - normalized) ? preset : nearest
  ));
}

/**
 * 騎乘中「解鎖後自動再次上鎖」與「閒置後自動置中」的預設秒數於此版本調整為 10 秒。
 * 舊資料若仍停留在舊預設值（3 秒／12 秒），視為沿用預設並自動升級；
 * 使用者手動調整過的其他數值一律保留。
 */
export const RIDE_IDLE_SECONDS_SCHEMA_VERSION = 1;
export const PREVIOUS_DEFAULT_TOUCH_GUARD_AUTO_RELOCK_SEC = 3;
export const PREVIOUS_DEFAULT_AUTO_RECENTER_SEC = 12;
export const TOUCH_GUARD_AUTO_RELOCK_SEC_BOUNDS = { min: 1, max: 60 } as const;
export const AUTO_RECENTER_SEC_BOUNDS = { min: 3, max: 60 } as const;

export function migrateIdleSecondsSetting(
  value: unknown,
  previousDefaultSec: number,
  nextDefaultSec: number,
  schemaVersion: unknown,
  bounds: { min: number; max: number },
): number {
  const normalized = Number(value);
  if (!Number.isFinite(normalized) || normalized <= 0) return nextDefaultSec;
  const rounded = Math.round(normalized);
  if (Number(schemaVersion) !== RIDE_IDLE_SECONDS_SCHEMA_VERSION && rounded === previousDefaultSec) {
    return nextDefaultSec;
  }
  return Math.min(bounds.max, Math.max(bounds.min, rounded));
}

/** 3 秒舊預設會被升級為 10 秒；使用者手動選擇的其他數值保留。 */
export function migrateTouchGuardAutoRelockSec(value: unknown, schemaVersion?: unknown): number {
  return migrateIdleSecondsSetting(
    value,
    PREVIOUS_DEFAULT_TOUCH_GUARD_AUTO_RELOCK_SEC,
    DEFAULT_SETTINGS.touchGuardAutoRelockSec,
    schemaVersion,
    TOUCH_GUARD_AUTO_RELOCK_SEC_BOUNDS,
  );
}

/** 12 秒舊預設會被升級為 10 秒；使用者手動選擇的其他數值保留。 */
export function migrateAutoRecenterSec(value: unknown, schemaVersion?: unknown): number {
  return migrateIdleSecondsSetting(
    value,
    PREVIOUS_DEFAULT_AUTO_RECENTER_SEC,
    DEFAULT_SETTINGS.autoRecenterSec,
    schemaVersion,
    AUTO_RECENTER_SEC_BOUNDS,
  );
}

interface SettingsContextValue {
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  /** 僅重設 @bike_settings 的偏好值；不會讀取、修改或刪除騎乘活動、軌跡或相片。 */
  resetAllSettings: () => Promise<void>;
  updateNormalFields: (partial: Partial<NormalModeFields>) => Promise<void>;
  updateSimplifiedFields: (partial: Partial<SimplifiedModeFields>) => Promise<void>;
  updateFieldOrder: (order: NormalFieldKey[]) => Promise<void>;
  updateSimplifiedFieldOrder: (order: SimplifiedFieldKey[]) => Promise<void>;
  addSupplyItem: (item: SupplyItem) => Promise<void>;
  updateSupplyItem: (id: string, partial: Partial<SupplyItem>) => Promise<void>;
  deleteSupplyItem: (id: string) => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(() => createDefaultSettings());
  /**
   * 最新設定的同步鏡像。
   *
   * 所有更新函式都改讀這個 ref，而不是閉包中的 `settings`：
   * 1. 連續呼叫（滑桿拖曳）不會因為閉包過期而覆蓋掉前一次變更；
   * 2. 更新函式因此可以維持穩定身分（`useCallback` 空依賴），
   *    讓 Provider value 只在 `settings` 真的改變時才重建。
   */
  const settingsRef = useRef<AppSettings>(settings);
  settingsRef.current = settings;
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingPersistRef = useRef<AppSettings | null>(null);

  /** 立即把待寫入的設定落地（去抖到期、App 進背景、Provider 卸載時呼叫）。 */
  const flushSettingsPersistence = useCallback(async () => {
    if (persistTimerRef.current) {
      clearTimeout(persistTimerRef.current);
      persistTimerRef.current = null;
    }
    const next = pendingPersistRef.current;
    pendingPersistRef.current = null;
    if (!next) return;
    try {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch (error) {
      // R43：寫入失敗會讓設定在下次啟動時回到舊值，需可診斷。
      reportRecoverableIssue("[Settings] 儲存本機設定失敗", error);
    }
  }, []);

  /** 去抖持久化：連續變更只在停止後寫一次，避免每個 tick 都做 I/O 與序列化。 */
  const scheduleSettingsPersistence = useCallback(
    (next: AppSettings) => {
      pendingPersistRef.current = next;
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
      persistTimerRef.current = setTimeout(() => {
        persistTimerRef.current = null;
        void flushSettingsPersistence();
      }, SETTINGS_PERSIST_DEBOUNCE_MS);
    },
    [flushSettingsPersistence],
  );

  /** 套用新設定：同步更新 state 與 ref，並排程持久化。 */
  const applySettings = useCallback(
    (next: AppSettings) => {
      settingsRef.current = next;
      setSettings(next);
      scheduleSettingsPersistence(next);
    },
    [scheduleSettingsPersistence],
  );

  // App 進入背景或 Provider 卸載時強制落地，避免去抖視窗內被系統回收而遺失設定。
  useEffect(() => {
    let subscription: { remove: () => void } | null = null;
    try {
      // 以 require 取得 AppState：靜態 `import ... from "react-native"` 會讓單元測試
      // （在 Node 環境直接載入本模組）解析 RN 的 Flow 語法而失敗。
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- 同上，測試環境必須可載入
      const { AppState } = require("react-native") as {
        AppState: {
          addEventListener: (
            type: "change",
            listener: (state: string) => void,
          ) => { remove: () => void };
        };
      };
      subscription = AppState.addEventListener("change", (state) => {
        if (state !== "active") void flushSettingsPersistence();
      });
    } catch (error) {
      reportRecoverableIssue("[Settings] 註冊 AppState 監聽失敗", error);
    }
    return () => {
      subscription?.remove();
      void flushSettingsPersistence();
    };
  }, [flushSettingsPersistence]);

  useEffect(() => {
    AsyncStorage.getItem(SETTINGS_KEY)
      .then((data) => {
      if (data) {
        const saved = JSON.parse(data);
        const {
          performanceMode: _performanceMode,
          autoPerformanceMode: _autoPerformanceMode,
          weeklyRideGoal: _weeklyRideGoal,
          weeklyDistanceGoalKm: _weeklyDistanceGoalKm,
          teamTelemetryEnabled: _teamTelemetryEnabled,
          showFriendDistance: _showFriendDistance,
          showFriendLocation: _showFriendLocation,
          ghostMode: _ghostMode,
          shareLocation: _shareLocation,
          autoCalibrationEnabled: _autoCalibrationEnabled,
          darkMode: _darkMode,
          weatherApiKey: _weatherApiKey,
          calorieThreshold: _legacyCalorieThreshold,
          waterThreshold: _legacyWaterThreshold,
          supplyIntervalReminderEnabled: legacyIntervalEnabled,
          supplyTimeIntervalEnabled: legacyTimeIntervalEnabled,
          supplyTimeIntervalMinutes: legacyTimeIntervalMinutes,
          supplyDistanceIntervalEnabled: legacyDistanceIntervalEnabled,
          supplyDistanceIntervalKm: legacyDistanceIntervalKm,
          calorieRepeatUntilDismissed: _legacyCalorieRepeatUntilDismissed,
          waterRepeatUntilDismissed: _legacyWaterRepeatUntilDismissed,
          caloriePauseOnDownhill: _legacyCaloriePauseOnDownhill,
          waterPauseOnDownhill: _legacyWaterPauseOnDownhill,
          lapMode: _legacyLapMode,
          daylightAlertEnabled: _legacyDaylightAlertEnabled,
          daylightAlertLeadMinutes: _legacyDaylightAlertLeadMinutes,
          daylightAlertMode: _legacyDaylightAlertMode,
          autoPauseSpeedThresholdKmh: _legacyAutoPauseSpeedThresholdKmh,
          autoPauseDelaySec: _legacyAutoPauseDelaySec,
          ...savedWithoutRemovedSettings
        } = saved;
        const hasIndependentIntervalSettings = [
          "supplyEnergyTimeIntervalEnabled",
          "supplyEnergyDistanceIntervalEnabled",
          "supplyWaterTimeIntervalEnabled",
          "supplyWaterDistanceIntervalEnabled",
        ].some((key) => Object.prototype.hasOwnProperty.call(saved, key));
        const legacyIntervalActive = legacyIntervalEnabled === true;
        const legacySmartEnabled = saved.supplyCalculationMode !== "custom";
        const smartEnergySupplyEnabled = typeof saved.smartEnergySupplyEnabled === "boolean"
          ? saved.smartEnergySupplyEnabled
          : legacySmartEnabled;
        const smartWaterSupplyEnabled = typeof saved.smartWaterSupplyEnabled === "boolean"
          ? saved.smartWaterSupplyEnabled
          : legacySmartEnabled;
        const migratedIntervalSettings = hasIndependentIntervalSettings ? {} : {
          supplyEnergyTimeIntervalEnabled: legacyIntervalActive && legacyTimeIntervalEnabled !== false,
          supplyEnergyTimeIntervalMinutes: legacyTimeIntervalMinutes ?? DEFAULT_SETTINGS.supplyEnergyTimeIntervalMinutes,
          supplyEnergyDistanceIntervalEnabled: legacyIntervalActive && legacyDistanceIntervalEnabled === true,
          supplyEnergyDistanceIntervalKm: legacyDistanceIntervalKm ?? DEFAULT_SETTINGS.supplyEnergyDistanceIntervalKm,
          supplyWaterTimeIntervalEnabled: legacyIntervalActive && legacyTimeIntervalEnabled !== false,
          supplyWaterTimeIntervalMinutes: legacyTimeIntervalMinutes ?? DEFAULT_SETTINGS.supplyWaterTimeIntervalMinutes,
          supplyWaterDistanceIntervalEnabled: legacyIntervalActive && legacyDistanceIntervalEnabled === true,
          supplyWaterDistanceIntervalKm: legacyDistanceIntervalKm ?? DEFAULT_SETTINGS.supplyWaterDistanceIntervalKm,
        };
        const {
          showHeartRate: _showHeartRate,
          showCadence: _showCadence,
          ...savedNormalModeFields
        } = saved.normalModeFields ?? {};
        // 確保 fieldOrder 包含所有 key（向後相容）
        const savedOrder: NormalFieldKey[] = saved.normalModeFieldOrder ?? [];
        const mergedOrder = [
          ...savedOrder.filter((k: NormalFieldKey) => DEFAULT_FIELD_ORDER.includes(k)),
          ...DEFAULT_FIELD_ORDER.filter((k) => !savedOrder.includes(k)),
        ];
        const savedSimplifiedOrder: SimplifiedFieldKey[] = saved.simplifiedModeFieldOrder ?? [];
        const mergedSimplifiedOrder = [
          ...savedSimplifiedOrder.filter((k: SimplifiedFieldKey) => DEFAULT_SIMPLIFIED_FIELD_ORDER.includes(k)),
          ...DEFAULT_SIMPLIFIED_FIELD_ORDER.filter((k) => !savedSimplifiedOrder.includes(k)),
        ];
        const migratedDashboard = migrateLegacyNavigationDashboardDefaults(savedNormalModeFields, mergedOrder);
        const migratedUnlockHoldMs = migrateTouchGuardUnlockHoldMs(
          saved.touchGuardUnlockHoldMs,
          saved.touchGuardUnlockHoldMsSchemaVersion,
        );
        const nextSettings: AppSettings = {
          ...DEFAULT_SETTINGS,
          ...savedWithoutRemovedSettings,
          ...migratedIntervalSettings,
          smartEnergySupplyEnabled,
          smartWaterSupplyEnabled,
          supplyCalculationMode: smartEnergySupplyEnabled || smartWaterSupplyEnabled ? "smart" : "custom",
          // 舊版資料沒有此欄位時，維持既有補給提醒可用；只有明確 false 才關閉。
          supplyReminderEnabled: saved.supplyReminderEnabled !== false,
          supplyItems: normalizeSupplyItems(saved.supplyItems),
          birthday: normalizeBirthday(saved.birthday),
          age: calculateAgeFromBirthday(saved.birthday) ?? saved.age ?? DEFAULT_SETTINGS.age,
          autoPersonalMetricsEnabled: true,
          autoRpeEnabled: true,
          normalModeFields: { ...DEFAULT_NORMAL_FIELDS, ...migratedDashboard.fields },
          simplifiedModeFields: { ...DEFAULT_SIMPLIFIED_FIELDS, ...(saved.simplifiedModeFields ?? {}) },
          normalModeFieldOrder: migratedDashboard.order,
          simplifiedModeFieldOrder: mergedSimplifiedOrder,
          touchGuardUnlockHoldMs: migratedUnlockHoldMs,
          touchGuardUnlockHoldMsSchemaVersion: TOUCH_GUARD_UNLOCK_HOLD_MS_SCHEMA_VERSION,
          touchGuardAutoRelockSec: migrateTouchGuardAutoRelockSec(
            saved.touchGuardAutoRelockSec,
            saved.rideIdleSecondsSchemaVersion,
          ),
          autoRecenterSec: migrateAutoRecenterSec(saved.autoRecenterSec, saved.rideIdleSecondsSchemaVersion),
          rideIdleSecondsSchemaVersion: RIDE_IDLE_SECONDS_SCHEMA_VERSION,
          bikeWeight: normalizeBikeWeightKg(saved.bikeWeight),
          // R1：自動計圈已停用（舊資料即使為 true 也不再觸發自動分段）。
          lapEnabled: false,
          autoLapDistanceKm: normalizeAutoLapDistanceKm(saved.autoLapDistanceKm),
          // R2／R5／R6：已移除介面的功能一律在載入時停用，避免舊資料繼續觸發。
          supplyReminderRepeatSec: 0,
          showWaterRefillSpots: false,
          showPhotoScenicSpots: false,
          defaultSportType: normalizeDefaultSportType(saved.defaultSportType),
          appearanceMode: saved.appearanceMode === "light" || saved.appearanceMode === "dark" ? saved.appearanceMode : "system",
          languagePreference: isLanguagePreference(saved.languagePreference) ? saved.languagePreference : "system",
          energyServingCarbohydrateG: Math.min(100, Math.max(10, Number(saved.energyServingCarbohydrateG) || DEFAULT_SETTINGS.energyServingCarbohydrateG)),
          energyCarbohydrateHourlyLimitMode: saved.energyCarbohydrateHourlyLimitMode === "manual" ? "manual" : "science",
          energyCarbohydrateHourlyLimitG: Math.min(90, Math.max(20, Number(saved.energyCarbohydrateHourlyLimitG) || DEFAULT_SETTINGS.energyCarbohydrateHourlyLimitG)),
          // R44：核心騎乘洞察。舊資料沒有這些欄位時一律預設開啟（只有明確 false 才關閉）。
          // R83：即時體力已移除。R100：建議功率顯示已移除。
          climbProEnabled: saved.climbProEnabled !== false,
          climbProSensitivity: saved.climbProSensitivity === "all" || saved.climbProSensitivity === "high" ? saved.climbProSensitivity : "medium",
          climbProUsageMode: saved.climbProUsageMode === "navigation" ? "navigation" : "always",
          climbProAlertEnabled: saved.climbProAlertEnabled !== false,
          adaptiveTrainingEnabled: saved.adaptiveTrainingEnabled !== false,
          groupRideRelayUrl:
            typeof saved.groupRideRelayUrl === "string"
              ? saved.groupRideRelayUrl.trim().slice(0, 200)
              : "",
          groupRideDisplayName:
            typeof saved.groupRideDisplayName === "string"
              ? saved.groupRideDisplayName.trim().slice(0, 32)
              : "",
          criticalPowerW: normalizeCriticalPowerW(saved.criticalPowerW),
          wPrimeJ: normalizeWPrimeJ(saved.wPrimeJ),
          // R67：閾值配速（舊資料沒有此欄位時用預設 5:00/km）。
          thresholdPaceSecPerKm: normalizeThresholdPaceSecPerKm(
            saved.thresholdPaceSecPerKm,
          ),
        };
        if (nextSettings.supplyEnergyTimeIntervalEnabled && nextSettings.supplyEnergyDistanceIntervalEnabled) {
          nextSettings.supplyEnergyDistanceIntervalEnabled = false;
        }
        if (nextSettings.supplyWaterTimeIntervalEnabled && nextSettings.supplyWaterDistanceIntervalEnabled) {
          nextSettings.supplyWaterDistanceIntervalEnabled = false;
        }
        setSettings(nextSettings);
        void AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(nextSettings));
      }
      })
      .catch((error: unknown) => {
        // R41：讀取或解析設定失敗時沿用預設值，不讓未處理的 rejection 影響啟動流程。
        reportRecoverableIssue("[Settings] 讀取本機設定失敗", error);
      });
  }, []);

  const updateSettings = useCallback(async (partial: Partial<AppSettings>) => {
    const current = settingsRef.current;
    const birthday = partial.birthday !== undefined ? normalizeBirthday(partial.birthday) : current.birthday;
    const legacyModeOverride = partial.supplyCalculationMode;
    const nextEnergySmartEnabled = partial.smartEnergySupplyEnabled
      ?? (legacyModeOverride !== undefined ? legacyModeOverride === "smart" : current.smartEnergySupplyEnabled);
    const nextWaterSmartEnabled = partial.smartWaterSupplyEnabled
      ?? (legacyModeOverride !== undefined ? legacyModeOverride === "smart" : current.smartWaterSupplyEnabled);
    // 上下文型別註記：防止物件字面量中的字面量型別被拓寬為 string
    //（climbProSensitivity／climbProUsageMode 等聯集型別欄位需要此註記）。
    const next: AppSettings = {
      ...current,
      ...partial,
      birthday,
      bikeWeight: normalizeBikeWeightKg(partial.bikeWeight ?? current.bikeWeight),
      // R44：核心騎乘洞察的數值欄位一律收斂到安全範圍（未提供時保留原值）。
      criticalPowerW:
        partial.criticalPowerW !== undefined
          ? normalizeCriticalPowerW(partial.criticalPowerW)
          : current.criticalPowerW,
      wPrimeJ:
        partial.wPrimeJ !== undefined
          ? normalizeWPrimeJ(partial.wPrimeJ)
          : current.wPrimeJ,
      thresholdPaceSecPerKm:
        partial.thresholdPaceSecPerKm !== undefined
          ? normalizeThresholdPaceSecPerKm(partial.thresholdPaceSecPerKm)
          : current.thresholdPaceSecPerKm,
      climbProSensitivity:
        partial.climbProSensitivity === "all" || partial.climbProSensitivity === "high"
          ? partial.climbProSensitivity
          : "medium",
      climbProUsageMode:
        partial.climbProUsageMode === "navigation" ? "navigation" : "always",
      climbProAlertEnabled:
        partial.climbProAlertEnabled !== undefined ? partial.climbProAlertEnabled : current.climbProAlertEnabled,
      groupRideRelayUrl:
        partial.groupRideRelayUrl !== undefined
          ? partial.groupRideRelayUrl.trim().slice(0, 200)
          : current.groupRideRelayUrl,
      groupRideDisplayName:
        partial.groupRideDisplayName !== undefined
          ? partial.groupRideDisplayName.trim().slice(0, 32)
          : current.groupRideDisplayName,
      // R1：自動計圈已停用，不接受任何啟用請求。
      lapEnabled: false,
      // R2／R5／R6：已移除介面的功能同樣不接受任何啟用請求。
      supplyReminderRepeatSec: 0,
      showWaterRefillSpots: false,
      showPhotoScenicSpots: false,
      autoLapDistanceKm: normalizeAutoLapDistanceKm(partial.autoLapDistanceKm ?? current.autoLapDistanceKm),
      defaultSportType: normalizeDefaultSportType(partial.defaultSportType ?? current.defaultSportType),
      appearanceMode: partial.appearanceMode === "light" || partial.appearanceMode === "dark" || partial.appearanceMode === "system"
        ? partial.appearanceMode
        : current.appearanceMode,
      languagePreference: isLanguagePreference(partial.languagePreference)
        ? partial.languagePreference
        : current.languagePreference,
      age: calculateAgeFromBirthday(birthday) ?? current.age,
      smartEnergySupplyEnabled: nextEnergySmartEnabled,
      smartWaterSupplyEnabled: nextWaterSmartEnabled,
      supplyCalculationMode: nextEnergySmartEnabled || nextWaterSmartEnabled ? "smart" : "custom" as SupplyCalculationMode,
      autoPersonalMetricsEnabled: true,
      autoRpeEnabled: true,
      touchGuardUnlockHoldMsSchemaVersion: partial.touchGuardUnlockHoldMs !== undefined
        ? TOUCH_GUARD_UNLOCK_HOLD_MS_SCHEMA_VERSION
        : current.touchGuardUnlockHoldMsSchemaVersion,
      // 使用者一旦手動調整這兩個秒數，就標記為新版，避免日後遷移再覆寫其選擇。
      rideIdleSecondsSchemaVersion:
        partial.touchGuardAutoRelockSec !== undefined || partial.autoRecenterSec !== undefined
          ? RIDE_IDLE_SECONDS_SCHEMA_VERSION
          : current.rideIdleSecondsSchemaVersion,
    };
    applySettings(next);
  }, [applySettings]);

  const resetAllSettings = useCallback(async () => {
    const next = createDefaultSettings();
    // 只覆寫設定專用 key；騎乘活動、軌跡、相片與活動統計使用其他本機資料，不會被清除。
    // 重設是破壞性操作，必須立即落地，不走去抖，並丟棄尚未寫入的待處理變更。
    if (persistTimerRef.current) {
      clearTimeout(persistTimerRef.current);
      persistTimerRef.current = null;
    }
    pendingPersistRef.current = null;
    settingsRef.current = next;
    setSettings(next);
    try {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch (error) {
      reportRecoverableIssue("[Settings] 重設本機設定失敗", error);
    }
  }, []);

  const updateNormalFields = useCallback(async (partial: Partial<NormalModeFields>) => {
    const current = settingsRef.current;
    applySettings({
      ...current,
      normalModeFields: { ...current.normalModeFields, ...partial },
    });
  }, [applySettings]);

  const updateSimplifiedFields = useCallback(async (partial: Partial<SimplifiedModeFields>) => {
    const current = settingsRef.current;
    applySettings({
      ...current,
      simplifiedModeFields: { ...current.simplifiedModeFields, ...partial },
    });
  }, [applySettings]);

  const updateFieldOrder = useCallback(async (order: NormalFieldKey[]) => {
    applySettings({ ...settingsRef.current, normalModeFieldOrder: order });
  }, [applySettings]);

  const updateSimplifiedFieldOrder = useCallback(async (order: SimplifiedFieldKey[]) => {
    applySettings({ ...settingsRef.current, simplifiedModeFieldOrder: order });
  }, [applySettings]);

  const addSupplyItem = useCallback(async (item: SupplyItem) => {
    const normalized = normalizeSupplyItems([item])[0];
    if (!normalized) return;
    const current = settingsRef.current;
    applySettings({
      ...current,
      supplyItems: [...current.supplyItems, normalized],
    });
  }, [applySettings]);

  const updateSupplyItem = useCallback(async (id: string, partial: Partial<SupplyItem>) => {
    const current = settingsRef.current;
    applySettings({
      ...current,
      supplyItems: current.supplyItems.flatMap((item) =>
        item.id === id ? normalizeSupplyItems([{ ...item, ...partial }]) : [item]
      ),
    });
  }, [applySettings]);

  const deleteSupplyItem = useCallback(async (id: string) => {
    const current = settingsRef.current;
    applySettings({
      ...current,
      supplyItems: current.supplyItems.filter((item) => item.id !== id),
    });
  }, [applySettings]);

  // Provider value 只在 settings 或任一更新函式身分改變時重建；
  // 更新函式皆為穩定身分，因此實際上只有 settings 變更才會讓消費者重繪。
  const contextValue = useMemo<SettingsContextValue>(
    () => ({
      settings,
      updateSettings,
      resetAllSettings,
      updateNormalFields,
      updateSimplifiedFields,
      updateFieldOrder,
      updateSimplifiedFieldOrder,
      addSupplyItem,
      updateSupplyItem,
      deleteSupplyItem,
    }),
    [
      settings,
      updateSettings,
      resetAllSettings,
      updateNormalFields,
      updateSimplifiedFields,
      updateFieldOrder,
      updateSimplifiedFieldOrder,
      addSupplyItem,
      updateSupplyItem,
      deleteSupplyItem,
    ],
  );

  return (
    <SettingsContext.Provider value={contextValue}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}
