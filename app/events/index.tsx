import { useCallback, useState } from "react";
import { ScrollView, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { AppButton } from "../../src/components/AppButton";
import { EventRow } from "../../src/components/EventRow";
import { HomeSectionHeader } from "../../src/components/HomeSectionHeader";
import { JoinWithCodeModal } from "../../src/components/JoinWithCodeModal";
import { TabScreen, useTabPadding } from "../../src/components/TabScreen";
import { EmptyState, ErrorState } from "../../src/components/ui/EmptyState";
import { LoadingRows } from "../../src/components/ui/Loading";
import { Segments } from "../../src/components/ui/Segments";
import { TitleMark } from "../../src/components/ui/TitleMark";
import { useLayout } from "../../src/hooks/useLayout";
import { useEvents, type Event } from "../../src/state/eventsStore";
import { onboardingStore } from "../../src/state/onboardingStore";
import { spacing } from "../../src/theme/spacing";
import { openEvent } from "../../src/utils/openEvent";
import { areSamePhone } from "../../src/utils/phone";

/** Enough to see what is coming; the rest is one tap away. */
const SHOWN = 4;

type Segment = "upcoming" | "past";

export default function EventsScreen() {
  const { events: eventsFromStore, loading, error, fetchEvents } = useEvents();
  const events = eventsFromStore ?? [];
  const [userPhone, setUserPhone] = useState<string>("");
  const [segment, setSegment] = useState<Segment>("upcoming");
  const [showJoinModal, setShowJoinModal] = useState(false);
  const { wide, contentWidth } = useLayout();
  const pad = useTabPadding();

  useFocusEffect(
    useCallback(() => {
      const load = async () => {
        const phone = (await onboardingStore.getPhone()) || "";
        setUserPhone(phone);
        fetchEvents();
      };
      load();
    }, [fetchEvents])
  );

  const nowMs = Date.now();

  const validEvents = events.filter((e): e is Event => Boolean(e?.id && e?.dateTime));

  const sortUpcoming = (a: Event, b: Event) => {
    const aActive = a.status !== "cancelled";
    const bActive = b.status !== "cancelled";
    if (aActive !== bActive) return aActive ? -1 : 1;
    return new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime();
  };

  const upcomingHosting = validEvents
    .filter((e) => {
      const isFuture = new Date(e.dateTime).getTime() >= nowMs;
      return isFuture && areSamePhone(e.hostPhone, userPhone);
    })
    .sort(sortUpcoming);

  const upcomingGoingOrPending = validEvents
    .filter((e) => {
      const isFuture = new Date(e.dateTime).getTime() >= nowMs;
      const isGuest = !areSamePhone(e.hostPhone, userPhone);
      const rsvp = e.attendingStatus === "going" || e.attendingStatus === "pending";
      return isFuture && isGuest && rsvp;
    })
    .sort(sortUpcoming);

  // A maybe or a no stays in reach until the day, in case plans change.
  const otherInvites = validEvents
    .filter(
      (e) =>
        new Date(e.dateTime).getTime() >= nowMs &&
        !areSamePhone(e.hostPhone, userPhone) &&
        (e.attendingStatus === "maybe" || e.attendingStatus === "cant"),
    )
    .sort(sortUpcoming);

  const past = validEvents
    .filter((e) => new Date(e.dateTime).getTime() < nowMs)
    .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());

  const columns = wide ? 2 : 1;
  const rowWidth = Math.floor((contentWidth - (columns - 1) * spacing.xxxl) / columns);
  const rows = (list: Event[], isPast = false) => (
    <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: spacing.xxxl, rowGap: spacing.xl }}>
      {list.map((event) => (
        <EventRow key={event.id} event={event} userPhone={userPhone} width={rowWidth} past={isPast} onPress={() => openEvent(event)} />
      ))}
    </View>
  );
  const seeAll = (path: "/events/hosting" | "/events/going") => ({
    label: "See all",
    onPress: () => router.push({ pathname: path, params: { segment } }),
  });
  const firstLoad = loading && events.length === 0;
  const nothingComing = upcomingHosting.length === 0 && upcomingGoingOrPending.length === 0 && otherInvites.length === 0;

  return (
    <TabScreen active="events">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ width: contentWidth, alignSelf: "center", paddingTop: pad.top, paddingBottom: pad.bottom, gap: spacing.xl }}
      >
        <TitleMark title="Your events" role="header" width={wide ? 520 : contentWidth} height={wide ? 84 : 68} maxRows={1} />
        <Segments
          label="Which events"
          value={segment}
          onChange={setSegment}
          options={[
            { value: "upcoming", label: "Coming up" },
            { value: "past", label: "Past" },
          ]}
        />

        {error ? (
          <ErrorState text="Your events did not load. Check your connection." onRetry={fetchEvents} />
        ) : firstLoad ? (
          <LoadingRows />
        ) : segment === "past" ? (
          past.length > 0 ? (
            rows(past, true)
          ) : (
            <EmptyState title="No memories yet" text="Events move here once they are over." />
          )
        ) : nothingComing ? (
          <EmptyState
            quiet
            title="Nothing on"
            text="Start an event, or join one with the code its host sent you."
            action={{ label: "Create an event", icon: "add", onPress: () => router.push("/events/create") }}
            second={{ label: "Join with a code", icon: "keypad-outline", onPress: () => setShowJoinModal(true) }}
          />
        ) : (
          <View style={{ gap: spacing.xxxl }}>
            {upcomingHosting.length > 0 ? (
              <View style={{ gap: spacing.md }}>
                <HomeSectionHeader title="Hosting" action={upcomingHosting.length > SHOWN ? seeAll("/events/hosting") : undefined} />
                {rows(upcomingHosting.slice(0, SHOWN))}
              </View>
            ) : null}
            {upcomingGoingOrPending.length > 0 ? (
              <View style={{ gap: spacing.md }}>
                <HomeSectionHeader title="Going" action={upcomingGoingOrPending.length > SHOWN ? seeAll("/events/going") : undefined} />
                {rows(upcomingGoingOrPending.slice(0, SHOWN))}
              </View>
            ) : null}
            {otherInvites.length > 0 ? (
              <View style={{ gap: spacing.md }}>
                <HomeSectionHeader title="Other invites" />
                {rows(otherInvites)}
              </View>
            ) : null}
            <AppButton
              title="Join with a code"
              icon="keypad-outline"
              variant="secondary"
              onPress={() => setShowJoinModal(true)}
              style={{ alignSelf: "flex-start" }}
            />
          </View>
        )}
      </ScrollView>

      <JoinWithCodeModal
        visible={showJoinModal}
        onClose={() => setShowJoinModal(false)}
        onJoined={(id, _eventType, inviteCode) => {
          setShowJoinModal(false);
          fetchEvents();
          router.push({ pathname: "/events/[id]", params: { id, inviteCode } });
        }}
      />
    </TabScreen>
  );
}
