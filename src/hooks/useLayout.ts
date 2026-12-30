import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { spacing } from "../theme/spacing";

/** From this width the app has a side rail and uses two columns where it helps. */
export const WIDE = 900;
export const RAIL_WIDTH = 104;
const MAX_CONTENT = 1120;
/** Forms and settings stay narrow enough to read. */
export const MAX_COLUMN = 600;

export function useLayout() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= WIDE;
  /** Width beside the rail. */
  const room = wide ? width - RAIL_WIDTH : width;
  const gutter = wide ? 40 : spacing.gutter;
  /** Room for content on a main screen, inside the gutters. */
  const contentWidth = Math.floor(Math.min(room, MAX_CONTENT + gutter * 2) - gutter * 2);
  return { width, room, height, insets, wide, gutter, contentWidth };
}
