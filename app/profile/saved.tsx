import { useCallback, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { EventListScreen } from "../../src/components/EventListScreen";
import type { SortOption } from "../../src/components/SortSheet";
import { useEvents, type Event } from "../../src/state/eventsStore";
import { useFavorites } from "../../src/state/favoritesStore";
import { onboardingStore } from "../../src/state/onboardingStore";
import { compareEventsDefaultChronological } from "../../src/utils/eventListOrdering";

export default function SavedScreen() {
  const { favoriteIds } = useFavorites();
  const { events, fetchEvents, fetchPublicEvents } = useEvents();
  const [publicEvents, setPublicEvents] = useState<Event[]>([]);
  const [userPhone, setUserPhone] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("soonest");
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      (async () => {
        const phone = (await onboardingStore.getPhone()) || "";
        if (!active) return;
        setUserPhone(phone);
        await fetchEvents();
        const publics = await fetchPublicEvents();
        if (active) {
          setPublicEvents(publics);
          setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [fetchEvents, fetchPublicEvents])
  );

  const eventsById = new Map<string, Event>([...publicEvents, ...events].map((e) => [e.id, e]));
  const savedEvents = [...eventsById.values()].filter((e) => favoriteIds.has(e.id));

  const bySearch = searchQuery.trim()
    ? savedEvents.filter((e) =>
        e.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : savedEvents;

  const sorted = [...bySearch].sort((a, b) => {
    if (sortBy === "soonest") {
      return compareEventsDefaultChronological(a, b, Date.now());
    }
    const tA =
      a.createdAt && a.createdAt !== ""
        ? new Date(a.createdAt).getTime()
        : new Date(a.dateTime).getTime();
    const tB =
      b.createdAt && b.createdAt !== ""
        ? new Date(b.createdAt).getTime()
        : new Date(b.dateTime).getTime();
    return tB - tA;
  });

  return (
    <EventListScreen
      title="Saved"
      events={sorted}
      userPhone={userPhone}
      loading={loading}
      search={searchQuery}
      onSearch={setSearchQuery}
      sort={sortBy}
      usualSort="soonest"
      onSort={setSortBy}
      empty={{
        title: "Nothing saved",
        text: "Tap the heart on an event and it waits for you here.",
        action: { label: "Discover events", icon: "search", onPress: () => router.replace("/discover") },
      }}
    />
  );
}
