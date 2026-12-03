import { describe, expect, it } from "vitest";
import {
  evaluateTrackPoint,
  evaluateTrackPointWithStartConfirmation,
  filterTrackPointBatch,
  TRACK_RESUME_GAP_MS,
} from "../lib/track-point-quality";

const origin = { latitude: 25.0478, longitude: 121.5319, timestamp: 1_000, accuracy: 8 };

describe("背景與鎖定螢幕軌跡品質", () => {
  it("拒絕低精度、倒退時間與短時間不合理高速跳點", () => {
    expect(evaluateTrackPoint(origin, { ...origin, latitude: 25.048, timestamp: 2_000, accuracy: 120 })).toMatchObject({ accepted: false, reason: "poor-accuracy" });
    expect(evaluateTrackPoint(origin, { ...origin, latitude: 25.048, timestamp: 900, accuracy: 8 })).toMatchObject({ accepted: false, reason: "stale-timestamp" });
    expect(evaluateTrackPoint(origin, { latitude: 25.1478, longitude: 121.5319, timestamp: 2_000, accuracy: 8 })).toMatchObject({ accepted: false, reason: "impossible-speed" });
  });

  it("在鎖定期間的長中斷後保留可靠新點但開啟安全斷點", () => {
    const resumed = evaluateTrackPoint(origin, {
      latitude: 25.0678,
      longitude: 121.5319,
      timestamp: origin.timestamp + TRACK_RESUME_GAP_MS + 1,
      accuracy: 9,
    });
    expect(resumed).toMatchObject({ accepted: true, segmentStart: true, reason: "resume-gap" });
  });

  it("排序背景批次、排除壞點，並保留既有或新產生的安全斷點", () => {
    const points = filterTrackPointBatch([
      { latitude: 25.0678, longitude: 121.5319, timestamp: 80_000, accuracy: 9, segmentStart: true },
      { latitude: 25.0479, longitude: 121.5319, timestamp: 2_000, accuracy: 7 },
      { latitude: 25.1478, longitude: 121.5319, timestamp: 3_000, accuracy: 7 },
    ], origin);
    expect(points).toHaveLength(2);
    expect(points[0].timestamp).toBe(2_000);
    expect(points[1]).toMatchObject({ timestamp: 80_000, segmentStart: true });
  });
});

describe("R78：騎乘軌跡起點確認", () => {
  // 0.00027 度緯度 ≈ 30 m；0.005 度 ≈ 555 m。
  const firstFix = { latitude: 25.0478, longitude: 121.5319, timestamp: 1_000, accuracy: 10 };
  const nearbyFix = { latitude: 25.04807, longitude: 121.5319, timestamp: 4_000, accuracy: 10 };
  const jumpFix = { latitude: 25.0528, longitude: 121.5319, timestamp: 4_000, accuracy: 10 };

  it("第一個可信樣本先暫存為候選，不寫入軌跡", () => {
    const result = evaluateTrackPointWithStartConfirmation({
      confirmed: false,
      pending: null,
      anchor: null,
      candidate: firstFix,
    });
    expect(result.decision).toMatchObject({ accepted: false, reason: "start-pending" });
    expect(result.confirmed).toBe(false);
    expect(result.pending).toEqual(firstFix);
  });

  it("下一個樣本落在確認半徑內才確認起點並開始寫入軌跡", () => {
    const result = evaluateTrackPointWithStartConfirmation({
      confirmed: false,
      pending: firstFix,
      anchor: null,
      candidate: nearbyFix,
    });
    expect(result.decision.accepted).toBe(true);
    expect(result.confirmed).toBe(true);
    expect(result.pending).toBeNull();
  });

  it("下一個樣本超出半徑視為跳點：以新樣本取代候選，不畫直線", () => {
    const result = evaluateTrackPointWithStartConfirmation({
      confirmed: false,
      pending: firstFix,
      anchor: null,
      candidate: jumpFix,
    });
    expect(result.decision).toMatchObject({ accepted: false, reason: "start-jump" });
    expect(result.confirmed).toBe(false);
    expect(result.pending).toEqual(jumpFix);
  });

  it("靜止出發（兩樣本位置一致）視為確認，本樣本即為軌跡起點", () => {
    const result = evaluateTrackPointWithStartConfirmation({
      confirmed: false,
      pending: firstFix,
      anchor: null,
      candidate: { ...firstFix, timestamp: 4_000 },
    });
    expect(result.decision.accepted).toBe(true);
    expect(result.confirmed).toBe(true);
    expect(result.pending).toBeNull();
  });

  it("精度不合格的樣本沿用原拒絕決策，候選維持不變", () => {
    const result = evaluateTrackPointWithStartConfirmation({
      confirmed: false,
      pending: null,
      anchor: null,
      candidate: { ...firstFix, accuracy: 120 },
    });
    expect(result.decision).toMatchObject({ accepted: false, reason: "poor-accuracy" });
    expect(result.pending).toBeNull();
  });

  it("已確認（或已有錨點）時行為與 evaluateTrackPoint 完全一致", () => {
    const result = evaluateTrackPointWithStartConfirmation({
      confirmed: true,
      pending: null,
      anchor: origin,
      candidate: { ...origin, latitude: 25.048, timestamp: 2_000, accuracy: 120 },
    });
    expect(result.decision).toEqual(evaluateTrackPoint(origin, { ...origin, latitude: 25.048, timestamp: 2_000, accuracy: 120 }));
    expect(result.confirmed).toBe(true);
  });

  it("時間戳回退的確認樣本不確認起點，候選保留", () => {
    const result = evaluateTrackPointWithStartConfirmation({
      confirmed: false,
      pending: firstFix,
      anchor: null,
      candidate: { ...nearbyFix, timestamp: 900 },
    });
    expect(result.decision).toMatchObject({ accepted: false, reason: "stale-timestamp" });
    expect(result.confirmed).toBe(false);
    expect(result.pending).toEqual(firstFix);
  });
});
