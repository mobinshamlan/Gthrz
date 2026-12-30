import { useCallback, useEffect, useState } from "react";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { EventListScreen } from "../../src/components/EventListScreen";
import type { SortOption } from "../../src/components/SortSheet";
import { onboardingStore } from "../../src/state/onboardingStore";
import { useEvents, type Event } from "../../src/state/eventsStore";
import { areSamePhone } from "../../src/utils/phone";

type Segment = "upcoming" | "past";

export default function GoingScreen() {
  const { segment } = useLocalSearchParams<{ segment?: Segment }>();
  const segmentVal = (segment ?? "upcoming") as Segment;
  const isPast = segmentVal === "past";
  const defaultSort: SortOption = isPast ? "newest" : "soonest";

  const { events: eventsFromStore, loading, fetchEvents } = useEvents();
  const events = eventsFromStore ?? [];
  const [userPhone, setUserPhone] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>(defaultSort);

  useFocusEffect(
    useCallback(() => {
      onboardingStore.getPhone().then((ph) => setUserPhone(ph || ""));
      fetchEvents();
    }, [fetchEvents])
  );

  useEffect(() => {
    const keep = (v: SortOption) => ["cancelled", "going", "pending"].includes(v);
    if (segmentVal === "past") setSortBy((prev) => (keep(prev) ? prev : "newest"));
    else setSortBy((prev) => (keep(prev) ? prev : "soonest"));
  }, [segmentVal]);

  const nowMs = Date.now();
  const valid = events.filter((e): e is Event => Boolean(e?.id && e?.dateTime));
  const bySegment = valid.filter((e) => {
    const ms = new Date(e.dateTime).getTime();
    return isPast ? ms < nowMs : ms >= nowMs;
  });
  const goingPending = bySegment.filter((e) => {
    const isGuest = !areSamePhone(e.hostPhone, userPhone);
    const rsvp = e.attendingStatus === "going" || e.attendingStatus === "pending"
      || (e.attendingStatus === "cant" && e.declinedByHost);
    return isGuest && rsvp;
  });
  // Same idea as Hosting: list includes cancelled (still visible); count uses active-only for "upcoming".
  const goingPendingFiltered = (() => {
    if (sortBy === "cancelled") return goingPending.filter((e) => e.status === "cancelled");
    if (sortBy === "going") return goingPending.filter((e) => e.attendingStatus === "going");
    if (sortBy === "pending") return goingPending.filter((e) => e.attendingStatus === "pending");
    return goingPending;
  })();
  const bySearch = searchQuery.trim()
    ? goingPendingFiltered.filter((e) =>
        e.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : goingPendingFiltered;
  const sorted = [...bySearch].sort((a, b) => {
    if (isPast) {
      return new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime();
    }
    const aActive = a.status !== "cancelled";
    const bActive = b.status !== "cancelled";
    if (aActive !== bActive) return aActive ? -1 : 1;
    return new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime();
  });

  const upcomingActiveCount = sorted.filter((e) => e.status !== "cancelled").length;
  const countLabel =
    segmentVal === "upcoming"
      ? `${upcomingActiveCount} coming up${sorted.length > upcomingActiveCount ? `, ${sorted.length - upcomingActiveCount} cancelled` : ""}`
      : `${sorted.length} event${sorted.length === 1 ? "" : "s"}`;

  return (
    <EventListScreen
      title="Going"
      events={sorted}
      userPhone={userPhone}
      loading={loading}
      past={isPast}
      countLabel={countLabel}
      search={searchQuery}
      onSearch={setSearchQuery}
      sort={sortBy}
      usualSort={defaultSort}
      onSort={setSortBy}
      sortSheet={{ showCancelledOption: true, showGoingPendingOptions: true }}
      empty={{
        title: "No invites yet",
        text: "Open an invite from a friend, or find something public near you.",
        action: { label: "Discover events", icon: "search", onPress: () => router.replace("/discover") },
      }}
    />
  );
}
