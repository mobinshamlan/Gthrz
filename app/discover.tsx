import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { AppButton } from "../src/components/AppButton";
import { EventCard } from "../src/components/EventCard";
import { JoinWithCodeModal } from "../src/components/JoinWithCodeModal";
import { SortSheet, type SortOption } from "../src/components/SortSheet";
import { TabScreen, useTabPadding } from "../src/components/TabScreen";
import { EmptyState } from "../src/components/ui/EmptyState";
import { LoadingCards } from "../src/components/ui/Loading";
import { SearchBar } from "../src/components/ui/SearchBar";
import { TitleMark } from "../src/components/ui/TitleMark";
import { useLayout } from "../src/hooks/useLayout";
import type { EventType } from "../src/lib/supabase";
import { useEvents, type Event } from "../src/state/eventsStore";
import { onboardingStore } from "../src/state/onboardingStore";
import { spacing } from "../src/theme/spacing";
import { areSamePhone } from "../src/utils/phone";
import { recordEventView, recordJoinWithCode } from "../src/utils/preferences";

/** Main feed: first batch + each scroll load */
const DISCOVER_INITIAL_COUNT = 12;
const DISCOVER_PAGE_SIZE = 12;

function compareDiscoverSoonest(a: Event, b: Event, goingCounts: Record<string, number>): number {
  const da = new Date(a.dateTime).getTime();
  const db = new Date(b.dateTime).getTime();
  if (da !== db) return da - db;
  const ca = goingCounts[a.id] ?? 0;
  const cb = goingCounts[b.id] ?? 0;
  if (ca !== cb) return cb - ca;
  const ta = new Date(a.createdAt || a.dateTime).getTime();
  const tb = new Date(b.createdAt || b.dateTime).getTime();
  return tb - ta;
}

function compareDiscoverNewest(a: Event, b: Event, goingCounts: Record<string, number>): number {
  const ta = new Date(a.createdAt || a.dateTime).getTime();
  const tb = new Date(b.createdAt || b.dateTime).getTime();
  if (ta !== tb) return tb - ta;
  const da = new Date(a.dateTime).getTime();
  const db = new Date(b.dateTime).getTime();
  if (da !== db) return da - db;
  const ca = goingCounts[a.id] ?? 0;
  const cb = goingCounts[b.id] ?? 0;
  return cb - ca;
}

export default function DiscoverScreen() {
  const { wide, contentWidth } = useLayout();
  const pad = useTabPadding();
  const columns = wide ? 4 : 2;
  const gap = wide ? spacing.xxl : spacing.lg;
  const cardWidth = Math.floor((contentWidth - gap * (columns - 1)) / columns);

  const { fetchPublicEvents, getGoingCountsForEventIds, events: userEvents, fetchEvents } = useEvents();
  const [publicEvents, setPublicEvents] = useState<Event[]>([]);
  const [goingCounts, setGoingCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [listVisibleCount, setListVisibleCount] = useState(DISCOVER_INITIAL_COUNT);
  const userEventsById = new Map((userEvents ?? []).map((e) => [e.id, e]));

  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("soonest");

  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showSortModal, setShowSortModal] = useState(false);
  const [userPhone, setUserPhone] = useState<string>("");

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);

      (async () => {
        const phone = (await onboardingStore.getPhone()) ?? "";
        if (!active) return;
        setUserPhone(phone);
        const [events] = await Promise.all([fetchPublicEvents(), fetchEvents()]);
        if (!active) return;
        const ids = events.map((e) => e.id);
        const counts = await getGoingCountsForEventIds(ids);
        if (active) {
          setPublicEvents(events);
          setGoingCounts(counts);
          setListVisibleCount(DISCOVER_INITIAL_COUNT);
          setLoading(false);
        }
      })();

      return () => {
        active = false;
      };
    }, [fetchPublicEvents, fetchEvents, getGoingCountsForEventIds])
  );

  useEffect(() => {
    setListVisibleCount(DISCOVER_INITIAL_COUNT);
  }, [searchQuery, sortBy]);

  const handleEventPress = (event: Event) => {
    if (event.eventType) recordEventView(event.eventType, userPhone);
    router.push({
      pathname: "/events/[id]",
      params: { id: event.id },
    });
  };

  /** Public, upcoming, active (not cancelled), not hosted by current user; search; sorted for Discover */
  const discoverSortedEvents = useMemo(() => {
    const nowMs = Date.now();
    let filtered = publicEvents.filter((e) => e.visibility === "public");
    filtered = filtered.filter((e) => e.status !== "cancelled");
    filtered = filtered.filter((e) => new Date(e.dateTime).getTime() >= nowMs);
    if (userPhone.length > 0) {
      filtered = filtered.filter((e) => !areSamePhone(e.hostPhone, userPhone));
    }
    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();
      filtered = filtered.filter((event) => {
        const title = event.title.toLowerCase();
        const location = (event.location || "").toLowerCase();
        return title.includes(query) || location.includes(query);
      });
    }
    const cmp =
      sortBy === "soonest"
        ? (a: Event, b: Event) => compareDiscoverSoonest(a, b, goingCounts)
        : (a: Event, b: Event) => compareDiscoverNewest(a, b, goingCounts);
    return [...filtered].sort(cmp);
  }, [publicEvents, userPhone, searchQuery, sortBy, goingCounts]);

  const totalMatching = discoverSortedEvents.length;

  const displayedEvents = useMemo(() => {
    return discoverSortedEvents.slice(0, listVisibleCount);
  }, [discoverSortedEvents, listVisibleCount]);

  const showShowMore = !loading && totalMatching > displayedEvents.length;

  const handleShowMore = useCallback(() => {
    const nextCount = Math.min(listVisibleCount + DISCOVER_PAGE_SIZE, discoverSortedEvents.length);
    setListVisibleCount(nextCount);
  }, [listVisibleCount, discoverSortedEvents.length]);

  return (
    <TabScreen active="discover">
      <FlatList
        key={columns}
        data={loading && publicEvents.length === 0 ? [] : displayedEvents}
        keyExtractor={(item) => item.id}
        numColumns={columns}
        columnWrapperStyle={{ gap, marginBottom: spacing.xxl }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ width: contentWidth, alignSelf: "center", paddingTop: pad.top, paddingBottom: pad.bottom }}
        ListHeaderComponent={
          <View style={{ gap: spacing.xl, paddingBottom: spacing.xl }}>
            <TitleMark title="Discover" role="header" width={wide ? 520 : contentWidth} height={wide ? 84 : 68} />
            <View style={{ flexDirection: wide ? "row" : "column", gap: spacing.md }}>
              <View style={{ flex: wide ? 1 : undefined }}>
                <SearchBar
                  value={searchQuery}
                  onChange={setSearchQuery}
                  placeholder="Search by name or place"
                  onSort={() => setShowSortModal(true)}
                  sorted={sortBy !== "soonest"}
                />
              </View>
              {wide ? (
                <AppButton title="Join with a code" icon="keypad-outline" variant="secondary" onPress={() => setShowJoinModal(true)} />
              ) : null}
            </View>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <LoadingCards width={cardWidth} count={columns * 2} gap={gap} />
          ) : searchQuery.trim() ? (
            <EmptyState
              title="No match"
              text={`Nothing public fits “${searchQuery.trim()}”.`}
              action={{ label: "Clear search", onPress: () => setSearchQuery("") }}
            />
          ) : (
            <EmptyState
              title="All quiet"
              text="There are no public events right now. Got an invite code from someone?"
              action={{ label: "Join with a code", icon: "keypad-outline", onPress: () => setShowJoinModal(true) }}
            />
          )
        }
        ListFooterComponent={
          showShowMore ? <AppButton title="Show more" variant="secondary" onPress={handleShowMore} style={{ alignSelf: "center" }} /> : null
        }
        renderItem={({ item: event }) => (
          <EventCard
            showPlace
            event={userEventsById.get(event.id) ?? event}
            userPhone={userPhone}
            width={cardWidth}
            onPress={() => handleEventPress(event)}
          />
        )}
      />

      <JoinWithCodeModal
        visible={showJoinModal}
        onClose={() => setShowJoinModal(false)}
        onJoined={(id, eventType, inviteCode) => {
          if (eventType && userPhone) recordJoinWithCode(eventType as EventType, userPhone);
          router.push({ pathname: "/events/[id]", params: { id, inviteCode } });
        }}
      />
      <SortSheet visible={showSortModal} onClose={() => setShowSortModal(false)} value={sortBy} onSelect={setSortBy} />
    </TabScreen>
  );
}
