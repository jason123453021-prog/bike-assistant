/**
 * 智慧補給提醒的恢復判定（倒數制，R43）。
 *
 * R43 起改以**倒數到期**判定：每一輪開始時以當下的身體素質（體重／身高／年齡）、
 * 環境（溫／濕度、天氣代碼、日照、逆風、降雨）、騎乘強度（功率／FTP）、坡度、
 * 上一輪強度與暫停補償科學計算倒數長度（見 `lib/smart-supply-plan.ts` 的 `deriveCountdowns`）。
 * 倒數以**絕對時間**計時（暫停不停止），歸零即提醒；使用者確認後才重算下一輪。
 */

export function shouldRestoreBackgroundSupplyReminder(input: {
  persistedPending: boolean;
  /** 本輪倒數是否已到期。 */
  countdownDue: boolean;
  pendingInForeground: boolean;
}): boolean {
  return (
    !input.pendingInForeground &&
    (input.persistedPending || input.countdownDue)
  );
}

/** 倒數制：某一類別是否已到期（`dueAtMs` 缺值或非法時一律視為未到期）。 */
export function isSmartSupplyCountdownReached(input: {
  dueAtMs?: number | null;
  nowMs: number;
}): boolean {
  const dueAtMs = input.dueAtMs;
  if (typeof dueAtMs !== "number" || !Number.isFinite(dueAtMs)) return false;
  if (!Number.isFinite(input.nowMs)) return false;
  return input.nowMs >= dueAtMs;
}

/**
 * 回到前景時是否應重新開啟智慧補給彈窗。
 * 只有「本輪倒數已到期」且「前景沒有同類別待確認提醒」才恢復；
 * 背景殘留的旗標不再單獨構成開啟條件，避免還沒到時間就彈窗。
 */
export function resolveSmartSupplyCountdownRestore(input: {
  dueAtMs?: number | null;
  nowMs: number;
  pendingInForeground: boolean;
}): boolean {
  if (input.pendingInForeground) return false;
  return isSmartSupplyCountdownReached(input);
}

