import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { IconName } from "../AppButton";
import { colors } from "../../theme/colors";
import { radius } from "../../theme/radius";
import { spoken } from "../../utils/spokenState";

interface IconButtonProps {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  size?: number;
  /** Adds a dark ground so the icon reads on any picture. */
  onPhoto?: boolean;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** A 44pt icon with a spoken name. */
export function IconButton({ icon, label, onPress, color = colors.text, size = 22, onPhoto, selected, style }: IconButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      {...spoken.pressed(selected)}
      style={({ pressed }) => [
        {
          width: 44,
          height: 44,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: radius.lg,
          backgroundColor: pressed ? colors.surfaceLighter : onPhoto ? colors.onPhoto : "transparent",
        },
        style,
      ]}
    >
      <Ionicons name={icon} size={size} color={color} />
    </Pressable>
  );
}
