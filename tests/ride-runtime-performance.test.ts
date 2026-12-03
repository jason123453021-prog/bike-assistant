import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const mapSource = readFileSync(
  resolve(process.cwd(), "app/(tabs)/map.tsx"),
  "utf8",
);
const gpsHandlerSource = readFileSync(
  resolve(process.cwd(), "lib/use-gps-handler.ts"),
  "utf8",
);
const leafletSource = readFileSync(
  resolve(process.cwd(), "components/leaflet-map.tsx"),
  "utf8",
);
const recoverySource = readFileSync(
  resolve(process.cwd(), "lib/ride-recovery/ride-session-recovery.ts"),
  "utf8",
);
const clockSource = readFileSync(
  resolve(process.cwd(), "components/live-clock-text.tsx"),
  "utf8",
);
const supplyLossTextSource = readFileSync(
  resolve(process.cwd(), "components/supply-loss-text.tsx"),
  "utf8",
);
// R52：補給進度區塊（含流失量讀值）已抽成葉節點，地圖頁不再持有補給讀值。
const supplyProgressPanelSource = readFileSync(
  resolve(process.cwd(), "components/supply-progress-panel.tsx"),
  "utf8",
);
const startRideButtonSource = readFileSync(
  resolve(process.cwd(), "components/start-ride-button.tsx"),
  "utf8",
);

/** 計算子字串在原始碼中出現的次數；用於確認每個失效檢查都存在。 */
function sourceMatchCount(source: string, needle: string): number {
  return source.split(needle).length - 1;
}

describe("ride runtime performance guards", () => {
  it("即時軌跡以增量傳輸，WebView 用 addLatLng 追加而非重建整段折線", () => {
    expect(leafletSource).toContain(
      "buildTrailUpdate(trailSyncRef.current, segments)",
    );
    expect(leafletSource).toContain('type: "appendLiveTrail"');
    expect(leafletSource).toContain("layer.addLatLng(coords[i])");
    expect(leafletSource).toContain("if (clearLiveTrail) trailSyncRef.current = null;");
  });

  it("崩潰恢復快照每個循環只序列化一次，備份 key 以較低頻率寫入", () => {
    expect(recoverySource).toContain("AsyncStorage.multiSet(entries)");
    expect(recoverySource).not.toContain(
      "await AsyncStorage.setItem(RIDE_SESSION_KEY",
    );
    expect(mapSource).toContain(
      "await saveRideSessionSnapshot(session, { writeBackup })",
    );
    expect(mapSource).toContain("RECOVERY_BACKUP_INTERVAL_MS = 60_000");
  });


  it("每秒時鐘不再由地圖頁面持有 state，避免全頁每秒重繪", () => {
    expect(mapSource).not.toContain("setCurrentClock");
    expect(mapSource).not.toContain("currentClock");
    // R57：天氣列已抽離到 `components/weather-strip.tsx`。
    const weatherStripSource = readFileSync(
      resolve(process.cwd(), "components/weather-strip.tsx"),
      "utf8",
    );
    expect(weatherStripSource).toContain(
      "<LiveClockText style={styles.weatherItem} />",
    );
    expect(clockSource).toContain("setInterval(() => setNow(new Date()), 1_000)");
    // R131：葉節點契約——時鐘元件必須 memo，父層（WeatherStrip／MapScreen）重繪時整棵跳過。
    expect(clockSource).toContain("export const LiveClockText = memo(function LiveClockText");
  });

  it("智慧補給讀值的更新留在葉節點，地圖頁不再多一次全頁重繪", () => {
    // 碼表每秒已會 dispatch TICK 讓地圖頁重繪；讀值若再用每秒 state，
    // 騎乘期間就會變成每秒兩次全頁重繪，形成持續性卡頓。
    expect(mapSource).not.toContain("smartSupplyCountdownNowMs");
    expect(mapSource).not.toContain("setSmartSupplyCountdownNowMs");
    // R52：補給進度區塊（含流失量讀值）已抽成 `components/supply-progress-panel.tsx`，
    // 該葉節點自行訂閱高頻讀數，地圖頁不再因補給讀值而多一次全頁重繪。
    expect(supplyProgressPanelSource).toContain(
      'import SupplyLossText from "@/components/supply-loss-text";',
    );
    expect(supplyProgressPanelSource).toContain("lossText={calorieLossText}");
    expect(supplyProgressPanelSource).toContain(
      "memo(SupplyProgressPanelInner)",
    );
    expect(supplyLossTextSource).toContain("React.memo(SupplyLossText)");
    // 門檻制後讀值葉節點完全沒有計時器（流失量只在 GPS 取樣時更新）。
    expect(supplyLossTextSource).not.toContain("setInterval");
    expect(supplyProgressPanelSource).not.toContain("setInterval(");
    // 每秒檢查仍以計時器比較「累計流失量 vs 本輪門檻」，不持有每秒 state。
    expect(mapSource).toContain("const timer = setInterval(checkDue, 1_000);");
  });


  it("騎乘進度快照 interval 不再隨每秒的 state 變更被重建", () => {
    expect(mapSource).toContain("const saveSnapshotRef = useRef(saveSnapshot);");
    expect(mapSource).toContain("void saveSnapshotRef.current();");
    expect(mapSource).not.toContain("}, [state.status, saveSnapshot]);");
  });

  it("地圖 props 維持穩定身分，讓 LeafletMapView 的 React.memo 生效", () => {
    expect(mapSource).toContain("style={mapViewStyle}");
    expect(mapSource).toContain("initialRegion={mapInitialRegion}");
    expect(mapSource).toContain("returnPolyline={EMPTY_RETURN_POLYLINE}");
    expect(mapSource).toContain("poiMarkers={visiblePoiMarkers}");
    expect(mapSource).toContain("const EMPTY_RETURN_POLYLINE");
  });

  it("相同的補給計畫內容不再每秒觸發一次 state 變更", () => {
    expect(gpsHandlerSource).toContain("createSupplyPlanSignature(supplyPlan)");
    expect(gpsHandlerSource).toContain("activeSupplyPlanSignatureRef.current");
  });

  it("開始按鈕 busy 狀態隔離於 MapScreen，避免初始化前觸發大型根畫面 render（R31）", () => {
    expect(mapSource).toContain("const startingRideRef = useRef(false);");
    // R57：控制按鈕已抽離到 `components/ride-control-buttons.tsx`。
    const controlButtonsSource = readFileSync(
      resolve(process.cwd(), "components/ride-control-buttons.tsx"),
      "utf8",
    );
    expect(controlButtonsSource).toContain(
      '<StartRideButton label={t("dashboard.start")} onStart={onStart} />',
    );
    expect(mapSource).not.toContain("setIsStarting");
    expect(mapSource).not.toContain("useTransition");
    expect(mapSource).not.toContain("isRideStartTransitionPending");
    expect(startRideButtonSource).toContain("const [isBusy, setIsBusy] = useState(false);");
    expect(startRideButtonSource).toContain("export const StartRideButton = memo(StartRideButtonComponent);");
    expect(startRideButtonSource).toContain("disabled={isBusy}");
    expect(startRideButtonSource).toContain(
      "const task = InteractionManager.runAfterInteractions(() => {",
    );
    expect(startRideButtonSource).toContain("frameId = requestAnimationFrame(() => {");
    expect(startRideButtonSource).toContain("const onStartRef = useRef(onStart);");
    expect(startRideButtonSource).toContain("void onStartRef.current()");
    expect(startRideButtonSource).toContain("const startInvokedRef = useRef(false);");
    expect(startRideButtonSource).toContain("if (startInvokedRef.current) return;");
    expect(startRideButtonSource).toContain("}, [isBusy]);");
    expect(startRideButtonSource).not.toContain("}, [isBusy, onStart]);");
    const pressHandlerSource = startRideButtonSource.slice(
      startRideButtonSource.indexOf("const handlePress = useCallback(() => {"),
      startRideButtonSource.indexOf("useEffect(() => {"),
    );
    expect(pressHandlerSource).not.toContain("onStart(");
  });

  it("位置與天氣預取及 Native API 呼叫只在 React active commit 後啟動", () => {
    // expo-location 快取查詢可能在 Native bridge 造成同步成本；畫面先 commit，之後才開始預取。
    const startSource = mapSource.slice(
      mapSource.indexOf("const startRideInternal = useCallback(async () => {"),
    );
    expect(
      mapSource.indexOf("const startRideInternal = useCallback(async () => {"),
    ).toBeGreaterThan(-1);
    const dispatchIndex = startSource.indexOf(
      'dispatch({ type: "START", hydrationThresholdMl });',
    );
    const deferredInitIndex = startSource.indexOf(
      "pendingRideStartInitializationRef.current = async () => {",
    );
    const locationApiIndex = startSource.indexOf(
      "const initialKnownLocationPromise = Location.getLastKnownPositionAsync({",
    );
    const awaitPositionIndex = startSource.indexOf(
      "const initialKnownLocation = await initialKnownLocationPromise;",
    );
    expect(dispatchIndex).toBeGreaterThan(-1);
    expect(deferredInitIndex).toBeGreaterThan(dispatchIndex);
    expect(locationApiIndex).toBeGreaterThan(deferredInitIndex);
    expect(awaitPositionIndex).toBeGreaterThan(dispatchIndex);
    expect(startSource.slice(0, deferredInitIndex)).not.toContain(
      "Location.getLastKnownPositionAsync(",
    );
    // 晚到的初始化不得寫入已結束的騎乘：執行入口與位置／天氣兩個等待點都重新比對序號。
    expect(mapSource).toContain("const rideStartSequenceRef = useRef(0);");
    expect(mapSource).toContain("rideStartSequenceRef.current += 1;");
    expect(
      sourceMatchCount(
        startSource,
        "if (rideStartSequenceRef.current !== rideStartSequence) return;",
      ),
    ).toBe(3);
    // 等待期間 GPS 若已用實測位置建立倒數，首輪計畫不得覆蓋它。
    expect(startSource).toContain("if (!supplyCountdownRoundRef.current) {");
    expect(startSource).toContain(
      "const initialSupplyPlan = createSupplyPlan(initialSupplyPlanInput);",
    );
  });

  it("騎乘鏡頭命令只由 RN 節流後下達，WebView 不再自行跟隨（R19）", () => {
    // 同一次 GPS 取樣若 RN 與 WebView 各啟動一個鏡頭動畫，兩者會互相 cancel，
    // 造成按下開始後畫面抖動與持續卡頓。
    expect(gpsHandlerSource).toContain("shouldCommandCameraMove({");
    expect(gpsHandlerSource).toContain("shouldCommandBearingChange({");
    expect(mapSource).not.toContain("if (movementSinceCamera >= 8)");
    expect(leafletSource).not.toContain("if (msg.follow)");
    expect(leafletSource).not.toContain("followUserRef");
    // 定位標記與精度圈必須就地更新，不得每次取樣 remove + 重建。
    expect(leafletSource).toContain("posMarker.setLatLng([lat, lon]);");
    expect(leafletSource).toContain("posAccMarker.setLatLng([lat, lon]);");
  });

  it("程式旋轉造成的 rotateend 不會被誤判成使用者手動旋轉（R19）", () => {
    // 誤判會讓騎乘中反覆「停跟隨後又跳回」，看起來像是不穩定。
    expect(mapSource).toContain(
      "resolveBearingDeltaDeg(lastAppliedBearingRef.current, bearing) <= 2",
    );
  });

  it("補給進度條以 setValue 直接更新並量化推送，不再重啟 JS 動畫（R21／R22）", () => {
    // R19 的門檻檢查（0.01）對 30 分鐘倒數太小（0.055%/秒），導致每 GPS 取樣都
    // 重啟 Animated.timing；R21 改為 setValue，不再有 JS 動畫成本。
    expect(mapSource).not.toContain("Animated.timing(calorieAnim");
    expect(mapSource).not.toContain("Animated.timing(waterAnim");
    // R22：setValue 仍會讓 Animated.View 重繪，因此改為量化後才推送，
    // 由 lib/supply-progress.ts 的純函式決定（可單獨單元測試）。
    expect(gpsHandlerSource).toContain(
      'import { resolveSupplyProgressUpdate } from "@/lib/supply-progress";',
    );
    expect(gpsHandlerSource).toContain(
      "const nextCalorieBar = resolveSupplyProgressUpdate(",
    );
    expect(gpsHandlerSource).toContain(
      "const nextWaterBar = resolveSupplyProgressUpdate(",
    );
    expect(gpsHandlerSource).toContain("refs.calorieAnim.setValue(nextCalorieBar);");
    expect(gpsHandlerSource).toContain("refs.waterAnim.setValue(nextWaterBar);");
    // setValue 與 last ref 必須同步更新（兩個方向都是）。
    expect(gpsHandlerSource).toContain("refs.lastCalorieAnimTargetRef.current = nextCalorieBar;");
    expect(gpsHandlerSource).toContain("refs.lastWaterAnimTargetRef.current = nextWaterBar;");
    // 插值節點不得在 render 內重建，否則每個取樣都重新掛一次監聽器。
    expect(mapSource).toContain("const calorieWidth = useMemo(");
    expect(mapSource).toContain("const waterWidth = useMemo(");
    // 間隔補給提醒由 10 秒 timer 唯一驅動，不得在 GPS 回呼內重複呼叫。
    expect(sourceMatchCount(mapSource, "triggerIntervalSupplyReminder()")).toBe(
      0,
    );
    expect(mapSource).toContain(
      "setInterval(triggerIntervalSupplyReminder, 10_000)",
    );
  });

  it("已通過路徑改為增量追加，導航中不再每次取樣重送整段（R20）", () => {
    // 導航時 nearestIdx 每筆取樣都會變；整段重送會讓 WebView 對數千個點
    // 重新投影並重建 SVG path，形成每 3 秒一次的主執行緒長停頓。
    expect(leafletSource).toContain("const passedSyncRef = useRef(0);");
    expect(leafletSource).toContain("const additions = coords.slice(sent, total);");
    expect(leafletSource).toContain('type: "appendPassedPolyline"');
    expect(leafletSource).toContain("passedLayer.addLatLng(coord);");
    expect(leafletSource).not.toContain(
      'JSON.stringify({ type: "setPassedPolyline", coords })',
    );
    // 增量基準必須在圖層被清空時失效，否則會漏畫已通過路徑。
    // 重設點：effect 未就緒、coords 清空、clearNavigationGraphics、WebView ready。
    expect(
      sourceMatchCount(leafletSource, "passedSyncRef.current = 0;"),
    ).toBeGreaterThanOrEqual(4);
    expect(leafletSource).toContain(
      "// 地圖端的 passedLayer 一律被清空，基準一律失效（R20）。",
    );
    expect(leafletSource).toContain("headingUpSyncRef.current = null;");
  });

  it("底圖圖磚改為移動結束才更新，避免騎乘中反覆重算網格（R20）", () => {
    // leaflet-rotate 會把 rotate 綁到 GridLayer 的 _onMoveEnd；預設
    // updateWhenIdle:false 會讓每次 move／rotate 都重算圖磚網格。
    expect(leafletSource).toContain("updateWhenIdle: true");
    expect(leafletSource).toContain("keepBuffer: 4");
  });

  it("setHeadingUpMode 只在定位模式真的改變時送出（R20）", () => {
    expect(leafletSource).toContain("headingUpSyncRef.current !== headingUp");
    expect(sourceMatchCount(leafletSource, 'type: "setHeadingUpMode"')).toBe(1);
  });

  it("每個 GPS 取樣不再全量轉換軌跡與已通過路徑（R23）", () => {
    // 舊版每個取樣都 `toLeafletSegments(整段)` + `passedPolyline` 全量 map，
    // 騎乘 20 公里後每次要配置數千個短命物件，形成持續性 GC 卡頓。
    expect(leafletSource).toContain("buildTrailAppendUpdate(");
    expect(leafletSource).toContain(
      "const trailPointsRef = useRef<LatLng[] | null>(null);",
    );
    expect(leafletSource).toContain("trailPointsRef.current = liveTrail ?? null;");
    // 已通過路徑改由「穩定路線 + 已通過點數」驅動，父層不再逐取樣重建整條陣列。
    expect(mapSource).toContain("passedRouteCoords={gpxPolyline}");
    expect(mapSource).toContain("passedRouteCount={passedRouteCount}");
    expect(mapSource).not.toContain("passedPolyline={passedPolyline}");
    expect(mapSource).not.toContain("passedPolyline = useMemo");
    expect(leafletSource).toContain("passedRouteCoords ?? passedPolyline ?? []");
    // 未就緒、清除軌跡、WebView（重新）載入三處都必須讓點鏡像失效。
    expect(sourceMatchCount(leafletSource, "trailPointsRef.current = null;")).toBe(3);
  });

  it("即時軌跡切片後追加成本固定，不再隨騎乘時間線性惡化（R23）", () => {
    // Leaflet 的 addLatLng 會重新投影整條折線並重建 SVG path；切片後每次追加
    // 只影響最後一片（≤200 點），這是「按下開始後越騎越卡」的直接原因。
    expect(leafletSource).toContain("var TRAIL_CHUNK_SIZE = 200;");
    expect(leafletSource).toContain("if (!layer || count >= TRAIL_CHUNK_SIZE)");
    expect(leafletSource).toContain("layer = makeTrailLayer([]);");
    expect(leafletSource).toContain("chunks.push(layer);");
    expect(leafletSource).toContain("start += TRAIL_CHUNK_SIZE");
  });

  it("WebView 來源物件維持穩定身分，不隨每次 render 重建（R23）", () => {
    expect(leafletSource).toContain(
      "const LEAFLET_SOURCE = { html: LEAFLET_HTML };",
    );
    expect(leafletSource).toContain("source={LEAFLET_SOURCE}");
    expect(leafletSource).not.toContain("source={{ html: LEAFLET_HTML }}");
  });

  it("顯示用的即時定位與軌跡以 transition 提交，不阻塞當下操作（R23）", () => {
    expect(gpsHandlerSource).toContain("startTransition(() => {");
    expect(gpsHandlerSource).toContain(
      "startTransition(() => setCurrentGrade(nextGrade));",
    );
    // 定位＋偏離路線、軌跡、坡度三處都要走低優先更新（hook 3 處）。
    expect(sourceMatchCount(gpsHandlerSource, "startTransition(")).toBe(3);
  });

  it("按下開始的繁重初始化延遲到 UI 回饋之後，且不再重複觸發整頁重繪（R29）", () => {
    // 步驟一：按下按鈕的第一瞬間只允許最輕量的 State 更新；資料庫寫入準備、TaskManager
    // 背景任務註冊、WakeLock／背景定位啟動、位置與天氣預取一律延後到互動結束後。
    const startRideIndex = mapSource.indexOf(
      "const startRideInternal = useCallback(async () => {",
    );
    const handleStartIndex = mapSource.indexOf("const handleStart = useCallback(");
    const startRideBody = mapSource.slice(startRideIndex, handleStartIndex);
    const deferredStartIndex = startRideBody.indexOf(
      "pendingRideStartInitializationRef.current = async () => {",
    );
    expect(startRideIndex).toBeGreaterThan(-1);
    expect(deferredStartIndex).toBeGreaterThan(-1);
    expect(handleStartIndex).toBeGreaterThan(startRideIndex);

    const immediateSource = startRideBody.slice(0, deferredStartIndex);
    const deferredSource = startRideBody.slice(deferredStartIndex);

    // 立即段：只切換 UI 狀態，不得有任何繁重等待。
    expect(immediateSource).toContain('console.time("StartRide_Immediate");');
    expect(immediateSource).toContain('console.timeEnd("StartRide_Immediate");');
    expect(immediateSource).toContain("setMapRideActive(true);");
    expect(immediateSource).toContain(
      'selectLocationCameraMode("heading-up", { deferRecenter: true });',
    );
    expect(immediateSource).toContain("scheduleRideStartCameraRecenter();");
    expect(immediateSource).not.toContain("await initBackgroundState(");
    expect(immediateSource).not.toContain(
      "await startBackgroundLocationTrackingWithDiagnostics(",
    );

    // 延遲段：繁重初始化全部集中在這裡。
    expect(deferredSource).toContain("await initialKnownLocationPromise");
    expect(deferredSource).toContain("await resolveInitialWeather(");
    expect(deferredSource).toContain("await initBackgroundState(");
    expect(deferredSource).toContain(
      "await startBackgroundLocationTrackingWithDiagnostics(",
    );
    expect(mapSource).toContain(
      "const pendingInitialization = pendingRideStartInitializationRef.current;",
    );
    expect(mapSource).toContain(
      "const task = InteractionManager.runAfterInteractions(() => {",
    );
    // 同步階段已完成切換，延遲段不得再重複呼叫而觸發第二次全頁重繪。
    expect(deferredSource).not.toContain("setMapRideActive(true);");
    expect(deferredSource).not.toContain("selectLocationCameraMode(");
  });

  it("開始騎乘逐節點效能探針可從 logcat／Metro 觀察（R29）", () => {
    // 步驟三：隔離排查法——每個關鍵節點都要有 console.time／timeEnd 配對，
    // 才能找出真正超過 100ms 的步驟；探針只在按下開始時輸出一次。
    for (const label of [
      "StartRide_Permission",
      "StartRide_Immediate",
      "StartRide_Deferred_Total",
      "StartRide_Deferred_Sync",
      "StartRide_Deferred_Location",
      "StartRide_Deferred_Weather",
      "StartRide_Deferred_BackgroundState",
      "StartRide_Deferred_BackgroundTracking",
    ]) {
      expect(sourceMatchCount(mapSource, `console.time("${label}")`)).toBe(1);
      expect(sourceMatchCount(mapSource, `console.timeEnd("${label}")`)).toBe(1);
    }
  });

  it("開始騎乘的鏡頭對準延遲 500ms，避開首次定位回傳的鏡頭命令（R29）", () => {
    // 步驟二：立即段只切換定位模式，鏡頭延遲 500ms 才對準；
    // 若同一幀下達兩個鏡頭動畫，會互相 cancel 造成抖動與主執行緒尖峰。
    expect(mapSource).toContain("const RIDE_START_CAMERA_DELAY_MS = 500;");
    expect(mapSource).toContain(
      "const scheduleRideStartCameraRecenter = useCallback(() => {",
    );
    expect(mapSource).toContain("}, RIDE_START_CAMERA_DELAY_MS);");
    expect(mapSource).toContain('recenterForLocationMode("heading-up");');
    // 立即段不得再直接移動鏡頭。
    expect(mapSource).not.toContain('selectLocationCameraMode("heading-up");');
    // 結束騎乘（finalizeStopRide）與卸載（Cleanup effect）都要清除延遲鏡頭計時器，
    // 呼叫端再加計時器本身的防重複清除，共 3 處。
    expect(
      sourceMatchCount(mapSource, "clearTimeout(rideStartCameraTimerRef.current)"),
    ).toBe(3);
  });

  it("開始騎乘只提交一組根畫面狀態，不使用 transition pending 觸發額外 render（R31）", () => {
    expect(mapSource).not.toContain("useTransition");
    expect(mapSource).not.toContain("startRideTransition");
    expect(mapSource).toContain(
      "const rideStartCommitRequestedAtRef = useRef<number | null>(null);",
    );
    expect(mapSource).toContain('"StartRide_ReactCommit"');
    const startRideIndex = mapSource.indexOf(
      "const startRideInternal = useCallback(async () => {",
    );
    const handleStartIndex = mapSource.indexOf("const handleStart = useCallback(");
    const startRideBody = mapSource.slice(startRideIndex, handleStartIndex);
    expect(startRideBody).toContain(
      "pendingRideStartInitializationRef.current = async () => {",
    );
    expect(startRideBody).toContain(
      "const initialKnownLocationPromise = Location.getLastKnownPositionAsync({",
    );
    expect(startRideBody).not.toContain("startRideTransition(");
    expect(startRideBody).toContain('dispatch({ type: "START", hydrationThresholdMl });');
    expect(mapSource).toContain("return () => task.cancel();");
  });

  it("開始後重設空軌跡與提醒狀態時保留既有引用，避免沒有資料變化仍重繪（R30）", () => {
    const startRideIndex = mapSource.indexOf(
      "const startRideInternal = useCallback(async () => {",
    );
    const handleStartIndex = mapSource.indexOf("const handleStart = useCallback(");
    const startRideBody = mapSource.slice(startRideIndex, handleStartIndex);
    const deferredStartIndex = startRideBody.indexOf(
      "pendingRideStartInitializationRef.current = async () => {",
    );
    const deferredSource = startRideBody.slice(deferredStartIndex);
    expect(startRideIndex).toBeGreaterThan(-1);
    expect(deferredSource).toContain(
      "setLiveTrail((previous) => (previous.length === 0 ? previous : []));",
    );
    expect(deferredSource).toContain(
      "setCurrentGrade((previous) => (previous === 0 ? previous : 0));",
    );
    expect(deferredSource).toContain(
      "Object.keys(previous).length === 0 ? previous : {},",
    );
    expect(deferredSource).not.toContain("setLiveTrail([]);");
    expect(deferredSource).not.toContain("setCurrentGrade(0);");
    expect(deferredSource).not.toContain("setCustomSupplyAlerts({});");
    expect(deferredSource).not.toContain("setIntervalSupplyAlerts({});");
  });
});
