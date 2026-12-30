import { router } from "expo-router";
import type { Event } from "../state/eventsStore";

/** Opens an event. What the list already knows goes along, so its page is never blank. */
export function openEvent(event: Event) {
  router.push({
    pathname: "/events/[id]",
    params: {
      id: event.id,
      title: event.title,
      dateTime: event.dateTime,
      location: event.location || "",
      details: event.details || "",
      capacity: event.capacity || "",
    },
  });
}
