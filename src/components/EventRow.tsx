import { Pressable, Text, View } from "react-native";
import type { Event } from "../state/eventsStore";
import { colors } from "../theme/colors";
import { radius } from "../theme/radius";
import { spacing } from "../theme/spacing";
import { typography } from "../theme/typography";
import { formatEventDateForCards } from "../utils/formatEventDate";
import { getEventStatus } from "../utils/eventStatusPill";
import { describeEvent } from "./EventCard";
import { Cover } from "./ui/Cover";
import { StatusText } from "./ui/StatusText";
import { TitleMark } from "./ui/TitleMark";

const PHOTO = 92;

interface EventRowProps {
  event: Event;
  userPhone: string;
  onPress: () => void;
  width: number;
  past?: boolean;
}

/** One event in a list: photo, its mark, when, and what it is to you. */
export function EventRow({ event, userPhone, onPress, width, past }: EventRowProps) {
  const off = past || event.status === "cancelled";
  const status = getEventStatus(event, userPhone);
  // Short names keep one size down the list. Long ones use the room there is.
  const markWidth = Math.min(width - PHOTO - spacing.lg, event.title.length > 24 ? 420 : 230);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={describeEvent(event, userPhone)}
      style={({ pressed }) => ({ width, flexDirection: "row", gap: spacing.lg, alignItems: "center", opacity: pressed ? 0.7 : 1 })}
    >
      <Cover {...event} width={PHOTO} height={PHOTO + 12} radius={radius.xs} dimmed={off} />
      <View style={{ flex: 1, gap: spacing.sm }}>
        <TitleMark title={event.title} width={markWidth} height={46} color={off ? colors.textDim : colors.text} />
        <View style={{ gap: 2 }}>
          <Text numberOfLines={1} style={{ fontSize: typography.sizes.sm, color: colors.textMuted }}>
            {formatEventDateForCards(event.dateTime)}
          </Text>
          {status && !(past && event.status !== "cancelled") ? <StatusText status={status} /> : null}
        </View>
      </View>
    </Pressable>
  );
}
