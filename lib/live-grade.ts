/**
 * 即時坡度估計（距離窗 ＋ 海拔平滑）。
 *
 * 為何需要本模組：手機 GPS 的**垂直誤差（±3–10 m，無氣壓計時更大）遠大於水平
 * 誤差**。以「相鄰兩點的高度差 ÷ 水平距離」推導坡度時，基線越短、雜訊占比越高
 * ——6 m 基線上 2 m 的高度誤差就是 33% 的坡度誤差。舊實作（`map.tsx` 的
 * 「6 m 最小間距 ＋ ±20% 離群硬拒 ＋ 5 點等權重平均」）因此有三個結構性缺陷：
 *   1. 基線太短：雜訊直接變成坡度，儀表板數字跳動、與實際路感差異大。
 *   2. ±20% 硬拒：真實陡坡（台灣山路常見 15–25%）在短基線上的原始值很容易
 *      超過 20% 而被整筆丟棄（參考點卻仍前移）→ 陡坡段坡度被低估甚至顯示 0。
 *   3. 等權重平均：未依各樣本覆蓋的距離加權，取樣間距不均時平均值有偏。
 *
 * 本模組改採與結算端（`ride-record-normalizer` 的 `deriveEstimatedPowerHistory`）
 * 一致的距離窗語意，並讓前景與背景任務共用同一條坡度資料鏈：
 *   1. 以累計水平距離維持一個 50 m 的滾動視窗（至少保留 2 個樣本；稀疏取樣
 *      只有一筆時以「該筆的淨高度差 ÷ 該筆距離」計算，物理語意正確）。
 *   2. 坡度 = 視窗內的最小平方斜率（對距離做迴歸）：同時抵掉 GPS 高度雜訊，
 *      也不會像「首尾高度差」那樣在騎乘剛開始時系統性低估一半。
 *   3. 視窗距離不足 30 m 時不輸出（回 `null`，呼叫端保留上一個值）。
 *   4. 夾制 ±30%：容納短距真實陡坡，同時擋 GPS 跳點（結算端的持續坡度夾 25%）。
 *   5. 超過 20 秒沒有新樣本（停等／訊號中斷）即重設視窗，避免飄移污染。
 *   6. 迴歸前以中位數絕對偏差（MAD）剔除海拔跳點：單一 ±10 m 的 GPS 垂直跳點
 *      在 50 m 窗內就足以把 8% 的真實坡度拉成 20% 以上（窗內真實高度差只有 4 m），
 *      這是「儀表板坡度偶爾暴衝」的主因；MAD 對極端值穩健，且不會像固定門檻那樣
 *      在杂訊大的環境把整窗資料剔光。
 *
 * 純函式、零 I/O、可單獨單元測試。
 */

/** 坡度視窗內的單一樣本（累計距離 ＋ 平滑後海拔）。 */
export interface LiveGradeWindowSample {
  /** 累計水平距離（m）。 */
  distanceM: number;
  /** 平滑後海拔（m）。 */
  altitudeM: number;
}

export interface LiveGradeState {
  /** 視窗內的樣本（依累計距離遞增）；海拔為原始 GPS 高度。 */
  samples: LiveGradeWindowSample[];
  /** 累計水平距離（m）；單調遞增，只用差值所以重設時保留也無妨。 */
  cumulativeDistanceM: number;
  /** 上一個被接受樣本的時間（ms）；用於閒置重設。 */
  lastTimestampMs: number | null;
}

/** 送入坡度估計器的樣本。 */
export interface LiveGradeSampleInput {
  /** 本樣本與上一筆之間的水平距離（m）；≤0 視為沒有位移。 */
  distanceM: number;
  /** 本樣本的海拔（m）；null／非有限值視為缺值（不更新視窗）。 */
  altitudeM: number | null | undefined;
  /** 取樣時間（ms）；用於閒置重設。 */
  timestampMs?: number | null;
}

export interface LiveGradeReading {
  /** 坡度（%），已夾制 ±`LIVE_GRADE_MAX_PCT`。 */
  gradePct: number;
  /** 本次輸出所用的視窗距離（m）。 */
  windowDistanceM: number;
  /** 本次輸出所用的視窗海拔差（m）。 */
  elevationDeltaM: number;
}

/** 坡度滾動視窗（m）；越大越抗雜訊、反應越慢。 */
export const LIVE_GRADE_WINDOW_M = 50;
/** 視窗距離少於此值不輸出坡度（m）——短基線的雜訊占比過高。 */
export const LIVE_GRADE_MIN_DISTANCE_M = 30;
/** 超過此時間沒有新樣本即重設視窗（ms）——停等／訊號中斷後的飄移保護。 */
export const LIVE_GRADE_STALE_MS = 20_000;
/**
 * 即時坡度夾制（%）。
 * 結算端的持續坡度夾 25%（`MAX_SUSTAINED_GRADE_PCT`）；即時端尚未經 DEM 修正，
 * 且需容許短距真實陡坡，故放寬到 30%——仍足以擋掉 GPS 跳點。
 */
export const LIVE_GRADE_MAX_PCT = 30;

/**
 * 海拔離群剔除（MAD）的最小樣本數。
 * 少於此值不做剔除——3–4 個樣本時「中位數」與「離群」無法可靠區分，
 * 且視窗剛起步時的斜坡會被誤判。
 */
export const LIVE_GRADE_OUTLIER_MIN_SAMPLES = 5;
/**
 * MAD 倍數（k）。有效帶 = 中位數 ± k × MAD。
 * k=3 是穩健統計的常用值：對常態分佈約保留 99% 的樣本，對單一跳點則完全擋掉。
 */
export const LIVE_GRADE_OUTLIER_MAD_FACTOR = 3;
/**
 * 離群剔除的絕對下限（m）。
 * 平坦路段 MAD≈0，若沒有絕對下限，任何微小抖動都會被當離群剔光（反而更不穩）；
 * 2 m 對應 50 m 窗的 4%，只剔除真正意義上的垂直跳點。
 */
export const LIVE_GRADE_OUTLIER_MIN_M = 2;

export function createLiveGradeState(): LiveGradeState {
  return {
    samples: [],
    cumulativeDistanceM: 0,
    lastTimestampMs: null,
  };
}

/** 重設坡度視窗（分段起點、靜止、結算時使用）；累計距離保留以維持單調性。 */
export function resetLiveGradeWindow(state: LiveGradeState): void {
  state.samples = [];
  state.lastTimestampMs = null;
}

/** 取得陣列的中位數（不改動傳入陣列）。 */
function medianOf(values: readonly number[]): number {
  if (values.length === 0) return Number.NaN;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = sorted.length >> 1;
  return sorted.length % 2 === 1
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * 以中位數絕對偏差（MAD）剔除 GPS 海拔跳點。
 *
 * 只影響斜率估計所用的樣本集合；樣本不足、或剔除後剩不到 2 筆時退回原集合
 * （寧可回到普通最小平方，也不要在資料稀薄時沒有輸出）。
 */
function rejectAltitudeOutliers(
  samples: readonly LiveGradeWindowSample[],
): readonly LiveGradeWindowSample[] {
  if (samples.length < LIVE_GRADE_OUTLIER_MIN_SAMPLES) return samples;
  const altitudes = samples.map((sample) => sample.altitudeM);
  const median = medianOf(altitudes);
  if (!Number.isFinite(median)) return samples;
  const mad = medianOf(altitudes.map((value) => Math.abs(value - median)));
  if (!Number.isFinite(mad)) return samples;
  const limit = Math.max(
    LIVE_GRADE_OUTLIER_MIN_M,
    LIVE_GRADE_OUTLIER_MAD_FACTOR * mad,
  );
  const kept = samples.filter(
    (sample) => Math.abs(sample.altitudeM - median) <= limit,
  );
  return kept.length >= 2 ? kept : samples;
}

/**
 * 以最小平方斜率推導視窗內的坡度。
 *
 * 相較於「首尾高度差 ÷ 距離」，迴歸同時抵掉 GPS 高度雜訊，也不會因為
 * 「起點尚未積滿平滑窗」而產生系統性低估（舊實作在騎乘剛開始時坡度只有一半）。
 */
function leastSquaresGrade(
  samples: readonly LiveGradeWindowSample[],
): { gradePct: number; elevationDeltaM: number } | null {
  const usable = rejectAltitudeOutliers(samples);
  const count = usable.length;
  if (count < 2) return null;
  let sumX = 0;
  let sumY = 0;
  for (const sample of usable) {
    sumX += sample.distanceM;
    sumY += sample.altitudeM;
  }
  const meanX = sumX / count;
  const meanY = sumY / count;
  let sumDxDy = 0;
  let sumDx2 = 0;
  for (const sample of usable) {
    const dx = sample.distanceM - meanX;
    sumDxDy += dx * (sample.altitudeM - meanY);
    sumDx2 += dx * dx;
  }
  if (!(sumDx2 > 0)) return null;
  const last = usable[count - 1];
  return {
    gradePct: (sumDxDy / sumDx2) * 100,
    elevationDeltaM: last.altitudeM - usable[0].altitudeM,
  };
}

/**
 * 推入一個取樣點，回傳本次可輸出的坡度；視窗距離不足或資料不足時回 `null`
 * （呼叫端應保留上一個坡度值，不要歸零）。
 */
export function pushLiveGradeSample(
  state: LiveGradeState,
  sample: LiveGradeSampleInput,
): LiveGradeReading | null {
  const timestampMs =
    typeof sample.timestampMs === "number" &&
    Number.isFinite(sample.timestampMs)
      ? sample.timestampMs
      : null;

  // 閒置重設：停等（紅綠燈／休息）或訊號中斷後，舊視窗的高度基準已不可信。
  if (
    timestampMs !== null &&
    state.lastTimestampMs !== null &&
    timestampMs - state.lastTimestampMs > LIVE_GRADE_STALE_MS
  ) {
    resetLiveGradeWindow(state);
  }

  const distanceM =
    Number.isFinite(sample.distanceM) && sample.distanceM > 0
      ? Number(sample.distanceM)
      : 0;
  // 幾乎沒有位移的樣本（GPS 漂移）不進入視窗，但仍更新時間基準。
  if (distanceM <= 0) {
    if (timestampMs !== null) state.lastTimestampMs = timestampMs;
    return null;
  }
  if (timestampMs !== null) state.lastTimestampMs = timestampMs;
  state.cumulativeDistanceM += distanceM;

  const altitudeM =
    typeof sample.altitudeM === "number" && Number.isFinite(sample.altitudeM)
      ? Number(sample.altitudeM)
      : null;
  // 缺海拔：距離仍計入（水平進展真實發生），但不更新高度基準。
  if (altitudeM === null) return null;

  state.samples.push({
    distanceM: state.cumulativeDistanceM,
    altitudeM: altitudeM,
  });
  // 移除視窗外的舊樣本，但至少保留 2 個：單筆距離就超過視窗（稀疏取樣）時，
  // 以「該筆的淨高度差 ÷ 該筆距離」計算，物理語意正確且不會沒有輸出。
  while (
    state.samples.length > 2 &&
    state.cumulativeDistanceM - state.samples[1].distanceM > LIVE_GRADE_WINDOW_M
  ) {
    state.samples.shift();
  }

  if (state.samples.length < 2) return null;
  const windowDistanceM =
    state.cumulativeDistanceM - state.samples[0].distanceM;
  if (windowDistanceM < LIVE_GRADE_MIN_DISTANCE_M) return null;

  const estimated = leastSquaresGrade(state.samples);
  if (!estimated) return null;
  return {
    gradePct: Math.max(
      -LIVE_GRADE_MAX_PCT,
      Math.min(LIVE_GRADE_MAX_PCT, estimated.gradePct),
    ),
    windowDistanceM,
    elevationDeltaM: estimated.elevationDeltaM,
  };
}