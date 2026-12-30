import type { StyleProp, ViewStyle } from "react-native";
import type { EventType } from "../lib/supabase";
import { useFavorites } from "../state/favoritesStore";
import { onboardingStore } from "../state/onboardingStore";
import { colors } from "../theme/colors";
import { recordFavorite } from "../utils/preferences";
import { IconButton } from "./ui/IconButton";

interface FavoriteButtonProps {
  eventId: string;
  title: string;
  eventType?: EventType;
  style?: StyleProp<ViewStyle>;
}

/** Saves an event for later. Also teaches Home which kinds of event you like. */
export function FavoriteButton({ eventId, title, eventType, style }: FavoriteButtonProps) {
  const { isFavorited, toggleFavorite } = useFavorites();
  const saved = isFavorited(eventId);
  return (
    <IconButton
      icon={saved ? "heart" : "heart-outline"}
      label={saved ? `Saved: ${title}` : `Save ${title}`}
      selected={saved}
      color={saved ? colors.primary : colors.text}
      onPhoto
      style={style}
      onPress={() => {
        toggleFavorite(eventId);
        if (!saved && eventType) {
          onboardingStore.getPhone().then((phone) => {
            if (phone) recordFavorite(eventType, phone);
          });
        }
      }}
    />
  );
}
