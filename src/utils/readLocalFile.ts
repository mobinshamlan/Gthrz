import { Platform } from "react-native";

/** Reads a picked image. In a browser it is a blob: or data: link; on a phone it is a file. */
export async function readLocalFile(uri: string): Promise<ArrayBuffer> {
  if (Platform.OS === "web") {
    return (await fetch(uri)).arrayBuffer();
  }
  // Read as base64: creating Blobs is unreliable in React Native.
  const FileSystem = await import("expo-file-system/legacy");
  const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}
