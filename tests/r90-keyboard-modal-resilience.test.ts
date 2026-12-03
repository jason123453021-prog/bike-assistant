import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

function readSource(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

const routeBuilderPageSource = readSource("app/route-builder.tsx");
const workoutsSource = readSource("app/workouts.tsx");

describe("輸入畫面鍵盤避讓（R90／R91）", () => {
  it("路線建立主要功能頁：KeyboardAvoidingView＋鍵盤開啟時按鈕直接生效", () => {
    // R91：主要功能移回 /route-builder 頁——地址／路線名稱輸入時內容不被輸入法遮蓋
    //（iOS 以 padding 避讓；Android 主視窗 adjustResize 生效）。
    expect(routeBuilderPageSource).toContain("KeyboardAvoidingView");
    expect(routeBuilderPageSource).toContain('keyboardShouldPersistTaps="handled"');
  });

  it("自訂課表編輯器（底部抽屜 Modal）：包 KeyboardAvoidingView", () => {
    // Android 15/16（targetSdk 36 邊緣到邊）下 Modal 的 Dialog 視窗不會因鍵盤
    // 自動調整——沒有 KeyboardAvoidingView 時輸入法會蓋住整個彈出畫面。
    expect(workoutsSource).toContain("KeyboardAvoidingView");
    expect(workoutsSource).toContain('behavior="padding"');
    expect(workoutsSource).toContain('keyboardShouldPersistTaps="handled"');
  });
});
