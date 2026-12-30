import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../theme/colors";
import { spacing } from "../theme/spacing";
import { typography } from "../theme/typography";
import { goBack } from "../utils/goBack";
import { IconButton } from "./ui/IconButton";

export type StackScreenTopBarProps = {
  title?: string;
  onBack?: () => void;
  right?: ReactNode;
  /** Sits on a photo: no ground of its own, icons get one. */
  overPhoto?: boolean;
};

/** The top of every screen you go back from. */
export function StackScreenTopBar({ title = "", onBack = goBack, right, overPhoto = false }: StackScreenTopBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        pointerEvents: "box-none",
        paddingTop: insets.top + spacing.sm,
        paddingBottom: spacing.sm,
        // The icon is inset inside its 44pt target; this lines the arrow up with the text below.
        paddingHorizontal: overPhoto ? spacing.gutter - 4 : spacing.gutter - 11,
        backgroundColor: overPhoto ? "transparent" : colors.background,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
      }}
    >
      <IconButton icon="arrow-back" label="Back" onPress={onBack} onPhoto={overPhoto} />
      <Text
        numberOfLines={1}
        accessibilityRole={title ? "header" : undefined}
        style={{ flex: 1, fontSize: typography.sizes.lg, fontWeight: typography.weights.semibold, color: colors.text }}
      >
        {title}
      </Text>
      {right}
    </View>
  );
}
