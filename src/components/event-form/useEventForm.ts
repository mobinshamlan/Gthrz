import { useCallback, useState } from "react";
import type { EventType } from "../../lib/supabase";
import type { LineupEntry } from "../../state/eventsStore";
import { bringTitleKey } from "../../utils/bringTitleKey";
import { getEventCapacityFormErrorMessage } from "../../utils/capacityInput";
import { isValidCoverUrl } from "../../utils/coverUrl";

export interface LocationSelection {
  name: string;
  address?: string;
  lat?: number;
  lng?: number;
}

export type BringItem = { id: string; title: string };

export interface EventFormValues {
  title: string;
  date: Date | null;
  location: LocationSelection;
  details: string;
  visibility: "private" | "public";
  approvalRequired: boolean;
  allowPlusOne: boolean;
  hideGuestNames: boolean;
  hideGuestAvatars: boolean;
  eventType: EventType | null;
  coverKey: string;
  coverUrl: string | null;
  locationVisibility: "now" | "reveal";
  revealHoursBefore: number | null;
  locationExactAudience: "all_viewers" | "going_only";
  /** Digits as typed. Empty means no limit. */
  capacity: string;
  lineup: LineupEntry[];
  dressCode: string;
  audience: string;
  bring: BringItem[];
  priceMode: "free" | "paid";
  priceAmount: string;
  priceCurrency: string;
}

export const EMPTY_EVENT_FORM: EventFormValues = {
  title: "",
  date: null,
  location: { name: "" },
  details: "",
  visibility: "private",
  approvalRequired: false,
  allowPlusOne: false,
  hideGuestNames: false,
  hideGuestAvatars: false,
  eventType: null,
  coverKey: "",
  coverUrl: null,
  locationVisibility: "now",
  revealHoursBefore: null,
  locationExactAudience: "going_only",
  capacity: "",
  lineup: [],
  dressCode: "",
  audience: "",
  bring: [],
  priceMode: "free",
  priceAmount: "",
  priceCurrency: "SAR",
};

const comparable = (values: EventFormValues) =>
  JSON.stringify({
    ...values,
    title: values.title.trim(),
    details: values.details.trim(),
    location: [values.location.name.trim(), values.location.address, values.location.lat, values.location.lng],
  });

export function useEventForm(initial: EventFormValues) {
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const set = useCallback((patch: Partial<EventFormValues>) => setValues((prev) => ({ ...prev, ...patch })), []);
  /** For a change that is already in the database, so it does not count as unsaved. */
  const setAsSaved = useCallback(
    (patch: Partial<EventFormValues>) => {
      set(patch);
      setSaved((prev) => ({ ...prev, ...patch }));
    },
    [set],
  );
  return { values, saved, set, setAsSaved, dirty: comparable(values) !== comparable(saved) };
}

export type EventFormState = ReturnType<typeof useEventForm>;

export type EventFormErrors = { title?: string; date?: string; capacity?: string; price?: string };

/** What still stops this event from being saved, in the words the form shows. */
export function getEventFormErrors(values: EventFormValues): EventFormErrors {
  const errors: EventFormErrors = {};
  if (!values.title.trim()) errors.title = "Give the event a name.";
  if (!values.date) errors.date = "Choose a date and time.";
  else if (values.date <= new Date()) errors.date = "This time has already passed. Choose a later one.";
  if (values.capacity !== "") errors.capacity = getEventCapacityFormErrorMessage(values.capacity) ?? undefined;
  if (values.priceMode === "paid" && !(parseFloat(values.priceAmount) > 0)) {
    errors.price = "Enter a price above 0, or make it free.";
  }
  return errors;
}

/** The form as createEvent and updateEvent take it. */
export function toEventInput(values: EventFormValues, date: Date) {
  const { location, revealHoursBefore } = values;
  const paid = values.priceMode === "paid";
  const reveal = values.locationVisibility === "reveal" && revealHoursBefore != null && revealHoursBefore > 0;
  return {
    title: values.title.trim(),
    dateTime: date.toISOString(),
    locationName: location.name.trim() || undefined,
    locationAddress: location.address || undefined,
    locationLat: location.lat,
    locationLng: location.lng,
    details: values.details.trim() || undefined,
    capacity: values.capacity.trim() || undefined,
    visibility: values.visibility,
    approvalRequired: values.approvalRequired,
    eventType: values.eventType ?? undefined,
    coverKey: values.coverKey || undefined,
    coverUrl: isValidCoverUrl(values.coverUrl) ? (values.coverUrl ?? undefined) : undefined,
    lineup:
      values.lineup.length > 0
        ? values.lineup
            .map((entry) => ({
              name: entry.name.trim(),
              startTime: entry.startTime?.trim() || undefined,
              endTime: entry.endTime?.trim() || undefined,
              endDayOffset: entry.endDayOffset ? (1 as const) : (0 as const),
              note: entry.note?.trim() || undefined,
            }))
            .filter((entry) => entry.name)
        : undefined,
    locationVisibility: values.locationVisibility,
    revealHoursBefore: reveal ? revealHoursBefore : undefined,
    locationExactAudience: values.locationExactAudience,
    hideGuestNames: values.hideGuestNames,
    hideGuestAvatars: values.hideGuestAvatars,
    dressCode: values.dressCode || undefined,
    audience: values.audience || undefined,
    allowPlusOne: values.allowPlusOne,
    priceMode: values.priceMode,
    priceAmount: paid && values.priceAmount.trim() !== "" ? parseFloat(values.priceAmount) : null,
    priceCurrency: paid ? values.priceCurrency : undefined,
  };
}

const NEW_ITEM = "local:";

/** Not in the database yet. */
export const isNewBringItem = (item: BringItem) => item.id.startsWith(NEW_ITEM);

/** Adds an item unless the list already has it, whatever its capitals or spaces. */
export function withBringItem(items: BringItem[], title: string): BringItem[] {
  const clean = title.trim();
  if (!clean || items.some((item) => bringTitleKey(item.title) === bringTitleKey(clean))) return items;
  return [...items, { id: `${NEW_ITEM}${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, title: clean }];
}

/** What went wrong, for people. `lead` says what did not happen. */
export function describeFailure(lead: string, error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/network|failed to fetch/i.test(message)) {
    return `${lead} We could not reach the server. Check your connection and try again.`;
  }
  return message ? `${lead} ${message}` : `${lead} Try again.`;
}
