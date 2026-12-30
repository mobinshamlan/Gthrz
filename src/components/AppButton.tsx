import { ActivityIndicator, Pressable, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../theme/colors";
import { radius } from "../theme/radius";
import { spacing } from "../theme/spacing";
import { typography } from "../theme/typography";

export type IconName = keyof typeof Ionicons.glyphMap;

interface AppButtonProps {
  title: string;
  onPress: () => void;
  /** One primary per screen. Quiet has no ground; danger is for things that cannot be undone. */
  variant?: "primary" | "secondary" | "quiet" | "danger";
  size?: "sm" | "md" | "lg";
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  /** When the words alone do not say what it acts on. */
  accessibilityLabel?: string;
  /** Only for the blue welcome screen, where the usual colours would disappear. */
  ink?: string;
  ground?: string;
  style?: StyleProp<ViewStyle>;
}

const HEIGHTS = { sm: spacing.buttonHeightSm, md: spacing.buttonHeightMd, lg: spacing.buttonHeightLg };

export function AppButton({
  title,
  onPress,
  variant = "primary",
  size = "md",
  icon,
  disabled = false,
  loading = false,
  fullWidth = false,
  accessibilityLabel = title,
  ink: inkOverride,
  ground: groundOverride,
  style,
}: AppButtonProps) {
  const off = disabled || loading;
  const ink = {
    primary: colors.onPrimary,
    secondary: colors.text,
    quiet: colors.text,
    danger: colors.error,
  }[variant];
  const ground = {
    primary: colors.primary,
    secondary: colors.surfaceLight,
    quiet: "transparent",
    danger: colors.errorSoft,
  }[variant];
  const pressedGround = {
    primary: colors.primaryPressed,
    secondary: colors.surfaceLighter,
    quiet: colors.surfaceLight,
    danger: colors.surfaceLighter,
  }[variant];
  const color = disabled ? colors.textDim : (inkOverride ?? ink);

  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: off, busy: loading }}
      style={({ pressed }) => [
        {
          minHeight: HEIGHTS[size],
          paddingHorizontal: variant === "quiet" ? spacing.md : spacing.xl,
          borderRadius: radius.lg,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: disabled ? colors.surfaceLight : (groundOverride ?? (pressed ? (inkOverride ? colors.primaryPressed : pressedGround) : ground)),
          alignSelf: fullWidth ? "stretch" : undefined,
        },
        style,
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        {loading ? <ActivityIndicator size="small" color={color} /> : null}
        {icon && !loading ? <Ionicons name={icon} size={size === "sm" ? 17 : 19} color={color} /> : null}
        <Text
          numberOfLines={1}
          style={{
            color,
            fontSize: size === "lg" ? typography.sizes.lg : size === "md" ? typography.sizes.md : typography.sizes.sm,
            fontWeight: typography.weights.semibold,
          }}
        >
          {title}
        </Text>
      </View>
    </Pressable>
  );
}
