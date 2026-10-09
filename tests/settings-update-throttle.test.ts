import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8").replace(/\s+/g, " ");

const settingsContextSource = source("lib/settings-context.tsx");
const settingsSource = source("app/(tabs)/settings.tsx");

describe("R43：設定頁面邏輯最佳化", () => {
  it("設定持久化改為去抖，並在背景／卸載時強制落地", () => {
    expect(settingsContextSource).toContain("SETTINGS_PERSIST_DEBOUNCE_MS");
    expect(settingsContextSource).toContain("const flushSettingsPersistence = useCallback(");
    expect(settingsContextSource).toContain("const scheduleSettingsPersistence = useCallback(");
    expect(settingsContextSource).toContain("pendingPersistRef.current = next;");
    expect(settingsContextSource).toContain("clearTimeout(persistTimerRef.current)");
    // 進背景與卸載都必須 flush，否則去抖視窗內被系統回收會遺失設定。
    expect(settingsContextSource).toContain('AppState.addEventListener("change"');
    expect(settingsContextSource).toContain("void flushSettingsPersistence();");
    // 重設是破壞性操作，必須立即落地。
    expect(settingsContextSource).toContain(
      "await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));",
    );
  });

  it("更新函式改讀 ref 並維持穩定身分，Provider value 以 useMemo 快取", () => {
    expect(settingsContextSource).toContain("const settingsRef = useRef<AppSettings>(settings);");
    expect(settingsContextSource).toContain("const current = settingsRef.current;");
    expect(settingsContextSource).toContain("const applySettings = useCallback(");
    expect(settingsContextSource).toContain("const contextValue = useMemo<SettingsContextValue>(");
    expect(settingsContextSource).toContain(
      "<SettingsContext.Provider value={contextValue}>",
    );
    // 舊版每次 render 都建立新的 value 物件，讓所有消費者無條件重繪。
    expect(settingsContextSource).not.toContain(
      "<SettingsContext.Provider value={{ settings,",
    );
  });

  it("設定頁的推導值以 useMemo 快取，避免每次 render 重算", () => {
    expect(settingsSource).toContain("const autoPersonalMetrics = useMemo(");
    expect(settingsSource).toContain(
      "const effectiveCarbohydrateHourlyLimitG = useMemo(",
    );
    expect(settingsSource).toContain(
      "const smartCarbohydrateHourlySuggestionG = useMemo(",
    );
  });

  it("數字輸入改為本地草稿並在結束編輯時提交", () => {
    expect(settingsSource).toContain("const [powerSavingTimeoutDraft, setPowerSavingTimeoutDraft] = useState(");
    expect(settingsSource).toContain("const commitPowerSavingTimeout = () => {");
    expect(settingsSource).toContain("onEndEditing={commitPowerSavingTimeout}");
    expect(settingsSource).toContain("const [idleAutoPauseSecondsDraft, setIdleAutoPauseSecondsDraft] = useState(");
    expect(settingsSource).toContain("const commitIdleAutoPauseSeconds = () => {");
    expect(settingsSource).toContain("onEndEditing={commitIdleAutoPauseSeconds}");
    // 輸入框綁定草稿，而不是直接綁定設定值。
    expect(settingsSource).toContain("value={idleAutoPauseSecondsDraft}");
    expect(settingsSource).toContain("onChangeText={setIdleAutoPauseSecondsDraft}");
    expect(settingsSource).toContain("value={powerSavingTimeoutDraft}");
    expect(settingsSource).toContain("onChangeText={setPowerSavingTimeoutDraft}");
  });

  it("滑桿改為放開才提交，拖曳期間只更新本地草稿", () => {
    expect(settingsSource).toContain("onSlidingComplete={commitSimplifiedNavIdleSec}");
    expect(settingsSource).toContain("onSlidingComplete={commitAutoRecenterSec}");
    expect(settingsSource).toContain("value={simplifiedNavIdleSecDraft}");
    expect(settingsSource).toContain("value={autoRecenterSecDraft}");
    // 拖曳中不得直接寫入設定。
    expect(settingsSource).not.toContain(
      "onValueChange={(value) => updateSettings({ autoRecenterSec",
    );
    expect(settingsSource).not.toContain(
      "onValueChange={(v) => updateSettings({ simplifiedNavIdleSec",
    );
  });
});
