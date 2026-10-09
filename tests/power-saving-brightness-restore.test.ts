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

function createFakeBrightness(initial = 0.8): FakeBrightness {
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
