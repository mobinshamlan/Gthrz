import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";
import { typography } from "../../theme/typography";
import type { EventStatus } from "../../utils/eventStatusPill";
import type { IconName } from "../AppButton";

const LOOKS: Record<EventStatus["tone"], { color: string; icon?: IconName }> = {
  chosen: { color: colors.primary, icon: "checkmark-circle" },
  waiting: { color: colors.text, icon: "time-outline" },
  quiet: { color: colors.textMuted },
  bad: { color: colors.error, icon: "close-circle" },
};

/** Always words, with an icon to find it faster. */
export function StatusText({ status, size = typography.sizes.sm }: { status: EventStatus; size?: number }) {
  const look = LOOKS[status.tone];
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
      {look.icon ? <Ionicons name={look.icon} size={size + 2} color={look.color} /> : null}
      <Text numberOfLines={1} style={{ fontSize: size, fontWeight: typography.weights.semibold, color: look.color, flexShrink: 1 }}>
        {status.label}
      </Text>
    </View>
  );
}
