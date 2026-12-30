import { useState } from "react";
import { Image, Pressable, ScrollView, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { EVENT_TYPE_OPTIONS } from "../../constants/eventFormOptions";
import type { EventType } from "../../lib/supabase";
import { colors } from "../../theme/colors";
import { radius } from "../../theme/radius";
import { spacing } from "../../theme/spacing";
import { Alert } from "../../utils/alert";
import { getCoverOptions, getCoverSource, getDefaultCoverKey } from "../../utils/covers";
import { uploadPhoto } from "../../utils/uploadPhoto";
import { AppButton } from "../AppButton";
import { Measured } from "../ui/Measured";
import { Segments } from "../ui/Segments";
import type { EventFormValues } from "./useEventForm";
import { spoken } from "../../utils/spokenState";

interface CoverSheetProps {
  values: EventFormValues;
  /** `file` is the picked photo on this device, ready to show before the uploaded one loads. */
  onPick: (cover: Pick<EventFormValues, "coverKey" | "coverUrl">, file?: string) => void;
}

const COLUMNS = 3;

export function CoverSheet({ values, onPick }: CoverSheetProps) {
  const [type, setType] = useState<EventType>(values.eventType ?? "gathering");
  const [uploading, setUploading] = useState(false);
  const current = values.coverUrl ? null : values.coverKey || getDefaultCoverKey(values.eventType);
  // The event's own kind comes first, so it is never scrolled out of sight.
  const first = values.eventType ?? "gathering";
  const types = [...EVENT_TYPE_OPTIONS].sort((a, b) => Number(b.value === first) - Number(a.value === first));

  const upload = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    const uri = result.canceled ? undefined : result.assets[0]?.uri;
    if (!uri) return;
    setUploading(true);
    try {
      const uploaded = await uploadPhoto("event-covers", uri);
      if ("url" in uploaded) onPick({ coverUrl: uploaded.url, coverKey: "" }, uri);
      else Alert.alert("Your photo did not upload", uploaded.error);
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
                    {...spoken.pressed(selected)}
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
