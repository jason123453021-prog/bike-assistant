/**
 * 團騎頁（本輪新增）
 *
 * 房間制即時協同：建立／加入 6 碼房間 → 隊友即時位置（地圖頁 markers）、
 * 文字聊天、SOS 求助、加入／離開通知、唯讀追蹤連結分享。
 *
 * **需要 relay 伺服器**（`server/`；部署說明見 `server/README.md`）。
 * 未設定 relay 位址時顯示「未連線」，**不得以假資料模擬隊友**。
 *
 * 依 `.clinerules` §4.2：連線邏輯集中在 `lib/use-group-ride-session.ts`。
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useColors } from "@/hooks/use-colors";
import { useSettings } from "@/lib/settings-context";
import {
  isGroupRideMemberStale,
  normalizeRoomCode,
  GROUP_RIDE_ROLES,
  type GroupRideRole,
} from "@/lib/group-ride";
import { loadOrCreateSelfId } from "@/lib/group-ride-session-store";
import { useGroupRideSession } from "@/lib/use-group-ride-session";

/** 與 relay-core 相同的房間代碼字母（去除易混淆字元）。 */
const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function createLocalRoomCode(): string {
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return code;
}

/** 由 WS 位址推導唯讀追蹤頁的 http(s) 位址。 */
function deriveTrackUrl(relayUrl: string, roomCode: string): string | null {
  const match = /^(wss?):\/\/(.+)$/i.exec(relayUrl.trim());
  if (!match) return null;
  const scheme = match[1].toLowerCase() === "wss" ? "https" : "http";
  const host = match[2].replace(/\/ws\/?$/i, "");
  return `${scheme}://${host}/track/${roomCode}`;
}

const ROLE_LABEL_KEYS: Record<GroupRideRole, string> = {
  leader: "groupRide.roleLeader",
  mid: "groupRide.roleMid",
  sweep: "groupRide.roleSweep",
  support: "groupRide.roleSupport",
};

export default function GroupRideScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { settings, updateSettings } = useSettings();
  const {
    status,
    session,
    members,
    messages,
    lastEvent,
    connect,
    disconnect,
    sendMessage,
  } = useGroupRideSession();

  const [selfId, setSelfId] = useState("");
  const [relayUrl, setRelayUrl] = useState(settings.groupRideRelayUrl);
  const [displayName, setDisplayName] = useState(settings.groupRideDisplayName);
  const [roomInput, setRoomInput] = useState("");
  const [role, setRole] = useState<GroupRideRole>("mid");
  const [chatInput, setChatInput] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void loadOrCreateSelfId().then((id) => setSelfId(id));
  }, []);

  // 加入／離開事件 → 彈窗通知（SOS 另有警示）。
  useEffect(() => {
    if (!lastEvent) return;
    if (lastEvent.kind === "join") {
      Alert.alert(
        t("groupRide.title"),
        t("groupRide.joinedEvent", { name: lastEvent.memberName || lastEvent.memberId }),
      );
    } else if (lastEvent.kind === "leave") {
      Alert.alert(t("groupRide.title"), t("groupRide.leftEvent", { name: lastEvent.memberId }));
    } else if (lastEvent.kind === "sos") {
      Alert.alert(
        t("groupRide.sosTitle"),
        t("groupRide.sosBody", {
          name: lastEvent.memberName || lastEvent.memberId,
          text: lastEvent.text || "",
        }),
        [{ text: t("groupRide.ok") }],
      );
    }
  }, [lastEvent, t]);

  const connected = status === "connected" && session !== null;

  const handleConnect = useCallback(
    async (code: string) => {
      const normalized = normalizeRoomCode(code);
      if (!normalized) {
        Alert.alert(t("groupRide.title"), t("groupRide.badRoomCode"));
        return;
      }
      if (!/^wss?:\/\//i.test(relayUrl.trim())) {
        Alert.alert(t("groupRide.title"), t("groupRide.badRelayUrl"));
        return;
      }
      setBusy(true);
      const ok = await connect({
        relayUrl: relayUrl.trim(),
        roomCode: normalized,
        selfId: selfId || "anonymous",
        name: displayName.trim() || selfId || "anonymous",
        role,
        joinedAtMs: Date.now(),
      });
      setBusy(false);
      if (ok) {
        void updateSettings({
          groupRideRelayUrl: relayUrl.trim(),
          groupRideDisplayName: displayName.trim(),
        });
      } else {
        Alert.alert(t("groupRide.title"), t("groupRide.connectFailed"));
      }
    },
    [connect, displayName, relayUrl, role, selfId, t, updateSettings],
  );

  const handleLeave = useCallback(async () => {
    await disconnect();
  }, [disconnect]);

  const handleSend = useCallback(async () => {
    const text = chatInput.trim();
    if (!text || !session) return;
    setChatInput("");
    await sendMessage(text, "text");
  }, [chatInput, sendMessage, session]);

  const handleSos = useCallback(() => {
    if (!session) return;
    Alert.alert(t("groupRide.sosConfirmTitle"), t("groupRide.sosConfirmBody"), [
      { text: t("groupRide.cancel"), style: "cancel" },
      {
        text: t("groupRide.sosSend"),
        style: "destructive",
        onPress: () => {
          void sendMessage(t("groupRide.sosDefaultText"), "sos");
        },
      },
    ]);
  }, [sendMessage, session, t]);

  const trackUrl = useMemo(
    () => (session ? deriveTrackUrl(session.relayUrl, session.roomCode) : null),
    [session],
  );

  const handleShareTrackLink = useCallback(() => {
    if (!trackUrl) {
      Alert.alert(t("groupRide.title"), t("groupRide.badRelayUrl"));
      return;
    }
    void Share.share({ message: t("groupRide.shareText", { url: trackUrl }) });
  }, [t, trackUrl]);

  // ─── JSX ─────────────────────────────────────────────────────────────────
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Text style={[styles.backText, { color: colors.accent }]}>{t("groupRide.back")}</Text>
        </Pressable>
        <Text style={[styles.title, { color: colors.foreground }]}>{t("groupRide.title")}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={styles.listContent}>
        {!connected ? (
          <>
            <Text style={[styles.sectionLabel, { color: colors.muted }]}>
              {t("groupRide.relayUrlLabel")}
            </Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.surface, color: colors.foreground }]}
              value={relayUrl}
              onChangeText={setRelayUrl}
              placeholder="wss://your-relay.example.com/ws"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={[styles.hint, { color: colors.muted }]}>{t("groupRide.relayHint")}</Text>
            <Text style={[styles.sectionLabel, { color: colors.muted }]}>
              {t("groupRide.nameLabel")}
            </Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.surface, color: colors.foreground }]}
              value={displayName}
              onChangeText={setDisplayName}
              placeholder={t("groupRide.namePlaceholder")}
              placeholderTextColor={colors.muted}
              maxLength={32}
            />
            <Text style={[styles.sectionLabel, { color: colors.muted }]}>
              {t("groupRide.roleLabel")}
            </Text>
            <View style={styles.modeGrid}>
              {GROUP_RIDE_ROLES.map((roleOption) => (
                <Pressable
                  key={roleOption}
                  style={[
                    styles.modeChip,
                    {
                      backgroundColor: role === roleOption ? colors.accent : colors.surface,
                    },
                  ]}
                  onPress={() => setRole(roleOption)}
                >
                  <Text
                    style={[
                      styles.modeChipText,
                      { color: role === roleOption ? "#fff" : colors.foreground },
                    ]}
                  >
                    {t(ROLE_LABEL_KEYS[roleOption])}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.roomRow}>
              <TextInput
                style={[
                  styles.input,
                  styles.roomInput,
                  { backgroundColor: colors.surface, color: colors.foreground },
                ]}
                value={roomInput}
                onChangeText={(text) => setRoomInput(text.toUpperCase())}
                placeholder={t("groupRide.roomPlaceholder")}
                placeholderTextColor={colors.muted}
                autoCapitalize="characters"
                maxLength={6}
              />
              <Pressable
                style={[styles.joinButton, { backgroundColor: colors.accent }]}
                onPress={() => void handleConnect(roomInput)}
                disabled={busy}
              >
                <Text style={styles.joinButtonText}>{t("groupRide.join")}</Text>
              </Pressable>
            </View>
            <Pressable
              style={[styles.joinButton, styles.createButton, { backgroundColor: colors.surface }]}
              onPress={() => {
                const code = createLocalRoomCode();
                setRoomInput(code);
                void handleConnect(code);
              }}
              disabled={busy}
            >
              <Text style={[styles.joinButtonText, { color: colors.accent }]}>
                {t("groupRide.createRoom")}
              </Text>
            </Pressable>
            <Text style={[styles.hint, { color: colors.muted }]}>{t("groupRide.offlineHint")}</Text>
          </>
        ) : (
          <>
            <View style={[styles.sessionCard, { backgroundColor: colors.surface }]}>
              <Text style={[styles.sessionTitle, { color: colors.foreground }]}>
                {t("groupRide.roomLabel", { code: session?.roomCode ?? "" })}
              </Text>
              <Text style={[styles.sessionMeta, { color: colors.muted }]}>
                {t("groupRide.memberCount", { count: members.length })}
              </Text>
              <View style={styles.sessionActions}>
                <Pressable onPress={handleShareTrackLink} hitSlop={8}>
                  <Text style={[styles.actionText, { color: colors.accent }]}>
                    {t("groupRide.shareLink")}
                  </Text>
                </Pressable>
                <Pressable onPress={() => void handleLeave()} hitSlop={8}>
                  <Text style={[styles.actionText, { color: "#FF3B30" }]}>
                    {t("groupRide.leave")}
                  </Text>
                </Pressable>
              </View>
            </View>

            <Text style={[styles.sectionLabel, { color: colors.muted }]}>
              {t("groupRide.membersLabel")}
            </Text>
            {members.map((member) => {
              const stale = isGroupRideMemberStale(member, Date.now());
              return (
                <View key={member.id} style={[styles.memberRow, { backgroundColor: colors.surface }]}>
                  <View style={[styles.memberDot, { backgroundColor: stale ? "#8E8E93" : "#30B0C7" }]} />
                  <Text style={[styles.memberName, { color: colors.foreground }]} numberOfLines={1}>
                    {member.name}
                  </Text>
                  <Text style={[styles.memberRole, { color: colors.muted }]}>
                    {t(ROLE_LABEL_KEYS[member.role])}
                  </Text>
                </View>
              );
            })}

            <Pressable style={[styles.sosButton, { backgroundColor: "#FF3B30" }]} onPress={handleSos}>
              <Text style={styles.sosText}>{t("groupRide.sosButton")}</Text>
            </Pressable>

            <Text style={[styles.sectionLabel, { color: colors.muted }]}>
              {t("groupRide.chatLabel")}
            </Text>
            {messages.length === 0 ? (
              <Text style={[styles.hint, { color: colors.muted }]}>{t("groupRide.chatEmpty")}</Text>
            ) : (
              messages.slice(-20).map((message) => (
                <View key={message.id} style={[styles.chatRow, { backgroundColor: colors.surface }]}>
                  <Text style={[styles.chatSender, { color: colors.accent }]} numberOfLines={1}>
                    {message.senderName}
                  </Text>
                  <Text style={[styles.chatText, { color: colors.foreground }]}>{message.text}</Text>
                </View>
              ))
            )}
            <View style={styles.roomRow}>
              <TextInput
                style={[
                  styles.input,
                  styles.roomInput,
                  { backgroundColor: colors.surface, color: colors.foreground },
                ]}
                value={chatInput}
                onChangeText={setChatInput}
                placeholder={t("groupRide.chatPlaceholder")}
                placeholderTextColor={colors.muted}
                maxLength={200}
                onSubmitEditing={() => void handleSend()}
              />
              <Pressable
                style={[styles.joinButton, { backgroundColor: colors.accent }]}
                onPress={() => void handleSend()}
              >
                <Text style={styles.joinButtonText}>{t("groupRide.send")}</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  backText: { fontSize: 15, fontWeight: "700" },
  title: { fontSize: 17, fontWeight: "800" },
  listContent: { paddingHorizontal: 16, paddingBottom: 40, gap: 8 },
  sectionLabel: { fontSize: 12, fontWeight: "700", marginTop: 8 },
  input: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
  },
  hint: { fontSize: 12, lineHeight: 17 },
  modeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  modeChip: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 },
  modeChipText: { fontSize: 12, fontWeight: "700" },
  roomRow: { flexDirection: "row", gap: 8, marginTop: 8, alignItems: "center" },
  roomInput: { flex: 1 },
  joinButton: {
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  createButton: { marginTop: 8, alignItems: "center" },
  joinButtonText: { color: "#fff", fontSize: 14, fontWeight: "800" },
  sessionCard: { borderRadius: 12, padding: 12, gap: 4 },
  sessionTitle: { fontSize: 16, fontWeight: "800" },
  sessionMeta: { fontSize: 12 },
  sessionActions: { flexDirection: "row", gap: 16, marginTop: 4 },
  actionText: { fontSize: 13, fontWeight: "700" },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  memberDot: { width: 10, height: 10, borderRadius: 5 },
  memberName: { fontSize: 14, fontWeight: "700", flex: 1 },
  memberRole: { fontSize: 12 },
  sosButton: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 8,
  },
  sosText: { color: "#fff", fontSize: 16, fontWeight: "900" },
  chatRow: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, gap: 2 },
  chatSender: { fontSize: 11, fontWeight: "800" },
  chatText: { fontSize: 14, lineHeight: 19 },
});

