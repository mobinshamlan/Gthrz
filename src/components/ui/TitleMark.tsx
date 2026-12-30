import { useEffect, useMemo, useState } from "react";
import { Platform, Text, View } from "react-native";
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

const ARABIC = /[\u0600-\u06FF]/;

/** Width of a line in the heavy text face at size 1. Phones have no way to measure, so they start from a guess and shrink to fit. */
function widthAtSizeOne(text: string): number {
  if (Platform.OS === "web" && typeof document !== "undefined") {
    const pen = document.createElement("canvas").getContext("2d");
    if (pen) {
      pen.font = `900 100px ${WEB_FACE}`;
      return pen.measureText(text).width / 100;
    }
  }
  return text.length * (ARABIC.test(text) ? 0.5 : 0.62);
}

const WEB_FACE = '"Gthrz Arabic", system-ui, sans-serif';

/** The one or two rows that fill the block best. */
function setRows(text: string, width: number, maxHeight: number, lineHeight: number) {
  const words = text.split(" ");
  const options = [[text]];
  for (let i = 1; i < words.length; i++) options.push([words.slice(0, i).join(" "), words.slice(i).join(" ")]);
  const sized = options.map((lines) => {
    const highest = maxHeight / lines.length / lineHeight;
    const rows = lines.map((line) => ({ line, size: Math.floor(Math.max(14, Math.min(highest, (width - 1) / widthAtSizeOne(line)))) }));
    const covered = rows.reduce((sum, { line, size }) => sum + size * size * widthAtSizeOne(line), 0);
    return { rows, covered };
  });
  return sized.reduce((best, option) => (option.covered > best.covered ? option : best)).rows;
}

function TextTitle({
  title,
  width,
  height,
  maxHeight,
  color,
  role,
}: Required<Pick<TitleMarkProps, "title" | "width" | "maxHeight" | "color" | "role">> & { height?: number }) {
  // The Arabic web font arrives after the first paint; measure again once it is there.
  const [fontsReady, setFontsReady] = useState(Platform.OS !== "web");
  const text = normalizeMarkText(title);
  const arabic = ARABIC.test(text);
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined" || !document.fonts) return;
    let gone = false;
    document.fonts.load(`900 40px ${WEB_FACE}`, text).then(() => {
      if (!gone) setFontsReady(true);
    });
    return () => {
      gone = true;
    };
  }, [text]);
  const lineHeight = arabic ? 1.3 : 1.05;
  const rows = useMemo(
    () => (width > 0 ? setRows(arabic ? title.trim().replace(/\s+/g, " ") : text, width, maxHeight, lineHeight) : []),
    // fontsReady: the same words measure differently once the font is in.
    [arabic, title, text, width, maxHeight, lineHeight, fontsReady],
  );
  return (
    <View accessible accessibilityRole={role} accessibilityLabel={title} style={{ width, height, justifyContent: "flex-end" }}>
      {rows.map(({ line, size }) => (
        <Text
          key={line}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{
            color,
            fontSize: size,
            lineHeight: Math.round(size * lineHeight),
            fontWeight: "900",
            writingDirection: arabic ? "rtl" : "ltr",
            // The app reads from the left, so every name starts on the same edge.
            textAlign: "left",
          }}
        >
          {line}
        </Text>
      ))}
    </View>
  );
}
