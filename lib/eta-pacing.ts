/**
 * ETA 配速表（手動目標 ETA ＋ 預測 ETA ＋ 超前／落後監控 ＋ 滾動修正）純邏輯
 *
 * 核心原則（使用者 2026-11-03 規格）：
 * - **目標 ETA**＝使用者手動輸入的到達時間；**預測 ETA**＝App 依目前進度動態估算。
 *   兩者分開保存、分開顯示、分開比較。
 * - 滾動修正由使用者決定：五種模式（關閉／只修預測／建議修正／自動／混合），
 *   **預設不自動改手動目標**；自動修正有頻率上限（防抖）與鎖定保護。
 * - 時間一律以「當地當日分鐘數」（0–1439）表示，避免時區與跨日序列化問題。
 *
 * 依 `.clinerules` §3.1：顯式型別、不使用 `any`、純函式零 I/O、可單獨單元測試。
 * 依 `cline_docs/systemPatterns.md`：`lib/` 內一律用相對路徑 import。
 */

/** 最多休息點數（含終點）。 */
export const ETA_MAX_STOPS = 30;
/** 休息點名稱長度上限。 */
export const ETA_STOP_NAME_MAX_LENGTH = 60;
/** 備註長度上限。 */
export const ETA_NOTE_MAX_LENGTH = 120;
/** 單點停留時間上下限（分鐘）。 */
export const ETA_DWELL_MIN_MIN = 0;
export const ETA_DWELL_MAX_MIN = 240;
/** 超前／落後提示門檻上下限（分鐘）。 */
export const ETA_ALERT_THRESHOLD_MIN = 1;
export const ETA_ALERT_THRESHOLD_MAX = 60;
/** 建議／自動修正門檻上下限（分鐘）。 */
export const ETA_CORRECTION_THRESHOLD_MIN = 1;
export const ETA_CORRECTION_THRESHOLD_MAX = 120;
/** 自動修正頻率上限上下限（分鐘）。 */
export const ETA_AUTO_COOLDOWN_MIN_MIN = 5;
export const ETA_AUTO_COOLDOWN_MAX_MIN = 60;
/** 能力均速上下限（km/h）；0 代表未提供（不做可行性檢查）。 */
export const ETA_CAPABILITY_SPEED_MIN_KMH = 0;
export const ETA_CAPABILITY_SPEED_MAX_KMH = 60;
/** 修正歷史上限。 */
export const ETA_MAX_CORRECTIONS = 50;
/** 休息點累計距離必須嚴格遞增的最小間距（m）。 */
export const ETA_STOP_MIN_GAP_M = 100;
/** 判定「已通過休息點」的距離容差（m）。 */
export const ETA_STOP_PASS_EPSILON_M = 15;
/** 同一計畫兩次修正建議之間的最小間隔（防抖，ms）。 */
export const ETA_CORRECTION_MIN_INTERVAL_MS = 60_000;
/** 一天的分鐘數。 */
export const MINUTES_PER_DAY = 1_440;

/** 滾動修正模式。 */
export type EtaCorrectionMode =
  | "off" // 關閉修正（固定原計畫，只顯示超前／落後）
  | "predictOnly" // 只修正預測，不改目標
  | "suggest" // 建議修正（半自動，跳出確認）— 建議預設
  | "auto" // 自動滾動修正（依範圍自動改目標）
  | "hybrid"; // 自動修預測＋目標僅在使用者確認後變更

/** 修正套用範圍。 */
export type EtaCorrectionScope = "next" | "remaining" | "finish";

export interface EtaRestStop {
  id: string;
  name: string;
  /** 沿路線的累計距離（m）。 */
  cumulativeDistanceM: number;
  /** 手動目標到達時間（當日分鐘數 0–1439）；null＝未設定。 */
  targetArrivalMin: number | null;
  /** 目標停留時間（分鐘）。 */
  dwellMin: number;
  /** 備註（補給內容、集合點、廁所等）。 */
  note: string;
  /** 鎖定後滾動修正不得改變此點的目標時間。 */
  locked: boolean;
}

export interface EtaCorrectionRecord {
  id: string;
  atMs: number;
  stopId: string;
  stopName: string;
  /** 修正原因（人類可讀，例如「落後 15 分鐘」）。 */
  reason: string;
  oldTargetMin: number;
  newTargetMin: number;
  scope: EtaCorrectionScope;
}

export interface EtaPlan {
  id: string;
  name: string;
  /** 騎乘開始時間（當日分鐘數 0–1439）。 */
  startTimeMin: number;
  /** 休息點清單（依累計距離遞增；最後一站視為終點）。 */
  stops: EtaRestStop[];
  correctionMode: EtaCorrectionMode;
  /** 超前／落後提示門檻（分鐘）。 */
  alertThresholdMin: number;
  /** 建議／自動修正門檻（分鐘）。 */
  correctionThresholdMin: number;
  /** 自動修正頻率上限（分鐘）。 */
  autoCorrectionCooldownMin: number;
  /** 能力均速（km/h）；0＝未提供，不做可行性檢查。 */
  capabilitySpeedKmh: number;
  /** 修正歷史（最新在前）。 */
  corrections: EtaCorrectionRecord[];
  createdAtMs: number;
  updatedAtMs: number;
}

/** 區段目標推算結果。 */
export interface EtaSegmentTarget {
  fromStopId: string;
  toStopId: string;
  distanceM: number;
  /** 可用騎乘時間（分鐘）；任一端未設目標時為 null。 */
  availableMin: number | null;
  /** 所需平均速度（km/h）；availableMin 無效時為 null。 */
  requiredSpeedKmh: number | null;
  /** 是否在能力均速內（未提供能力時一律 true）。 */
  feasible: boolean;
  /** 不可行時的提示文字參數（所需速度）。 */
  requiredSpeedLabel: string;
}

/** 超前／落後狀態。 */
export type EtaPaceStatus = "ahead" | "onTime" | "behind";

export interface EtaStatusInput {
  /** 目前當地時間（當日分鐘數，可含小數）。 */
  nowMin: number;
  /** 目前累計距離（m）。 */
  distanceM: number;
  /** 用於預測的近期均速（km/h）；0 或 NaN 表示無法預測。 */
  projectedSpeedKmh: number;
}

export interface EtaStatus {
  stop: EtaRestStop;
  /** 目標到達時間（當日分鐘數）；未設定時為 null。 */
  targetMin: number | null;
  /** 預測到達時間（當日分鐘數）；無法預測時為 null。 */
  predictedMin: number | null;
  /** 預測 − 目標（分鐘）；正值＝落後、負值＝超前；任一端未知時為 null。 */
  diffMin: number | null;
  status: EtaPaceStatus;
  /** 距下一休息點剩餘距離（m）。 */
  remainingM: number;
  /** 若要準時到達，剩餘路段所需平均速度（km/h）；無法計算時為 null。 */
  requiredSpeedKmh: number | null;
  /** 是否達提示門檻（|diff| ≥ alertThresholdMin）。 */
  shouldAlert: boolean;
}

// ─── 時間工具 ────────────────────────────────────────────────────────────────

/** 把 "HH:mm"（或 "H:mm"）解析為當日分鐘數；不合法回 null。 */
export function parseClockToMin(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/** 把當日分鐘數格式化為 "HH:mm"；非法值回空字串。 */
export function formatEtaClock(min: unknown): string {
  const value = Number(min);
  if (!Number.isFinite(value)) return "";
  const normalized = ((Math.round(value) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/** 把當日分鐘數夾制回 0–1439（跨日以模除處理）。 */
export function normalizeDayMin(value: unknown): number | null {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return null;
  return ((Math.round(numeric) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

/** 由 Date 取得當地當日分鐘數。 */
export function dayMinFromDate(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

// ─── 正規化 ─────────────────────────────────────────────────────────────────

function finiteOr(value: unknown, fallback: number): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** 正規化休息點名稱。 */
export function normalizeEtaStopName(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, ETA_STOP_NAME_MAX_LENGTH);
}

/** 正規化備註。 */
export function normalizeEtaNote(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, ETA_NOTE_MAX_LENGTH);
}

/** 建立休息點；id 空白或距離非法回 null。 */
export function createEtaRestStop(input: {
  id: string;
  name?: unknown;
  cumulativeDistanceM: unknown;
  targetArrivalMin?: unknown;
  dwellMin?: unknown;
  note?: unknown;
  locked?: unknown;
}): EtaRestStop | null {
  if (typeof input.id !== "string" || input.id.length === 0) return null;
  const distance = finiteOr(input.cumulativeDistanceM, Number.NaN);
  if (!Number.isFinite(distance) || distance < 0) return null;
  const dwell = clamp(
    Math.round(finiteOr(input.dwellMin, 0)),
    ETA_DWELL_MIN_MIN,
    ETA_DWELL_MAX_MIN,
  );
  return {
    id: input.id,
    name: normalizeEtaStopName(input.name),
    cumulativeDistanceM: distance,
    targetArrivalMin: normalizeDayMin(input.targetArrivalMin),
    dwellMin: dwell,
    note: normalizeEtaNote(input.note),
    locked: input.locked === true,
  };
}

/** 解析休息點清單：壞資料略過、依累計距離排序、上限 ETA_MAX_STOPS。 */
export function normalizeEtaRestStops(value: unknown): EtaRestStop[] {
  if (!Array.isArray(value)) return [];
  const stops: EtaRestStop[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    const stop = createEtaRestStop({
      id: typeof raw.id === "string" ? raw.id : "",
      name: raw.name,
      cumulativeDistanceM: raw.cumulativeDistanceM,
      targetArrivalMin: raw.targetArrivalMin,
      dwellMin: raw.dwellMin,
      note: raw.note,
      locked: raw.locked,
    });
    if (stop) stops.push(stop);
  }
  stops.sort((a, b) => a.cumulativeDistanceM - b.cumulativeDistanceM);
  return stops.slice(0, ETA_MAX_STOPS);
}

const CORRECTION_MODES: readonly EtaCorrectionMode[] = [
  "off",
  "predictOnly",
  "suggest",
  "auto",
  "hybrid",
];

/** 正規化滾動修正模式；未知值回 "suggest"（最安全的建議預設）。 */
export function normalizeEtaCorrectionMode(value: unknown): EtaCorrectionMode {
  return typeof value === "string" && (CORRECTION_MODES as readonly string[]).includes(value)
    ? (value as EtaCorrectionMode)
    : "suggest";
}

function normalizeCorrectionRecord(value: unknown): EtaCorrectionRecord | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.id !== "string" || !raw.id) return null;
  if (typeof raw.stopId !== "string" || !raw.stopId) return null;
  const oldTarget = normalizeDayMin(raw.oldTargetMin);
  const newTarget = normalizeDayMin(raw.newTargetMin);
  if (oldTarget === null || newTarget === null) return null;
  const scope: EtaCorrectionScope =
    raw.scope === "remaining" || raw.scope === "finish" ? raw.scope : "next";
  return {
    id: raw.id,
    atMs: finiteOr(raw.atMs, 0),
    stopId: raw.stopId,
    stopName: normalizeEtaStopName(raw.stopName),
    reason: normalizeEtaNote(raw.reason),
    oldTargetMin: oldTarget,
    newTargetMin: newTarget,
    scope,
  };
}

/** 建立配速計畫；id 空白回 null。 */
export function createEtaPlan(input: {
  id: string;
  name?: unknown;
  startTimeMin?: unknown;
  stops?: unknown;
  correctionMode?: unknown;
  alertThresholdMin?: unknown;
  correctionThresholdMin?: unknown;
  autoCorrectionCooldownMin?: unknown;
  capabilitySpeedKmh?: unknown;
  corrections?: unknown;
  nowMs?: number;
}): EtaPlan | null {
  if (typeof input.id !== "string" || input.id.length === 0) return null;
  const now = Number.isFinite(input.nowMs) ? (input.nowMs as number) : Date.now();
  const startMin = normalizeDayMin(input.startTimeMin) ?? 8 * 60;
  return {
    id: input.id,
    name: normalizeEtaStopName(input.name) || "ETA",
    startTimeMin: startMin,
    stops: normalizeEtaRestStops(input.stops),
    correctionMode: normalizeEtaCorrectionMode(input.correctionMode),
    alertThresholdMin: clamp(
      Math.round(finiteOr(input.alertThresholdMin, 5)),
      ETA_ALERT_THRESHOLD_MIN,
      ETA_ALERT_THRESHOLD_MAX,
    ),
    correctionThresholdMin: clamp(
      Math.round(finiteOr(input.correctionThresholdMin, 10)),
      ETA_CORRECTION_THRESHOLD_MIN,
      ETA_CORRECTION_THRESHOLD_MAX,
    ),
    autoCorrectionCooldownMin: clamp(
      Math.round(finiteOr(input.autoCorrectionCooldownMin, 10)),
      ETA_AUTO_COOLDOWN_MIN_MIN,
      ETA_AUTO_COOLDOWN_MAX_MIN,
    ),
    capabilitySpeedKmh: clamp(
      finiteOr(input.capabilitySpeedKmh, 0),
      ETA_CAPABILITY_SPEED_MIN_KMH,
      ETA_CAPABILITY_SPEED_MAX_KMH,
    ),
    corrections: Array.isArray(input.corrections)
      ? (input.corrections
          .map(normalizeCorrectionRecord)
          .filter((record): record is EtaCorrectionRecord => record !== null) as EtaCorrectionRecord[])
      : [],
    createdAtMs: now,
    updatedAtMs: now,
  };
}

/** 解析計畫清單；壞資料略過。 */
export function normalizeEtaPlans(value: unknown): EtaPlan[] {
  if (!Array.isArray(value)) return [];
  const plans: EtaPlan[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    const plan = createEtaPlan({
      id: typeof raw.id === "string" ? raw.id : "",
      name: raw.name,
      startTimeMin: raw.startTimeMin,
      stops: raw.stops,
      correctionMode: raw.correctionMode,
      alertThresholdMin: raw.alertThresholdMin,
      correctionThresholdMin: raw.correctionThresholdMin,
      autoCorrectionCooldownMin: raw.autoCorrectionCooldownMin,
      capabilitySpeedKmh: raw.capabilitySpeedKmh,
      corrections: raw.corrections,
      nowMs: typeof raw.createdAtMs === "number" ? raw.createdAtMs : undefined,
    });
    if (!plan) continue;
    if (typeof raw.updatedAtMs === "number" && Number.isFinite(raw.updatedAtMs)) {
      plan.updatedAtMs = raw.updatedAtMs;
    }
    plans.push(plan);
  }
  return plans;
}

// ─── 順序與可行性檢查 ───────────────────────────────────────────────────────

export interface EtaSequenceIssue {
  stopId: string;
  stopName: string;
  /** 問題類型：時間順序錯誤／距離順序錯誤。 */
  kind: "timeOrder" | "distanceOrder";
  detail: string;
}

/**
 * 檢查手動目標時間與累計距離的先後順序。
 *
 * 規則（使用者規格 §5）：不允許後一個休息點的目標時間早於前一個（含停留）；
 * 距離必須嚴格遞增（至少 ETA_STOP_MIN_GAP_M）。
 */
export function validateEtaPlanSequence(plan: EtaPlan): EtaSequenceIssue[] {
  const issues: EtaSequenceIssue[] = [];
  for (let index = 1; index < plan.stops.length; index += 1) {
    const prev = plan.stops[index - 1];
    const current = plan.stops[index];
    if (current.cumulativeDistanceM - prev.cumulativeDistanceM < ETA_STOP_MIN_GAP_M) {
      issues.push({
        stopId: current.id,
        stopName: current.name,
        kind: "distanceOrder",
        detail: "distance",
      });
    }
    if (prev.targetArrivalMin !== null && current.targetArrivalMin !== null) {
      const prevDeparture = prev.targetArrivalMin + prev.dwellMin;
      if (current.targetArrivalMin < prevDeparture) {
        issues.push({
          stopId: current.id,
          stopName: current.name,
          kind: "timeOrder",
          detail: "time",
        });
      }
    }
  }
  return issues;
}

/** 逐區段推算目標：可用時間、所需均速、可行性。 */
export function computeSegmentTargets(plan: EtaPlan): EtaSegmentTarget[] {
  const segments: EtaSegmentTarget[] = [];
  for (let index = 1; index < plan.stops.length; index += 1) {
    const from = plan.stops[index - 1];
    const to = plan.stops[index];
    const distanceM = to.cumulativeDistanceM - from.cumulativeDistanceM;
    let availableMin: number | null = null;
    let requiredSpeedKmh: number | null = null;
    if (from.targetArrivalMin !== null && to.targetArrivalMin !== null) {
      const raw = to.targetArrivalMin - (from.targetArrivalMin + from.dwellMin);
      if (raw > 0) {
        availableMin = raw;
        if (distanceM > 0) {
          requiredSpeedKmh = distanceM / 1_000 / (raw / 60);
        }
      }
    }
    const capability = plan.capabilitySpeedKmh;
    const feasible =
      requiredSpeedKmh === null || capability <= 0 ? true : requiredSpeedKmh <= capability;
    segments.push({
      fromStopId: from.id,
      toStopId: to.id,
      distanceM,
      availableMin,
      requiredSpeedKmh,
      feasible,
      requiredSpeedLabel:
        requiredSpeedKmh === null ? "" : requiredSpeedKmh.toFixed(1),
    });
  }
  return segments;
}

// ─── 即時狀態：下一休息點、預測 ETA、超前／落後 ─────────────────────────────

/** 找出下一個未通過的休息點（累計距離大於目前位置＋容差）；沒有回 null。 */
export function resolveNextStop(
  plan: EtaPlan,
  distanceM: number,
): EtaRestStop | null {
  if (!Number.isFinite(distanceM)) return null;
  for (const stop of plan.stops) {
    if (stop.cumulativeDistanceM > distanceM + ETA_STOP_PASS_EPSILON_M) return stop;
  }
  return null;
}

/**
 * 解析目前騎乘對「下一個休息點」的超前／落後狀態。
 *
 * - 預測 ETA＝nowMin ＋ 剩餘距離 ÷ projectedSpeedKmh。
 * - diffMin＝預測 − 目標；正值落後、負值超前。
 * - requiredSpeedKmh＝若要準時到達，剩餘路段所需均速。
 */
export function resolveEtaStatus(plan: EtaPlan, input: EtaStatusInput): EtaStatus | null {
  const stop = resolveNextStop(plan, input.distanceM);
  if (!stop) return null;
  const nowMin = Number(input.nowMin);
  const remainingM = Math.max(0, stop.cumulativeDistanceM - input.distanceM);
  const speed = Number(input.projectedSpeedKmh);
  const canProject = Number.isFinite(speed) && speed > 0.5 && Number.isFinite(nowMin);

  const predictedMin = canProject
    ? normalizeDayMin(nowMin + (remainingM / 1_000 / speed) * 60)
    : null;
  const targetMin = stop.targetArrivalMin;

  let diffMin: number | null = null;
  if (predictedMin !== null && targetMin !== null) {
    diffMin = predictedMin - targetMin;
  }

  let status: EtaPaceStatus = "onTime";
  if (diffMin !== null) {
    const threshold = plan.alertThresholdMin;
    if (diffMin > threshold) status = "behind";
    else if (diffMin < -threshold) status = "ahead";
  }

  let requiredSpeedKmh: number | null = null;
  if (targetMin !== null && canProject) {
    const remainingMin = targetMin - nowMin;
    if (remainingMin > 0 && remainingM > 0) {
      requiredSpeedKmh = remainingM / 1_000 / (remainingMin / 60);
    }
  }

  return {
    stop,
    targetMin,
    predictedMin,
    diffMin,
    status,
    remainingM,
    requiredSpeedKmh,
    shouldAlert: diffMin !== null && Math.abs(diffMin) >= plan.alertThresholdMin,
  };
}

/** 追趕所需速度的文字值（供語音與顯示共用）。 */
export function formatRequiredSpeedKmh(speedKmh: number | null): string {
  if (speedKmh === null || !Number.isFinite(speedKmh)) return "";
  return speedKmh.toFixed(1);
}

// ─── 滾動修正 ───────────────────────────────────────────────────────────────

export interface EtaCorrectionProposal {
  stop: EtaRestStop;
  /** 建議的新目標時間（當日分鐘數）。 */
  suggestedTargetMin: number;
  /** 目前偏差（分鐘；正＝落後）。 */
  diffMin: number;
}

/**
 * 是否應提出修正建議（防抖＋門檻＋模式閘門）。
 *
 * - 模式必須是 suggest／auto／hybrid（off 與 predictOnly 不改目標）。
 * - |diff| ≥ correctionThresholdMin。
 * - 距上次修正至少 autoCorrectionCooldownMin 分鐘（防抖：避免目標一直跳動）。
 * - 目標休息點未鎖定。
 */
export function shouldProposeEtaCorrection(
  plan: EtaPlan,
  status: EtaStatus,
  lastCorrectionAtMs: number,
  nowMs: number,
): boolean {
  if (
    plan.correctionMode !== "suggest" &&
    plan.correctionMode !== "auto" &&
    plan.correctionMode !== "hybrid"
  ) {
    return false;
  }
  if (status.diffMin === null) return false;
  if (Math.abs(status.diffMin) < plan.correctionThresholdMin) return false;
  if (status.stop.locked) return false;
  const cooldownMs = plan.autoCorrectionCooldownMin * 60_000;
  if (Number.isFinite(lastCorrectionAtMs) && nowMs - lastCorrectionAtMs < cooldownMs) {
    return false;
  }
  return true;
}

/** 產生修正建議（新目標＝原目標＋偏差，四捨五入到分鐘）。 */
export function buildEtaCorrectionProposal(
  plan: EtaPlan,
  status: EtaStatus,
): EtaCorrectionProposal | null {
  if (status.diffMin === null || status.targetMin === null) return null;
  if (status.stop.locked) return null;
  const suggested = normalizeDayMin(status.targetMin + Math.round(status.diffMin));
  if (suggested === null) return null;
  return {
    stop: status.stop,
    suggestedTargetMin: suggested,
    diffMin: status.diffMin,
  };
}

/**
 * 套用修正：把指定範圍的休息點目標時間平移 delta 分鐘。
 *
 * - `next`：只修目標休息點。
 * - `remaining`：目標休息點＋後續所有未鎖定休息點（同一 delta 順延）。
 * - `finish`：只修最後一站（終點）。
 *
 * 鎖定的休息點一律不動。回傳新計畫與修正紀錄（原計畫不被修改）。
 */
export function applyEtaCorrection(
  plan: EtaPlan,
  input: {
    stopId: string;
    deltaMin: number;
    scope: EtaCorrectionScope;
    reason: string;
    nowMs: number;
  },
): { plan: EtaPlan; record: EtaCorrectionRecord | null } {
  const delta = Math.round(Number(input.deltaMin));
  if (!Number.isFinite(delta) || delta === 0) {
    return { plan, record: null };
  }
  const index = plan.stops.findIndex((stop) => stop.id === input.stopId);
  if (index < 0) return { plan, record: null };
  const anchor = plan.stops[index];

  const shiftSet = new Set<string>();
  if (input.scope === "next") {
    shiftSet.add(anchor.id);
  } else if (input.scope === "remaining") {
    for (let i = index; i < plan.stops.length; i += 1) shiftSet.add(plan.stops[i].id);
  } else {
    const last = plan.stops[plan.stops.length - 1];
    if (last) shiftSet.add(last.id);
  }

  let firstOld = 0;
  let firstNew = 0;
  let firstShiftedId = anchor.id;
  let shiftedName = anchor.name;
  let shifted = false;
  const stops = plan.stops.map((stop) => {
    if (!shiftSet.has(stop.id) || stop.locked || stop.targetArrivalMin === null) {
      return stop;
    }
    const next = normalizeDayMin(stop.targetArrivalMin + delta);
    if (next === null || next === stop.targetArrivalMin) return stop;
    if (!shifted) {
      firstOld = stop.targetArrivalMin;
      firstNew = next;
      firstShiftedId = stop.id;
      shiftedName = stop.name;
      shifted = true;
    }
    return { ...stop, targetArrivalMin: next };
  });

  if (!shifted) return { plan, record: null };

  const record: EtaCorrectionRecord = {
    id: `corr-${input.nowMs}-${firstShiftedId}`,
    atMs: input.nowMs,
    stopId: firstShiftedId,
    stopName: shiftedName,
    reason: input.reason.slice(0, ETA_NOTE_MAX_LENGTH),
    oldTargetMin: firstOld,
    newTargetMin: firstNew,
    scope: input.scope,
  };

  const corrections = [record, ...plan.corrections].slice(0, ETA_MAX_CORRECTIONS);
  return {
    plan: { ...plan, stops, corrections, updatedAtMs: input.nowMs },
    record,
  };
}

/** 修正歷史最新一筆（供一鍵復原）。 */
export function resolveLastEtaCorrection(plan: EtaPlan): EtaCorrectionRecord | null {
  return plan.corrections[0] ?? null;
}

/**
 * 復原最後一筆修正：把該筆紀錄涉及的範圍平移回反向 delta。
 * 回傳新計畫（原計畫不被修改）；沒有可復原項目時回原計畫。
 */
export function undoLastEtaCorrection(plan: EtaPlan, nowMs: number): EtaPlan {
  const last = resolveLastEtaCorrection(plan);
  if (!last) return plan;
  const delta = last.newTargetMin - last.oldTargetMin;
  if (delta === 0) return plan;
  const index = plan.stops.findIndex((stop) => stop.id === last.stopId);
  if (index < 0) return plan;
  const anchor = plan.stops[index];

  const shiftSet = new Set<string>();
  if (last.scope === "next") {
    shiftSet.add(anchor.id);
  } else if (last.scope === "remaining") {
    for (let i = index; i < plan.stops.length; i += 1) shiftSet.add(plan.stops[i].id);
  } else {
    const lastStop = plan.stops[plan.stops.length - 1];
    if (lastStop) shiftSet.add(lastStop.id);
  }

  const stops = plan.stops.map((stop) => {
    if (!shiftSet.has(stop.id) || stop.locked || stop.targetArrivalMin === null) return stop;
    const restored = normalizeDayMin(stop.targetArrivalMin - delta);
    if (restored === null) return stop;
    return { ...stop, targetArrivalMin: restored };
  });

  return {
    ...plan,
    stops,
    corrections: plan.corrections.slice(1),
    updatedAtMs: nowMs,
  };
}



