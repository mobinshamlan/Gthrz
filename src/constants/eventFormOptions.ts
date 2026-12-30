import type { EventType } from "@/src/lib/supabase";
import { getEventTypeLabel } from "@/src/utils/eventTypeBadge";

/** Every event type, in the order the form shows them. Must match `EventType` in `src/lib/supabase.ts`. */
const EVENT_TYPE_ORDER = [
  "party",
  "rave",
  "gathering",
  "birthday",
  "dinner",
  "wedding",
  "graduation",
] as const satisfies readonly EventType[];

export const EVENT_TYPE_OPTIONS: { value: EventType; label: string }[] = EVENT_TYPE_ORDER.map((value) => ({
  value,
  label: getEventTypeLabel(value).label,
}));

export const AUDIENCE_OPTIONS = ["Men only", "Mixed", "Women only"] as const;

export const DRESS_CODE_OPTIONS = ["Casual", "Smart casual", "Formal", "Traditional", "All black", "Sportswear"] as const;

export const CURRENCY_OPTIONS = ["SAR", "$", "£"] as const;

export const BRING_SUGGESTIONS = ["Drinks", "Chips", "Chocolate", "Coffee", "Water"];
