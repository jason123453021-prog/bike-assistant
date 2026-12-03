import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..");
const mapSource = readFileSync(join(root, "app", "(tabs)", "map.tsx"), "utf8");
const controlSource = readFileSync(join(root, "components", "ride-control-buttons.tsx"), "utf8");
const pickerSource = readFileSync(join(root, "components", "sport-picker-modal.tsx"), "utf8");
const supplySource = readFileSync(join(root, "components", "supply-alert-modal.tsx"), "utf8");

/**
 * R134：每秒 TICK dispatch 使 MapScreen 每秒重協調，任何「deps 含 state.elapsed」
 * 或「內聯箭頭 props」都會打破 memo 葉節點的身分比較，使其每秒空轉重渲染。
 * 本守衛固化「回呼身分穩定化」契約（全部為零行為變更的等價替換）。
 */
describe("R134：每秒 TICK 路徑上 memo 子元件的 props 身分穩定化", () => {
  it("handlePause 不得依賴每秒變動的 state.elapsed（改用 stateRef 鏡像）", () => {
    expect(mapSource).toContain("pausedElapsedRef.current = stateRef.current.elapsed;");
    expect(mapSource).not.toContain("}, [dispatch, state.elapsed]);");
  });

  it("handleConfirmCustomSupply 不得依賴每秒變動的 state.elapsed／state.distance", () => {
    expect(mapSource).toContain("stateRef.current.distance / 1000");
    expect(mapSource).not.toContain("[state.elapsed, state.distance]");
  });

  it("控制按鈕與運動選擇器的回呼必須是具名 useCallback（非內聯箭頭）", () => {
    expect(mapSource).toContain("const handleOpenSportPicker = useCallback(() => {");
    expect(mapSource).toContain("const handleCloseSportPicker = useCallback(() => {");
    expect(mapSource).toContain("const handleTogglePanel = useCallback(() => {");
    expect(mapSource).toContain("onOpenSportPicker={handleOpenSportPicker}");
    expect(mapSource).toContain("onTogglePanel={handleTogglePanel}");
    expect(mapSource).toContain("onClose={handleCloseSportPicker}");
    expect(mapSource).not.toContain("onOpenSportPicker={() => setSportPickerVisible(true)}");
    expect(mapSource).not.toContain("onTogglePanel={() => togglePanel(!panelExpanded)}");
    expect(mapSource).not.toContain("onClose={() => setSportPickerVisible(false)}");
  });

  it("三個消費者必須維持 memo 葉節點契約", () => {
    expect(controlSource).toMatch(/export const RideControlButtons = React\.memo\(/);
    expect(pickerSource).toMatch(/memo\(/);
    expect(supplySource).toMatch(/memo\(/);
  });
});
