import { useState } from "react";
import { router } from "expo-router";
import { EventForm } from "../../src/components/event-form/EventForm";
import { useSmartPlanner } from "../../src/components/event-form/SmartPlanner";
import { describeFailure, EMPTY_EVENT_FORM, toEventInput, useEventForm } from "../../src/components/event-form/useEventForm";
import { useEvents } from "../../src/state/eventsStore";
import { Alert } from "../../src/utils/alert";

export default function CreateEventScreen() {
  const { createEvent, addContribution } = useEvents();
  const form = useEventForm(EMPTY_EVENT_FORM);
  const planner = useSmartPlanner(form);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async (date: Date) => {
    if (creating) return;
    setError(null);
    setCreating(true);
    try {
      const eventId = await createEvent(toEventInput(form.values, date));
      if (eventId) await Promise.all(form.values.bring.map((item) => addContribution(eventId, item.title)));
      Alert.alert("Event created", "Your event is ready.", [{ text: "OK", onPress: () => router.replace("/events") }]);
    } catch (err) {
      setError(describeFailure("Your event was not created.", err));
    } finally {
      setCreating(false);
    }
  };

  return (
    <EventForm
      title="New event"
      form={form}
      planner={planner}
      submitLabel={creating ? "Creating your event" : "Create event"}
      saving={creating}
      error={error}
      onSubmit={create}
    />
  );
}
