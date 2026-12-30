import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { fetchProfile } from "../lib/auth";
import { subscribeToEventRealtime } from "../lib/realtime";
import { normalizeEventType, publicEventColumns, supabase, type Event as SupabaseEvent, type EventType } from "../lib/supabase";
import { RsvpUserFacingError, useEvents } from "../state/eventsStore";
import { onboardingStore, type UserProfile } from "../state/onboardingStore";
import { Alert } from "../utils/alert";
import { bringTitleKey } from "../utils/bringTitleKey";
import { isValidCoverUrl } from "../utils/coverUrl";
import { formatEventDate, formatEventDateForSharing } from "../utils/formatEventDate";
import { getInviteLink } from "../utils/inviteLink";
import { areSamePhone } from "../utils/phone";
import { recordRsvp } from "../utils/preferences";
import { shareText } from "../utils/shareText";

export function getDisplayName(profile: UserProfile | null | undefined, phone: string): string {
  if (profile?.firstName) return profile.firstName.trim();
  if (profile?.lastName) return profile.lastName.trim();
  return phone;
}

function hasResolvableGuestName(profile: UserProfile | null | undefined): boolean {
  return !!(profile?.firstName?.trim() || profile?.lastName?.trim());
}

/** Bring list: only show an assignee when they are going and we have a real name (no phone fallbacks). */
export function getBringAssigneeDisplayName(
  assignedPhone: string | null | undefined,
  going: { user_phone: string }[],
  profiles: Record<string, UserProfile | null>,
): string | null {
  if (!assignedPhone) return null;
  if (!going.some((r) => r.user_phone === assignedPhone)) return null;
  if (!Object.prototype.hasOwnProperty.call(profiles, assignedPhone)) return null;
  const profile = profiles[assignedPhone];
  if (!hasResolvableGuestName(profile)) return null;
  return getDisplayName(profile!, assignedPhone);
}

/** Display label when a row has an assignee; avoids "No one yet" when the phone is set but the name is not resolvable yet. */
export function getBringAssigneeRowLabel(
  assignedPhone: string | null | undefined,
  going: { user_phone: string }[],
  profiles: Record<string, UserProfile | null>,
): string | null {
  if (!assignedPhone) return null;
  const resolved = getBringAssigneeDisplayName(assignedPhone, going, profiles);
  if (resolved) return resolved;
  return "Someone";
}

/**
 * When true, a guest should not see the primary "Claim" action (someone else holds it, or assignee pending resolution).
 * Does not apply to host.
 */
export function bringItemBlocksGuestClaim(
  c: { assigned_user_phone: string | null; status: string },
  viewerPhone: string,
  going: { user_phone: string }[],
  profiles: Record<string, UserProfile | null>,
  seesGuests: boolean,
): boolean {
  if (c.status !== "open" || !c.assigned_user_phone) return false;
  if (!seesGuests) return true;
  const p = c.assigned_user_phone;
  if (p === viewerPhone) return true;
  if (!going.some((r) => r.user_phone === p)) return false;
  if (!Object.prototype.hasOwnProperty.call(profiles, p)) return true;
  return hasResolvableGuestName(profiles[p]);
}

export function bringGuestLabelForPicker(phone: string, viewerPhone: string, profiles: Record<string, UserProfile | null>): string {
  if (phone === viewerPhone) return "You";
  if (Object.prototype.hasOwnProperty.call(profiles, phone) && hasResolvableGuestName(profiles[phone])) {
    return getDisplayName(profiles[phone], phone);
  }
  return "Guest";
}

/** True when we should read `profiles` from Supabase (no cache row or no usable avatar URL). */
function cachedGuestProfileNeedsServerAvatar(profile: UserProfile | null | undefined): boolean {
  if (!profile) return true;
  return !String(profile.avatarUri ?? "").trim();
}

/**
 * Guest list avatars: merge per-phone AsyncStorage with Supabase when the cache has no avatar.
 * With `forceServer`, always read Supabase so avatar URL changes (same user, new photo) update the UI.
 */
async function loadOrRefreshGuestProfileForPhone(
  phone: string,
  opts?: { forceServer?: boolean },
): Promise<UserProfile | null> {
  const forceServer = opts?.forceServer ?? false;
  const cached = await onboardingStore.getProfileForPhone(phone);
  if (!forceServer && !cachedGuestProfileNeedsServerAvatar(cached)) {
    return cached;
  }
  const server = await fetchProfile(phone);
  if (!server) {
    return cached ?? null;
  }
  const parts = (server.full_name || "").trim().split(/\s+/);
  const updated: UserProfile = {
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" ") || "",
    avatarUri: server.avatar_url ?? undefined,
  };
  await onboardingStore.saveProfileForPhone(phone, updated);
  return updated;
}

export type RsvpStatus = "cant" | "maybe" | "going" | "pending" | null;

/** Map a Supabase `events` row into the screen's `eventData` shape. Shared by focus-load and realtime refresh. */
function mapEventRowToEventData(data: SupabaseEvent, hostNameForUi: string | undefined) {
  return {
    title: data.title || "Untitled Event",
    dateTime: data.date_time || "—",
    // A typed address only arrives once the server allows this viewer to read it.
    location: data.location_name || data.location || (data.location_is_typed ? data.location_address : "") || "",
    hasTypedAddress: data.location_is_typed ?? false,
    details: data.details || "",
    capacity: data.capacity?.toString() || "",
    hostPhone: data.host_phone || undefined,
    hostName: hostNameForUi,
    eventType: normalizeEventType(data.event_type) ?? undefined,
    inviteCode: data.invite_code || undefined,
    visibility: data.visibility || "private",
    coverKey: data.cover_key ?? undefined,
    coverUrl: isValidCoverUrl(data.cover_url) ? data.cover_url ?? undefined : undefined,
    lineup: Array.isArray(data.lineup) ? data.lineup : [],
    locationVisibility: data.location_visibility === "reveal" ? ("reveal" as const) : ("now" as const),
    revealHoursBefore: typeof data.reveal_hours_before === "number" ? data.reveal_hours_before : null,
    locationExactAudience:
      data.location_exact_audience === "all_viewers" ? ("all_viewers" as const) : ("going_only" as const),
    locationAddress: data.location_address || "",
    locationLat: data.location_lat ?? null,
    locationLng: data.location_lng ?? null,
    approvalRequired: data.approval_required ?? false,
    hideGuestNames: data.hide_guest_names ?? false,
    hideGuestAvatars: data.hide_guest_avatars ?? false,
    status: data.status === "cancelled" ? ("cancelled" as const) : ("active" as const),
    cancellationReason: data.cancellation_reason ?? null,
    dressCode: data.dress_code ?? "",
    audience: data.audience ?? "",
    allowPlusOne: data.allow_plus_one ?? false,
    priceMode: data.price_mode === "paid" ? ("paid" as const) : ("free" as const),
    priceAmount: data.price_amount ?? null,
    priceCurrency: data.price_currency ?? "SAR",
  };
}

/** Same rule as the server: the host, or a guest who is going when neither names nor photos are hidden. */
function canSeeGuestList(
  event: { hostPhone?: string; hideGuestNames: boolean; hideGuestAvatars: boolean },
  phone: string,
  going: { user_phone: string }[],
): boolean {
  if (event.hostPhone && areSamePhone(event.hostPhone, phone)) return true;
  return !event.hideGuestNames && !event.hideGuestAvatars && going.some((r) => r.user_phone === phone);
}

export function useEventDetails() {
  // Host vs guest rendering is derived from `eventData.hostPhone === userPhone` (DB source of truth).
  const params = useLocalSearchParams<{
    id?: string;
    inviteCode?: string;
    title?: string;
    dateTime?: string;
    location?: string;
    details?: string;
    capacity?: string;
  }>();

  const fetchEventRow = useCallback(async (id: string) => {
    const code = typeof params.inviteCode === "string" ? params.inviteCode : null;
    const result = code
      ? await supabase.rpc("get_event_by_invite_code", { p_code: code })
      : await supabase.from("events").select(await publicEventColumns()).eq("id", id).single();
    if (result.error) throw result.error;
    const row = result.data as unknown as SupabaseEvent | null;
    if (!row || row.id !== id) throw new Error("Event is unavailable");
    const { data: exactLocation } = await supabase.rpc("get_event_exact_location", { p_event_id: id });
    return { ...row, ...(exactLocation && typeof exactLocation === "object" ? exactLocation : {}) } as SupabaseEvent;
  }, [params.inviteCode]);

  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const { submitRsvp, setPlusOne, removeRsvp, getRsvp, getRsvpsForEvent, approveRsvp, declineRsvp,
    getContributions, addContribution, removeContribution,
    assignContribution, unassignContributionsForUser, clearContributionAssigneesNotGoing,
    toggleContributionStatus, cancelEvent, fetchEvents } = useEvents();
  const [reloadKey, setReloadKey] = useState(0);
  const [rsvpStatus, setRsvpStatus] = useState<RsvpStatus>(null);
  const [userDeclinedByHost, setUserDeclinedByHost] = useState(false);
  const [showRsvpOptions, setShowRsvpOptions] = useState(true);
  const [userPlusOne, setUserPlusOne] = useState(false);
  const [userPhone, setUserPhone] = useState<string>("guest");

  // Event data state - fetched from Supabase
  const [eventData, setEventData] = useState({
    title: params.title || "Untitled Event",
    dateTime: params.dateTime || "—",
    location: "",
    hasTypedAddress: false as boolean,
    details: params.details || "",
    capacity: params.capacity || "",
    hostPhone: "" as string | undefined,
    hostName: "" as string | undefined,
    eventType: undefined as EventType | undefined,
    inviteCode: "" as string | undefined,
    visibility: "private" as "public" | "private",
    coverKey: "" as string | undefined,
    coverUrl: "" as string | undefined,
    lineup: [] as { name: string; startTime?: string; endTime?: string; note?: string; endDayOffset?: 0 | 1 }[],
    locationVisibility: "now" as "now" | "reveal",
    revealHoursBefore: null as number | null,
    locationExactAudience: "going_only" as "all_viewers" | "going_only",
    locationAddress: "" as string,
    locationLat: null as number | null,
    locationLng: null as number | null,
    approvalRequired: false as boolean,
    hideGuestNames: false as boolean,
    hideGuestAvatars: false as boolean,
    status: "active" as "active" | "cancelled",
    cancellationReason: null as string | null,
    dressCode: "" as string,
    audience: "" as string,
    allowPlusOne: false as boolean,
    priceMode: "free" as "free" | "paid",
    priceAmount: null as number | null,
    priceCurrency: "SAR" as string,
  });
  const [goingCount, setGoingCount] = useState<number>(0);
  const [rsvpsByStatus, setRsvpsByStatus] = useState<{
    going: { user_phone: string; plus_one?: boolean }[];
    pending: { user_phone: string; plus_one?: boolean }[];
    maybe: { user_phone: string; plus_one?: boolean }[];
    cant: { user_phone: string; plus_one?: boolean; declined_by_host?: boolean }[];
  }>({ going: [], pending: [], maybe: [], cant: [] });
  const plusOneCount = rsvpsByStatus.going.filter((r) => r.plus_one).length;
  const [contributions, setContributions] = useState<{ id: string; title: string; assigned_user_phone: string | null; status: "open" | "done" }[]>([]);
  /**
   * Reads the bring list. Items held by people who left are freed first, but only by someone who
   * sees the full guest list: to anyone else, every other guest looks like they left.
   */
  const loadBringList = useCallback(
    async (event: Parameters<typeof canSeeGuestList>[0], phone: string, going: { user_phone: string }[]) => {
      if (!params.id) return;
      if (canSeeGuestList(event, phone, going)) {
        await clearContributionAssigneesNotGoing(params.id, going.map((r) => r.user_phone));
      }
      const items = await getContributions(params.id);
      setContributions(items.map((c) => ({ id: c.id, title: c.title, assigned_user_phone: c.assigned_user_phone, status: c.status })));
    },
    [params.id, clearContributionAssigneesNotGoing, getContributions],
  );
  const [addingBringItem, setAddingBringItem] = useState(false);
  const [bringToast, setBringToast] = useState<null | { contribId: string; itemTitle: string }>(null);
  const bringToastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [goingProfiles, setGoingProfiles] = useState<Record<string, UserProfile | null>>({});
  const [guestProfiles, setGuestProfiles] = useState<Record<string, UserProfile | null>>({});
  const rsvpChangeGenerationRef = useRef(0);

  // Host mode: user owns the event (host_phone matches current user)
  const isHostMode = Boolean(
    eventData.hostPhone && userPhone && userPhone !== "guest" && areSamePhone(eventData.hostPhone, userPhone),
  );
  const attendanceCount = goingCount + plusOneCount;
  const capacityNumber = Number(eventData.capacity);
  const hasCapacity =
    Number.isFinite(capacityNumber) &&
    Number.isInteger(capacityNumber) &&
    capacityNumber > 0;
  const seesGuests = canSeeGuestList(eventData, userPhone, rsvpsByStatus.going);
  // Location reveal: if "reveal later", hide location until reveal time (revealHoursBefore event start)
  /** When the place opens. Null when it is not on a timer, or the timer is not set up (it then stays hidden). */
  const revealAt = (() => {
    if (eventData.locationVisibility !== "reveal" || !((eventData.revealHoursBefore ?? 0) > 0)) return null;
    const start = new Date(eventData.dateTime).getTime();
    return Number.isNaN(start) ? null : start - eventData.revealHoursBefore! * 3_600_000;
  })();
  const isLocationRevealed = eventData.locationVisibility !== "reveal" || (revealAt !== null && Date.now() >= revealAt);
  const canGuestSeeExactLocation =
    eventData.locationExactAudience === "all_viewers" || rsvpStatus === "going";
  const showLocationText =
    !!eventData.location && (isHostMode || (canGuestSeeExactLocation && isLocationRevealed));

  const hasLocation = !!eventData.location || eventData.hasTypedAddress;

  /** Only "going" guests can claim/unclaim Bring items; pending guests see the list read-only. */
  const bringGuestCanInteract = !isHostMode && rsvpStatus === "going";

  // Fetch latest event data and going count when screen comes into focus.
  // If the user just did an RSVP change (set/undo), don't overwrite with stale focus-fetch data.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const fetchEventData = async () => {
        if (!params.id) return;
        const focusGeneration = rsvpChangeGenerationRef.current;

        try {
          const [data, countResult] = await Promise.all([
            fetchEventRow(params.id),
            supabase
              .from("rsvps")
              .select("*", { count: "exact", head: true })
              .eq("event_id", params.id)
              .eq("status", "going"),
          ]);

          if (data) {
            const snapshotHostName = data.host_name || undefined;
            const hostPhoneVal = data.host_phone || undefined;
            let hostNameForUi = snapshotHostName;
            if (hostPhoneVal && !cancelled) {
              const hostProf = await fetchProfile(hostPhoneVal);
              if (!cancelled && hostProf?.full_name?.trim()) {
                hostNameForUi = hostProf.full_name.trim();
              }
            }
            if (!cancelled) {
              setEventData(mapEventRowToEventData(data, hostNameForUi));
            }
          }

          const rsvps = await getRsvpsForEvent(params.id!);
          const phone = (await onboardingStore.getPhone()) || (await onboardingStore.getProfile())?.phone || "guest";
          await loadBringList(mapEventRowToEventData(data, undefined), phone, rsvps.going);

          if (rsvpChangeGenerationRef.current === focusGeneration) {
            setGoingCount(countResult.count ?? 0);
            setRsvpsByStatus({ going: rsvps.going, pending: rsvps.pending, maybe: rsvps.maybe, cant: rsvps.cant });
          }

          setUserPhone(phone);
          if (rsvpChangeGenerationRef.current === focusGeneration) {
            const savedRsvp = await getRsvp(params.id!, phone);
            setRsvpStatus(savedRsvp ?? null);
            if (savedRsvp) setShowRsvpOptions(false);
            const myGoingEntry = rsvps.going.find((r) => r.user_phone === phone);
            setUserPlusOne(myGoingEntry?.plus_one ?? false);
            const myCantEntry = rsvps.cant.find((r) => r.user_phone === phone);
            setUserDeclinedByHost(myCantEntry?.declined_by_host ?? false);
          }
          if (!cancelled) setLoadState("ready");
          if (rsvpChangeGenerationRef.current === focusGeneration) {
            // Guest avatars: always reconcile from server on focus so profile/avatar edits show when returning here
            // (RSVP keys do not change when someone only updates their photo; cache may still hold the old URL).
            if (!cancelled && rsvpChangeGenerationRef.current === focusGeneration) {
              const goingPhones = rsvps.going.map((r) => r.user_phone);
              const allGuestPhones = [
                ...rsvps.going,
                ...rsvps.pending,
                ...rsvps.maybe,
                ...rsvps.cant,
              ]
                .map((r) => r.user_phone)
                .filter((p, i, arr) => arr.indexOf(p) === i);
              if (allGuestPhones.length === 0) {
                setGuestProfiles({});
                setGoingProfiles({});
              } else {
                const guestMap: Record<string, UserProfile | null> = {};
                await Promise.all(
                  allGuestPhones.map(async (guestPhone) => {
                    if (cancelled) return;
                    const profile = await loadOrRefreshGuestProfileForPhone(guestPhone, { forceServer: true });
                    if (!cancelled) guestMap[guestPhone] = profile ?? null;
                  }),
                );
                if (cancelled) return;
                setGuestProfiles(guestMap);
                if (goingPhones.length === 0) {
                  setGoingProfiles({});
                } else {
                  const goingMap: Record<string, UserProfile | null> = {};
                  for (const p of goingPhones) {
                    goingMap[p] = guestMap[p] ?? null;
                  }
                  setGoingProfiles(goingMap);
                }
              }
            }
          }
        } catch (err) {
          console.warn("Failed to fetch event:", err);
          if (!cancelled) setLoadState((state) => (state === "ready" ? state : "error"));
        }
      };

      fetchEventData();
      return () => {
        cancelled = true;
      };
    }, [params.id, fetchEventRow, getRsvpsForEvent, getRsvp, loadBringList, reloadKey])
  );

  // Load user phone and existing RSVP on mount / params.id change (fallback when focus effect hasn't run yet)
  useEffect(() => {
    if (!params.id) return;

    const loadUserAndRsvp = async () => {
      const phone = (await onboardingStore.getPhone()) || (await onboardingStore.getProfile())?.phone || "guest";
      setUserPhone(phone);

      const existingStatus = await getRsvp(params.id!, phone);
      setRsvpStatus(existingStatus ?? null);
      if (existingStatus) setShowRsvpOptions(false);
    };
    loadUserAndRsvp();
  }, [params.id, getRsvp]);

  const goingPhoneKey = rsvpsByStatus.going.map((r) => r.user_phone).sort().join(",");
  useEffect(() => {
    const phones = rsvpsByStatus.going.map((r) => r.user_phone);
    if (phones.length === 0) {
      setGoingProfiles({});
      return;
    }
    let cancelled = false;
    (async () => {
      const map: Record<string, UserProfile | null> = {};
      await Promise.all(
        phones.map(async (phone) => {
          if (cancelled) return;
          const profile = await loadOrRefreshGuestProfileForPhone(phone);
          if (!cancelled) map[phone] = profile ?? null;
        })
      );
      if (!cancelled) setGoingProfiles(map);
    })();
    return () => { cancelled = true; };
  }, [goingPhoneKey]);

  // Fetch profiles for all guests (going + pending + maybe + cant) for modal avatars
  const allGuestPhoneKey = [
    ...rsvpsByStatus.going,
    ...rsvpsByStatus.pending,
    ...rsvpsByStatus.maybe,
    ...rsvpsByStatus.cant,
  ]
    .map((r) => r.user_phone)
    .filter((p, i, arr) => arr.indexOf(p) === i)
    .sort()
    .join(",");
  useEffect(() => {
    const phones = allGuestPhoneKey ? allGuestPhoneKey.split(",") : [];
    if (phones.length === 0) {
      setGuestProfiles({});
      return;
    }
    let cancelled = false;
    (async () => {
      const map: Record<string, UserProfile | null> = {};
      await Promise.all(
        phones.map(async (phone) => {
          if (cancelled) return;
          const profile = await loadOrRefreshGuestProfileForPhone(phone);
          if (!cancelled) map[phone] = profile ?? null;
        })
      );
      if (!cancelled) setGuestProfiles(map);
    })();
    return () => { cancelled = true; };
  }, [allGuestPhoneKey]);

  // Refetch going count and RSVPs (e.g. after RSVP change or host approval)
  const refetchGoingCount = useCallback(async () => {
    if (!params.id) return;
    const [{ count }, rsvps] = await Promise.all([
      supabase.from("rsvps").select("*", { count: "exact", head: true }).eq("event_id", params.id).eq("status", "going"),
      getRsvpsForEvent(params.id!),
    ]);
    setGoingCount(count ?? 0);
    setRsvpsByStatus({ going: rsvps.going, pending: rsvps.pending, maybe: rsvps.maybe, cant: rsvps.cant });
  }, [params.id, getRsvpsForEvent]);

  const refetchContribs = useCallback(async () => {
    if (!params.id) return;
    const rsvps = await getRsvpsForEvent(params.id);
    await loadBringList(eventData, userPhone, rsvps.going);
  }, [params.id, eventData, userPhone, getRsvpsForEvent, loadBringList]);

  // Keep latest phone available to the realtime refresh without making it re-subscribe on every phone change.
  const userPhoneRef = useRef(userPhone);
  useEffect(() => {
    userPhoneRef.current = userPhone;
  }, [userPhone]);

  // Reload the event row into eventData (used by realtime when the host edits/cancels).
  const loadEventData = useCallback(async () => {
    if (!params.id) return null;
    let data: SupabaseEvent;
    try {
      data = await fetchEventRow(params.id);
    } catch {
      return null;
    }
    let hostNameForUi = data.host_name || undefined;
    if (data.host_phone) {
      const hostProf = await fetchProfile(data.host_phone);
      if (hostProf?.full_name?.trim()) hostNameForUi = hostProf.full_name.trim();
    }
    const next = mapEventRowToEventData(data, hostNameForUi);
    setEventData(next);
    return next;
  }, [params.id, fetchEventRow]);

  // Single refresh used by the realtime subscription: reloads event, RSVPs, contributions,
  // and this user's own RSVP status. Server is the source of truth here.
  const refreshFromRealtime = useCallback(async () => {
    const id = params.id;
    if (!id) return;
    try {
      const [event, rsvps] = await Promise.all([loadEventData(), getRsvpsForEvent(id)]);
      if (event) await loadBringList(event, userPhoneRef.current, rsvps.going);

      setGoingCount(rsvps.going.length);
      setRsvpsByStatus({ going: rsvps.going, pending: rsvps.pending, maybe: rsvps.maybe, cant: rsvps.cant });

      // Reflect host approve/decline on the current guest without a manual refresh.
      const phone = userPhoneRef.current;
      if (phone && phone !== "guest") {
        const myCant = rsvps.cant.find((r) => r.user_phone === phone);
        let myStatus: RsvpStatus = null;
        if (rsvps.going.some((r) => r.user_phone === phone)) myStatus = "going";
        else if (rsvps.pending.some((r) => r.user_phone === phone)) myStatus = "pending";
        else if (rsvps.maybe.some((r) => r.user_phone === phone)) myStatus = "maybe";
        else if (myCant) myStatus = "cant";
        setRsvpStatus(myStatus);
        setUserPlusOne(rsvps.going.find((r) => r.user_phone === phone)?.plus_one ?? false);
        setUserDeclinedByHost(myCant?.declined_by_host ?? false);
      }
    } catch (err) {
      console.warn("[realtime] refresh failed:", err);
    }
  }, [params.id, loadEventData, getRsvpsForEvent, loadBringList]);

  // A typed address is missing from the row until this viewer may read it. Ask again once
  // they are going or the reveal time has passed.
  const shouldLoadTypedAddress =
    eventData.hasTypedAddress && !eventData.location && canGuestSeeExactLocation && isLocationRevealed;
  useEffect(() => {
    if (!shouldLoadTypedAddress) return;
    loadEventData().catch((err) => console.warn("Failed to load the address:", err));
  }, [shouldLoadTypedAddress, loadEventData]);

  // Subscribe to realtime changes for this event. Coalesce bursts (e.g. event + rsvp updates
  // from a single host action) with a short debounce so we refetch once, not per row.
  useEffect(() => {
    const id = Array.isArray(params.id) ? params.id[0] : params.id;
    if (!id) return;
    let debounce: ReturnType<typeof setTimeout> | null = null;
    const scheduleRefresh = () => {
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => {
        refreshFromRealtime();
      }, 300);
    };
    const unsubscribe = subscribeToEventRealtime(id, scheduleRefresh);
    return () => {
      if (debounce) clearTimeout(debounce);
      unsubscribe();
    };
  }, [params.id, refreshFromRealtime]);

  /** Same uniqueness + chip behavior as Create/Edit — persist immediately on event details. */
  const addHostBringItemIfNew = useCallback(
    async (rawTitle: string): Promise<boolean> => {
      const t = rawTitle.trim();
      if (!t || !params.id) return false;
      if (contributions.some((c) => bringTitleKey(c.title) === bringTitleKey(t))) return true;
      setAddingBringItem(true);
      try {
        await addContribution(params.id, t);
        await refetchContribs();
        return true;
      } catch (err) {
        Alert.alert("The item was not added", err instanceof Error ? err.message : "Try again.");
        return false;
      } finally {
        setAddingBringItem(false);
      }
    },
    [params.id, contributions, addContribution, refetchContribs],
  );

  const clearBringToast = () => {
    if (bringToastTimeoutRef.current) {
      clearTimeout(bringToastTimeoutRef.current);
      bringToastTimeoutRef.current = null;
    }
    setBringToast(null);
  };

  const showBringToast = (contribId: string, itemTitle: string) => {
    clearBringToast();
    setBringToast({ contribId, itemTitle });
    bringToastTimeoutRef.current = setTimeout(() => {
      setBringToast(null);
      bringToastTimeoutRef.current = null;
    }, 5000);
  };

  const undoBringToast = async () => {
    if (!bringToast) return;
    const contribId = bringToast.contribId;
    clearBringToast();
    await assignContribution(contribId, null);
    await refetchContribs();
  };

  const performRemoveRsvp = useCallback(async () => {
    if (!params.id) return;
    rsvpChangeGenerationRef.current += 1;
    try {
      // Items first: the server only lets people who are going change the list.
      if (rsvpStatus === "going") await unassignContributionsForUser(params.id, userPhone);
      await removeRsvp(params.id, userPhone);
      setRsvpStatus(null);
      setShowRsvpOptions(true);
      setUserPlusOne(false);
      await refetchGoingCount();
      await fetchEvents();
      await refetchContribs();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to clear RSVP";
      Alert.alert("Your answer was not removed", message);
    }
  }, [params.id, userPhone, rsvpStatus, removeRsvp, unassignContributionsForUser, refetchGoingCount, fetchEvents, refetchContribs]);

  // Persist RSVP when status changes (guest mode only). Tapping same state again = undo with confirmation.
  // Source of truth: DB (rsvps table). We refetch and sync store so all UI stays correct.
  const handleRsvpChange = async (status: RsvpStatus, itemsConfirmed = false) => {
    if (!status || !params.id) return;

    // Block RSVP if user is not properly onboarded (missing phone)
    if (!userPhone || userPhone === "guest") {
      Alert.alert("Sign in first", "Hosts need to know who is coming.");
      return;
    }

    // Block RSVP on past events
    const eventMs = new Date(eventData.dateTime).getTime();
    if (!Number.isNaN(eventMs) && eventMs < Date.now()) {
      Alert.alert("This event is over", "You can't answer it any more.");
      return;
    }

    const isSameState =
      rsvpStatus === status || (status === "going" && rsvpStatus === "pending");
    if (isSameState) {
      if (rsvpStatus === "pending") {
        Alert.alert(
          "Cancel your request?",
          "Your pending request will be removed.",
          [
            { text: "Keep request", style: "cancel" },
            { text: "Cancel request", style: "destructive", onPress: performRemoveRsvp },
          ]
        );
      } else {
        Alert.alert(
          rsvpStatus === "going" ? "Leave this event?" : "Remove your answer?",
          rsvpStatus === "going" ? `You'll be taken off the guest list.${eventData.approvalRequired ? " To come back, you'll need to ask the host again." : ""}` : "The host will see no answer from you.",
          [
            { text: rsvpStatus === "going" ? "Stay" : "Keep it", style: "cancel" },
            { text: rsvpStatus === "going" ? "Leave" : "Remove", style: "destructive", onPress: performRemoveRsvp },
          ]
        );
      }
      return;
    }

    // If changing away from "going", unassign any contribution items claimed by this user
    const wasGoing = rsvpStatus === "going";
    const willBeGoing = status === "going";

    const mine = contributions.filter((item) => item.assigned_user_phone === userPhone);
    const losesPlace = eventData.approvalRequired;
    if (wasGoing && !willBeGoing && (mine.length > 0 || losesPlace) && !itemsConfirmed) {
      const effects = [
        losesPlace ? "To come back, you'll need to ask the host again." : null,
        mine.length > 0 ? `Someone else will have to bring: ${mine.map((item) => item.title).join(", ")}.` : null,
      ];
      Alert.alert(losesPlace ? "Give up your place?" : "Someone else will have to bring it", effects.filter(Boolean).join(" "), [
        { text: "Stay going", style: "cancel" },
        { text: "Change my answer", onPress: () => void handleRsvpChange(status, true) },
      ]);
      return;
    }

    rsvpChangeGenerationRef.current += 1;
    try {
      // Items first: the server only lets people who are going change the list.
      if (wasGoing && !willBeGoing) await unassignContributionsForUser(params.id, userPhone);
      await submitRsvp(params.id, userPhone, status, typeof params.inviteCode === "string" ? params.inviteCode : undefined);
      const savedStatus = await getRsvp(params.id, userPhone);
      setRsvpStatus(savedStatus ?? status);
      setUserDeclinedByHost(false);
      setShowRsvpOptions(false);
      if (savedStatus !== "going") setUserPlusOne(false);
      await refetchGoingCount();
      await fetchEvents();

      await refetchContribs();

      if ((status === "going" || status === "maybe") && eventData.eventType) {
        recordRsvp(eventData.eventType as EventType, status as "going" | "maybe", userPhone);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save RSVP";
      Alert.alert("Your answer was not saved", message);
    }
  };

  const isCancelled = eventData.status === "cancelled";
  const startsAt = new Date(eventData.dateTime).getTime();
  const isPastEvent = !Number.isNaN(startsAt) && startsAt < Date.now();

  const mapQuery =
    eventData.locationLat != null && eventData.locationLng != null
      ? `${eventData.locationLat},${eventData.locationLng}`
      : encodeURIComponent(eventData.location);

  /** The invite as a message. Returns true when it was copied instead of sent. */
  const shareInvite = async (): Promise<boolean> => {
    const lines: string[] = [eventData.title];
    if (!Number.isNaN(startsAt)) lines.push(formatEventDateForSharing(eventData.dateTime));

    // Anyone can end up with this message, so it only carries a place that every viewer may see.
    const goingOnly = eventData.locationExactAudience !== "all_viewers";
    const locationVisible = isLocationRevealed && !goingOnly;
    if (locationVisible && eventData.location) {
      lines.push(eventData.location, `https://maps.google.com/?q=${mapQuery}`);
    } else if (hasLocation) {
      lines.push(
        goingOnly
          ? "The place is shown in Gthrz to people who are going"
          : "The place will be shown closer to the time",
      );
    }

    const inviteCode = eventData.inviteCode?.trim();
    if (inviteCode) {
      const link = getInviteLink(inviteCode);
      lines.push("", ...(link ? [`Join: ${link}`] : []), `Invite code: ${inviteCode}`);
    }
    lines.push("", "Sent with Gthrz");
    return (await shareText(lines.join("\n").trim())) === "copied";
  };

  const reloadGuests = async () => {
    const rsvps = await getRsvpsForEvent(params.id!);
    setRsvpsByStatus({ going: rsvps.going, pending: rsvps.pending, maybe: rsvps.maybe, cant: rsvps.cant });
    setGoingCount(rsvps.going.length);
  };

  /** Runs a host or guest action and says what went wrong. Returns true when it worked. */
  const attempt = async (failure: string, action: () => Promise<unknown>): Promise<boolean> => {
    try {
      await action();
      return true;
    } catch (err) {
      const known = err instanceof RsvpUserFacingError || err instanceof Error;
      Alert.alert(failure, known ? err.message : "Check your connection and try again.");
      return false;
    }
  };

  const approveGuest = (phone: string) =>
    attempt("They were not added", async () => {
      await approveRsvp(params.id!, phone);
      await reloadGuests();
    });

  const declineGuest = (phone: string) =>
    attempt("Your answer was not saved", async () => {
      await declineRsvp(params.id!, phone);
      await reloadGuests();
    });

  const removeGuest = (phone: string) =>
    attempt("They were not removed", async () => {
      await removeRsvp(params.id!, phone);
      await unassignContributionsForUser(params.id!, phone);
      await reloadGuests();
      await refetchContribs();
    });

  const removeGuestExtra = (phone: string) =>
    attempt("The extra guest was not removed", async () => {
      await setPlusOne(params.id!, phone, false);
      await refetchGoingCount();
    });

  const saveMyExtra = async (bringing: boolean) => {
    setUserPlusOne(bringing);
    try {
      await setPlusOne(params.id!, userPhone, bringing);
      await refetchGoingCount();
    } catch (err) {
      setUserPlusOne(!bringing);
      const full = err instanceof Error && /full/i.test(err.message);
      if (full) Alert.alert("There is no room for one more", "The event is full.");
      else Alert.alert("That was not saved", "Check your connection and try again.");
    }
  };

  const callOff = (reason: string) =>
    attempt("The event was not cancelled", async () => {
      const cancellationReason = reason.trim() || null;
      await cancelEvent(params.id!, cancellationReason);
      setEventData((prev) => ({ ...prev, status: "cancelled", cancellationReason }));
    });

  const giveItem = async (id: string, phone: string | null) => {
    const item = contributions.find((c) => c.id === id);
    const saved = await attempt("That was not saved", async () => {
      await assignContribution(id, phone);
      await refetchContribs();
    });
    if (!saved || isHostMode) return;
    if (phone) showBringToast(id, item?.title ?? "");
    else clearBringToast();
  };

  const toggleItemDone = (id: string, done: boolean) =>
    attempt("That was not saved", async () => {
      await toggleContributionStatus(id, done ? "done" : "open");
      await refetchContribs();
    });

  const removeItem = (id: string) =>
    attempt("The item was not removed", async () => {
      await removeContribution(id);
      await refetchContribs();
    });

  return {
    id: params.id ?? "",
    loadState,
    reload: () => {
      setLoadState("loading");
      setReloadKey((key) => key + 1);
    },
    eventData,
    isHostMode,
    isCancelled,
    isPastEvent,
    userPhone,
    mapQuery,
    // place
    hasLocation,
    showLocationText,
    isLocationRevealed,
    /** Reads inside a sentence: "tomorrow, 8 AM", "Saturday 2 Jan, 8 AM". */
    revealTime:
      revealAt === null
        ? null
        : formatEventDate(new Date(revealAt).toISOString()).replace(/^(Today|Tonight|Tomorrow)/, (word) => word.toLowerCase()),
    canGuestSeeExactLocation,
    // answers
    rsvpStatus,
    userDeclinedByHost,
    showRsvpOptions,
    setShowRsvpOptions,
    answer: (status: RsvpStatus) => handleRsvpChange(status),
    userPlusOne,
    saveMyExtra,
    // guests
    seesGuests,
    attendanceCount,
    capacity: hasCapacity ? capacityNumber : null,
    plusOneCount,
    rsvpsByStatus,
    guestProfiles,
    goingProfiles,
    approveGuest,
    declineGuest,
    removeGuest,
    removeGuestExtra,
    // bring list
    contributions,
    bringGuestCanInteract,
    addingBringItem,
    addBringItem: addHostBringItemIfNew,
    giveItem,
    toggleItemDone,
    removeItem,
    bringToast,
    undoBringToast,
    // event
    shareInvite,
    callOff,
  };
}

export type EventDetails = ReturnType<typeof useEventDetails>;
