import { useSyncExternalStore } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../../theme/colors";
import { radius } from "../../theme/radius";
import { spacing } from "../../theme/spacing";
import { typography } from "../../theme/typography";
import { notices } from "../../utils/notice";

/** A short line above the bottom buttons after something was saved. */
export function NoticeHost() {
  const insets = useSafeAreaInsets();
  const text = useSyncExternalStore(notices.subscribe, notices.current, notices.current);
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ position: "absolute", left: spacing.gutter, right: spacing.gutter, bottom: insets.bottom + 96, alignItems: "center", pointerEvents: "none" }}
    >
      {text ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm,
            paddingVertical: spacing.md,
            paddingHorizontal: spacing.lg,
            borderRadius: radius.lg,
            backgroundColor: colors.text,
          }}
        >
          <Ionicons name="checkmark" size={18} color={colors.background} />
          <Text style={{ fontSize: typography.sizes.md, fontWeight: typography.weights.semibold, color: colors.background }}>{text}</Text>
        </View>
      ) : null}
    </View>
  );
}
