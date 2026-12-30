import { useState } from "react";
import { Image, Platform, Pressable, ScrollView, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { EVENT_TYPE_OPTIONS } from "../../constants/eventFormOptions";
import type { EventType } from "../../lib/supabase";
import { colors } from "../../theme/colors";
import { radius } from "../../theme/radius";
import { spacing } from "../../theme/spacing";
import { Alert } from "../../utils/alert";
import { getCoverOptions, getCoverSource, getDefaultCoverKey } from "../../utils/covers";
import { uploadEventCover } from "../../utils/uploadEventCover";
import { AppButton } from "../AppButton";
import { Measured } from "../ui/Measured";
import { Segments } from "../ui/Segments";
import type { EventFormValues } from "./useEventForm";

interface CoverSheetProps {
  values: EventFormValues;
  eventId?: string;
  /** `file` is the picked photo on this device, ready to show before the uploaded one loads. */
  onPick: (cover: Pick<EventFormValues, "coverKey" | "coverUrl">, file?: string) => void;
}

const COLUMNS = 3;

export function CoverSheet({ values, eventId, onPick }: CoverSheetProps) {
  const [type, setType] = useState<EventType>(values.eventType ?? "gathering");
  const [uploading, setUploading] = useState(false);
  const current = values.coverUrl ? null : values.coverKey || getDefaultCoverKey(values.eventType);
  // The event's own kind comes first, so it is never scrolled out of sight.
  const first = values.eventType ?? "gathering";
  const types = [...EVENT_TYPE_OPTIONS].sort((a, b) => Number(b.value === first) - Number(a.value === first));

  const upload = async () => {
    if (Platform.OS !== "web") {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Photos are off for Gthrz", "Allow photos in your phone's settings to use your own.");
        return;
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    const uri = result.canceled ? undefined : result.assets[0]?.uri;
    if (!uri) return;
    setUploading(true);
    try {
      const coverUrl = await uploadEventCover(uri, eventId);
      if (coverUrl) onPick({ coverUrl, coverKey: "" }, uri);
      else Alert.alert("Your photo did not upload", "Try again, or choose one of ours.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <AppButton
        title={uploading ? "Uploading your photo" : values.coverUrl ? "Use another photo of yours" : "Use your own photo"}
        icon="cloud-upload-outline"
        variant="secondary"
        loading={uploading}
        onPress={() => void upload()}
        fullWidth
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}>
        <Segments options={types} value={type} onChange={setType} label="Kind of photo" />
      </ScrollView>
      <Measured>
        {(width) => {
          const size = Math.floor((width - spacing.sm * (COLUMNS - 1)) / COLUMNS);
          return (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {getCoverOptions(type).map((option) => {
                const selected = option.key === current;
                return (
                  <Pressable
                    key={option.key}
                    onPress={() => onPick({ coverKey: option.key, coverUrl: null })}
                    disabled={uploading}
                    accessibilityRole="button"
                    accessibilityLabel={`${types.find((t) => t.value === type)?.label} photo ${option.key.split("_")[1]}`}
                    accessibilityState={{ selected }}
                    style={({ pressed }) => ({ width: size, height: size, borderRadius: radius.xs, overflow: "hidden", opacity: pressed ? 0.7 : 1 })}
                  >
                    <Image source={getCoverSource(option.key, type)} resizeMode="cover" style={{ width: size, height: size }} />
                    {selected ? (
                      <View
                        style={{
                          position: "absolute",
                          top: 0,
                          right: 0,
                          bottom: 0,
                          left: 0,
                          borderWidth: 3,
                          borderColor: colors.primary,
                          alignItems: "flex-end",
                        }}
                      >
                        <View style={{ backgroundColor: colors.primary, padding: 3 }}>
                          <Ionicons name="checkmark" size={18} color={colors.onPrimary} />
                        </View>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          );
        }}
      </Measured>
    </>
  );
}
