import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";
import { Alert } from "./alert";

/** Lets someone choose a square picture of themselves. Null when they change their mind. */
export async function pickProfilePhoto(): Promise<string | null> {
  if (Platform.OS !== "web") {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Photos are off for Gthrz", "Allow photos in your phone's settings to add a picture.");
      return null;
    }
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.8,
  });
  const source = result.canceled ? undefined : result.assets[0]?.uri;
  if (!source) return null;
  if (Platform.OS === "web" || !FileSystem.documentDirectory) return source;

  // The picker's own copy can be cleaned up by the phone; keep one that stays.
  try {
    const kept = `${FileSystem.documentDirectory}avatar_${Date.now()}.jpg`;
    await FileSystem.copyAsync({ from: source, to: kept });
    return kept;
  } catch {
    return source;
  }
}
