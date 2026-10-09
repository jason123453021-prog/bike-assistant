import React, { memo, useCallback, useEffect, useRef, useState } from "react";
import { InteractionManager, Pressable, StyleSheet, Text } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { reportRecoverableIssue } from "@/lib/release-safe-log";

interface StartRideButtonProps {
  label: string;
  onStart: () => Promise<void>;
}

/**
 * 開始按鈕的 busy 狀態刻意隔離於大型 MapScreen。
 * 權限 Native API 必須等 busy UI commit 並完成互動／動畫幀後才啟動，避免按鈕 callback
 * 在同一個 JS call stack 立刻進入 Native bridge，讓按鈕回饋尚未繪製就卡住。
 */
function StartRideButtonComponent({
  label,
  onStart,
}: StartRideButtonProps): React.JSX.Element {
  const [isBusy, setIsBusy] = useState(false);
  const isBusyRef = useRef(false);
  const onStartRef = useRef(onStart);
  const startInvokedRef = useRef(false);
  onStartRef.current = onStart;

  const handlePress = useCallback(() => {
    if (isBusyRef.current) return;
    isBusyRef.current = true;
    startInvokedRef.current = false;
    setIsBusy(true);
  }, []);

  useEffect(() => {
    if (!isBusy) {
      startInvokedRef.current = false;
      return;
    }

    let frameId: number | null = null;
    let started = false;
    const task = InteractionManager.runAfterInteractions(() => {
      frameId = requestAnimationFrame(() => {
        if (startInvokedRef.current) return;
        startInvokedRef.current = true;
        started = true;
        void onStartRef.current()
          .catch((error: unknown) => {
            reportRecoverableIssue("[StartRideButton] 開始騎乘失敗", error);
          })
          .finally(() => {
            isBusyRef.current = false;
            setIsBusy(false);
          });
      });
    });

    return () => {
      if (!started) task.cancel();
      if (frameId !== null && !started) cancelAnimationFrame(frameId);
    };
  }, [isBusy]);

  return (
    <Pressable
      style={({ pressed }) => [
        styles.button,
        { opacity: pressed || isBusy ? 0.6 : 1 },
      ]}
      onPress={handlePress}
      disabled={isBusy}
      accessibilityState={{ busy: isBusy }}
    >
      <IconSymbol name="play.fill" size={20} color="#fff" />
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

export const StartRideButton = memo(StartRideButtonComponent);

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 32,
    minHeight: 52,
    borderRadius: 26,
    backgroundColor: "#00C853",
    justifyContent: "center",
  },
  label: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "700",
    lineHeight: 23,
    letterSpacing: 0.5,
  },
});
