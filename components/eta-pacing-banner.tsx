/**
 * EtaPacingBanner（本輪新增）
 *
 * ETA 配速表騎乘中橫幅：浮動在**地圖上方**，顯示「下一個休息點」的
 * 目標 ETA（手動輸入）與預測 ETA（動態估算）並列、超前／落後差值、
 * 追趕所需速度，並以顏色呈現準時／超前／落後狀態。
 *
 * 依 `.clinerules` §4.1 與 R44/R53/R84 葉節點模式：本元件為 `React.memo`
 * 葉節點，自行訂閱 `useRideLiveReadings()` 並自行載入作用中配速計畫，
 * 不讓主畫面因每秒更新而重繪。語音走獨立的 `speakEtaStatus`
 * （守衛禁止 `map.tsx` 出現導航轉向語音）。
 *
 * 滾動修正（使用者規格 §3）：
 * - `suggest`／`hybrid`：偏差超過門檻時跳出建議（保持原目標／只修此點／修正後續全部）。
 * - `auto`：自動以「修正後續全部」套用，受頻率上限（防抖）與鎖定保護。
 * - `off`／`predictOnly`：不改目標。
 */
import React, { memo, useCallback, useEffect, useRef, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useRideLiveReadings } from "@/components/ride-live-readings";
import { useSettings } from "@/lib/settings-context";
import { speakEtaStatus } from "@/lib/feedback-service";
import {
  applyEtaCorrection,
  buildEtaCorrectionProposal,
  dayMinFromDate,
  formatEtaClock,
  resolveEtaStatus,
  shouldProposeEtaCorrection,
  type EtaPlan,
  type EtaStatus,
} from "@/lib/eta-pacing";
import {
  loadActiveEtaPlan,
  loadEtaPlans,
  saveEtaPlans,
} from "@/lib/eta-pacing-store";

export interface EtaPacingBannerProps {
  /** 騎乘進行中（含暫停）。 */
  isActive: boolean;
  /** 橫幅的絕對 top（px）；由主畫面傳入以避開其他浮動卡片。 */
  topOffset: number;
}

/** 語音播報冷卻（ms）；避免每秒重複播報。 */
const VOICE_COOLDOWN_MS = 5 * 60_000;

function statusColor(status: EtaStatus["status"]): string {
  if (status === "behind") return "#FF3B30";
  if (status === "ahead") return "#30B0C7";
  return "#34C759";
}

function EtaPacingBannerInner({ isActive, topOffset }: EtaPacingBannerProps) {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const live = useRideLiveReadings();

  const [plan, setPlan] = useState<EtaPlan | null>(null);
  const [status, setStatus] = useState<EtaStatus | null>(null);

  const planRef = useRef<EtaPlan | null>(null);
  const projectedSpeedRef = useRef(0);
  const lastVoiceAtRef = useRef(0);
  const lastCorrectionAtRef = useRef(0);
  const lastVoiceStopIdRef = useRef<string>("");

  useEffect(() => {
    planRef.current = plan;
  }, [plan]);

  // 載入作用中計畫；開始騎乘時重新載入（使用者可能在休息時修改計畫）。
  useEffect(() => {
    if (!isActive) {
      setPlan(null);
      setStatus(null);
      projectedSpeedRef.current = 0;
      lastVoiceAtRef.current = 0;
      lastCorrectionAtRef.current = 0;
      lastVoiceStopIdRef.current = "";
      return;
    }
    let cancelled = false;
    loadActiveEtaPlan()
      .then((loaded) => {
        if (!cancelled) setPlan(loaded);
      })
      .catch(() => {
        if (!cancelled) setPlan(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isActive]);

  // 套用修正後把計畫寫回本機儲存。
  const persistPlan = useCallback(async (updated: EtaPlan) => {
    setPlan(updated);
    planRef.current = updated;
    try {
      const plans = await loadEtaPlans();
      const next = plans.map((item) => (item.id === updated.id ? updated : item));
      await saveEtaPlans(next);
    } catch (error) {
      // 儲存失敗不影響本次騎乘的顯示；下次開啟編輯頁仍可修正。
      void error;
    }
  }, []);

  const handleApplyCorrection = useCallback(
    (currentStatus: EtaStatus, currentPlan: EtaPlan, scope: "next" | "remaining") => {
      const diff = Math.round(currentStatus.diffMin ?? 0);
      if (diff === 0) return;
      const { plan: updated } = applyEtaCorrection(currentPlan, {
        stopId: currentStatus.stop.id,
        deltaMin: diff,
        scope,
        reason: t("eta.correctionReason", { diff }),
        nowMs: Date.now(),
      });
      lastCorrectionAtRef.current = Date.now();
      void persistPlan(updated);
    },
    [persistPlan, t],
  );

  const showCorrectionSuggestion = useCallback(
    (currentStatus: EtaStatus, currentPlan: EtaPlan) => {
      const proposal = buildEtaCorrectionProposal(currentPlan, currentStatus);
      if (!proposal) return;
      const targetLabel = formatEtaClock(proposal.suggestedTargetMin);
      Alert.alert(
        t("eta.correctionTitle"),
        t("eta.correctionBody", {
          stop: proposal.stop.name || t("eta.stopFallbackName"),
          target: targetLabel,
          diff: Math.round(proposal.diffMin),
        }),
        [
          { text: t("eta.correctionKeep"), style: "cancel" },
          {
            text: t("eta.correctionNextOnly"),
            onPress: () => handleApplyCorrection(currentStatus, currentPlan, "next"),
          },
          {
            text: t("eta.correctionRemaining"),
            onPress: () => handleApplyCorrection(currentStatus, currentPlan, "remaining"),
          },
        ],
      );
    },
    [handleApplyCorrection, t],
  );

  // 每次高頻讀數更新時重算狀態；必要時語音播報與提出修正。
  useEffect(() => {
    if (!isActive || !plan) return;
    const speed = live.speed;
    if (Number.isFinite(speed) && speed > 0.5) {
      // 指數平滑的近期均速，供預測 ETA 使用（瞬間速度抖動太大）。
      projectedSpeedRef.current =
        projectedSpeedRef.current === 0
          ? speed
          : projectedSpeedRef.current * 0.7 + speed * 0.3;
    }
    const currentPlan = planRef.current;
    if (!currentPlan) return;
    const nextStatus = resolveEtaStatus(currentPlan, {
      nowMin: dayMinFromDate(new Date()),
      distanceM: live.distance,
      projectedSpeedKmh: projectedSpeedRef.current,
    });
    setStatus(nextStatus);
    if (!nextStatus) return;

    const nowMs = Date.now();
    // 換了目標休息點就重置語音冷卻（新的一站重新播報一次）。
    if (nextStatus.stop.id !== lastVoiceStopIdRef.current) {
      lastVoiceStopIdRef.current = nextStatus.stop.id;
      lastVoiceAtRef.current = 0;
    }

    if (
      nextStatus.shouldAlert &&
      nextStatus.diffMin !== null &&
      nowMs - lastVoiceAtRef.current >= VOICE_COOLDOWN_MS
    ) {
      lastVoiceAtRef.current = nowMs;
      const diff = Math.round(nextStatus.diffMin);
      const requiredSpeed =
        nextStatus.requiredSpeedKmh !== null && nextStatus.requiredSpeedKmh > 0
          ? nextStatus.requiredSpeedKmh.toFixed(1)
          : "";
      const key =
        diff > 0
          ? requiredSpeed
            ? "eta.voiceBehindWithSpeed"
            : "eta.voiceBehind"
          : "eta.voiceAhead";
      void speakEtaStatus(
        t(key, { diff: Math.abs(diff), speed: requiredSpeed }),
        settings.ttsEnabled,
      ).catch(() => {
        // 語音失敗不影響顯示。
      });
    }

    if (
      shouldProposeEtaCorrection(currentPlan, nextStatus, lastCorrectionAtRef.current, nowMs)
    ) {
      if (currentPlan.correctionMode === "auto") {
        handleApplyCorrection(nextStatus, currentPlan, "remaining");
      } else {
        // suggest／hybrid：跳出建議（防抖由 shouldProposeEtaCorrection 的冷卻把關）。
        lastCorrectionAtRef.current = nowMs;
        showCorrectionSuggestion(nextStatus, currentPlan);
      }
    }
  }, [isActive, plan, live.distance, live.speed, settings.ttsEnabled, handleApplyCorrection, showCorrectionSuggestion, t]);

  if (!isActive || !plan || !status) return null;

  const color = statusColor(status.status);
  const stopName = status.stop.name || t("eta.stopFallbackName");
  const targetLabel = status.targetMin !== null ? formatEtaClock(status.targetMin) : "--:--";
  const predictedLabel =
    status.predictedMin !== null ? formatEtaClock(status.predictedMin) : "--:--";
  const diffLabel =
    status.diffMin !== null
      ? t(status.diffMin > 0 ? "eta.behind" : "eta.ahead", {
          diff: Math.abs(Math.round(status.diffMin)),
        })
      : t("eta.diffUnknown");
  const requiredLabel =
    status.requiredSpeedKmh !== null && status.requiredSpeedKmh > 0
      ? t("eta.requiredSpeed", { speed: status.requiredSpeedKmh.toFixed(1) })
      : "";

  return (
    <View style={[styles.wrap, { top: topOffset }]}>
      <View style={styles.row}>
        <Text style={styles.stopName} numberOfLines={1}>
          {stopName}
        </Text>
        <Text style={[styles.diff, { color }]}>{diffLabel}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.etaText}>
          {t("eta.targetEta", { time: targetLabel })}
        </Text>
        <Text style={styles.etaText}>
          {t("eta.predictedEta", { time: predictedLabel })}
        </Text>
        {requiredLabel ? <Text style={[styles.required, { color }]}>{requiredLabel}</Text> : null}
      </View>
    </View>
  );
}

export const EtaPacingBanner = memo(EtaPacingBannerInner);
EtaPacingBanner.displayName = "EtaPacingBanner";

export type { EtaPlan };

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 16,
    right: 76,
    backgroundColor: "rgba(20, 24, 32, 0.92)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 4,
    zIndex: 36,
    elevation: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  stopName: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "800",
    flexShrink: 1,
  },
  diff: {
    fontSize: 13,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
  },
  etaText: {
    color: "rgba(255,255,255,0.88)",
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  required: {
    fontSize: 12,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
});
