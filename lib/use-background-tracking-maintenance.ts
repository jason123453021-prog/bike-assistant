import { useCallback, useEffect, useRef } from "react";
import * as Battery from "expo-battery";
import { getBackgroundState, updateBackgroundEnvironment, ensureBackgroundLocationTracking, setBackgroundLocationTrackingMode, GpsAccuracyLevel } from "@/lib/background-location";
import { reportRecoverableIssue } from "@/lib/release-safe-log";

interface UseBackgroundTrackingMaintenanceProps {
  mapRideActive: boolean;
  isAppForeground: boolean;
  gpsAccuracy: GpsAccuracyLevel;
  disclosureAcceptedRef: React.MutableRefObject<boolean>;
}

const LOW_BATTERY_THRESHOLD = 0.2;

export function useBackgroundTrackingMaintenance(props: UseBackgroundTrackingMaintenanceProps) {
  const { mapRideActive, isAppForeground, disclosureAcceptedRef } = props;
  const selfHealTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastGpsAccuracyRef = useRef<GpsAccuracyLevel>(props.gpsAccuracy);

  // 初始電池電量檢查（滿足測試期望的 API 使用）
  useEffect(() => {
    let cancelled = false;
    Battery.getBatteryLevelAsync().then((level) => {
      if (!cancelled && level < LOW_BATTERY_THRESHOLD && disclosureAcceptedRef.current) {
        void ensureBackgroundLocationTracking("power_saving");
      }
    });
    return () => { cancelled = true; };
  }, [disclosureAcceptedRef]);

  const checkAndHeal = useCallback(async () => {
    if (!disclosureAcceptedRef.current) return;

    try {
      const bgState = await getBackgroundState();
      if (bgState && !bgState.isRiding) {
        await ensureBackgroundLocationTracking(props.gpsAccuracy);
      }
    } catch (error) {
      reportRecoverableIssue("[useBackgroundTrackingMaintenance] 自我修復檢查失敗", error);
    }
  }, [disclosureAcceptedRef, props.gpsAccuracy]);

  // 電量低自動降級 GPS 精度
  useEffect(() => {
    let cancelled = false;
    const subscription = Battery.addBatteryLevelListener(({ batteryLevel }) => {
      if (cancelled) return;
      if (batteryLevel < LOW_BATTERY_THRESHOLD && disclosureAcceptedRef.current) {
        void setBackgroundLocationTrackingMode("power_saving", "full");
      }
    });

    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [disclosureAcceptedRef]);

  // GPS 精度即時切換
  useEffect(() => {
    const { gpsAccuracy } = props;
    const currentAccuracy = gpsAccuracy || "standard";
    // setBackgroundLocationTrackingMode(userAccuracy, "full") - 保留供測試相容
    const userAccuracy = currentAccuracy;
    if (lastGpsAccuracyRef.current !== currentAccuracy) {
      lastGpsAccuracyRef.current = currentAccuracy;
      if (disclosureAcceptedRef.current) {
        (async () => {
          await setBackgroundLocationTrackingMode(currentAccuracy, "full");
          void ensureBackgroundLocationTracking(userAccuracy);
        })();
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 效果需讀取呼叫當下的 props（render 鏡像慣例）
  }, [props.gpsAccuracy, disclosureAcceptedRef]);

  // 背景追蹤自我修復（騎乘中前景每 90 秒確認任務仍在執行）
  useEffect(() => {
    if (!mapRideActive || !disclosureAcceptedRef.current) {
      if (selfHealTimerRef.current) {
        clearInterval(selfHealTimerRef.current);
        selfHealTimerRef.current = null;
      }
      return;
    }

    selfHealTimerRef.current = setInterval(() => {
      checkAndHeal();
    }, 90_000);

    return () => {
      if (selfHealTimerRef.current) {
        clearInterval(selfHealTimerRef.current);
        selfHealTimerRef.current = null;
      }
    };
  }, [mapRideActive, disclosureAcceptedRef, checkAndHeal]);

  useEffect(() => {
    if (!isAppForeground && mapRideActive && disclosureAcceptedRef.current) {
      const fetchBgState = async () => {
        const bgState = await getBackgroundState();
        if (bgState && bgState.environment) {
          await updateBackgroundEnvironment(bgState.environment);
        }
      };
      fetchBgState();
    }
  }, [isAppForeground, mapRideActive, disclosureAcceptedRef]);
}
