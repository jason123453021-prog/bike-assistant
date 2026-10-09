const fs = require("node:fs");
const path = require("node:path");

const {
  createRunOncePlugin,
  withAndroidManifest,
  withDangerousMod,
} = require("./load-config-plugins.cjs").loadConfigPlugins();

/**
 * Line、飛騎等 App 以 `ACTION_SEND` + `Intent.EXTRA_STREAM`／`ClipData` 分享 GPX 時，
 * Intent 的 `data` 為 null，React Native 的 Linking／expo-linking 因此完全收不到，
 * App 便不會出現在分享清單中（或選了也沒有反應）。
 *
 * 這個 plugin 產生一個透明轉派 Activity：
 * 1. 由系統取得分享的 `content://` URI（ClipData 優先，其次 EXTRA_STREAM）；
 * 2. **立即以 ContentResolver 把內容複製到 App 快取的 `gpx-inbox/`**，避免一次性 URI
 *    授權在 App 冷啟動或延遲處理後失效（LINE／飛騎皆可能逾期），也避開 JS 端無法直接
 *    讀取 `content://` 的問題；
 * 3. 以 `ACTION_VIEW` + `file://`（複製失敗時退回原 `content://`）轉派給 singleTask 的
 *    MainActivity（onNewIntent）；
 * 4. 既有 `ExternalGpxReceiver`（app/_layout.tsx）即以原「開啟方式」流程匯入，
 *    不新增任何網路或上傳行為。
 */
const PLUGIN_NAME = "bike-assistant-gpx-share-intent";
const ACTIVITY_NAME = "GpxShareActivity";

// GPX 檔案在分享時可能被標記為下列任一 MIME；過窄會導致選單不出現。
// 最後一項 `*/*` 是必要的保險：LINE 與飛騎（Velodash）等 App 有時以自訂或未知 MIME
// 分享 .gpx，若不放行 `*/*`，本 App 就不會出現在分享清單（使用者反映的「無法直接匯入」）。
const GPX_SHARE_MIME_TYPES = [
  "application/gpx+xml",
  "application/gpx",
  "application/xml",
  "text/xml",
  "application/octet-stream",
  "*/*",
];

const SHARE_ACTIONS = [
  "android.intent.action.SEND",
  "android.intent.action.SEND_MULTIPLE",
];

function buildActivitySource(packageName) {
  return `package ${packageName}

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import java.io.File
import java.io.FileOutputStream

/**
 * 接收系統分享（ACTION_SEND／SEND_MULTIPLE）的透明轉派 Activity。
 *
 * 分享的 GPX 位於 Intent.EXTRA_STREAM／ClipData，而不是 Intent 的 data，
 * 因此 React Native 的 Linking 收不到。本 Activity 只取出 URI，先在原生端
 * 把內容複製到 App 快取（避免來源 App 的一次性授權在冷啟動後失效，也避開
 * JS 端讀取 content:// 的限制），再以 ACTION_VIEW + data 轉派給 singleTask
 * 的 MainActivity，沿用既有 content://／file:// GPX 匯入流程，然後立即結束。
 */
class ${ACTIVITY_NAME} : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val sharedUri = resolveReadableUri(extractSharedUri(intent))
    if (sharedUri != null) {
      val forward = Intent(this, MainActivity::class.java)
      forward.action = Intent.ACTION_VIEW
      forward.data = sharedUri
      // 同一 App（同一 uid）已持有分享授權，加上旗標確保 content:// 讀取權限延續。
      forward.addFlags(
        Intent.FLAG_ACTIVITY_NEW_TASK or
          Intent.FLAG_ACTIVITY_SINGLE_TOP or
          Intent.FLAG_GRANT_READ_URI_PERMISSION
      )
      startActivity(forward)
    }
    finish()
  }

  private fun extractSharedUri(source: Intent?): Uri? {
    if (source == null) return null
    val clipData = source.clipData
    if (clipData != null && clipData.itemCount > 0) {
      val clipUri = clipData.getItemAt(0).uri
      if (clipUri != null) return clipUri
    }
    @Suppress("DEPRECATION")
    val streamUri = source.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
    return streamUri
  }

  /**
   * 把來源 content:// 複製成 App 快取內的 file://；任何失敗都退回原 URI，
   * 讓 JS 端既有的 content:// 匯入路徑接手，不會因為複製失敗而完全無法匯入。
   */
  private fun resolveReadableUri(uri: Uri?): Uri? {
    if (uri == null) return null
    if (uri.scheme != "content") return uri
    return try {
      val inbox = File(cacheDir, "gpx-inbox")
      if (!inbox.exists()) inbox.mkdirs()
      pruneInbox(inbox)
      val staged = File(inbox, "shared-" + System.currentTimeMillis() + ".gpx")
      contentResolver.openInputStream(uri).use { input ->
        if (input == null) return uri
        FileOutputStream(staged).use { output -> input.copyTo(output) }
      }
      if (staged.length() <= 0L) {
        staged.delete()
        uri
      } else {
        Uri.fromFile(staged)
      }
    } catch (error: Exception) {
      uri
    }
  }

  /** 快取內的暫存 GPX 只服務當次匯入，保留一天即清除，避免佔用裝置空間。 */
  private fun pruneInbox(inbox: File) {
    val expiry = System.currentTimeMillis() - 24L * 60L * 60L * 1000L
    inbox.listFiles()?.forEach { file ->
      if (file.isFile && file.lastModified() < expiry) file.delete()
    }
  }
}
`;
}

function buildShareIntentFilter() {
  return {
    $: { "android:label": "@string/app_name" },
    action: SHARE_ACTIONS.map((name) => ({ $: { "android:name": name } })),
    category: [{ $: { "android:name": "android.intent.category.DEFAULT" } }],
    data: GPX_SHARE_MIME_TYPES.map((mimeType) => ({
      $: { "android:mimeType": mimeType },
    })),
  };
}

/** 將轉派 Activity 加入 AndroidManifest，並保留既有 activity 宣告。 */
function addGpxShareActivity(androidManifest) {
  const manifest = androidManifest?.manifest;
  const application = manifest?.application?.[0];
  if (!manifest || !application) return androidManifest;

  const activityName = `.${ACTIVITY_NAME}`;
  const untouchedActivities = (application.activity ?? []).filter(
    (activity) => activity?.$?.["android:name"] !== activityName,
  );

  application.activity = [
    ...untouchedActivities,
    {
      $: {
        "android:name": activityName,
        "android:exported": "true",
        "android:excludeFromRecents": "true",
        "android:noHistory": "true",
        "android:taskAffinity": "",
        "android:theme": "@android:style/Theme.Translucent.NoTitleBar",
      },
      "intent-filter": [buildShareIntentFilter()],
    },
  ];

  return androidManifest;
}

function withGpxShareIntentManifest(config) {
  return withAndroidManifest(config, (modConfig) => {
    modConfig.modResults = addGpxShareActivity(modConfig.modResults);
    return modConfig;
  });
}

function withGpxShareIntentSource(config) {
  return withDangerousMod(config, [
    "android",
    async (modConfig) => {
      const packageName = modConfig.android?.package;
      if (!packageName) return modConfig;
      const javaRoot = path.join(
        modConfig.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "java",
      );
      const packageDir = path.join(javaRoot, ...packageName.split("."));
      await fs.promises.mkdir(packageDir, { recursive: true });
      await fs.promises.writeFile(
        path.join(packageDir, `${ACTIVITY_NAME}.kt`),
        buildActivitySource(packageName),
        "utf8",
      );
      return modConfig;
    },
  ]);
}

function withGpxShareIntent(config) {
  return withGpxShareIntentSource(withGpxShareIntentManifest(config));
}

module.exports = createRunOncePlugin(withGpxShareIntent, PLUGIN_NAME, "1.0.0");
module.exports.ACTIVITY_NAME = ACTIVITY_NAME;
module.exports.SHARE_ACTIONS = SHARE_ACTIONS;
module.exports.GPX_SHARE_MIME_TYPES = GPX_SHARE_MIME_TYPES;
module.exports.addGpxShareActivity = addGpxShareActivity;
module.exports.buildActivitySource = buildActivitySource;
