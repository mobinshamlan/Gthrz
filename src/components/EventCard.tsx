import { Pressable, Text, View } from "react-native";
import type { Event } from "../state/eventsStore";
import { colors } from "../theme/colors";
import { radius } from "../theme/radius";
import { spacing } from "../theme/spacing";
import { typography } from "../theme/typography";
import { formatEventDateForCards } from "../utils/formatEventDate";
import { getEventStatus } from "../utils/eventStatusPill";
import { areSamePhone } from "../utils/phone";
import { FavoriteButton } from "./FavoriteButton";
import { Cover } from "./ui/Cover";
import { StatusText } from "./ui/StatusText";
import { TitleMark } from "./ui/TitleMark";

interface EventCardProps {
  event: Event;
  userPhone: string;
  onPress: () => void;
  width: number;
  /** Height of the photo. */
  photoHeight?: number;
  /** The event is over. */
  past?: boolean;
  /** Says where it is, for lists people search by place. */
  showPlace?: boolean;
}

/** Spoken name of an event anywhere it can be opened. */
export function describeEvent(event: Event, userPhone: string): string {
  const status = getEventStatus(event, userPhone)?.label;
  return [event.title, formatEventDateForCards(event.dateTime), status].filter(Boolean).join(", ");
}

/** A photo with the event's own mark standing right under it. */
export function EventCard({ event, userPhone, onPress, width, photoHeight = Math.round(width * 1.18), past, showPlace }: EventCardProps) {
  const cancelled = event.status === "cancelled";
  const status = getEventStatus(event, userPhone);
  const isHost = areSamePhone(event.hostPhone, userPhone);
  const markHeight = Math.round(Math.min(72, Math.max(44, width * 0.3)));

  return (
    <View style={{ width }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={describeEvent(event, userPhone)}
        style={({ pressed }) => ({ gap: spacing.sm, opacity: pressed ? 0.75 : 1 })}
      >
        <Cover {...event} width={width} height={photoHeight} radius={radius.xs} dimmed={cancelled || past} />
        <TitleMark title={event.title} width={width} height={markHeight} color={cancelled || past ? colors.textDim : colors.text} />
        <View style={{ gap: 3, minHeight: 42 }}>
          <Text numberOfLines={1} style={{ fontSize: typography.sizes.sm, color: colors.textMuted }}>
            {formatEventDateForCards(event.dateTime)}
          </Text>
          {showPlace && event.location ? (
            <Text numberOfLines={1} style={{ fontSize: typography.sizes.sm, color: colors.textMuted }}>
              {event.location}
            </Text>
          ) : null}
          {status && !past ? <StatusText status={status} /> : null}
        </View>
      </Pressable>
      {!isHost && !past ? (
        <FavoriteButton eventId={event.id} title={event.title} eventType={event.eventType} style={{ position: "absolute", top: 6, right: 6 }} />
      ) : null}
    </View>
  );
}
