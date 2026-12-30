import Svg, { Path } from "react-native-svg";

interface LogoWordProps {
  /** Width and height of the mark */
  size?: number;
  color?: string;
}

const TOP_ROW = "M60 190.5Q88.8 190.3 98.4 174.5L105.6 189.4H132.7V89.8H68.7V124H79.7L79.6 124.3Q79.1 143.9 76.5 148.2Q74 152.5 67.9 152.5Q60.6 152.5 57.4 144.5Q54.1 136.5 54.1 98.4Q54.1 47.7 57.4 42.8Q60.7 38 67 38Q73.3 38 75.7 41.6Q78.1 45.3 78.8 71.2H132.7Q132.2 49 125.1 24.5Q117.9 0 66.9 0Q14.6 0 7.3 25.5Q0 51.1 0 95Q0 137.5 7.1 164Q14.2 190.5 60 190.5ZM174.8 189.4H228.8V40H259.7V1.9H143.8V40H174.8ZM269.4 189.4H323.3V115.8H346.1V189.4H400V1.9H346.1V77.8H323.3V1.9H269.4Z";
const BOTTOM_ROW = "M0 400.1H68V331.5H132.2Q169.7 331.5 184.7 315Q199.8 298.5 199.8 271.7Q199.8 244.5 185.6 227Q171.4 209.5 135.6 209.5H0ZM130.7 400.1H205.2L147.3 310.3L79.6 312ZM68 290.4V254.7H113.7Q123.6 254.7 127.7 259Q131.7 263.4 131.7 272.7Q131.7 281.9 127.7 286.2Q123.8 290.4 113.7 290.4ZM223 400.1H400V354.9H299.7L398.3 254.7V209.5H225.2V254.3H321.8L223 353.3Z";

/** The Gthrz name as a square mark: two rows, each stretched to the full width. */
export function LogoWord({ size = 160, color = "#F4F4F2" }: LogoWordProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 400 400" accessibilityRole="image" accessibilityLabel="Gthrz">
      <Path d={TOP_ROW} fill={color} />
      <Path d={BOTTOM_ROW} fill={color} />
    </Svg>
  );
}
