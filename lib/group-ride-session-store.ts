/**
 * 團騎工作階段持久化（本輪新增）
 *
 * 記住「目前加入的房間」與自己的身分，讓地圖頁能在騎乘中自動
 * publish 位置並顯示隊友 markers；離開房間時清除。
 *
 * 依 `.clinerules` §3.2：AsyncStorage、async/await、讀取失敗只回報。
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { reportRecoverableIssue } from "./release-safe-log";
import { normalizeGroupRideRole, type GroupRideRole } from "./group-ride";

export const GROUP_RIDE_SESSION_KEY = "@bike_group_ride_session";

export interface GroupRideSession {
  /** relay WS 位址（wss://…/ws 或 ws://…/ws）。 */
  relayUrl: string;
  roomCode: string;
  selfId: string;
  name: string;
  role: GroupRideRole;
  joinedAtMs: number;
}

function normalizeSession(value: unknown): GroupRideSession | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.relayUrl !== "string" || !raw.relayUrl) return null;
  if (typeof raw.roomCode !== "string" || raw.roomCode.length !== 6) return null;
  if (typeof raw.selfId !== "string" || !raw.selfId) return null;
  return {
    relayUrl: raw.relayUrl,
    roomCode: raw.roomCode.toUpperCase(),
    selfId: raw.selfId,
    name: typeof raw.name === "string" ? raw.name : raw.selfId,
    role: normalizeGroupRideRole(raw.role),
    joinedAtMs: typeof raw.joinedAtMs === "number" ? raw.joinedAtMs : 0,
  };
}

/** 讀取目前工作階段；不存在或損毀回 null。 */
export async function loadGroupRideSession(): Promise<GroupRideSession | null> {
  try {
    const raw = await AsyncStorage.getItem(GROUP_RIDE_SESSION_KEY);
    if (!raw) return null;
    return normalizeSession(JSON.parse(raw) as unknown);
  } catch (error) {
    reportRecoverableIssue("[GroupRide] 讀取工作階段失敗", error);
    return null;
  }
}

/** 儲存目前工作階段。 */
export async function saveGroupRideSession(session: GroupRideSession): Promise<void> {
  try {
    await AsyncStorage.setItem(GROUP_RIDE_SESSION_KEY, JSON.stringify(session));
  } catch (error) {
    reportRecoverableIssue("[GroupRide] 儲存工作階段失敗", error);
  }
}

/** 清除工作階段（離開房間）。 */
export async function clearGroupRideSession(): Promise<void> {
  try {
    await AsyncStorage.removeItem(GROUP_RIDE_SESSION_KEY);
  } catch (error) {
    reportRecoverableIssue("[GroupRide] 清除工作階段失敗", error);
  }
}

/** 產生穩定的自我 id（裝置內隨機一次、之後重用）。 */
export const GROUP_RIDE_SELF_ID_KEY = "@bike_group_ride_self_id";

export async function loadOrCreateSelfId(): Promise<string> {
  try {
    const existing = await AsyncStorage.getItem(GROUP_RIDE_SELF_ID_KEY);
    if (existing) return existing;
    const id = `u-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    await AsyncStorage.setItem(GROUP_RIDE_SELF_ID_KEY, id);
    return id;
  } catch (error) {
    reportRecoverableIssue("[GroupRide] 讀取自我 id 失敗", error);
    return `u-${Date.now().toString(36)}-tmp`;
  }
}
