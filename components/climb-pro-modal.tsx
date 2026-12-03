/**
 * ClimbProModal（R109）
 *
 * 接近爬坡時自動彈出的爬坡預覽視窗：距前方爬坡起點 ≤ 400 m 時自動顯示，
 * 內容為該座山的完整預覽（分級／長度／爬升／平均坡度＋坡度剖面圖）。
 *
 * UX 契約：
 * - **同一座山只自動彈出一次**（以爬坡起點距離識別；使用者關閉後不再重複打擾）。
 * - 騎乘越過爬坡起點後自動關閉（橫幅接手即時資訊）。
 * - 依 `.clinerules` §4.1 與葉節點模式：`React.memo`、自行訂閱高頻讀數、
 *   偵測完全重用 `lib/climb-pro.ts` 純函式（與 ClimbProBanner 同節奏）。
 */
import React, { memo, useEffect, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useRideLiveReadings } from "@/components/ride-live-readings";
import {
  CLIMB_DETECT_INTERVAL_M,
  CLIMB_PROFILE_MAX_POINTS,
  CLIMB_PROFILE_SAMPLE_M,
} from "@/components/ride-insight-panel";
import { useSettings } from "@/lib/settings-context";
import {
  buildClimbProfile,
  detectClimbs,
  resolveUpcomingClimbInfo,
  shouldAutoShowClimbModal,
  CLIMB_SENSITIVITY_THRESHOLDS,
  type ClimbProfilePoint,
  type ClimbSegment,
} from "@/lib/climb-pro";
import { ClimbProPreview } from "@/components/climb-pro-preview";

export interface ClimbProModalProps {
  /** 騎乘進行中（含暫停）。 */
  isActive: boolean;
}

function ClimbProModalInner({ isActive }: ClimbProModalProps) {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const live = useRideLiveReadings();

  const climbProEnabled = settings.climbProEnabled !== false;
  const minScore =
    CLIMB_SENSITIVITY_THRESHOLDS[settings.climbProSensitivity ?? "medium"];

  const [modalClimb, setModalClimb] = useState<ClimbSegment | null>(null);
  const [modalProfile, setModalProfile] = useState<ClimbProfilePoint[]>([]);

  const climbProfileRef = useRef<ClimbProfilePoint[]>([]);
  const climbsRef = useRef<ClimbSegment[]>([]);
  const lastDetectDistanceRef = useRef(0);
  const lastShownClimbStartRef = useRef<number | null>(null);

  // 騎乘結束後清空本輪剖面與彈出狀態，下一趟重新偵測。
  useEffect(() => {
    if (isActive) return;
    climbProfileRef.current = [];
    climbsRef.current = [];
    lastDetectDistanceRef.current = 0;
    lastShownClimbStartRef.current = null;
    setModalClimb(null);
    setModalProfile([]);
  }, [isActive]);

  // 累積剖面、偵測爬坡，並在接近前方爬坡時自動彈出（同一座山只一次）。
  useEffect(() => {
    if (!isActive || !climbProEnabled) return;
    const distance = live.distance;
    const profile = climbProfileRef.current;
    const last = profile[profile.length - 1];
    if (last && distance - last.distanceM < CLIMB_PROFILE_SAMPLE_M) return;

    const nextProfile = [
      ...profile,
      { distanceM: distance, elevationM: live.altitude },
    ];
    climbProfileRef.current =
      nextProfile.length > CLIMB_PROFILE_MAX_POINTS
        ? nextProfile.slice(-CLIMB_PROFILE_MAX_POINTS)
        : nextProfile;

    if (distance - lastDetectDistanceRef.current >= CLIMB_DETECT_INTERVAL_M) {
      lastDetectDistanceRef.current = distance;
      climbsRef.current = detectClimbs(
        buildClimbProfile(climbProfileRef.current),
        minScore,
      );
    }

    setModalClimb((current) => {
      // 已彈出的爬坡在越過起點後自動關閉（橫幅接手）。
      if (current && distance >= current.startDistanceM) return null;
      return current;
    });

    const upcoming = resolveUpcomingClimbInfo(climbsRef.current, distance);
    if (
      shouldAutoShowClimbModal({
        distanceToStartM: upcoming?.distanceToStartM ?? null,
        climbStartDistanceM: upcoming?.segment.startDistanceM ?? null,
        lastShownClimbStartDistanceM: lastShownClimbStartRef.current,
      }) &&
      upcoming
    ) {
      lastShownClimbStartRef.current = upcoming.segment.startDistanceM;
      setModalProfile(climbProfileRef.current.slice());
      setModalClimb(upcoming.segment);
    }
  }, [isActive, climbProEnabled, minScore, live.distance, live.altitude]);

  if (!isActive || !climbProEnabled || !modalClimb) return null;

  return (
    <Modal transparent animationType="fade" onRequestClose={() => setModalClimb(null)}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.hint}>{t("insight.climbModalHint")}</Text>
          <View style={styles.titleRow}>
            <Text style={styles.category}>
              {t("insight.climbCategory", { category: modalClimb.category })}
            </Text>
            <Text style={styles.stats}>
              {t("insight.climbPreviewStats", {
                length: (modalClimb.lengthM / 1_000).toFixed(1),
                ascent: Math.round(modalClimb.ascentM),
                grade: modalClimb.averageGradePct.toFixed(1),
                score: Math.round(modalClimb.score),
              })}
            </Text>
          </View>
          <View style={styles.previewContainer}>
            <ClimbProPreview profilePoints={modalProfile} showChart />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("insight.climbModalClose")}
            onPress={() => setModalClimb(null)}
            style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.closeText}>{t("insight.climbModalClose")}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

export const ClimbProModal = memo(ClimbProModalInner);
ClimbProModal.displayName = "ClimbProModal";

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  card: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 14,
    backgroundColor: "rgba(20, 24, 32, 0.97)",
    padding: 16,
    gap: 10,
  },
  hint: {
    color: "#F59E0B",
    fontSize: 13,
    fontWeight: "800",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  category: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
    backgroundColor: "rgba(245, 158, 11, 0.22)",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    overflow: "hidden",
    textTransform: "uppercase",
  },
  stats: {
    color: "rgba(255,255,255,0.92)",
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    flexShrink: 1,
  },
  previewContainer: {
    height: 280,
    borderRadius: 10,
    overflow: "hidden",
  },
  closeBtn: {
    alignSelf: "flex-end",
    borderRadius: 8,
    backgroundColor: "#F59E0B",
    paddingHorizontal: 16,
    paddingVertical: 8,
    minHeight: 36,
    justifyContent: "center",
  },
  closeText: {
    color: "#000",
    fontSize: 14,
    fontWeight: "800",
  },
});
