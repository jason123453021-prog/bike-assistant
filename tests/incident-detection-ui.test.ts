import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = resolve(__dirname, "..");
const mapSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/map.tsx"),
  "utf8",
);
const bannerSource = readFileSync(
  resolve(projectRoot, "components/incident-alert-banner.tsx"),
  "utf8",
);
const settingsSource = readFileSync(
  resolve(projectRoot, "app/(tabs)/settings.tsx"),
  "utf8",
);
const settingsContextSource = readFileSync(
  resolve(projectRoot, "lib/settings-context.tsx"),
  "utf8",
);

describe("摔車偵測 UI 接線（R61）", () => {
  it("設定新增 incidentDetectionEnabled 與 emergencyContactPhone", () => {
    expect(settingsContextSource).toContain("incidentDetectionEnabled: boolean");
    expect(settingsContextSource).toContain("emergencyContactPhone: string");
    expect(settingsContextSource).toContain("incidentDetectionEnabled: true");
    expect(settingsContextSource).toContain('emergencyContactPhone: ""');
    // 舊資料沒有此欄位時預設開啟（只有明確 false 才關閉）。
    expect(settingsContextSource).toContain(
      "saved.incidentDetectionEnabled !== false",
    );
  });

  it("設定頁提供開關與緊急聯絡人輸入", () => {
    expect(settingsSource).toContain('t("settingsDetail.incidentDetection")');
    expect(settingsSource).toContain(
      't("settingsDetail.incidentDetectionEnabled")',
    );
    expect(settingsSource).toContain('t("settingsDetail.emergencyContact")');
    expect(settingsSource).toContain("keyboardType=\"phone-pad\"");
    expect(settingsSource).toContain("emergencyContactPhone: text");
  });

  it("map.tsx 以 100 ms 加速度計訂閱餵入狀態機（與自動暫停的 500 ms 分開）", () => {
    expect(mapSource).toContain("Accelerometer.setUpdateInterval(100)");
    expect(mapSource).toContain("updateIncidentDetector(");
    expect(mapSource).toContain("createIncidentDetectorState()");
    expect(mapSource).toContain("settings.incidentDetectionEnabled");
  });

  it("確認視窗有每秒節拍，且只在 confirming 階段運作", () => {
    expect(mapSource).toContain('if (incidentPhase !== "confirming") return;');
    expect(mapSource).toContain("incidentConfirmRemainingSec(");
  });

  it("救援動作使用 Linking（tel:112 與 sms:）且失敗會回報", () => {
    expect(mapSource).toContain('Linking.openURL("tel:112")');
    expect(mapSource).toContain("sms:${phone}");
    expect(mapSource).toContain("buildIncidentMessage(");
    expect(mapSource).toContain("[Incident] 撥打緊急電話失敗");
    expect(mapSource).toContain("[Incident] 傳送事故簡訊失敗");
  });

  it("警示橫幅為 memo 純呈現且不自帶計時器", () => {
    expect(bannerSource).toContain("export const IncidentAlertBanner = memo(");
    expect(bannerSource).not.toContain("setInterval(");
    expect(bannerSource).not.toContain("setTimeout(");
    expect(bannerSource).toContain('accessibilityRole="alert"');
  });

  it("未設定緊急聯絡人時停用簡訊按鈕", () => {
    expect(bannerSource).toContain("disabled={!hasEmergencyContact}");
    expect(mapSource).toContain(
      "hasEmergencyContact={settings.emergencyContactPhone.trim().length > 0}",
    );
  });
});
