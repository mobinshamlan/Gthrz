import { areSamePhone } from "./phone";

/** chosen = your answer is yes, waiting = someone must act, quiet = for information, bad = it is off */
export type EventStatusTone = "chosen" | "waiting" | "quiet" | "bad";
export type EventStatus = { label: string; tone: EventStatusTone };

export interface EventForStatus {
  hostPhone?: string;
  attendingStatus?: "going" | "pending" | "maybe" | "cant";
  visibility?: "public" | "private";
  declinedByHost?: boolean;
  status?: "active" | "cancelled";
  pendingRsvpCount?: number;
}

/**
 * What an event is to this person, in one or two words, the same everywhere.
 * Public events only ever show Going: Maybe and Not going are for private invites.
 */
export function getEventStatus(event: EventForStatus, userPhone: string): EventStatus | undefined {
  if (event.status === "cancelled") return { label: "Cancelled", tone: "bad" };
  if (!userPhone) return undefined;
  if (areSamePhone(event.hostPhone, userPhone)) {
    const waiting = event.pendingRsvpCount ?? 0;
    return waiting > 0 ? { label: `${waiting} waiting for you`, tone: "waiting" } : { label: "You're hosting", tone: "quiet" };
  }
  const isPublic = event.visibility === "public";
  switch (event.attendingStatus) {
    case "going":
      return { label: "Going", tone: "chosen" };
    case "pending":
      return { label: "Waiting for the host", tone: "waiting" };
    case "maybe":
      return isPublic ? { label: "Going", tone: "chosen" } : { label: "Maybe", tone: "quiet" };
    case "cant":
      if (event.declinedByHost) return { label: "Host said no", tone: "bad" };
      return isPublic ? undefined : { label: "Not going", tone: "quiet" };
    default:
      return undefined;
  }
}
