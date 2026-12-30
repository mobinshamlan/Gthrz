import { router } from "expo-router";
import type { Event } from "../state/eventsStore";

/** Opens an event. Only its id goes in the address, so a copied link gives nothing away. */
export function openEvent(event: Event) {
  router.push({ pathname: "/events/[id]", params: { id: event.id } });
}
