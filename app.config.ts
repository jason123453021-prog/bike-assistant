import type { ExpoConfig } from "expo/config";

const bundleId = "com.jason123453021.bikeassistant";
const schemeFromBundleId = "manus20260617";
// 僅區分正式 AAB runtime version；所有 release 變體均啟用 R8 與資源縮減。
const isProductionEasBuild = process.env.EAS_BUILD_PROFILE === "production";

const env = {
  appName: "單車助手",
  appSlug: "bike-assistant",
  logoUrl:
    "https://d2xsxph8kpxj0f.cloudfront.net/310519663766814562/BdbKiMdccrZSR9xLuck2qy/icon-5x7JypaRBZMZUk4remNAHQ.png",
  scheme: schemeFromBundleId,
  iosBundleId: bundleId,
  androidPackage: bundleId,
  // 隱私政策公開 URL（Google Play 上架必填）
  privacyPolicyUrl: "https://bikeassist-bdbkimdc.manus.space/privacy",
  // 僅用於每七天一次的已審核模型清單驗證；離線時不影響任何騎乘功能。
  modelUpdateManifestUrl:
    "https://bikeassist-bdbkimdc.manus.space/api/model-update/manifest",
};

const config: ExpoConfig = {
  name: env.appName,
  slug: env.appSlug,
  owner: "jason1234530",
  // Google Play 已使用 10106～10108；1.0.109（Android 裝置相容性）、1.0.110（觸控鎖解鎖、
  // 自動暫停恢復、APK ABI 檢查）、1.0.111（持續性卡頓、按下 Start 延遲）與
  // 1.0.112（背景持續繪製軌跡與紀錄）均已建置交付；1.0.113（按下 Start 後卡頓）
  // 已交付但實機仍卡；1.0.114（R20：WebView 增量追加、路線視窗搜尋、圖磚 idle）
  // 已交付；1.0.115 為 R21（補給進度條 setValue 取代 Animated.timing）與
  // R22（進度條量化推送、插值 useMemo、間隔提醒不再每個取樣重複計算）之合併交付；
  // 1.0.116 為 R23（即時軌跡純追加快路徑、已通過路徑改以計數驅動、Leaflet 軌跡切片、
  // WebView source 穩定化、顯示用更新改走 transition）；1.0.117 為 R26（智慧補給門檻納入
  // 騎乘強度：只採「剛結束那一輪」的加權平均坡度／速度，於確認後的輪邊界重算下一輪，
  // 騎乘中本輪門檻完全不變動）。1.0.118 為 R29（按下「開始騎乘」卡頓：繁重初始化延遲到
  // InteractionManager 之後、鏡頭延遲 500ms 對準、逐節點 console.time 效能探針）；
  // 1.0.119 為 R30（啟動 Native API 延後至畫面提交後）；1.0.120 為 R31（busy state 移出 MapScreen）；
  // 1.0.121 為 R32（實機發現 onStart callback identity 變動重啟 permission effect，改為 ref＋單次啟動閘）；
  // 1.0.122 為 R33（實機發現 AppState resume 與背景定位重試同時重複發出 Android permission request，改為 single-flight＋自我修復只讀權限）。
  // 1.0.123～1.0.125 為 R35～R37（背景定位啟動守衛、BG-4 根因＝R8 移除 expo-location pika 內省資料）。
  // 1.0.126 為 R38（模型計算層強化：長功率序列 RangeError、FTP 20 分鐘視窗改用移動時間、
  // 週期統計 NaN、模型更新節流失效與版本比較失效、汗率校正身高、MET 坡度加成，
  // 以及功率／路線時間／軌跡距離的等價效能改寫）。
  // 1.0.127 為 R39（移除 BG-4 提示視窗、騎乘期間不可滑掉的常駐通知、
  // 背景可直接從通知欄完成補給／補水）。
  // 1.0.128 為 R40（背景任務不得在背景 stop／start 前景服務，避免省電監測恢復移動時
  // 讓任務永久消失；模式切換失敗以先前模式重建；Brouter 暫時性失敗退避重試、
  // 號誌探針改為需要時才抓，避免自行車道優先靜默失效）。
  // 1.0.129 為 R41（非破壞性深度優化：展開運算子 RangeError、Haversine 浮點 NaN、
  // 空氣密度除以零、decimateRoute O(n²)、Provider 身分穩定、卸載計時器清理、
  // 靜默失敗改為可診斷、本機儲存壞資料防呆）。
  // 1.0.130 為 R42（顯示數據一致性：天氣更新補濕度、路線頁空氣密度改用即時溫濕度、
  // 未騎乘顯示絕對風向、統計距離未滿 1 km 改公尺、週統計均速改移動時間基準、
  // 記錄卡片顯示移動時間、天氣列補風強與降雨機率、天氣輪詢縮短並支援移動觸發）。
  // 1.0.131 為 R43（自動調暗觸控還原、補給／補水改絕對時間倒數制、
  // 設定頁去抖持久化與推導值快取）。
  // 1.0.135 為 R47（移除「完賽獎勵」功能：刪除 lib/ride-rewards-store.ts、lib/climb-badges.ts、
  // app/ride-rewards.tsx、map.tsx 的獎勵入口與騎乘結束寫入、climb-pro 的 4 個獎勵輔助函式與 13 個語系的 rewards.* 字串）。
  // 1.0.136 為 R48（訓練分析頁：CTL／ATL／TSB 訓練負荷圖表與今日適應性建議、
  // 跨活動功率曲線；新增 lib/chart-scale.ts、lib/ride-history-index.ts、lib/power-curve.ts、
  // components/line-chart.tsx、components/training-load-chart.tsx、components/power-curve-chart.tsx、
  // app/training-analysis.tsx 與 13 個語系的 training.* 字串）。
  // 1.0.137 為 R49（目標／挑戰／年度統計與裝備追蹤／保養提醒；
  // 新增 lib/ride-goals.ts、lib/gear-store.ts、app/goals.tsx、app/gear.tsx、
  // components/ui/icon-symbol.tsx 的 target／wrench 圖示與 13 個語系的 goals.*／gear.* 字串）。
  // 1.0.138 為 R50（路線建立（多點）與離線地圖；
  // 新增 lib/route-builder.ts、app/route-builder.tsx、route-service 的多點路由與海拔、
  // leaflet-map 的 IndexedDB 圖磚快取與 13 個語系的 routeBuilder.* 字串）。
  // 1.0.139 為 R51（分段 Segments 與結構化課表；
  // 新增 lib/segments.ts、lib/workout-builder.ts、app/segments.tsx、app/workouts.tsx、
  // ride-context 的分段偵測寫入、icon-symbol 的 flag／list 圖示與 13 個語系的 segments.*／workouts.* 字串）。
  // 1.0.140 為 R52（B2 效能重構與紀錄頁整理；
  // 新增 components/supply-progress-panel.tsx 把補給進度區塊抽成自行訂閱高頻讀數的葉節點，
  // map.tsx 移除該區塊的 JSX 與 live 衍生純計算；history.tsx 的五個入口改為兩欄格狀、
  // 紀錄卡片標題列併為一列）。
  // 1.0.141 為 R53（完成 B2 效能重構與技術債清理；
  // 新增 components/ride-dashboard-panel.tsx 把儀表板六格／溢位格／摘要列抽成葉節點，
  // map.tsx 的 SimplifiedNavOverlay 改由 SimplifiedNavOverlayLive 自行訂閱高頻讀數，
  // 主畫面完全不再呼叫 useRideLiveReadings()；ride-live-readings 不再逐點複製軌跡；
  // ride-context 的 8 個空 catch 改為 reportRecoverableIssue；
  // 移除 Database.ts／RideScreen.tsx／LocationTaskManager.ts／RideMetrics.ts 等死檔，
  // tsc --noEmit 由固定 4 錯降為 0 錯）。
  version: "1.0.205",
  // Android 16 會忽略大螢幕的強制方向；改採自適應視窗與 Safe Area 佈局。  orientation: "default",
  icon: "./assets/images/icon.png",
  scheme: env.scheme,
  userInterfaceStyle: "automatic",
  // Expo SDK 57 已預設採用 React Native 新架構；未加入任何自訂 NitroModules 或 C++ 原生模組。
  ios: {
    supportsTablet: true,
    bundleIdentifier: env.iosBundleId,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      // iOS 位置權限說明（App Store 審查必填）
      NSLocationWhenInUseUsageDescription:
        "單車助手需要存取您的位置，以提供 GPS 導航、速度計算及騎乘路線追蹤功能。",
      NSLocationAlwaysAndWhenInUseUsageDescription:
        "單車助手需要在背景存取您的位置，以便在螢幕關閉時持續追蹤騎乘路線並更新通知欄資訊。",
      NSLocationAlwaysUsageDescription:
        "單車助手需要在背景存取您的位置，以便在螢幕關閉時持續追蹤騎乘路線並更新通知欄資訊。",
    },
  },
  android: {
    adaptiveIcon: {
      backgroundColor: "#0D0D0D",
      foregroundImage: "./assets/images/android-icon-foreground.png",
      backgroundImage: "./assets/images/android-icon-background.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
    versionCode: 10205,
    predictiveBackGestureEnabled: false,
    package: env.androidPackage,
    // Google Play 資料安全表單所需的隱私政策 URL：
    // https://bikeassist-bdbkimdc.manus.space/privacy
    permissions: [
      // 精確 GPS 位置：提供導航、速度計算、路線追蹤
      "android.permission.ACCESS_FINE_LOCATION",
      // 概略位置：作為精確位置的備用
      "android.permission.ACCESS_COARSE_LOCATION",
      // 背景位置：騎乘中螢幕關閉時持續追蹤路線
      "android.permission.ACCESS_BACKGROUND_LOCATION",
      // 前台服務：顯示騎乘中的持續通知（速度、距離、時間）
      "android.permission.FOREGROUND_SERVICE",
      // 前台服務位置類型：Android 14+ 必填
      "android.permission.FOREGROUND_SERVICE_LOCATION",
      // 推播通知：騎乘提醒、補給提醒
      "android.permission.POST_NOTIFICATIONS",
      // 震動：觸覺回饋
      "android.permission.VIBRATE",
      // 喚醒鎖：防止 GPS 追蹤被系統中斷
      "android.permission.WAKE_LOCK",
      // 電池最佳化白名單：確保背景位置追蹤不被系統中斷
      "android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
    ],
    // 套件若宣告開機接收或懸浮窗，均從最終 manifest 明確移除：本 App 僅由使用者開始騎乘後啟動 location 前景服務。
    blockedPermissions: [
      "android.permission.RECEIVE_BOOT_COMPLETED",
      // App 僅播放本機提示音，沒有錄音或語音上傳功能。
      "android.permission.RECORD_AUDIO",
      // App 只從相簿選取相片，從未使用相機鏡頭；expo-image-picker 自帶的 CAMERA 權限
      // 會隱含 uses-feature android.hardware.camera（required=true），導致裝置相容性被過濾。
      "android.permission.CAMERA",
    ],
    intentFilters: [
      {
        action: "VIEW",
        data: [
          { scheme: "content", mimeType: "application/gpx+xml" },
          {
            scheme: "content",
            mimeType: "application/xml",
            pathPattern: ".*\\.gpx",
          },
          { scheme: "content", mimeType: "text/xml", pathPattern: ".*\\.gpx" },
          {
            scheme: "content",
            mimeType: "application/octet-stream",
            pathPattern: ".*\\.gpx",
          },
          {
            // LINE／檔案管理員偶爾以自訂或未知 MIME 標記 .gpx；以 */* + .gpx 路徑放行，
            // 避免「開啟方式」清單看不到本 App（仍要求路徑結尾為 .gpx，不會搶走其他檔案）。
            scheme: "content",
            mimeType: "*/*",
            pathPattern: ".*\\.gpx",
          },
          { scheme: "file", mimeType: "application/gpx+xml" },
          {
            scheme: "file",
            mimeType: "application/octet-stream",
            pathPattern: ".*\\.gpx",
          },
          { scheme: "file", mimeType: "*/*", pathPattern: ".*\\.gpx" },
        ],
        category: ["BROWSABLE", "DEFAULT"],
      },
      {
        action: "VIEW",
        autoVerify: true,
        data: [{ scheme: env.scheme, host: "*" }],
        category: ["BROWSABLE", "DEFAULT"],
      },
    ],
  },
  web: {
    bundler: "metro",
    // 本 App 的主要目標為 Android；以單頁模式提供管理預覽，
    // 避免靜態 SSR 與 Expo Go Android bundle 同時建立大型 Metro 圖譜。
    output: "single",
    favicon: "./assets/images/favicon.png",
  },
  // 此 Local-First App 的正式 AAB 僅隨安裝包更新；不向 Expo Updates 請求或套用 OTA bundle。
  // Expo Go 的 Metro development bundle 下載是獨立流程，並不受這個正式版設定控制。
  updates: {
    enabled: false,
    checkAutomatically: "NEVER",
  },
  plugins: [
    "expo-router",
    "expo-localization",
    [
      "expo-notifications",
      {
        // 所有本機補給提醒會明確指定 supply；此處提供原生 fallback，避免未指定頻道時退回系統預設頻道。
        defaultChannel: "supply",
        enableBackgroundRemoteNotifications: false,
      },
    ],
    "expo-font",
    "expo-asset",
    // Expo SDK 57 將這些原生模組明確列為 config plugins，避免依賴隱式設定。
    "expo-image",
    "expo-sharing",
    "expo-status-bar",
    [
      "expo-location",
      {
        locationAlwaysAndWhenInUsePermission:
          "單車助手需要位置權限以追蹤您的騎乘路線，並在螢幕關閉時持續完成本機紀錄。",
        locationWhenInUsePermission:
          "單車助手需要位置權限以追蹤您的騎乘路線及提供 GPS 導航功能。",
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
    // 僅使用播放器播放本機提示音；沒有錄音、語音輸入或麥克風資料處理。
    "expo-audio",
    [
      "expo-image-picker",
      {
        photosPermission:
          "單車助手僅在您主動選取時讀取相片，以加入本機騎乘時間軸。",
      },
    ],
    [
      "expo-splash-screen",
      {
        image: "./assets/images/splash-icon.png",
        imageWidth: 200,
        resizeMode: "contain",
        backgroundColor: "#0D0D0D",
        dark: {
          backgroundColor: "#0D0D0D",
        },
      },
    ],
    [
      "expo-build-properties",
      {
        android: {
          buildArchs: ["armeabi-v7a", "arm64-v8a"],
          // Google Play 的合規條件是 target SDK，而非 min SDK。
          // 明確設定 compile／target 為 Android 16 (API 36)，並保留 Android 7+ 安裝相容性。
          buildToolsVersion: "36.0.0",
          compileSdkVersion: 36,
          minSdkVersion: 24,
          targetSdkVersion: 36,
          // 所有 release 變體皆啟用 R8 與資源縮減；debug 不受影響。
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
        },
      },
    ],
    // Line 等 App 分享 GPX 時使用 ACTION_SEND + EXTRA_STREAM（ClipData），Intent.data 為 null，
    // React Native 的 Linking／expo-linking 取不到檔案；此 plugin 註冊獨立 Activity 接收。
    "./plugins/with-gpx-share-intent.cjs",
    // 連結併入 expo-image-picker 的 CAMERA 權限與隱含的 required 硬體需求，
    // 避免 Google Play／OEM 安裝程式以 uses-feature 過濾裝置（R14-1）。
    "./plugins/with-android-device-compatibility.cjs",
    // 保留 app 內本機通知與 Task Manager 事件，但不允許任何套件在裝置開機時重啟服務。
    // 此 plugin 必須位於 Expo 內建 plugin 之後，才能從最終 Android manifest 移除 BOOT_COMPLETED 類 action。
    "./plugins/with-remove-boot-completed-receivers.cjs",
    // Expo 範本預設使用非最佳化的 ProGuard 規則；在原生專案生成後切換為 R8 最佳化規則。
    "./plugins/with-android-release-optimization.cjs",
    // R104：雙變體（standard／ad）→ R105：三種付費模式變體（paid／free／subscription）——
    // 注入 product flavors（paid＝一次付費版無廣告、free＝免費版有廣告 .free 後綴、subscription＝訂閱版 .subscription 後綴）、
    // AdMob APPLICATION_ID meta-data，並把 app_name 改由 flavor 的 resValue 提供。
    "./plugins/with-android-app-variants.cjs",
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: false,
  },
  extra: {
    modelUpdateManifestUrl: env.modelUpdateManifestUrl,
    // 僅 GitHub Android Emulator E2E release build 會啟用，正式發行版不可使用這個驗收入口。
    e2eNotificationHarness: process.env.E2E_NOTIFICATION_HARNESS === "true",
    eas: {
      projectId: "af286610-25f1-45e5-afcc-6c30040d4124",
    },
  },
  // 正式 AAB 與 EAS Update 使用固定 runtime；Expo Go 開發 manifest 則採 SDK 相容 runtime，
  // 避免 Expo Go 將正式版 1.0.95 當成不相容的已安裝原生 runtime 而拒絕下載遠端 bundle。
  runtimeVersion: isProductionEasBuild ? "1.0.205" : undefined,
};

export default config;
