import { Image, View, type ImageStyle, type StyleProp } from "react-native";
import type { EventType } from "../../lib/supabase";
import { colors } from "../../theme/colors";
import { getCoverSource } from "../../utils/covers";
import { isValidCoverUrl } from "../../utils/coverUrl";

interface CoverProps {
  coverUrl?: string | null;
  coverKey?: string | null;
  eventType?: EventType | null;
  width: number;
  height: number;
  radius?: number;
  dimmed?: boolean;
  style?: StyleProp<ImageStyle>;
}

/** An event's photo. Decorative: its name is always written next to it. */
export function Cover({ coverUrl, coverKey, eventType, width, height, radius = 0, dimmed, style }: CoverProps) {
  const source = isValidCoverUrl(coverUrl) ? { uri: coverUrl!.trim() } : getCoverSource(coverKey ?? undefined, eventType);
  // In a wide crop, look a little above the middle, where faces are.
  const fullHeight = Math.max(height, Math.round(width * 1.25));
  return (
    <View style={{ width, height, borderRadius: radius, overflow: "hidden", backgroundColor: colors.surface }}>
      <Image
        source={source}
        resizeMode="cover"
        accessible={false}
        accessibilityIgnoresInvertColors
        style={[{ width, height: fullHeight, marginTop: -Math.round((fullHeight - height) * 0.32), opacity: dimmed ? 0.4 : 1 }, style]}
      />
    </View>
  );
}
