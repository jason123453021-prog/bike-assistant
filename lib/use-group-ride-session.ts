import { useCallback, useEffect, useRef, useState } from "react";
import {
  GroupRideMember,
  GroupRideMessage,
  GroupRideRole,
  GroupRideTransport,
} from "@/lib/group-ride";
import { GroupRideConnectionStatus, GroupRideWebSocketTransport } from "@/lib/group-ride-transport-ws";
import { saveGroupRideSession, clearGroupRideSession, loadGroupRideSession } from "@/lib/group-ride-session-store";
import { reportRecoverableIssue } from "@/lib/release-safe-log";

interface SessionData {
  selfId: string;
  name: string;
  role: GroupRideRole;
  roomCode: string;
  relayUrl: string;
}

interface UseGroupRideSessionReturn {
  status: GroupRideConnectionStatus;
  session: SessionData | null;
  members: GroupRideMember[];
  messages: GroupRideMessage[];
  lastEvent: { kind: string; memberName?: string; memberId?: string; text?: string; timestamp: number } | null;
  connect: (params: { relayUrl: string; roomCode: string; selfId: string; name: string; role: GroupRideRole; joinedAtMs: number }) => Promise<boolean>;
  disconnect: () => void;
  sendMessage: (text: string, kind?: "text" | "sos") => void;
  publishSelf: (data: { latitude: number; longitude: number; speedKmh: number; distanceM: number }) => void;
}

export function useGroupRideSession(): UseGroupRideSessionReturn {
  const [status, setStatus] = useState<GroupRideConnectionStatus>("idle");
  const [session, setSession] = useState<SessionData | null>(null);
  const [members, setMembers] = useState<GroupRideMember[]>([]);
  const [messages, setMessages] = useState<GroupRideMessage[]>([]);
  const [lastEvent, setLastEvent] = useState<{ kind: string; memberName?: string; memberId?: string; text?: string; timestamp: number } | null>(null);

  const transportRef = useRef<GroupRideTransport | null>(null);
  const selfIdRef = useRef<string>("");
  const nameRef = useRef<string>("");
  const roleRef = useRef<GroupRideRole>("mid");
  const codeRef = useRef<string>("");
  const relayUrlRef = useRef<string>("");

  const connect = useCallback(async (params: { relayUrl: string; roomCode: string; selfId: string; name: string; role: GroupRideRole; joinedAtMs: number }) => {
    try {
      setStatus("connecting");
      const { relayUrl, roomCode, selfId, name, role } = params;
      selfIdRef.current = selfId;
      nameRef.current = name;
      roleRef.current = role;
      codeRef.current = roomCode;
      relayUrlRef.current = relayUrl;

      const transport = new GroupRideWebSocketTransport(relayUrl);
      transportRef.current = transport;

      transport.subscribe({
        onMembers: (newMembers) => setMembers(newMembers),
        onMessage: (message) => {
          setMessages((prev) => [...prev, message]);
          if (message.kind === "sos") {
            setLastEvent({ kind: "sos", memberName: message.senderName, memberId: message.id, text: message.text, timestamp: Date.now() });
          }
        },
        onError: (error) => {
          reportRecoverableIssue("[useGroupRideSession] 傳輸錯誤", error);
        },
        onEvent: (event) => {
          if (event.kind === "join") {
            setStatus("connected");
            setLastEvent({ kind: "connected", timestamp: Date.now() });
          } else if (event.kind === "leave") {
            setLastEvent({ kind: "leave", memberId: event.memberId, timestamp: Date.now() });
          } else if (event.kind === "sos") {
            setLastEvent({ kind: "sos", memberName: event.memberName, memberId: event.memberId, text: event.text, timestamp: Date.now() });
          }
        },
      });

      await transport.connect(roomCode, { id: selfId, name, role });
      setStatus("connected");
      setSession({ selfId, name, role, roomCode, relayUrl });
      await saveGroupRideSession({
        selfId,
        name,
        role,
        roomCode,
        relayUrl,
        joinedAtMs: Date.now(),
      });
      return true;
    } catch (error) {
      reportRecoverableIssue("[useGroupRideSession] 連線失敗", error);
      setStatus("error");
      return false;
    }
  }, []);

  const disconnect = useCallback(async () => {
    await transportRef.current?.disconnect();
    transportRef.current = null;
    setStatus("idle");
    setSession(null);
    setMembers([]);
    setMessages([]);
    setLastEvent({ kind: "disconnected", timestamp: Date.now() });
    await clearGroupRideSession();
  }, []);

  const publishSelf = useCallback((data: { latitude: number; longitude: number; speedKmh: number; distanceM: number }) => {
    transportRef.current?.publishSelf({
      id: selfIdRef.current,
      name: nameRef.current,
      role: roleRef.current,
      ...data,
      updatedAtMs: Date.now(),
    });
  }, []);

  const sendMessage = useCallback((text: string, kind: "text" | "sos" = "text") => {
    transportRef.current?.sendMessage({ id: `msg-${Date.now()}`, senderId: selfIdRef.current, senderName: nameRef.current, text, kind, sentAtMs: Date.now() });
  }, []);

  useEffect(() => {
    return () => {
      transportRef.current?.disconnect();
    };
  }, []);

  // 載入已儲存的工作階段
  useEffect(() => {
    loadGroupRideSession().then((saved) => {
      if (saved) {
        setSession({
          selfId: saved.selfId,
          name: saved.name,
          role: saved.role,
          roomCode: saved.roomCode,
          relayUrl: saved.relayUrl,
        });
        setStatus("connected");
        // 注意：這裡不自動重連，等待使用者主動連線
      }
    });
  }, []);

  return {
    status,
    session,
    members,
    messages,
    lastEvent,
    connect,
    disconnect,
    sendMessage,
    publishSelf,
  };
}
