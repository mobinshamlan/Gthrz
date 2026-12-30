import { Image, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";
import { typography } from "../../theme/typography";

interface AvatarProps {
  /** Without a name it shows a plain figure. */
  name?: string | null;
  uri?: string | null;
  size?: number;
}

export function Avatar({ name, uri, size = 40 }: AvatarProps) {
  const initial = name?.trim() ? [...name.trim()].find((c) => /[\p{L}\p{N}]/u.test(c))?.toUpperCase() : undefined;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: "hidden",
        backgroundColor: colors.surfaceLighter,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size }} resizeMode="cover" accessibilityIgnoresInvertColors />
      ) : !initial ? (
        <Ionicons name="person" size={Math.round(size * 0.45)} color={colors.textMuted} />
      ) : (
        <Text style={{ fontSize: Math.round(size * 0.4), fontWeight: typography.weights.bold, color: colors.text }}>{initial}</Text>
      )}
    </View>
  );
}
