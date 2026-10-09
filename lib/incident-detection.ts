/**
 * 事故偵測與救援（Incident Detection）
 *
 * 以加速度計的合成 G 值 ＋ 速度變化判斷是否發生摔車，並在確認視窗內未取消時發出警報。
 *
 * 狀態機（純函式、零 I/O）：
 * ```
 * idle ──(G ≥ 3.0)──▶ impact ──(靜止 ≥ 5 s)──▶ confirming ──(30 s 未取消)──▶ alert
 *                        │                          │
 *                        └──(速度恢復 ≥ 8 km/h)──────┘──(使用者取消)──▶ idle
 * ```
 * - `impact` 階段若速度恢復，視為誤判（例如手機掉落、過坑洞）→ 回到 `idle`。
 * - `confirming` 階段是給使用者的「我還好」取消視窗。
 * - `alert` 階段代表需要通知緊急聯絡人；只能由使用者取消。
 *
 * 本模組只負責判定；實際發送訊息由 UI 層以 `Linking`（`sms:`）執行。
 */

/** 觸發撞擊的合成 G 值門檻。 */
export const INCIDENT_IMPACT_G_THRESHOLD = 3;
/** 撞擊後需靜止多久才進入確認階段（ms）。 */
export const INCIDENT_STILLNESS_MS = 5_000;
/** 確認視窗長度（ms）；逾時未取消即發出警報。 */
export const INCIDENT_CONFIRM_WINDOW_MS = 30_000;
/** 速度恢復到此值以上視為誤判（km/h）。 */
export const INCIDENT_MOVEMENT_RESUME_KMH = 8;

export type IncidentPhase = "idle" | "impact" | "confirming" | "alert";

export interface IncidentDetectorState {
  phase: IncidentPhase;
  /** 撞擊發生的絕對時間（ms）；未發生時為 null。 */
  impactAtMs: number | null;
  /** 撞擊時的合成 G 值。 */
  impactG: number;
}

export interface IncidentSample {
  /** 加速度計合成 G 值（1 G = 靜止）。 */
  magnitudeG: number;
  /** 目前速度（km/h）。 */
  speedKmh: number;
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/** 建立初始狀態。 */
export function createIncidentDetectorState(): IncidentDetectorState {
  return { phase: "idle", impactAtMs: null, impactG: 0 };
}

/**
 * 以一個感測樣本推進狀態機。
 *
 * `nowMs` 為樣本時間；非有限值時沿用狀態中的 `impactAtMs`（不推進計時）。
 */
export function updateIncidentDetector(
  state: IncidentDetectorState,
  sample: IncidentSample,
  nowMs: number,
): IncidentDetectorState {
  const now = Number.isFinite(nowMs) ? nowMs : null;
  const magnitudeG = Math.max(0, finiteOr(sample.magnitudeG, 1));
  const speedKmh = Math.max(0, finiteOr(sample.speedKmh, 0));

  switch (state.phase) {
    case "idle": {
      if (magnitudeG < INCIDENT_IMPACT_G_THRESHOLD) return state;
      return {
        phase: "impact",
        impactAtMs: now,
        impactG: magnitudeG,
      };
    }
    case "impact": {
      // 速度恢復 → 誤判，回到 idle。
      if (speedKmh >= INCIDENT_MOVEMENT_RESUME_KMH) {
        return createIncidentDetectorState();
      }
      if (state.impactAtMs === null || now === null) return state;
      if (now - state.impactAtMs < INCIDENT_STILLNESS_MS) return state;
      return { ...state, phase: "confirming" };
    }
    case "confirming": {
      if (state.impactAtMs === null || now === null) return state;
      if (now - state.impactAtMs < INCIDENT_CONFIRM_WINDOW_MS) return state;
      return { ...state, phase: "alert" };
    }
    case "alert":
    default:
      return state;
  }
}

/** 使用者按下「我還好」：任何階段都回到 idle。 */
export function cancelIncident(
  _state: IncidentDetectorState,
): IncidentDetectorState {
  return createIncidentDetectorState();
}

/** 是否應發出警報（通知緊急聯絡人）。 */
export function shouldRaiseIncidentAlert(state: IncidentDetectorState): boolean {
  return state.phase === "alert";
}

/** 確認視窗剩餘秒數；不在確認階段時回 `null`。 */
export function incidentConfirmRemainingSec(
  state: IncidentDetectorState,
  nowMs: number,
): number | null {
  if (state.phase !== "confirming" || state.impactAtMs === null) return null;
  if (!Number.isFinite(nowMs)) return null;
  const elapsed = nowMs - state.impactAtMs;
  return Math.max(0, Math.ceil((INCIDENT_CONFIRM_WINDOW_MS - elapsed) / 1_000));
}

/**
 * 產生緊急聯絡人訊息內容（純字串，不含任何 I/O）。
 *
 * 座標缺值時只輸出「位置未知」，避免送出 `NaN`。
 */
export function buildIncidentMessage(input: {
  latitude: number | null;
  longitude: number | null;
  occurredAtMs: number;
  riderName?: string;
}): string {
  const hasLocation =
    input.latitude !== null &&
    input.longitude !== null &&
    Number.isFinite(input.latitude) &&
    Number.isFinite(input.longitude);
  const location = hasLocation
    ? `https://maps.google.com/?q=${input.latitude},${input.longitude}`
    : "位置未知";
  const time = Number.isFinite(input.occurredAtMs)
    ? new Date(input.occurredAtMs).toISOString()
    : "時間未知";
  const who = input.riderName ? `${input.riderName} ` : "";
  return `${who}可能發生騎乘事故，請立即聯繫確認。\n時間：${time}\n位置：${location}`;
}
