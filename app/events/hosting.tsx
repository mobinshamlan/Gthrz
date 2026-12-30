import { useCallback, useEffect, useState } from "react";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { EventListScreen } from "../../src/components/EventListScreen";
import type { SortOption } from "../../src/components/SortSheet";
import { onboardingStore } from "../../src/state/onboardingStore";
import { useEvents, type Event } from "../../src/state/eventsStore";
import { areSamePhone } from "../../src/utils/phone";

type Segment = "upcoming" | "past";

export default function HostingScreen() {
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
    if (segmentVal === "past") setSortBy((prev) => (prev === "cancelled" ? "cancelled" : "newest"));
    else setSortBy((prev) => (prev === "cancelled" ? "cancelled" : "soonest"));
  }, [segmentVal]);

  const nowMs = Date.now();
  const valid = events.filter((e): e is Event => Boolean(e?.id && e?.dateTime));
  const bySegment = valid.filter((e) => {
    const ms = new Date(e.dateTime).getTime();
    return isPast ? ms < nowMs : ms >= nowMs;
  });
  const hosting = bySegment.filter((e) => areSamePhone(e.hostPhone, userPhone));
  const hostingFiltered =
    sortBy === "cancelled" ? hosting.filter((e) => e.status === "cancelled") : hosting;
  const bySearch = searchQuery.trim()
    ? hostingFiltered.filter((e) =>
        e.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : hostingFiltered;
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
      title="Hosting"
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
      sortSheet={{ showCancelledOption: true }}
      empty={{
        title: "Your first event",
        text: "Pick a photo, a name and a time. You can invite people a minute later.",
        action: { label: "Create an event", icon: "add", onPress: () => router.push("/events/create") },
      }}
    />
  );
}
