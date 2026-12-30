import { useMemo } from "react";
import { Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { canSetAsMark, layoutMark, normalizeMarkText } from "../../brand/layoutMark";
import { colors } from "../../theme/colors";

interface TitleMarkProps {
  title: string;
  width: number;
  /** Give only `height` to make every name in a list fill the same block. */
  height?: number;
  minHeight?: number;
  maxHeight?: number;
  maxRows?: number;
  color?: string;
  /** "header" for the title of a screen. */
  role?: "header" | "text";
}

/**
 * An event name set like the Gthrz logo: rows of heavy capitals, each stretched to the full
 * width. Arabic and emoji names use the same block in a heavy text face instead.
 */
export function TitleMark({
  title,
  width,
  height,
  minHeight = height ?? 64,
  maxHeight = height ?? 160,
  maxRows = 3,
  color = colors.text,
  role = "text",
}: TitleMarkProps) {
  const drawable = canSetAsMark(title);
  const mark = useMemo(
    () => (drawable && width > 0 ? layoutMark(title, { width, minHeight, maxHeight, maxRows }) : null),
    [drawable, title, width, minHeight, maxHeight, maxRows],
  );

  if (!drawable) return <TextTitle {...{ title, width, height, maxHeight, color, role }} />;
  if (!mark) return <View style={{ height: minHeight }} />;

  const box = height ?? mark.height;
  return (
    <View
      accessible
      accessibilityRole={role}
      accessibilityLabel={title}
      style={{ width, height: box, justifyContent: "flex-end" }}
    >
      <Svg width={width} height={mark.height} viewBox={`0 0 ${width} ${mark.height}`} style={{ overflow: "visible" }}>
        {mark.rows.map((row, i) => (
          <Path key={i} d={row.d} fill={color} />
        ))}
      </Svg>
    </View>
  );
}

/** Rough width of a heavy letter compared with its size; Arabic letters join and run narrower. */
const LETTER_WIDTH = { arabic: 0.5, other: 0.66 };

function TextTitle({
  title,
  width,
  height,
  maxHeight,
  color,
  role,
}: Required<Pick<TitleMarkProps, "title" | "width" | "maxHeight" | "color" | "role">> & { height?: number }) {
  const text = normalizeMarkText(title);
  const arabic = /[؀-ۿ]/.test(text);
  const letter = arabic ? LETTER_WIDTH.arabic : LETTER_WIDTH.other;
  const lineHeight = arabic ? 1.32 : 1.08;
  const longest = Math.max(...text.split(" ").map((word) => word.length));
  // Largest size where the name fits in one or two lines without breaking a word.
  const oneLine = Math.min(width / (text.length * letter), maxHeight / lineHeight);
  const twoLines = Math.min(width / (Math.max(longest, text.length * 0.6) * letter), maxHeight / (2 * lineHeight));
  const size = Math.round(Math.max(14, oneLine, twoLines));
  return (
    <View style={{ width, height, justifyContent: "flex-end" }}>
      <Text
        accessibilityRole={role}
        accessibilityLabel={title}
        numberOfLines={2}
        style={{
          color,
          fontSize: size,
          lineHeight: Math.round(size * lineHeight),
          fontWeight: "900",
          writingDirection: arabic ? "rtl" : "ltr",
          textAlign: arabic ? "right" : "left",
        }}
      >
        {arabic ? title.trim() : text}
      </Text>
    </View>
  );
}
