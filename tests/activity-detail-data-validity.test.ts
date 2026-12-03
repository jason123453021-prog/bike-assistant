import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = resolve(__dirname, "..");

describe("活動詳情資料有效性守門", () => {
  it("在功率資料不足時將最大功率明確標示為資料不足，而不是顯示 0 W", () => {
    const source = readFileSync(
      resolve(projectRoot, "app/ride-detail.tsx"),
      "utf8",
    );
    // R71：`DETAIL_LABEL_KEYS` 已抽到 `lib/ride-detail-helpers.ts`。
    const helpersSource = readFileSync(
      resolve(projectRoot, "lib/ride-detail-helpers.ts"),
      "utf8",
    );
    expect(helpersSource).toContain('最高功率: "detail.maxPower"');
    expect(source).toContain("unit={powerUnit}");
    expect(source).toContain('displayedPower?.source === "estimated"');
  });

  it("保留每公里分段與智慧補給核心資訊，同時移除重複的環境樣本、比較、Lap 與功率面板", () => {
    const source = readFileSync(
      resolve(projectRoot, "app/ride-detail.tsx"),
      "utf8",
    );
    expect(source).toContain('t("detail.speedCurveUnavailable")');
    expect(source).toContain('t("detail.perKilometerSplits")');
    expect(source).toContain('t("detail.environmentSmartSupply")');
    expect(source).toContain('t("audit.localEnvironmentBaseline")');
    expect(source).not.toContain("formatLapMetricsInline");
    expect(source).not.toContain("compareLocalSplitPersonalBests");
    expect(source).not.toContain('label="GPS 點數"');
  });
});
