/**
 * 推力比（功率體重比，W/kg）純邏輯模組（R108）
 *
 * 推力比 ＝ 功率（W）÷ 體重（kg），排除體重差異後讓不同體型騎手的能力
 * 站在同一基準比較；爬坡時重力是主要阻力，推力比是預測爬坡表現的金標準。
 *
 * 對照 Garmin Connect 的 FTP W/kg 量表（簡化為每 1 W/kg 一級的通用分級）：
 * 未訓練 < 2、初學 2–3、中階 3–4、進階 4–5、精英 5–6、職業級 ≥ 6。
 *
 * 依 `.clinerules` §4.1：所有計算都在 `lib/` 純函式，UI 只負責呈現。
 */

/** 體重安全夾圍（kg）；超出視為設定錯誤，回 null 而非產生離譜數值。 */
export const POWER_TO_WEIGHT_MIN_WEIGHT_KG = 20;
export const POWER_TO_WEIGHT_MAX_WEIGHT_KG = 250;
/** 功率安全上限（W）；虛擬功率模型已夾制，此處為最後防線。 */
export const POWER_TO_WEIGHT_MAX_POWER_W = 3000;

export interface PowerToWeightLevel {
  /** i18n key（`settingsDetail.levelXxx`）。 */
  key: string;
  /** Garmin Connect 量表色系。 */
  color: string;
}

/** 等級門檻由高到低排列；第一個符合者即為所屬等級。 */
const LEVEL_THRESHOLDS: readonly {
  minWkg: number;
  key: string;
  color: string;
}[] = [
  { minWkg: 6, key: "settingsDetail.levelPro", color: "#FF2D55" },
  { minWkg: 5, key: "settingsDetail.levelExpert", color: "#AF52DE" },
  { minWkg: 4, key: "settingsDetail.levelAdvanced", color: "#007AFF" },
  { minWkg: 3, key: "settingsDetail.levelIntermediate", color: "#34C759" },
  { minWkg: 2, key: "settingsDetail.levelBeginner", color: "#FFCC00" },
  { minWkg: 0, key: "settingsDetail.levelUntrained", color: "#8E8E93" },
];

function isValidPowerToWeightInput(powerW: number, weightKg: number): boolean {
  if (!Number.isFinite(powerW) || !Number.isFinite(weightKg)) return false;
  if (weightKg < POWER_TO_WEIGHT_MIN_WEIGHT_KG) return false;
  if (weightKg > POWER_TO_WEIGHT_MAX_WEIGHT_KG) return false;
  if (powerW < 0 || powerW > POWER_TO_WEIGHT_MAX_POWER_W) return false;
  return true;
}

/**
 * 即時推力比（W/kg）。
 *
 * 體重超出安全範圍、功率為 NaN／負值或超過上限時回 `null`（顯示端以 `--` 呈現）。
 */
export function calculatePowerToWeightWkg(
  powerW: number,
  weightKg: number,
): number | null {
  if (!isValidPowerToWeightInput(powerW, weightKg)) return null;
  return powerW / weightKg;
}

/** FTP 推力比（W/kg）——一小時可維持的最大可持續推力比，耐力基準值。 */
export function resolveFtpWkg(
  ftpW: number,
  weightKg: number,
): number | null {
  return calculatePowerToWeightWkg(ftpW, weightKg);
}

/** 依 FTP W/kg 對照 Garmin 式量表回傳能力等級；無效輸入回 `null`。 */
export function resolvePowerToWeightLevel(
  wkg: number | null,
): PowerToWeightLevel | null {
  if (wkg === null || !Number.isFinite(wkg) || wkg < 0) return null;
  return (
    LEVEL_THRESHOLDS.find((level) => wkg >= level.minWkg) ??
    LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1] ??
    null
  );
}

/** 格式化推力比；`null` 顯示 `--`（與儀表板其他欄位的缺值慣例一致）。 */
export function formatPowerToWeightWkg(
  wkg: number | null,
  digits = 2,
): string {
  if (wkg === null || !Number.isFinite(wkg)) return "--";
  return wkg.toFixed(digits);
}
