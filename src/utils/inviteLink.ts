import { Platform } from "react-native";

/**
 * A link that opens an invite in a browser. The browser version knows its own address; the phone
 * app needs EXPO_PUBLIC_WEB_URL. Without it there is no link, and the code alone still works.
 */
export function getInviteLink(code: string): string | null {
  const base = Platform.OS === "web" && typeof window !== "undefined" ? window.location.origin : process.env.EXPO_PUBLIC_WEB_URL;
  return base ? `${base.replace(/\/$/, "")}/join/${code}` : null;
}

let waiting: string | null = null;

/** Someone opened an invite before signing in: keep the code and use it right after. */
export const waitingInvite = {
  keep(code: string) {
    waiting = code;
  },
  has: () => waiting !== null,
  take(): string | null {
    const code = waiting;
    waiting = null;
    return code;
  },
};
