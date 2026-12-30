import * as Clipboard from "expo-clipboard";
import { Linking, Platform, Share } from "react-native";

/**
 * Sends a text to other people. Phones try WhatsApp, then the share sheet. A browser uses its
 * own share sheet, or copies the text. Returns "copied" so the screen can say so.
 */
export async function shareText(message: string): Promise<"shared" | "copied" | "none"> {
  if (Platform.OS === "web") {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ text: message });
        return "shared";
      } catch (error) {
        // Closing the share sheet is not a failure.
        if (error instanceof Error && error.name === "AbortError") return "none";
      }
    }
    await Clipboard.setStringAsync(message);
    return "copied";
  }

  const whatsapp = `whatsapp://send?text=${encodeURIComponent(message)}`;
  try {
    if (await Linking.canOpenURL(whatsapp)) {
      await Linking.openURL(whatsapp);
      return "shared";
    }
  } catch {
    // WhatsApp is not there; use the share sheet.
  }
  try {
    await Share.share({ message });
    return "shared";
  } catch {
    return "none";
  }
}
