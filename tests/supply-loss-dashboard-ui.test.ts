import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const gpsHandlerSource = readFileSync(resolve(process.cwd(), "lib/use-gps-handler.ts"), "utf8").replace(/\s+/g, " ");

const mapSource = readFileSync(
  resolve(process.cwd(), "app/(tabs)/map.tsx"),
  "utf8",
)
  .replace(/\s+/g, " ")
  .replace(/\(\s+/g, "(")
  .replace(/\{\s+/g, "{")
  .replace(/<\s+/g, "<")
  .replace(/,\s*\}/g, "}")
  .replace(/,\s*\)/g, ")")
  .replace(/\s+\)/g, ")");
const modalSource = readFileSync(
  resolve(process.cwd(), "components/supply-modal.tsx"),
  "utf8",
);
const feedbackSource = readFileSync(
  resolve(process.cwd(), "lib/feedback-service.ts"),
  "utf8",
);
const settingsSource = readFileSync(
  resolve(process.cwd(), "app/(tabs)/settings.tsx"),
  "utf8",
);
const settingsContextSource = readFileSync(
  resolve(process.cwd(), "lib/settings-context.tsx"),
  "utf8",
);
const backgroundSource = readFileSync(
  resolve(process.cwd(), "lib/background-location.ts"),
  "utf8",
);

const backgroundStateSource = readFileSync(resolve(process.cwd(), "lib/background-state.ts"), "utf8");
const hydrationRecalculationSource = readFileSync(
  resolve(process.cwd(), "lib/hydration-recalculation.ts"),
  "utf8",
);
const supplyLossTextSource = readFileSync(
  resolve(process.cwd(), "components/supply-loss-text.tsx"),
  "utf8",
);
// R52：補給進度區塊（含流失量讀值）已抽成葉節點，主畫面不再訂閱高頻讀數。
const supplyProgressPanelSource = readFileSync(
  resolve(process.cwd(), "components/supply-progress-panel.tsx"),
  "utf8",
)
  .replace(/\s+/g, " ")
  .replace(/\(\s+/g, "(")
  .replace(/\{\s+/g, "{")
  .replace(/<\s+/g, "<")
  .replace(/,\s*\}/g, "}")
  .replace(/,\s*\)/g, ")")
  .replace(/\s+\)/g, ")");

describe("smart supply loss dashboard", () => {
  it("shows the live countdown and re-computes the round only after explicit confirmation", () => {
    // R52：倒數讀值與流失量讀值已移入補給進度葉節點（`components/supply-progress-panel.tsx`）。
    expect(supplyProgressPanelSource).toContain(
      't("dashboard.energyCountdownReadout"',
    );
    expect(supplyProgressPanelSource).toContain(
      't("dashboard.waterCountdownReadout"',
    );
    expect(supplyProgressPanelSource).toContain("lossText={calorieLossText}");
    expect(supplyProgressPanelSource).toContain("lossText={waterLossText}");
    expect(mapSource).toContain("restartSupplyCountdownRound");
    expect(mapSource).toContain(
      "const smartEnergySupplyEnabled = smartSupplyChannels.energy",
    );
    expect(mapSource).toContain(
      "const smartWaterSupplyEnabled = smartSupplyChannels.water",
    );
    expect(mapSource).toContain(
      'type === "calorie" ? smartEnergySupplyEnabled : smartWaterSupplyEnabled',
    );
    // 在 use-gps-handler.ts 中：`currentRound ?? createSupplyCountdownRound(supplyPlan, currentState.elapsed)`
    expect(gpsHandlerSource).toContain("currentRound ?? createSupplyCountdownRound(supplyPlan, currentState.elapsed)");
    // 舊版（R25 門檻制）的 API 不得再出現在地圖頁。
    expect(mapSource).not.toContain("createSmartSupplyCountdown");
    expect(mapSource).not.toContain("restartSmartSupplyCountdown");
    expect(mapSource).not.toContain("refreshSmartSupplyCountdown");
    expect(mapSource).not.toContain("SupplyCountdownText");
    expect(mapSource).not.toContain("isSupplyLossThresholdReached");
    expect(mapSource).not.toContain("resolveSupplyLossThresholds");
  });

  it("keeps the loss readout in a leaf node with no per-second timer and no pause-recovery buffers", () => {
    expect(mapSource).not.toContain("setSmartSupplyCountdownNowMs");
    expect(mapSource).not.toContain("smartSupplyCountdownNowMs");
    expect(mapSource).not.toContain("supplyRoundPauseRef");
    expect(mapSource).not.toContain("consumePausedRecoveryForNextRound");
    expect(supplyLossTextSource).toContain("if (lossText) {");
    expect(supplyLossTextSource).toContain("React.memo(SupplyLossText)");
    // R52：補給進度葉節點必須是 memo 葉節點，且不得自帶每秒計時器。
    expect(supplyProgressPanelSource).toContain(
      "memo(SupplyProgressPanelInner)",
    );
    expect(supplyProgressPanelSource).not.toContain("setInterval(");
    // 門檻制後不再有任何每秒計時器：累計流失量只在 GPS 取樣時更新。
    expect(supplyLossTextSource).not.toContain("setInterval");
    expect(supplyLossTextSource).not.toContain("smartSupplyCountdown");
    expect(backgroundSource).not.toContain("smartCalorieCountdownPausedTotalMs");
    expect(backgroundSource).not.toContain("isReliablyMovingForSupply");
  });

  it("initializes the first round threshold at ride start without waiting for the first accepted GPS sample", () => {
    expect(mapSource).toContain("getLastKnownPositionAsync({");
    expect(mapSource).toContain("maxAge: 2 * 60 * 1000,");
    expect(mapSource).toContain(
      "const initialSupplyPlanInput = buildInitialSupplyPlanInput({",
    );
    expect(mapSource).toContain(
      "const initialSupplyPlan = createSupplyPlan(initialSupplyPlanInput);",
    );
    expect(mapSource).toContain("resolveInitialWeather");
    expect(mapSource).toContain("setTimeout(() => resolve(null), 1_500)");
    expect(mapSource).toContain(
      'lastBackgroundRoundSnapshotRef.current = "";',
    );
    expect(mapSource).toContain(
      "syncSupplyCountdownRound(createSupplyCountdownRound(initialSupplyPlan, 0));",
    );
  });

  it("waits for weather and sensor inputs when starting the next smart-water round, then reuses the previous countdown", () => {
    expect(mapSource).toContain(
      "awaitHydrationInputs({weatherPromise, sensorPromise})",
    );
    expect(mapSource).toContain("void refreshSmartWaterRound(confirmedPlan");
    expect(mapSource).toContain(
      "waterCountdownSec: previousWaterDurationSec ?? confirmedPlan.waterCountdownSec",
    );
    expect(hydrationRecalculationSource).toContain(
      "Promise.all([input.weatherPromise, input.sensorPromise])",
    );
    expect(hydrationRecalculationSource).toContain(
      "HYDRATION_DATA_TIMEOUT_MS = 60 * 1000",
    );
  });

  it("uses a native modal over the map and omits amount guidance", () => {
    expect(modalSource).toContain("<Modal");
    expect(modalSource).toContain("hardwareAccelerated");
    expect(modalSource).toContain("getSupplyModalCopy(activeLanguage)");
    expect(modalSource).toContain("copy.energyBody");
    expect(modalSource).toContain("copy.waterBody");
    expect(modalSource).not.toContain("recommendedMl");
    expect(modalSource).not.toContain("recommendedEnergyKcal");
    expect(modalSource).not.toContain("recommendedCarbohydrateG");
    expect(modalSource).toContain("allowSnooze = true");
    expect(modalSource).toContain("{allowSnooze && (");
    // R57：補給 Modal 的 props 計算已抽離到 `components/supply-alert-modal.tsx`。
    const supplyAlertSource = readFileSync(
      resolve(process.cwd(), "components/supply-alert-modal.tsx"),
      "utf8",
    );
    expect(supplyAlertSource).toMatch(
      /allowSnooze=\{\s*\(!calorieAlert\s*\|\|\s*!smartEnergySupplyEnabled\)\s*&&\s*\(!waterAlert\s*\|\|\s*!smartWaterSupplyEnabled\)\s*\}/,
    );
  });

  it("renders energy and water together when both thresholds are reached, then allows either confirmation to keep the other pending", () => {
    // map.tsx 中的實際代碼包含 smartEnergySupplyEnabled 和 isSupplyCountdownDue
    expect(mapSource).toContain(
      "smartEnergySupplyEnabled && isSupplyCountdownDue(round, \"calorie\", nowMs) && !calorieReminderSentRef.current && !pendingCalorieRef.current",
    );
    expect(mapSource).toContain(
      "smartWaterSupplyEnabled && isSupplyCountdownDue(round, \"water\", nowMs) && !waterReminderSentRef.current && !pendingWaterRef.current",
    );
    expect(mapSource).toContain(
      "pendingCalorieRef.current = true; setCalorieAlert(true);",
    );
    expect(mapSource).toContain(
      "pendingWaterRef.current = true; setWaterAlert(true);",
    );
    expect(gpsHandlerSource).toContain('isSupplyCountdownDue(nextRound, "calorie")');
    expect(gpsHandlerSource).toContain('isSupplyCountdownDue(nextRound, "water")');
    expect(mapSource).toContain(
      'restartSupplyCountdownRound(supplyCountdownRoundRef.current, "calorie"',
    );
    expect(mapSource).toContain(
      'restartSupplyCountdownRound(supplyCountdownRoundRef.current, "water"',
    );
  });

  it("keeps dual-supply controls readable, scrollable, and independently accessible on smaller screens", () => {
    expect(modalSource).toContain("<ScrollView");
    expect(modalSource).toContain("contentContainerStyle={styles.cardContent}");
    expect(modalSource).toContain('maxHeight: "86%"');
    expect(modalSource).toContain("supplyStack");
    expect(modalSource).toContain("gap: 14");
    expect(modalSource).toContain("copy.energyConfirm");
    expect(modalSource).toContain("copy.waterConfirm");
    expect(modalSource).toContain("copy.energyRestart");
    expect(modalSource).toContain("copy.waterRestart");
    expect(modalSource).toContain("hitSlop={6}");
    expect(modalSource).toContain("energyButton");
    expect(modalSource).toContain("waterButton");
  });

  it("does not expose a settings-only supply modal preview", () => {
    expect(settingsSource).not.toContain("supplyPreview");
    expect(settingsSource).not.toContain("<SupplyModal");
    expect(settingsSource).not.toContain("預覽補給彈窗");
    expect(settingsSource).not.toContain("整合提醒類別");
    expect(modalSource).not.toContain("previewSummary");
  });

  it("removes the unconfirmed repeat reminder interval controls while exposing no preview or feedback test controls", () => {
    expect(settingsSource).not.toContain('label={t("settingsDetail.repeatReminder")}');
    expect(settingsSource).not.toContain('t("settingsDetail.repeatEdit")');
    expect(settingsSource).not.toContain("supply-repeat-quick-setting");
    expect(settingsSource).not.toContain("calorieRepeatUntilDismissed");
    expect(settingsSource).not.toContain("waterRepeatUntilDismissed");
    expect(settingsSource).not.toContain("PauseOnDownhill");
    expect(settingsSource).not.toContain("長下坡暫停提醒");
    expect(settingsSource).not.toContain("testPreviewAlertSound");
    expect(settingsSource).not.toContain("testCustomSupplyFeedback");
    expect(settingsSource).not.toContain("testSupplySoundAndSpeech");
    expect(settingsSource).not.toContain("previewControls={{");
    expect(modalSource).not.toContain("previewControls");
    expect(modalSource).not.toContain("測試震動");
    expect(modalSource).not.toContain("測試音效與語音");
    expect(modalSource).not.toContain("預覽提醒設定");
  });

  it("uses the shared reminder interval for smart, interval, and custom supply alerts", () => {
    expect(mapSource).toContain(
      "// 唯一的重複提醒間隔：0 代表關閉，正值同時套用能量與補水。",
    );
    expect(mapSource).not.toContain("calorieRepeatUntilDismissed");
    expect(mapSource).not.toContain("waterRepeatUntilDismissed");
  });

  it("provides a master supply switch that stops foreground and background reminders while preserving user preferences", () => {
    expect(settingsContextSource).toContain("supplyReminderEnabled: boolean");
    expect(settingsContextSource).toContain("supplyReminderEnabled: true");
    expect(settingsContextSource).toContain(
      "supplyReminderEnabled: saved.supplyReminderEnabled !== false",
    );
    expect(settingsSource).toContain(
      'label={t("settingsDetail.enableSupplyReminders")}',
    );
    expect(settingsSource).toContain("disabled={supplyControlsDisabled}");
    expect(settingsSource).toContain(
      "const supplyControlsDisabled = !settings.supplyReminderEnabled",
    );
    expect(mapSource).toContain("clearAllActiveSupplyReminders");
    expect(mapSource).toContain("if (!settings.supplyReminderEnabled) return;");
    expect(mapSource).toContain("setBackgroundSupplyReminderEnabled(false)");
    expect(mapSource).toContain(
      "settings.supplyReminderEnabled && bgState && bgState.supplyReminderEnabled !== false",
    );
    expect(backgroundStateSource).toContain("supplyReminderEnabled?: boolean");
    expect(backgroundSource).toContain(
      "const supplyReminderEnabled = state.supplyReminderEnabled !== false",
    );
    expect(backgroundSource).toContain("setBackgroundSupplyReminderEnabled");
    expect(feedbackSource).toContain("clearAllSupplyNotifications");
    expect(feedbackSource).toContain('data?.type === "supply_reminder"');
  });

  it("restores background or lock-screen expired countdowns on foreground without requiring new GPS points", () => {
    expect(mapSource).toContain(
      "const backgroundSmartChannels = resolveSmartSupplyChannels(bgState)",
    );
    expect(mapSource).toContain("resolveSmartSupplyCountdownRestore");
    expect(mapSource).toContain(
      "dueAtMs: bgState.smartCalorieCountdownDueAtMs",
    );
    expect(mapSource).toContain("dueAtMs: bgState.smartWaterCountdownDueAtMs");
    expect(mapSource).toContain("pendingInForeground: pendingCalorieRef.current");
    expect(mapSource).toContain("pendingInForeground: pendingWaterRef.current");
    expect(mapSource).toContain("updateBackgroundSmartSupplyRound");
    expect(mapSource).toContain("setBackgroundSupplyReminderPending");
  });

  it("schedules a local notification at the countdown expiry so background reminders fire on time", () => {
    expect(feedbackSource).toContain("clearSmartSupplyDueNotification");
    expect(feedbackSource).toContain("showSupplyNotification");
    expect(feedbackSource).toContain("scheduleSmartSupplyDueNotification");
    expect(feedbackSource).toContain("SchedulableTriggerInputTypes.DATE");
    expect(mapSource).toContain("scheduleSmartSupplyDueNotification");
    expect(mapSource).toContain("void clearAllSupplyNotifications();");
    // 背景任務以到期時間判定，並保存到期點供行程被回收後還原。
    expect(backgroundSource).toContain("isSmartSupplyCountdownReached({");
    expect(backgroundSource).toContain("smartCalorieCountdownDueAtMs");
    expect(backgroundSource).toContain("smartWaterCountdownDueAtMs");
  });
});
