import { View } from "react-native";
import { colors } from "../../theme/colors";
import { radius } from "../../theme/radius";
import { spacing } from "../../theme/spacing";

const block = { backgroundColor: colors.surface, borderRadius: radius.xs };

/** The shape of what is coming, so nothing jumps when it arrives. */
export function LoadingRows({ count = 4 }: { count?: number }) {
  return (
    <View accessibilityLabel="Loading events" accessibilityRole="progressbar" style={{ gap: spacing.xl }}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ flexDirection: "row", gap: spacing.lg, alignItems: "center" }}>
          <View style={[block, { width: 92, height: 104 }]} />
          <View style={{ flex: 1, gap: spacing.sm }}>
            <View style={[block, { width: "75%", height: 46 }]} />
            <View style={[block, { width: "45%", height: 14 }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function LoadingCards({ width, count = 4, gap = spacing.lg }: { width: number; count?: number; gap?: number }) {
  return (
    <View
      accessibilityLabel="Loading events"
      accessibilityRole="progressbar"
      style={{ flexDirection: "row", flexWrap: "wrap", gap, rowGap: spacing.xxl }}
    >
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ width, gap: spacing.sm }}>
          <View style={[block, { width, height: Math.round(width * 1.18) }]} />
          <View style={[block, { width, height: 44 }]} />
        </View>
      ))}
    </View>
  );
}
