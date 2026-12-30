import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";
import { spacing } from "../../theme/spacing";
import { typography } from "../../theme/typography";
import { spoken } from "../../utils/spokenState";

interface ChoiceRowProps {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  last?: boolean;
}

/** One answer in a list where only one can be chosen. */
export function ChoiceRow({ label, detail, selected, onPress, last }: ChoiceRowProps) {
  return (
    <Pressable
      onPress={onPress}
      {...spoken.radio(selected)}
      style={({ pressed }) => ({
        minHeight: 54,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        paddingVertical: spacing.md,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: colors.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text
          style={{
            fontSize: typography.sizes.md,
            fontWeight: selected ? typography.weights.semibold : typography.weights.normal,
            color: colors.text,
          }}
        >
          {label}
        </Text>
        {detail ? <Text style={{ fontSize: typography.sizes.sm, lineHeight: 20, color: colors.textMuted }}>{detail}</Text> : null}
      </View>
      {selected ? <Ionicons name="checkmark" size={22} color={colors.primary} /> : null}
    </Pressable>
  );
}
