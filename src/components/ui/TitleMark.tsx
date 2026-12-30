import { useEffect, useMemo, useState } from "react";
import { Platform, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { canSetAsMark, layoutMark, normalizeMarkText } from "../../brand/layoutMark";
import { colors } from "../../theme/colors";

/** A name drawn as shapes. Browsers only read its label when it counts as a picture. */
const spokenRole = (role: "header" | "text") => (role === "text" && Platform.OS === "web" ? "image" : role);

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

  // Letters this small are no longer a mark.
  const tooSmall = mark !== null && Math.min(...mark.rows.map((row) => row.height)) < (height ? 11 : 20);
  if (!drawable || tooSmall) return <TextTitle {...{ title, width, height, maxHeight, color, role }} />;
  if (!mark) return <View style={{ height: minHeight }} />;

  const box = height ?? mark.height;
  return (
    <View
      accessible
      accessibilityRole={spokenRole(role)}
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

/** The one to three rows that fill the block best. */
function setRows(text: string, width: number, maxHeight: number, lineHeight: number, joined: boolean) {
  const words = text.split(" ");
  const options: string[][] = [];
  const split = (from: number, rows: string[]) => {
    if (from === words.length) options.push(rows);
    else if (rows.length < 3) for (let to = from + 1; to <= words.length; to++) split(to, [...rows, words.slice(from, to).join(" ")]);
  };
  // Longer names than this become a paragraph anyway.
  if (words.length <= 12) split(0, []);
  else options.push([text]);
  const sized = options.map((lines) => {
    const highest = maxHeight / lines.length / lineHeight;
    const rows = lines.map((line) => ({ line, size: Math.floor(Math.min(highest, (width - 1) / widthAtSizeOne(line))) }));
    // Arabic reads better in fewer rows, so another one has to earn its place.
    const covered = rows.reduce((sum, { line, size }) => sum + size * size * widthAtSizeOne(line), 0) * (joined ? 0.5 ** (lines.length - 1) : 1);
    return { rows, covered, smallest: Math.min(...rows.map((row) => row.size)) };
  });
  return sized.reduce((best, option) => (option.covered > best.covered ? option : best));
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
  const arabic = ARABIC.test(title);
  const text = arabic ? title.trim().replace(/\s+/g, " ") : normalizeMarkText(title);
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
  // Arabic needs room above and below for dots and tails.
  const lineHeight = arabic ? (Platform.OS === "web" ? 1.3 : 1.5) : 1.08;
  const fitted = useMemo(
    () => (width > 0 ? setRows(text, width, maxHeight, lineHeight, arabic) : null),
    // fontsReady: the same words measure differently once the font is in.
    [text, width, maxHeight, lineHeight, arabic, fontsReady],
  );
  if (!fitted) return <View style={{ width, height }} />;

  const base = {
    color,
    fontWeight: "900" as const,
    writingDirection: arabic ? ("rtl" as const) : ("ltr" as const),
    textAlign: arabic ? ("right" as const) : ("left" as const),
  };
  const box = { width, height, justifyContent: "flex-end" as const };

  // Too long to fill the block with big letters: an ordinary heading, cut only in lists.
  if (fitted.smallest < (height ? SMALLEST_IN_LIST : SMALLEST_ON_PAGE)) {
    const size = height ? 16 : 28;
    const line = Math.round(size * (arabic ? 1.45 : 1.2));
    return (
      <View style={box}>
        <Text
          accessibilityRole={role}
          accessibilityLabel={title}
          numberOfLines={height ? Math.max(1, Math.floor(height / line)) : undefined}
          style={{ ...base, fontSize: size, lineHeight: line, fontWeight: "800" }}
        >
          {title.trim()}
        </Text>
      </View>
    );
  }

  return (
    <View accessible accessibilityRole={spokenRole(role)} accessibilityLabel={title} style={box}>
      {fitted.rows.map(({ line, size }, i) => (
        <Text
          key={i}
          // One line that shrinks on phones. A browser would cut the tails of the letters, and there the size is exact.
          {...(Platform.OS === "web" ? null : { numberOfLines: 1, adjustsFontSizeToFit: true })}
          style={{ ...base, fontSize: size, lineHeight: Math.round(size * lineHeight), ...(Platform.OS === "web" ? { whiteSpace: "nowrap" } : null) }}
        >
          {line}
        </Text>
      ))}
    </View>
  );
}

const SMALLEST_IN_LIST = 14;
const SMALLEST_ON_PAGE = 24;
