import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { AppButton } from "../../../src/components/AppButton";
import { ColumnScreen } from "../../../src/components/ColumnScreen";
import { EventForm } from "../../../src/components/event-form/EventForm";
import {
  describeFailure,
  isNewBringItem,
  toEventInput,
  useEventForm,
  type EventFormValues,
} from "../../../src/components/event-form/useEventForm";
import { ErrorState } from "../../../src/components/ui/EmptyState";
import { EVENT_SELECT_COLUMNS, normalizeEventType, supabase } from "../../../src/lib/supabase";
import {
  getAutoApprovalPendingCapacityBlockReason,
  resolveCapacityLimitForAutoApproval,
  useEvents,
} from "../../../src/state/eventsStore";
import { onboardingStore } from "../../../src/state/onboardingStore";
import { colors } from "../../../src/theme/colors";
import { radius } from "../../../src/theme/radius";
import { spacing } from "../../../src/theme/spacing";
import { Alert } from "../../../src/utils/alert";
import { isValidPositiveWholeCapacityString } from "../../../src/utils/capacityInput";
import { isValidCoverUrl } from "../../../src/utils/coverUrl";
import { goBack } from "../../../src/utils/goBack";
import { areSamePhone } from "../../../src/utils/phone";

/** An answer that trying again will not change. */
class FinalError extends Error {}

const NO_ROW = "PGRST116";
const BAD_ID = "22P02";

async function loadEvent(id: string): Promise<Omit<EventFormValues, "bring">> {
  const phone = await onboardingStore.getPhone();
  if (!phone) throw new FinalError("Finish signing up first, then open this event again.");

  const { data, error } = await supabase.from("events").select(EVENT_SELECT_COLUMNS).eq("id", id).single();
  if (error?.code === NO_ROW || error?.code === BAD_ID) throw new FinalError("This event was not found. It may have been deleted.");
  if (error) throw error;
  if (!areSamePhone(data.host_phone, phone)) throw new FinalError("You can only edit events you created.");

  const { data: exact, error: locationError } = await supabase.rpc("get_event_exact_location", { p_event_id: id });
  // Without the address the form would look empty, and saving it would erase the address.
  if (locationError) throw locationError;
  if (data.location_is_typed && !exact) throw new Error("The address did not load.");
  const address = { ...data, ...(exact && typeof exact === "object" ? exact : {}) };

  return {
    title: data.title || "",
    date: data.date_time ? new Date(data.date_time) : null,
    // A typed address is one line of text, so it goes back into the field the host typed it in.
    location: data.location_is_typed
      ? { name: address.location_address || "" }
      : {
          name: data.location_name || data.location || "",
          address: address.location_address || undefined,
          lat: address.location_lat ?? undefined,
          lng: address.location_lng ?? undefined,
        },
    details: data.details || "",
    visibility: data.visibility || "private",
    approvalRequired: data.approval_required ?? false,
    allowPlusOne: data.allow_plus_one ?? false,
    hideGuestNames: data.hide_guest_names ?? false,
    hideGuestAvatars: data.hide_guest_avatars ?? false,
    eventType: normalizeEventType(data.event_type),
    coverKey: data.cover_key ?? "",
    coverUrl: isValidCoverUrl(data.cover_url) ? data.cover_url : null,
    locationVisibility: data.location_visibility === "reveal" ? "reveal" : "now",
    revealHoursBefore: typeof data.reveal_hours_before === "number" ? data.reveal_hours_before : null,
    locationExactAudience: data.location_exact_audience === "all_viewers" ? "all_viewers" : "going_only",
    capacity: data.capacity?.toString() ?? "",
    lineup: Array.isArray(data.lineup) ? data.lineup : [],
    dressCode: (data.dress_code ?? "").trim(),
    audience: data.audience ?? "",
    priceMode: data.price_mode === "paid" ? "paid" : "free",
    priceAmount: data.price_amount != null ? String(data.price_amount) : "",
    priceCurrency: data.price_currency ?? "SAR",
  };
}

export default function EditEventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getContributions } = useEvents();
  const [initial, setInitial] = useState<EventFormValues | null>(null);
  const [failure, setFailure] = useState<{ text: string; final: boolean } | null>(null);

  const load = useCallback(async () => {
    setInitial(null);
    setFailure(null);
    try {
      const event = await loadEvent(id);
      const bring = await getContributions(id);
      setInitial({ ...event, bring: bring.map((item) => ({ id: item.id, title: item.title })) });
    } catch (err) {
      const final = err instanceof FinalError;
      setFailure({ final, text: final ? err.message : describeFailure("This event did not load.", err) });
    }
  }, [id, getContributions]);

  useEffect(() => {
    void load();
  }, [load]);

  if (initial) return <LoadedForm id={id} initial={initial} />;
  return (
    <ColumnScreen title="Edit event">
      {failure ? <ErrorState text={failure.text} onRetry={failure.final ? undefined : () => void load()} /> : <LoadingForm />}
    </ColumnScreen>
  );
}

function LoadingForm() {
  const block = (height: number) => <View style={{ height, borderRadius: radius.xs, backgroundColor: colors.surface }} />;
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Loading the event" style={{ gap: spacing.xl }}>
      {block(216)}
      {block(72)}
      {block(52)}
      {block(52)}
      {block(52)}
    </View>
  );
}

function LoadedForm({ id, initial }: { id: string; initial: EventFormValues }) {
  const { updateEvent, deleteEvent, fetchEvents, addContribution, removeContribution, getRsvpsForEvent, finalizeManualToAutoApproval } = useEvents();
  const form = useEventForm(initial);
  const { values, saved } = form;
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const capacityLimit = isValidPositiveWholeCapacityString(values.capacity) ? parseInt(values.capacity, 10) : null;

  /** Letting everyone in at once must not go over the limit, in the form or in the database. */
  const checkWaitingGuests = async () => {
    const { data, error: capacityError } = await supabase.from("events").select("capacity").eq("id", id).single();
    if (capacityError) throw capacityError;
    const savedLimit = Number(data?.capacity ?? NaN);
    const rsvps = await getRsvpsForEvent(id);
    const limit = resolveCapacityLimitForAutoApproval(capacityLimit, savedLimit > 0 ? savedLimit : null);
    return { waiting: rsvps.pending.length, problem: getAutoApprovalPendingCapacityBlockReason(limit, rsvps) };
  };

  const reportApprovalFailure = (err: unknown) => Alert.alert("Approval is still on", describeFailure("It was not switched off.", err));

  const acceptEveryone = async () => {
    try {
      await finalizeManualToAutoApproval(id, capacityLimit);
      form.setAsSaved({ approvalRequired: false });
      await fetchEvents();
    } catch (err) {
      reportApprovalFailure(err);
    }
  };

  const stopApproving = async () => {
    try {
      const { waiting, problem } = await checkWaitingGuests();
      if (problem) {
        Alert.alert("Not enough room", problem);
      } else if (waiting === 0) {
        form.set({ approvalRequired: false });
      } else {
        Alert.alert(
          "Accept everyone who is waiting?",
          `${waiting} ${waiting === 1 ? "guest is" : "guests are"} waiting for your answer. They will all be accepted now, and new guests will join right away.`,
          [
            { text: "Cancel", style: "cancel" },
            { text: "Accept everyone", onPress: () => void acceptEveryone() },
          ],
        );
      }
    } catch (err) {
      reportApprovalFailure(err);
    }
  };

  const save = async (date: Date) => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const acceptsWaiting = saved.approvalRequired && !values.approvalRequired;
      if (acceptsWaiting) {
        const { problem } = await checkWaitingGuests();
        if (problem) {
          Alert.alert("Not saved yet", problem);
          return;
        }
      }
      // Approval goes off last, together with accepting the guests who are waiting.
      await updateEvent(id, { ...toEventInput(values, date), approvalRequired: acceptsWaiting || values.approvalRequired });

      const kept = new Set(values.bring.map((item) => item.id));
      for (const item of saved.bring) if (!kept.has(item.id)) await removeContribution(item.id);
      for (const item of values.bring) if (isNewBringItem(item)) await addContribution(id, item.title);
      if (acceptsWaiting) await finalizeManualToAutoApproval(id, capacityLimit);

      Alert.alert("Changes saved", "Your guests see the new details.", [
        {
          text: "OK",
          onPress: () => {
            goBack();
            void fetchEvents();
          },
        },
      ]);
    } catch (err) {
      setError(describeFailure("Your changes were not saved.", err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    setError(null);
    try {
      await deleteEvent(id);
      await fetchEvents();
      Alert.alert("Event deleted", "It is gone for you and your guests.", [
        {
          text: "OK",
          onPress: () => {
            // Past the event's own page, which no longer exists.
            goBack();
            goBack();
          },
        },
      ]);
    } catch (err) {
      setError(describeFailure("Your event was not deleted.", err));
      setDeleting(false);
    }
  };

  const askToDelete = () =>
    Alert.alert("Delete this event?", "It will be gone for you and your guests. This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete event", style: "destructive", onPress: () => void remove() },
    ]);

  return (
    <EventForm
      title="Edit event"
      form={form}
      eventId={id}
      submitLabel={saving ? "Saving your changes" : "Save changes"}
      saving={saving}
      busy={deleting}
      error={error}
      onSubmit={save}
      onStopApproving={() => void stopApproving()}
    >
      <AppButton title={deleting ? "Deleting" : "Delete event"} variant="danger" icon="trash-outline" onPress={askToDelete} loading={deleting} disabled={saving} fullWidth />
    </EventForm>
  );
}
