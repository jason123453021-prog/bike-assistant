import { useEffect, useRef, useState } from "react";
import {
  SmartPowerSavingManager,
  type PowerSavingSettings,
} from "@/lib/power-saving/smart-power-saving-system";

/**
 * 設定頁的「自動省電」自包含子域（R132 自 settings.tsx 抽離，行為不變）。
 *
 * 包含：電源管理偏好（SmartPowerSavingManager 的 load／save）、
 * 超時秒數輸入的本地草稿（R43：編輯期間只更新草稿，`onEndEditing`／`onBlur` 才提交）。
 * 呼叫端只需解構所需欄位，JSX 介面與更新語意與抽離前完全一致。
 */
export function usePowerSavingSettings() {
  const powerSavingManagerRef = useRef(SmartPowerSavingManager.getInstance());
  const [powerSavingSettings, setPowerSavingSettings] =
    useState<PowerSavingSettings>(powerSavingManagerRef.current.getSettings());

  useEffect(() => {
    let mounted = true;
    powerSavingManagerRef.current.loadSettings().then((loaded) => {
      if (mounted) setPowerSavingSettings(loaded);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const updatePowerSavingSettings = async (
    patch: Partial<PowerSavingSettings>,
  ) => {
    const next = { ...powerSavingSettings, ...patch };
    setPowerSavingSettings(next);
    await powerSavingManagerRef.current.saveSettings(patch);
  };

  /**
   * 數字輸入改為「本地草稿 + 結束編輯才提交」（R43）。
   *
   * 舊版每個按鍵都直接寫入設定：除了造成全頁重繪與 I/O，還讓使用者無法先清空再輸入
   * （每按一鍵就被夾到最小值）。改為編輯期間只更新草稿，`onEndEditing`／`onBlur` 才提交。
   */
  const [powerSavingTimeoutDraft, setPowerSavingTimeoutDraft] = useState(
    String(powerSavingSettings.timeoutSeconds),
  );
  useEffect(() => {
    setPowerSavingTimeoutDraft(String(powerSavingSettings.timeoutSeconds));
  }, [powerSavingSettings.timeoutSeconds]);
  const commitPowerSavingTimeout = () => {
    const seconds = Math.max(
      15,
      Math.min(
        3600,
        Number.parseInt(powerSavingTimeoutDraft || "15", 10) || 15,
      ),
    );
    setPowerSavingTimeoutDraft(String(seconds));
    if (seconds !== powerSavingSettings.timeoutSeconds) {
      void updatePowerSavingSettings({ timeoutSeconds: seconds });
    }
  };

  /** 重設所有設定（「重設全部」功能）：以 manager 預設值同步 state。 */
  const resetPowerSavingSettings = async () => {
    const defaults = await powerSavingManagerRef.current.resetSettings();
    setPowerSavingSettings(defaults);
    return defaults;
  };

  return {
    powerSavingSettings,
    updatePowerSavingSettings,
    resetPowerSavingSettings,
    powerSavingTimeoutDraft,
    setPowerSavingTimeoutDraft,
    commitPowerSavingTimeout,
  };
}
