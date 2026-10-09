import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const configSource = readFileSync(resolve(process.cwd(), "app.config.ts"), "utf8");

// CommonJS export is intentional because Expo loads config plugins in Node.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const plugin = require(resolve(process.cwd(), "plugins/with-gpx-share-intent.cjs")) as {
  ACTIVITY_NAME: string;
  SHARE_ACTIONS: string[];
  GPX_SHARE_MIME_TYPES: string[];
  addGpxShareActivity: (manifest: unknown) => ManifestFixture;
  buildActivitySource: (packageName: string) => string;
};

interface ManifestAction {
  $: { "android:name": string };
}

interface ManifestCategory {
  $: { "android:name": string };
}

interface ManifestData {
  $: { "android:mimeType": string };
}

interface ManifestIntentFilter {
  action: ManifestAction[];
  category: ManifestCategory[];
  data: ManifestData[];
}

interface ManifestActivity {
  $: Record<string, string>;
  "intent-filter": ManifestIntentFilter[];
}

interface ManifestFixture {
  manifest: {
    application: [
      {
        activity: ManifestActivity[];
      },
    ];
  };
}

function buildManifestFixture(): ManifestFixture {
  return {
    manifest: {
      application: [
        {
          activity: [
            {
              $: { "android:name": ".MainActivity" },
              "intent-filter": [
                {
                  action: [{ $: { "android:name": "android.intent.action.MAIN" } }],
                  category: [{ $: { "android:name": "android.intent.category.LAUNCHER" } }],
                  data: [],
                },
              ],
            },
          ],
        },
      ],
    },
  };
}

const pluginSource = readFileSync(
  resolve(process.cwd(), "plugins/with-gpx-share-intent.cjs"),
  "utf8",
);

describe("Line／飛騎分享 GPX 直接匯入（R8）", () => {
  it("註冊 config plugin，並說明 ACTION_SEND 由轉派 Activity 處理", () => {
    expect(configSource).toContain('"./plugins/with-gpx-share-intent.cjs"');
    expect(configSource).toContain("ACTION_SEND + EXTRA_STREAM");
    // 「開啟方式」的 VIEW filter 必須保留，否則 file manager 的 .gpx 會失效。
    expect(configSource).toContain('action: "VIEW"');
    expect(configSource).toContain("application/gpx+xml");
  });

  it("以 pnpm 安全的方式載入 config-plugins，避免 prebuild 因未提升的依賴失敗", () => {
    expect(pluginSource).toContain('require("./load-config-plugins.cjs")');
    expect(pluginSource).not.toContain('} = require("@expo/config-plugins");');
  });

  it("接受 ACTION_SEND 與 ACTION_SEND_MULTIPLE，且涵蓋 GPX 常見 MIME", () => {
    expect(plugin.SHARE_ACTIONS).toEqual([
      "android.intent.action.SEND",
      "android.intent.action.SEND_MULTIPLE",
    ]);
    expect(plugin.GPX_SHARE_MIME_TYPES).toContain("application/gpx+xml");
    expect(plugin.GPX_SHARE_MIME_TYPES).toContain("application/octet-stream");
  });

  it("在 manifest 加入 exported 的透明轉派 Activity 並保留既有 activity", () => {
    const manifest = buildManifestFixture();
    plugin.addGpxShareActivity(manifest);

    const activities = manifest.manifest.application[0].activity;
    expect(activities).toHaveLength(2);
    expect(activities[0].$["android:name"]).toBe(".MainActivity");

    const shareActivity = activities.find(
      (entry) => entry.$["android:name"] === `.${plugin.ACTIVITY_NAME}`,
    );
    expect(shareActivity).toBeDefined();
    expect(shareActivity?.$["android:exported"]).toBe("true");
    expect(shareActivity?.$["android:noHistory"]).toBe("true");
    expect(shareActivity?.$["android:excludeFromRecents"]).toBe("true");

    const intentFilter = shareActivity?.["intent-filter"][0];
    expect(intentFilter?.action.map((action) => action.$["android:name"])).toEqual(
      plugin.SHARE_ACTIONS,
    );
    expect(intentFilter?.category.map((category) => category.$["android:name"])).toEqual([
      "android.intent.category.DEFAULT",
    ]);
    expect(intentFilter?.data.map((data) => data.$["android:mimeType"])).toEqual(
      plugin.GPX_SHARE_MIME_TYPES,
    );
  });

  it("分享 filter 放行 */*，並把來源內容複製到 App 快取後以 file:// 轉派", () => {
    // LINE／飛騎（Velodash）有時以自訂或未知 MIME 分享 .gpx；不放行 */* 就不會出現在分享清單。
    expect(plugin.GPX_SHARE_MIME_TYPES).toContain("*/*");
    const source = plugin.buildActivitySource("com.example.bike");

    expect(source).toContain("import java.io.FileOutputStream");
    expect(source).toContain('File(cacheDir, "gpx-inbox")');
    expect(source).toContain("contentResolver.openInputStream");
    expect(source).toContain("Uri.fromFile(staged)");
    // 來源 URI 不是 content:// 或複製失敗時，退回原 URI，交由 JS 既有路徑接手。
    expect(source).toContain("} catch (error: Exception) {");
    expect(source).toContain('return try {');
  });

  it("重複套用不會產生重複的 Activity 宣告", () => {
    const manifest = buildManifestFixture();
    plugin.addGpxShareActivity(manifest);
    plugin.addGpxShareActivity(manifest);
    const names = manifest.manifest.application[0].activity.map(
      (entry) => entry.$["android:name"],
    );
    expect(names.filter((name) => name === `.${plugin.ACTIVITY_NAME}`)).toHaveLength(1);
  });

  it("原生來源自 ClipData／EXTRA_STREAM 取出 URI 後轉派給 MainActivity 並立即結束", () => {
    const source = plugin.buildActivitySource("com.example.bike");

    expect(source).toContain("package com.example.bike");
    expect(source).toContain(`class ${plugin.ACTIVITY_NAME} : Activity()`);
    // EXTRA_STREAM 與 ClipData 兩種分享來源都要支援（Line 與飛騎行為不同）。
    expect(source).toContain("source.clipData");
    expect(source).toContain("Intent.EXTRA_STREAM");
    // 轉派為 ACTION_VIEW + data，讓既有 ExternalGpxReceiver 沿用原匯入流程。
    expect(source).toContain("Intent(this, MainActivity::class.java)");
    expect(source).toContain("forward.action = Intent.ACTION_VIEW");
    expect(source).toContain("forward.data = sharedUri");
    expect(source).toContain("Intent.FLAG_GRANT_READ_URI_PERMISSION");
    expect(source).toContain("finish()");
    expect(source).toContain("super.onCreate(savedInstanceState)");
    // 不放背景工作、不自行下載任何內容。
    expect(source).not.toContain("startService");
    expect(source).not.toContain("setContentView");
  });
});
