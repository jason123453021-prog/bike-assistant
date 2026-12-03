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
    // R75：expo-brightness v57（SDK 52+）已將 `useSystemBrightnessAsync` 改名為
    // `restoreSystemBrightnessAsync`（撤銷 activity 亮度覆寫、交還系統控制）。
    // 舊名在新版不存在：直接映射會拿到 undefined，呼叫即拋 TypeError，
    // 落入 fallback 的 `setBrightnessAsync(restoreTarget)` —— 畫面雖然亮回來，
    // 但視窗覆寫仍在，系統亮度滑桿與自動亮度從此失效（使用者需求：
    // 「亮度恢復時將亮度控制交還給手機系統」）。優先取新名；舊名僅供
    // 舊版 expo-brightness 回退。
    const restoreSystemBrightness =
      brightness.restoreSystemBrightnessAsync ??
      brightness.useSystemBrightnessAsync;
    return {
      setBrightnessAsync: brightness.setBrightnessAsync,
      getBrightnessAsync: brightness.getBrightnessAsync,
      useSystemBrightnessAsync: restoreSystemBrightness,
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
  /**
   * 調暗前的原始亮度。
   *
   * `null` 表示尚未記錄（每次騎乘開始時重新記錄）。
   * **絕不可在已調暗時覆寫**，否則會把最低亮度誤記為原始亮度，導致之後永遠無法還原。
   */
  private originalBrightness: number | null = null;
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
      // 只在尚未記錄時補記原始亮度（例如 `start()` 當下讀取失敗）。
      // 已有值時**不得覆寫**：連續調暗循環若重新讀取，會把已調暗的亮度誤記為原始亮度。
      if (this.originalBrightness === null) {
        await this.captureOriginalBrightness();
      }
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

  /** 記錄調暗前的原始亮度；只在尚未記錄時寫入，避免覆寫成已調暗的值。 */
  private async captureOriginalBrightness(): Promise<void> {
    if (this.originalBrightness !== null) return;
    try {
      const current = await this.brightness.getBrightnessAsync();
      if (Number.isFinite(current) && current > 0) {
        this.originalBrightness = current;
      }
    } catch (error) {
      reportRecoverableIssue(
        "[PowerSaving] Failed to read original brightness",
        error,
      );
    }
  }

  private async exitPowerSavingMode() {
    if (!this.isInPowerSavingMode) return;
    ++this.brightnessSession;
    this.isInPowerSavingMode = false;
    this.notifyListeners(false);
    // 還原目標：調暗前記錄的亮度；若從未記錄成功，退回設定的正常亮度。
    const restoreTarget = this.originalBrightness ?? this.settings.normalBrightness;
    try {
      if (Platform.OS === "android") {
        // 撤銷 activity 亮度覆寫，讓系統（含自動亮度）重新接管。
        await this.brightness.useSystemBrightnessAsync();
      } else {
        await this.brightness.setBrightnessAsync(restoreTarget);
      }
    } catch (error) {
      // 撤銷覆寫失敗時，明確還原到調暗前的亮度，避免畫面卡在最低亮度。
      try {
        await this.brightness.setBrightnessAsync(restoreTarget);
      } catch (fallbackError) {
        reportRecoverableIssue(
          "[PowerSaving] Failed to restore brightness",
          fallbackError,
        );
      }
      // R75：fallback 只是讓畫面先亮回來；亮度控制權仍應交還系統，再嘗試一次。
      // 再失敗時視窗覆寫會殘留（亮度已還原、不影響使用），下次喚醒會再嘗試。
      if (Platform.OS === "android") {
        try {
          await this.brightness.useSystemBrightnessAsync();
        } catch (retryError) {
          reportRecoverableIssue(
            "[PowerSaving] Failed to return brightness control to system",
            retryError,
          );
        }
      }
      reportRecoverableIssue(
        "[PowerSaving] Failed to exit power saving mode",
        error,
      );
    }
  }

  async wakeUp() {
    // 先同步重新起算調暗倒數，再還原亮度。
    // 亮度 API 可能延遲或失敗；若先 await 還原，倒數就不會重啟（使用者觸控／補給彈窗後仍會被調暗）。
    this.resetInactivityTimer();
    // 即使騎乘已停止（rideSessionActive=false）仍必須還原亮度，避免停止後殘留調暗。
    await this.exitPowerSavingMode();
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
    // 在尚未調暗前先記錄原始亮度，作為之後還原的依據。
    void this.captureOriginalBrightness();
    this.resetInactivityTimer();
  }

  stop() {
    this.rideSessionActive = false;
    if (this.inactivityTimer) {
      clearTimeout(this.inactivityTimer);
      this.inactivityTimer = null;
    }
    this.brightnessHolds.clear();
    // 下次騎乘重新記錄原始亮度（此時畫面必為正常亮度）。
    this.originalBrightness = null;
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
