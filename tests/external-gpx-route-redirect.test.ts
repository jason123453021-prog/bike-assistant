import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  EXTERNAL_GPX_FALLBACK_PATH,
  redirectSystemPath,
} from "../lib/external-gpx-route-redirect";

const projectRoot = resolve(__dirname, "..");

describe("R115：外部 GPX 系統意圖的 router 改寫", () => {
  it("content:// 與 file:// URI 改寫為根路徑，避免落到 +not-found", () => {
    expect(
      redirectSystemPath({
        path: "content://com.google.android.apps.docs.4/files/1",
        initial: true,
      }),
    ).toBe(EXTERNAL_GPX_FALLBACK_PATH);
    expect(
      redirectSystemPath({
        path: "file:///storage/emulated/0/Download/route.gpx",
        initial: true,
      }),
    ).toBe(EXTERNAL_GPX_FALLBACK_PATH);
    // LINE 分享經 GpxShareActivity 轉派後的快取檔案與前景 url 事件同樣處理。
    expect(
      redirectSystemPath({
        path: "file:///data/user/0/com.jason123453021.bikeassistant/cache/gpx-inbox/shared-1.gpx",
        initial: false,
      }),
    ).toBe(EXTERNAL_GPX_FALLBACK_PATH);
    expect(
      redirectSystemPath({
        path: "content://jp.naver.line.android.line.MessageContentProvider/route",
        initial: false,
      }),
    ).toBe(EXTERNAL_GPX_FALLBACK_PATH);
  });

  it("App 自身 scheme、https 連結與一般路徑原樣返回", () => {
    expect(
      redirectSystemPath({ path: "manus20260617://navigate", initial: true }),
    ).toBe("manus20260617://navigate");
    expect(
      redirectSystemPath({ path: "https://example.com/route", initial: false }),
    ).toBe("https://example.com/route");
    expect(redirectSystemPath({ path: "/settings", initial: true })).toBe(
      "/settings",
    );
    expect(redirectSystemPath({ path: "", initial: true })).toBe("");
  });

  it("app/+native-intent.ts 重新匯出 redirectSystemPath（expo-router 擴充點）", () => {
    const source = readFileSync(
      resolve(projectRoot, "app/+native-intent.ts"),
      "utf8",
    );
    expect(source).toContain("redirectSystemPath");
    expect(source).toContain("external-gpx-route-redirect");
  });

  it("根佈局的 ExternalGpxReceiver 仍以原始 URI 匯入（攔截不影響匯入流程）", () => {
    const root = readFileSync(resolve(projectRoot, "app/_layout.tsx"), "utf8");
    expect(root).toContain("ExternalGpxReceiver");
    expect(root).toContain("isExternalGpxUri");
    expect(root).toContain("importExternalRoute");
  });
});