import React from "react";
import { Text, type StyleProp, type TextStyle } from "react-native";

interface SupplyLossTextProps {
  /** 本輪實際流失量文字（例如「已流失 176 / 220 mL」）。 */
  lossText: string | null;
  /** 附加提示（例如「距門檻約 9 分」）；未提供時只顯示流失量。 */
  lossHintText?: string | null;
  /** 附加提示的樣式；省略時沿用主文字樣式。 */
  lossHintStyle?: StyleProp<TextStyle>;
  /** 已待補給／已補水時顯示的固定文字，優先於流失量。 */
  pendingText?: string | null;
  /** 門檻或本輪尚未建立時顯示的固定文字。 */
  calculatingText: string;
  style?: StyleProp<TextStyle>;
}

/**
 * 智慧補給儀表讀值（流失量，非倒數）。
 *
 * R25 起不再有任何每秒計時 state：本輪累計流失量由騎乘狀態（每個 GPS 取樣）驅動，
 * 靜止或暫停時本來就不會累加，因此這個葉節點不需要計時器，也不會讓 8,575 行的
 * 地圖頁每秒多一次全頁重繪。父層以 `React.memo` 擋掉 props 未變的重繪。
 */
function SupplyLossText({
  lossText,
  lossHintText,
  lossHintStyle,
  pendingText,
  calculatingText,
  style,
}: SupplyLossTextProps) {
  if (pendingText) {
    return <Text style={style}>{pendingText}</Text>;
  }
  if (lossText) {
    return (
      <Text style={style}>
        {lossText}
        {lossHintText ? (
          <Text style={lossHintStyle}> · {lossHintText}</Text>
        ) : null}
      </Text>
    );
  }
  return <Text style={style}>{calculatingText}</Text>;
}

const MemoizedSupplyLossText = React.memo(SupplyLossText);
MemoizedSupplyLossText.displayName = "MemoizedSupplyLossText";

export default MemoizedSupplyLossText;
