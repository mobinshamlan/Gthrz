import { Image, Text, View } from "react-native";
import { colors } from "../../theme/colors";
import { radius } from "../../theme/radius";
import { spacing } from "../../theme/spacing";
import { typography } from "../../theme/typography";
import { formatEventDate } from "../../utils/formatEventDate";
import { formatHours } from "../../utils/formatHours";
import { AppButton } from "../AppButton";
import { Cover } from "../ui/Cover";
import { Measured } from "../ui/Measured";
import { TitleMark } from "../ui/TitleMark";
import type { EventFormValues } from "./useEventForm";

interface EventPreviewProps {
  values: EventFormValues;
  onChangePhoto: () => void;
  /** The uploaded photo as it is on this device, so it shows at once. */
  localPhoto?: string;
  /** Photo height compared with its width. */
  ratio: number;
}

/** A typed address is private, so the preview shows what a guest gets instead of the address. */
function describePlace({ location, locationVisibility, revealHoursBefore, locationExactAudience }: EventFormValues): string {
  const name = location.name.trim();
  if (!name || location.lat != null) return name;
  if (locationVisibility === "reveal") return revealHoursBefore ? `Address shown ${formatHours(revealHoursBefore)} before` : "Address hidden";
  return locationExactAudience === "going_only" ? "Address for guests who are going" : name;
}

/** The event as guests will see it, changing while the host types. */
export function EventPreview({ values, onChangePhoto, localPhoto, ratio }: EventPreviewProps) {
  const { title, date, coverUrl, coverKey, eventType } = values;
  const place = describePlace(values);
  return (
    <Measured>
      {(width) => {
        const height = Math.round(width * ratio);
        return (
          <View style={{ gap: spacing.md }}>
            <View>
              <Cover coverUrl={coverUrl} coverKey={coverKey} eventType={eventType} width={width} height={height} radius={radius.xs} />
              {localPhoto ? (
                <Image
                  source={{ uri: localPhoto }}
                  accessible={false}
                  resizeMode="cover"
                  style={{ position: "absolute", width, height, borderRadius: radius.xs }}
                />
              ) : null}
              <AppButton
                title="Change photo"
                icon="image-outline"
                variant="secondary"
                size="sm"
                onPress={onChangePhoto}
                style={{ position: "absolute", right: spacing.sm, bottom: spacing.sm }}
              />
            </View>
            <TitleMark
              title={title.trim() || "Your event"}
              width={width}
              minHeight={48}
              maxHeight={ratio < 0.6 ? 84 : 120}
              color={title.trim() ? colors.text : colors.surfaceLighter}
            />
            <View style={{ gap: 2 }}>
              <Text style={{ fontSize: typography.sizes.md, color: date ? colors.text : colors.textDim }}>
                {date ? formatEventDate(date.toISOString()) : "No date yet"}
              </Text>
              {place ? (
                <Text numberOfLines={1} style={{ fontSize: typography.sizes.md, color: colors.textMuted }}>
                  {place}
                </Text>
              ) : null}
            </View>
          </View>
        );
      }}
    </Measured>
  );
}
