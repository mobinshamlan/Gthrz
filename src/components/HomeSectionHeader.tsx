import { Pressable, Text, View } from "react-native";
import { colors } from "../theme/colors";
import { spacing } from "../theme/spacing";
import { typography } from "../theme/typography";

interface HomeSectionHeaderProps {
  title: string;
  action?: { label: string; onPress: () => void };
}

export function HomeSectionHeader({ title, action }: HomeSectionHeaderProps) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 }}>
      <Text
        accessibilityRole="header"
        style={{ fontSize: typography.sizes.xl, fontWeight: typography.weights.bold, color: colors.text, letterSpacing: -0.3 }}
      >
        {title}
      </Text>
      {action ? (
        <Pressable
          onPress={action.onPress}
          accessibilityRole="link"
          accessibilityLabel={`${action.label}: ${title}`}
          style={({ pressed }) => ({ minHeight: 44, paddingLeft: spacing.lg, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
        >
          <Text style={{ fontSize: typography.sizes.md, fontWeight: typography.weights.medium, color: colors.textMuted }}>
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
