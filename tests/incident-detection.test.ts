import { describe, expect, it } from "vitest";
import {
  buildIncidentMessage,
  cancelIncident,
  createIncidentDetectorState,
  incidentConfirmRemainingSec,
  shouldRaiseIncidentAlert,
  updateIncidentDetector,
  INCIDENT_CONFIRM_WINDOW_MS,
  INCIDENT_IMPACT_G_THRESHOLD,
  INCIDENT_STILLNESS_MS,
} from "../lib/incident-detection";

const T0 = 1_700_000_000_000;
const still = { magnitudeG: 1, speedKmh: 0 };

describe("事故偵測與救援（狀態機）", () => {
  it("初始為 idle，且一般騎乘不會觸發", () => {
    let state = createIncidentDetectorState();
    expect(state.phase).toBe("idle");
    state = updateIncidentDetector(state, { magnitudeG: 1.5, speedKmh: 25 }, T0);
    expect(state.phase).toBe("idle");
    expect(shouldRaiseIncidentAlert(state)).toBe(false);
  });

  it("合成 G 值達門檻時進入 impact 並記錄撞擊時間", () => {
    const state = updateIncidentDetector(
      createIncidentDetectorState(),
      { magnitudeG: INCIDENT_IMPACT_G_THRESHOLD, speedKmh: 20 },
      T0,
    );
    expect(state.phase).toBe("impact");
    expect(state.impactAtMs).toBe(T0);
    expect(state.impactG).toBe(INCIDENT_IMPACT_G_THRESHOLD);
  });

  it("撞擊後速度恢復視為誤判，回到 idle", () => {
    let state = updateIncidentDetector(
      createIncidentDetectorState(),
      { magnitudeG: 4, speedKmh: 20 },
      T0,
    );
    state = updateIncidentDetector(state, { magnitudeG: 1, speedKmh: 12 }, T0 + 1_000);
    expect(state.phase).toBe("idle");
    expect(state.impactAtMs).toBeNull();
  });

  it("撞擊後靜止達門檻才進入 confirming", () => {
    let state = updateIncidentDetector(
      createIncidentDetectorState(),
      { magnitudeG: 4, speedKmh: 20 },
      T0,
    );
    state = updateIncidentDetector(state, still, T0 + INCIDENT_STILLNESS_MS - 1);
    expect(state.phase).toBe("impact");
    state = updateIncidentDetector(state, still, T0 + INCIDENT_STILLNESS_MS);
    expect(state.phase).toBe("confirming");
  });

  it("確認視窗逾時未取消才發出警報", () => {
    let state = updateIncidentDetector(
      createIncidentDetectorState(),
      { magnitudeG: 4, speedKmh: 20 },
      T0,
    );
    state = updateIncidentDetector(state, still, T0 + INCIDENT_STILLNESS_MS);
    state = updateIncidentDetector(
      state,
      still,
      T0 + INCIDENT_CONFIRM_WINDOW_MS - 1,
    );
    expect(state.phase).toBe("confirming");
    expect(shouldRaiseIncidentAlert(state)).toBe(false);

    state = updateIncidentDetector(state, still, T0 + INCIDENT_CONFIRM_WINDOW_MS);
    expect(state.phase).toBe("alert");
    expect(shouldRaiseIncidentAlert(state)).toBe(true);
  });

  it("使用者取消後回到 idle（任何階段皆可）", () => {
    let state = updateIncidentDetector(
      createIncidentDetectorState(),
      { magnitudeG: 4, speedKmh: 20 },
      T0,
    );
    state = updateIncidentDetector(state, still, T0 + INCIDENT_STILLNESS_MS);
    state = updateIncidentDetector(state, still, T0 + INCIDENT_CONFIRM_WINDOW_MS);
    expect(state.phase).toBe("alert");
    expect(cancelIncident(state).phase).toBe("idle");
  });

  it("確認視窗剩餘秒數只在 confirming 階段提供", () => {
    let state = createIncidentDetectorState();
    expect(incidentConfirmRemainingSec(state, T0)).toBeNull();
    state = updateIncidentDetector(state, { magnitudeG: 4, speedKmh: 20 }, T0);
    state = updateIncidentDetector(state, still, T0 + INCIDENT_STILLNESS_MS);
    expect(incidentConfirmRemainingSec(state, T0 + INCIDENT_STILLNESS_MS)).toBe(
      Math.ceil((INCIDENT_CONFIRM_WINDOW_MS - INCIDENT_STILLNESS_MS) / 1_000),
    );
    expect(incidentConfirmRemainingSec(state, Number.NaN)).toBeNull();
  });

  it("非有限值的樣本不會讓狀態機失控", () => {
    let state = updateIncidentDetector(
      createIncidentDetectorState(),
      { magnitudeG: Number.NaN, speedKmh: Number.NaN },
      T0,
    );
    expect(state.phase).toBe("idle");
    state = updateIncidentDetector(state, { magnitudeG: 4, speedKmh: 20 }, Number.NaN);
    expect(state.phase).toBe("impact");
    expect(state.impactAtMs).toBeNull();
    // 沒有撞擊時間時不得推進到 confirming。
    expect(updateIncidentDetector(state, still, T0).phase).toBe("impact");
  });

  it("緊急訊息含時間與位置連結；座標缺值時標示位置未知", () => {
    const withLocation = buildIncidentMessage({
      latitude: 25.033,
      longitude: 121.5654,
      occurredAtMs: T0,
      riderName: "小明",
    });
    expect(withLocation).toContain("小明");
    expect(withLocation).toContain("maps.google.com/?q=25.033,121.5654");
    expect(withLocation).toContain(new Date(T0).toISOString());

    const withoutLocation = buildIncidentMessage({
      latitude: null,
      longitude: null,
      occurredAtMs: Number.NaN,
    });
    expect(withoutLocation).toContain("位置未知");
    expect(withoutLocation).toContain("時間未知");
    expect(withoutLocation).not.toContain("NaN");
  });
});
