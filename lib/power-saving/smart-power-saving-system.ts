import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { reportRecoverableIssue } from "../release-safe-log";

/**
 * 亮度控制轉接器。
 *
 * 抽成介面後，`SmartPowerSavingManager` 可在單元測試中注入假的亮度實作，
 * 驗證「調暗 → 觸控 → 還原」的完整流程，而不需要真的呼叫原生 API。
 */
export interface BrightnessAdapter {
  setBrightnessAsync(brightness: number): Promise<void>;
  getBrightnessAsync(): Promise<number>;
  useSystemBrightnessAsync(): Promise<void>;
  getSystemBrightnessAsync(): Promise<number>;
}

// 動態導入 expo-brightness 以避免編譯錯誤
const fallbackBrightnessAdapter: BrightnessAdapter = {
  setBrightnessAsync: async () => {},
  getBrightnessAsync: async () => 0.8,
  useSystemBrightnessAsync: async () => {},
  getSystemBrightnessAsync: async () => 0.8,
};

function createDefaultBrightnessAdapter(): BrightnessAdapter {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- 動態載入以避免測試環境缺少原生模組時失敗
    const brightness = require("expo-brightness");
    return {
      setBrightnessAsync: brightness.setBrightnessAsync,
      getBrightnessAsync: brightness.getBrightnessAsync,
      useSystemBrightnessAsync: brightness.useSystemBrightnessAsync,
      getSystemBrightnessAsync: brightness.getSystemBrightnessAsync,
    };
  } catch {
    reportRecoverableIssue("[PowerSaving] expo-brightness not available");
    return fallbackBrightnessAdapter;
  }
}

/** 正式環境使用的亮度轉接器（expo-brightness；不可用時退化為 no-op）。 */
export const defaultBrightnessAdapter: BrightnessAdapter =
  createDefaultBrightnessAdapter();

export interface PowerSavingSettings {
  enabled: boolean;
  timeoutSeconds: number; // 進入省電模式的時間（秒）
  minBrightness: number; // 最低亮度（0-1）
  normalBrightness: number; // 正常亮度（0-1）
}

const DEFAULT_SETTINGS: PowerSavingSettings = {
  enabled: true,
  timeoutSeconds: 300, // 5 分鐘
  minBrightness: 0.1,
  normalBrightness: 0.8,
};

function createDefaultSettings(): PowerSavingSettings {
  return { ...DEFAULT_SETTINGS };
}

const STORAGE_KEY = "power_saving_settings";

export class SmartPowerSavingManager {
  private static instance: SmartPowerSavingManager;
  private settings: PowerSavingSettings = DEFAULT_SETTINGS;
  private inactivityTimer: ReturnType<typeof setTimeout> | null = null;
  private isInPowerSavingMode: boolean = false;
  private originalBrightness = 1;
  private brightnessSession = 0;
  /** 亮度覆寫僅限於實際開始或暫停中的騎乘活動。 */
  private rideSessionActive = false;
  private brightnessHolds = new Set<string>();
  private listeners: Set<(isActive: boolean) => void> = new Set();
  private readonly brightness: BrightnessAdapter;

  private constructor(brightness: BrightnessAdapter = defaultBrightnessAdapter) {
    this.brightness = brightness;
    this.loadSettings();
  }

  static getInstance(): SmartPowerSavingManager {
    if (!SmartPowerSavingManager.instance) {
      SmartPowerSavingManager.instance = new SmartPowerSavingManager();
    }
    return SmartPowerSavingManager.instance;
  }

  /** 測試專用：以注入的亮度轉接器建立獨立實例，不影響正式單例。 */
  static createForTesting(
    brightness: BrightnessAdapter,
  ): SmartPowerSavingManager {
    return new SmartPowerSavingManager(brightness);
  }

  async loadSettings(): Promise<PowerSavingSettings> {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
      }
    } catch (error) {
      reportRecoverableIssue("[PowerSaving] Failed to load settings", error);
    }
    return this.settings;
  }

  async saveSettings(newSettings: Partial<PowerSavingSettings>) {
    try {
      this.settings = { ...this.settings, ...newSettings };
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch (error) {
      reportRecoverableIssue("[PowerSaving] Failed to save settings", error);
    }
  }

  /** 僅恢復省電偏好預設值，不影響任何騎乘活動或補給資料。 */
  async resetSettings(): Promise<PowerSavingSettings> {
    const next = createDefaultSettings();
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      this.settings = next;
      await this.wakeUp();
      return next;
    } catch (error) {
      reportRecoverableIssue("[PowerSaving] Failed to reset settings", error);
      throw error;
    }
  }

  getSettings(): PowerSavingSettings {
    return this.settings;
  }

  private resetInactivityTimer() {
    if (this.inactivityTimer) {
      clearTimeout(this.inactivityTimer);
    }

    if (
      !this.rideSessionActive ||
      !this.settings.enabled ||
      this.brightnessHolds.size > 0
    )
      return;

    this.inactivityTimer = setTimeout(() => {
      this.enterPowerSavingMode();
    }, this.settings.timeoutSeconds * 1000);
  }

  private async enterPowerSavingMode() {
    if (!this.rideSessionActive || this.isInPowerSavingMode) return;
    const session = ++this.brightnessSession;
    this.isInPowerSavingMode = true;
    try {
      this.originalBrightness = await this.brightness.getBrightnessAsync();
      // 若手勢或補給彈窗在讀取亮度期間已喚醒，不能再把螢幕調暗。
      if (!this.isInPowerSavingMode || session !== this.brightnessSession)
        return;
      await this.brightness.setBrightnessAsync(this.settings.minBrightness);
      this.notifyListeners(true);
    } catch (error) {
      reportRecoverableIssue(
        "[PowerSaving] Failed to enter power saving mode",
        error,
      );
    }
  }

  private async exitPowerSavingMode() {
    if (!this.isInPowerSavingMode) return;
    ++this.brightnessSession;
    this.isInPowerSavingMode = false;
    this.notifyListeners(false);
    try {
      if (Platform.OS === "android") {
        // 先讀取系統目前亮度，再撤銷 activity 覆寫；若使用者開啟自動亮度，環境光感測器會立刻重新接管。
        await this.brightness.getSystemBrightnessAsync();
        await this.brightness.useSystemBrightnessAsync();
      } else {
        await this.brightness.setBrightnessAsync(this.originalBrightness);
      }
    } catch (error) {
      reportRecoverableIssue(
        "[PowerSaving] Failed to exit power saving mode",
        error,
      );
    }
  }

  async wakeUp() {
    // 即使騎乘已停止（rideSessionActive=false）仍必須還原亮度，避免停止後殘留調暗；
    // resetInactivityTimer 會自行判斷是否要重新起算調暗倒數。
    await this.exitPowerSavingMode();
    this.resetInactivityTimer();
  }

  /** 保持亮屏並暫停調暗計時；多個流程可各自持有。 */
  async holdBrightness(key: string) {
    if (!this.rideSessionActive) return;
    this.brightnessHolds.add(key);
    if (this.inactivityTimer) {
      clearTimeout(this.inactivityTimer);
      this.inactivityTimer = null;
    }
    await this.exitPowerSavingMode();
  }

  /** 只有最後一個亮屏保持解除後，才重新開始調暗倒數。 */
  releaseBrightnessHold(key: string) {
    this.brightnessHolds.delete(key);
    if (this.rideSessionActive && this.brightnessHolds.size === 0)
      this.resetInactivityTimer();
  }

  onUserInteraction() {
    this.wakeUp();
  }

  onTurnGuidance() {
    this.wakeUp();
  }

  onSupplyReminder() {
    this.wakeUp();
  }

  subscribe(listener: (isActive: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notifyListeners(isActive: boolean) {
    this.listeners.forEach((listener) => listener(isActive));
  }

  start() {
    this.rideSessionActive = true;
    if (!this.settings.enabled) return;
    this.resetInactivityTimer();
  }

  stop() {
    this.rideSessionActive = false;
    if (this.inactivityTimer) {
      clearTimeout(this.inactivityTimer);
      this.inactivityTimer = null;
    }
    this.brightnessHolds.clear();
    this.exitPowerSavingMode();
  }
}

export function useSmartPowerSaving() {
  const manager = SmartPowerSavingManager.getInstance();
  const isInPowerSavingMode = useRef(false);

  useEffect(() => {
    const unsubscribe = manager.subscribe((isActive) => {
      isInPowerSavingMode.current = isActive;
    });

    manager.start();

    return () => {
      unsubscribe();
      manager.stop();
    };
  }, [manager]);

  return {
    manager,
    isInPowerSavingMode: isInPowerSavingMode.current,
    wakeUp: () => manager.wakeUp(),
    onUserInteraction: () => manager.onUserInteraction(),
    onTurnGuidance: () => manager.onTurnGuidance(),
    onSupplyReminder: () => manager.onSupplyReminder(),
  };
}
