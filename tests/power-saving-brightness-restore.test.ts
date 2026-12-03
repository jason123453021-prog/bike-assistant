import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  SmartPowerSavingManager,
  type BrightnessAdapter,
} from "../lib/power-saving/smart-power-saving-system";

// `lib/release-safe-log.ts` 依賴 React Native 的全域 `__DEV__`；測試環境必須先定義。
vi.hoisted(() => {
  (globalThis as unknown as { __DEV__: boolean }).__DEV__ = false;
});

// `vi.mock` 會被 vitest 提升到所有 import 之前，因此上面的 import 仍會拿到假模組。
vi.mock("react-native", () => ({
  Platform: { OS: "android" },
}));

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(async () => null),
    setItem: vi.fn(async () => {}),
  },
}));

interface FakeBrightness extends BrightnessAdapter {
  brightness: number;
  systemRestored: number;
  setCalls: number[];
}

interface FakeBrightnessOptions {
  /** `useSystemBrightnessAsync` 是否失敗（模擬 Android 撤銷覆寫失敗）。 */
  failUseSystem?: boolean;
}

function createFakeBrightness(
  initial = 0.8,
  options: FakeBrightnessOptions = {},
): FakeBrightness {
  const fake: FakeBrightness = {
    brightness: initial,
    systemRestored: 0,
    setCalls: [],
    async setBrightnessAsync(value: number) {
      fake.brightness = value;
      fake.setCalls.push(value);
    },
    async getBrightnessAsync() {
      return fake.brightness;
    },
    async useSystemBrightnessAsync() {
      fake.systemRestored += 1;
      if (options.failUseSystem) {
        throw new Error("system brightness unavailable");
      }
      fake.brightness = initial;
    },
    async getSystemBrightnessAsync() {
      return initial;
    },
  };
  return fake;
}

const source = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8").replace(/\s+/g, " ");

const mapSource = source("app/(tabs)/map.tsx");
const leafletSource = source("components/leaflet-map.tsx");

describe("R43：自動調暗必須在使用者觸控時還原亮度", () => {
  let brightness: FakeBrightness;
  let manager: SmartPowerSavingManager;

  beforeEach(() => {
    vi.useFakeTimers();
    brightness = createFakeBrightness(0.8);
    manager = SmartPowerSavingManager.createForTesting(brightness);
  });

  it("閒置逾時後調暗，觸控（onUserInteraction）立即還原", async () => {
    manager.start();
    await vi.advanceTimersByTimeAsync(300 * 1000);
    expect(brightness.brightness).toBeCloseTo(0.1);

    manager.onUserInteraction();
    await vi.advanceTimersByTimeAsync(0);

    expect(brightness.systemRestored).toBeGreaterThan(0);
    expect(brightness.brightness).toBeCloseTo(0.8);
  });

  it("觸控後重新起算調暗倒數", async () => {
    manager.start();
    await vi.advanceTimersByTimeAsync(300 * 1000);
    manager.onUserInteraction();
    await vi.advanceTimersByTimeAsync(0);

    await vi.advanceTimersByTimeAsync(299 * 1000);
    expect(brightness.brightness).toBeCloseTo(0.8);

    await vi.advanceTimersByTimeAsync(2 * 1000);
    expect(brightness.brightness).toBeCloseTo(0.1);
  });

  it("停止騎乘後仍可還原亮度（避免殘留調暗）", async () => {
    manager.start();
    await vi.advanceTimersByTimeAsync(300 * 1000);
    expect(brightness.brightness).toBeCloseTo(0.1);

    manager.stop();
    await vi.advanceTimersByTimeAsync(0);
    expect(brightness.brightness).toBeCloseTo(0.8);

    // 停止後再觸控也不應拋錯，且亮度維持正常。
    manager.onUserInteraction();
    await vi.advanceTimersByTimeAsync(0);
    expect(brightness.brightness).toBeCloseTo(0.8);
  });

  it("補給彈窗 hold 期間不調暗，release 後才重新起算", async () => {
    manager.start();
    await manager.holdBrightness("supply-confirmation-modal");
    await vi.advanceTimersByTimeAsync(600 * 1000);
    expect(brightness.brightness).toBeCloseTo(0.8);

    manager.releaseBrightnessHold("supply-confirmation-modal");
    await vi.advanceTimersByTimeAsync(300 * 1000);
    expect(brightness.brightness).toBeCloseTo(0.1);
  });
});

describe("R73：亮度還原穩健性與靜置倒數重啟", () => {
  let brightness: FakeBrightness;
  let manager: SmartPowerSavingManager;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("撤銷系統覆寫失敗時，仍以調暗前亮度強制還原（不卡在最低亮度）", async () => {
    brightness = createFakeBrightness(0.8, { failUseSystem: true });
    manager = SmartPowerSavingManager.createForTesting(brightness);

    manager.start();
    await vi.advanceTimersByTimeAsync(300 * 1000);
    expect(brightness.brightness).toBeCloseTo(0.1);

    manager.onUserInteraction();
    await vi.advanceTimersByTimeAsync(0);

    // 必須 fallback 到 setBrightnessAsync(0.8)，不可停留在 0.1。
    expect(brightness.brightness).toBeCloseTo(0.8);
  });

  it("連續調暗循環不會把已調暗的亮度誤記為原始亮度", async () => {
    brightness = createFakeBrightness(0.8, { failUseSystem: true });
    manager = SmartPowerSavingManager.createForTesting(brightness);

    manager.start();
    for (let cycle = 0; cycle < 3; cycle += 1) {
      await vi.advanceTimersByTimeAsync(300 * 1000);
      expect(brightness.brightness).toBeCloseTo(0.1);

      manager.onUserInteraction();
      await vi.advanceTimersByTimeAsync(0);
      // 每一輪都必須回到 0.8，而不是被前一輪的 0.1 汙染。
      expect(brightness.brightness).toBeCloseTo(0.8);
    }
  });

  it("亮度還原 API 卡住時，觸控仍必須重新起算調暗倒數", async () => {
    brightness = createFakeBrightness(0.8);
    // 模擬原生 API 永不 resolve。
    brightness.useSystemBrightnessAsync = () => new Promise<void>(() => {});
    manager = SmartPowerSavingManager.createForTesting(brightness);

    manager.start();
    await vi.advanceTimersByTimeAsync(300 * 1000);
    expect(brightness.setCalls.filter((v) => v === 0.1)).toHaveLength(1);

    manager.onUserInteraction();
    await vi.advanceTimersByTimeAsync(0);

    // 倒數必須已重新起算：299 秒內不得再嘗試調暗。
    await vi.advanceTimersByTimeAsync(299 * 1000);
    expect(brightness.setCalls.filter((v) => v === 0.1)).toHaveLength(1);

    // 再過 2 秒才進入下一次調暗。
    await vi.advanceTimersByTimeAsync(2 * 1000);
    expect(brightness.setCalls.filter((v) => v === 0.1)).toHaveLength(2);
  });

  it("補給提醒（onSupplyReminder）必須重新起算調暗倒數", async () => {
    brightness = createFakeBrightness(0.8);
    manager = SmartPowerSavingManager.createForTesting(brightness);

    manager.start();
    await vi.advanceTimersByTimeAsync(300 * 1000);
    expect(brightness.brightness).toBeCloseTo(0.1);

    manager.onSupplyReminder();
    await vi.advanceTimersByTimeAsync(0);
    expect(brightness.brightness).toBeCloseTo(0.8);

    await vi.advanceTimersByTimeAsync(299 * 1000);
    expect(brightness.brightness).toBeCloseTo(0.8);
    await vi.advanceTimersByTimeAsync(2 * 1000);
    expect(brightness.brightness).toBeCloseTo(0.1);
  });

  it("停止騎乘後重新開始，會重新記錄原始亮度", async () => {
    // 用 fallback 路徑（`setBrightnessAsync`）驗證「還原目標」確實是重新記錄的值。
    brightness = createFakeBrightness(0.8, { failUseSystem: true });
    manager = SmartPowerSavingManager.createForTesting(brightness);

    manager.start();
    await vi.advanceTimersByTimeAsync(300 * 1000);
    expect(brightness.brightness).toBeCloseTo(0.1);

    manager.stop();
    await vi.advanceTimersByTimeAsync(0);
    expect(brightness.brightness).toBeCloseTo(0.8);

    // 使用者把系統亮度調低後再開始騎乘，應以新的亮度為還原目標。
    brightness.brightness = 0.5;
    manager.start();
    await vi.advanceTimersByTimeAsync(300 * 1000);
    expect(brightness.brightness).toBeCloseTo(0.1);

    manager.onUserInteraction();
    await vi.advanceTimersByTimeAsync(0);
    expect(brightness.brightness).toBeCloseTo(0.5);
  });
});

describe("R75：亮度恢復時控制權必須交還手機系統", () => {
  let brightness: FakeBrightness;
  let manager: SmartPowerSavingManager;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("撤銷覆寫失敗走 fallback 後，仍會再嘗試把控制權交還系統", async () => {
    brightness = createFakeBrightness(0.8, { failUseSystem: true });
    manager = SmartPowerSavingManager.createForTesting(brightness);

    manager.start();
    await vi.advanceTimersByTimeAsync(300 * 1000);
    expect(brightness.brightness).toBeCloseTo(0.1);

    manager.onUserInteraction();
    await vi.advanceTimersByTimeAsync(0);

    // fallback 已把亮度還原…
    expect(brightness.brightness).toBeCloseTo(0.8);
    // …且「交還系統」的嘗試共兩次（第一次 + fallback 後的重試），不得只做一半。
    expect(brightness.systemRestored).toBe(2);
  });

  it("預設轉接器必須映射 expo-brightness v57 的 restoreSystemBrightnessAsync", () => {
    // 根因：expo-brightness v57 已將 `useSystemBrightnessAsync` 改名為
    // `restoreSystemBrightnessAsync`；直接映射舊名會拿到 undefined，
    // 撤銷覆寫必拋 TypeError → fallback 殘留視窗覆寫，系統亮度失效。
    const powerSavingSource = source(
      "lib/power-saving/smart-power-saving-system.ts",
    );
    expect(powerSavingSource).toContain(
      "brightness.restoreSystemBrightnessAsync ?? brightness.useSystemBrightnessAsync",
    );
  });
});

describe("R43：觸控來源必須覆蓋地圖與觸控鎖遮罩", () => {
  it("Leaflet HTML 會回報使用者互動，並由 RN 端轉發", () => {
    expect(leafletSource).toContain("type: 'userInteraction'");
    expect(leafletSource).toContain("postUserInteraction");
    expect(leafletSource).toContain("onUserInteraction?: () => void");
    expect(leafletSource).toContain('msg.type === "userInteraction"');
    expect(leafletSource).toContain("onUserInteraction?.()");
  });

  it("地圖頁把地圖互動與觸控鎖遮罩都接到 onUserInteraction", () => {
    expect(mapSource).toContain("onUserInteraction={handleMapUserInteraction}");
    expect(mapSource).toContain(
      "const handleMapUserInteraction = useCallback(() => {",
    );
    // R56：觸控鎖全螢幕遮罩已抽離；onPressIn 必須同時喚醒亮度。
    const touchGuardSource = readFileSync(
      resolve(process.cwd(), "components/touch-guard-overlay.tsx"),
      "utf8",
    );
    expect(touchGuardSource).toContain("onUserInteraction();");
    expect(touchGuardSource).toContain("onHoldStart(event);");
    // 畫面層提供喚醒亮度的回呼。
    expect(mapSource).toContain(
      "powerSavingManagerRef.current.onUserInteraction();",
    );
  });
});
