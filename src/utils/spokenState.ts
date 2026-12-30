import { Platform } from "react-native";

const web = Platform.OS === "web";

/**
 * Says out loud what a control shows with colour. Phones read accessibilityState; browsers
 * ignore it and need the matching aria attribute, which TypeScript does not know on a View.
 */
export const spoken = {
  /** A button that stays chosen or on. */
  pressed: (on: boolean | undefined) => (on === undefined ? null : web ? { "aria-pressed": on } : { accessibilityState: { selected: on } }),
  tab: (selected: boolean) => ({ accessibilityRole: "tab" as const, "aria-selected": selected }),
  radio: (checked: boolean) => ({ accessibilityRole: "radio" as const, "aria-checked": checked }),
  /** The bars that move between the main screens. */
  navigation: web ? ({ role: "navigation", "aria-label": "Main" } as const) : ({ accessibilityRole: "tablist" } as const),
  destination: (here: boolean) =>
    web ? { accessibilityRole: "link" as const, "aria-current": here ? "page" : undefined } : { accessibilityRole: "tab" as const, "aria-selected": here },
};
