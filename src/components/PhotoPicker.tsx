import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../theme/colors";
import { spacing } from "../theme/spacing";
import { typography } from "../theme/typography";
import { pickProfilePhoto } from "../utils/pickPhoto";
import { Avatar } from "./ui/Avatar";

interface PhotoPickerProps {
  uri: string | null;
  name: string;
  onPick: (uri: string) => void;
}

export function PhotoPicker({ uri, name, onPick }: PhotoPickerProps) {
  const label = uri ? "Change photo" : "Add a photo";
  return (
    <Pressable
      onPress={async () => {
        const picked = await pickProfilePhoto();
        if (picked) onPick(picked);
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: spacing.lg, opacity: pressed ? 0.7 : 1, alignSelf: "flex-start" })}
    >
      {uri || name.trim() ? (
        <Avatar name={name} uri={uri} size={84} />
      ) : (
        <View
          style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: colors.surfaceLight, alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name="camera-outline" size={28} color={colors.textMuted} />
        </View>
      )}
      <Text style={{ fontSize: typography.sizes.md, fontWeight: typography.weights.semibold, color: colors.text }}>{label}</Text>
    </Pressable>
  );
}
