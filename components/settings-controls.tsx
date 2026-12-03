/**
 * 設定頁共用列元件（R110 自 `app/(tabs)/settings.tsx` 抽離）
 *
 * 包含：SectionHeader／SettingsCategory／Divider／NumberRow／TextRow／ToggleRow
 * 與其專屬樣式（`settingsControlStyles`）。
 *
 * 依 `.clinerules` §4.1：純呈現元件，所有狀態與回呼由呼叫端（settings.tsx）傳入。
 * `colors` 型別為 `ThemeColorPalette`（R110 修復原本 6 處隱式 any 色盤參數的 §3.1 違規）。
 */
import React from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { IconSymbol, type IconSymbolName } from "@/components/ui/icon-symbol";
import type { ThemeColorPalette } from "@/constants/theme";

/** 折疊區塊標題；無 `onToggle` 時為純標題。 */
export function SectionHeader({
  title,
  colors,
  onToggle,
  collapsed,
}: {
  title: string;
  colors: ThemeColorPalette;
  onToggle?: () => void;
  collapsed?: boolean;
}) {
  if (!onToggle) {
    return (
      <Text style={[settingsControlStyles.sectionHeader, { color: colors.muted }]}>
        {title}
      </Text>
    );
  }
  return (
    <Pressable
      onPress={onToggle}
      style={({ pressed }) => [
        {
          flexDirection: "row",
          alignItems: "center",
          paddingVertical: 2,
          opacity: pressed ? 0.7 : 1,
          flex: 1,
        },
      ]}
    >
      <Text
        style={[
          settingsControlStyles.sectionHeader,
          {
            color: colors.muted,
            flex: 1,
            marginBottom: 0 /* internal spacing */,
          },
        ]}
      >
        {title}
      </Text>
      <Text style={{ fontSize: 12, color: colors.muted, marginRight: 4 }}>
        {collapsed ? "▶" : "▼"}
      </Text>
    </Pressable>
  );
}

/** 可折疊的設定分類卡片（圖示＋標題＋副標＋chevron；展開時顯示 children）。 */
export function SettingsCategory({
  icon,
  title,
  subtitle,
  colors,
  expanded,
  onPress,
  children,
}: {
  icon: IconSymbolName;
  title: string;
  subtitle: string;
  colors: ThemeColorPalette;
  expanded: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <View
      style={[
        settingsControlStyles.categoryCard,
        { borderColor: colors.border, backgroundColor: colors.surface },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={onPress}
        style={({ pressed }) => [
          settingsControlStyles.categoryTrigger,
          { opacity: pressed ? 0.72 : 1 },
        ]}
      >
        <View
          style={[
            settingsControlStyles.categoryIcon,
            { backgroundColor: `${colors.accent}18` },
          ]}
        >
          <IconSymbol name={icon} size={20} color={colors.accent} />
        </View>
        <View style={settingsControlStyles.categoryCopy}>
          <Text
            style={[settingsControlStyles.categoryTitle, { color: colors.foreground }]}
            allowFontScaling
          >
            {title}
          </Text>
          <Text
            style={[settingsControlStyles.categorySubtitle, { color: colors.muted }]}
            allowFontScaling
          >
            {subtitle}
          </Text>
        </View>
        <IconSymbol
          name="chevron.right"
          size={20}
          color={colors.muted}
          style={{ transform: [{ rotate: expanded ? "90deg" : "0deg" }] }}
        />
      </Pressable>
      {expanded ? (
        <View style={settingsControlStyles.categoryContent}>{children}</View>
      ) : null}
    </View>
  );
}

/** 列間分隔線。 */
export function Divider({ colors }: { colors: ThemeColorPalette }) {
  return (
    <View
      style={[settingsControlStyles.divider, { backgroundColor: colors.border }]}
    />
  );
}

/** 數值設定列（點擊開啟編輯 Modal）。 */
export function NumberRow({
  icon,
  label,
  value,
  unit,
  colors,
  iconColor,
  hint,
  onPress,
  disabled = false,
}: {
  icon: IconSymbolName;
  label: string;
  value: number;
  unit: string;
  colors: ThemeColorPalette;
  iconColor?: string;
  hint?: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        settingsControlStyles.row,
        { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 },
      ]}
      onPress={onPress}
      disabled={disabled}
    >
      <IconSymbol
        name={icon}
        size={18}
        color={iconColor ?? colors.muted}
      />
      <View style={settingsControlStyles.rowCopy}>
        <Text
          style={[settingsControlStyles.rowLabel, { color: colors.foreground }]}
          allowFontScaling
        >
          {label}
        </Text>
        {hint && (
          <Text
            style={[settingsControlStyles.rowHint, { color: colors.muted }]}
            allowFontScaling
          >
            {hint}
          </Text>
        )}
      </View>
      <View style={settingsControlStyles.rowRight}>
        <Text style={[settingsControlStyles.rowValue, { color: colors.accent }]}>
          {value} {unit}
        </Text>
        <IconSymbol name="chevron.right" size={16} color={colors.muted} />
      </View>
    </Pressable>
  );
}

/** 文字設定列（點擊開啟編輯 Modal）。 */
export function TextRow({
  icon,
  label,
  value,
  colors,
  hint,
  onPress,
}: {
  icon: IconSymbolName;
  label: string;
  value: string;
  colors: ThemeColorPalette;
  hint?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [settingsControlStyles.row, { opacity: pressed ? 0.7 : 1 }]}
      onPress={onPress}
    >
      <IconSymbol name={icon} size={18} color={colors.muted} />
      <View style={settingsControlStyles.rowCopy}>
        <Text
          style={[settingsControlStyles.rowLabel, { color: colors.foreground }]}
          allowFontScaling
        >
          {label}
        </Text>
        {hint ? (
          <Text
            style={[settingsControlStyles.rowHint, { color: colors.muted }]}
            allowFontScaling
          >
            {hint}
          </Text>
        ) : null}
      </View>
      <View style={settingsControlStyles.rowRight}>
        <Text style={[settingsControlStyles.rowValue, { color: colors.accent }]}>
          {value}
        </Text>
        <IconSymbol name="chevron.right" size={16} color={colors.muted} />
      </View>
    </Pressable>
  );
}

/** 開關設定列。 */
export function ToggleRow({
  testID,
  icon,
  label,
  value,
  colors,
  isRtl = false,
  onToggle,
  disabled = false,
}: {
  testID?: string;
  icon: IconSymbolName;
  label: string;
  value: boolean;
  colors: ThemeColorPalette;
  isRtl?: boolean;
  onToggle: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View
      testID={testID}
      style={[
        settingsControlStyles.row,
        { flexDirection: isRtl ? "row-reverse" : "row" },
        disabled && { opacity: 0.45 },
      ]}
    >
      <IconSymbol name={icon} size={18} color={colors.muted} />
      <Text
        style={[
          settingsControlStyles.rowLabel,
          settingsControlStyles.rowCopy,
          { color: colors.foreground, textAlign: isRtl ? "right" : "left" },
        ]}
        allowFontScaling
      >
        {label}
      </Text>
      <Switch
        value={value}
        onValueChange={onToggle}
        disabled={disabled}
        trackColor={{ false: "#767577", true: "#34C759" }}
        thumbColor="#fff"
        ios_backgroundColor="#767577"
      />
    </View>
  );
}

/** 子元件專屬樣式（值與原 settings.tsx 完全一致）；`row`／`rowCopy`／`rowLabel`／`rowHint` 與主樣式同值（刻意副本，避免 45 處呼叫端改 import）。 */
export const settingsControlStyles = StyleSheet.create({
  sectionHeader: {
    fontSize: 13,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.7,
    marginBottom: 8 /* internal spacing */,
    marginTop: 20,
    paddingHorizontal: 4,
  },
  categoryCard: {
    borderWidth: 1,
    borderRadius: 18,
    marginBottom: 14,
    overflow: "hidden",
  },
  categoryTrigger: {
    minHeight: 76,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  categoryIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryCopy: { flexGrow: 1, flexShrink: 1, minWidth: 0, gap: 3 },
  categoryTitle: {
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 22,
    flexShrink: 1,
  },
  categorySubtitle: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
    flexShrink: 1,
  },
  categoryContent: {
    paddingHorizontal: 12,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(128,128,128,0.24)",
  },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 46 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 12,
  },
  rowCopy: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  rowLabel: { fontSize: 16, fontWeight: "600", lineHeight: 21 },
  rowHint: { fontSize: 13, lineHeight: 18, marginTop: 3 },
  rowRight: {
    flexShrink: 0,
    maxWidth: "42%",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  rowValue: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 22,
    textAlign: "right",
  },
});

