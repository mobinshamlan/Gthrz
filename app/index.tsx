import { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { AppButton } from "../src/components/AppButton";
import { EventCard, describeEvent } from "../src/components/EventCard";
import { EventRow } from "../src/components/EventRow";
import { HomeSectionHeader } from "../src/components/HomeSectionHeader";
import { JoinWithCodeModal } from "../src/components/JoinWithCodeModal";
import { LogoWord } from "../src/components/LogoWord";
import { TabScreen, useTabPadding } from "../src/components/TabScreen";
import { Cover } from "../src/components/ui/Cover";
import { EmptyState, ErrorState } from "../src/components/ui/EmptyState";
import { LoadingRows } from "../src/components/ui/Loading";
import { StatusText } from "../src/components/ui/StatusText";
import { TitleMark } from "../src/components/ui/TitleMark";
import { useLayout } from "../src/hooks/useLayout";
import { syncCurrentProfileFromServer } from "../src/lib/auth";
import type { EventType } from "../src/lib/supabase";
import { useEvents, type Event } from "../src/state/eventsStore";
import { onboardingStore } from "../src/state/onboardingStore";
import { colors } from "../src/theme/colors";
import { radius } from "../src/theme/radius";
import { spacing } from "../src/theme/spacing";
import { typography } from "../src/theme/typography";
import { compareEventsDefaultChronological } from "../src/utils/eventListOrdering";
import { getEventStatus } from "../src/utils/eventStatusPill";
import { formatEventDate } from "../src/utils/formatEventDate";
import { openEvent } from "../src/utils/openEvent";
import { waitingInvite } from "../src/utils/inviteLink";
import { areSamePhone } from "../src/utils/phone";
import { getTopPreferencedTypes, recordEventView, recordJoinWithCode } from "../src/utils/preferences";

export default function Home() {
  const { wide, gutter, contentWidth, height } = useLayout();
  const pad = useTabPadding();
  const [userPhone, setUserPhone] = useState<string>("");
  const { events: upNextEvents, loading, error, fetchEvents, fetchPublicEvents } = useEvents();
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [publicEvents, setPublicEvents] = useState<Event[]>([]);
  const [topPreferencedTypes, setTopPreferencedTypes] = useState<EventType[]>([]);

  useFocusEffect(
    useCallback(() => {
      const invite = waitingInvite.take();
      if (invite) router.push(`/join/${invite}`);
      void syncCurrentProfileFromServer();
      fetchEvents();
      onboardingStore.getPhone().then((ph) => {
        const phone = ph || "";
        setUserPhone(phone);
        Promise.all([fetchPublicEvents(), getTopPreferencedTypes(phone, 5)]).then(([events, types]) => {
          setPublicEvents(events);
          setTopPreferencedTypes(types);
        });
      });
    }, [fetchEvents, fetchPublicEvents])
  );

  const now = Date.now();
  const userEventsById = new Map(upNextEvents.map((e) => [e.id, e]));

  const upNextFiltered = upNextEvents.filter((e) => {
    const startMs = new Date(e.dateTime).getTime();
    if (Number.isNaN(startMs) || startMs < now) return false;
    return (
      e.status !== "cancelled" &&
      (areSamePhone(e.hostPhone, userPhone) ||
        e.attendingStatus === "going" ||
        e.attendingStatus === "pending" ||
        (e.attendingStatus === "cant" && e.declinedByHost))
    );
  });

  // Someone who planned to come must hear about it here, not find the event gone.
  const calledOff = upNextEvents.filter(
    (e) =>
      e.status === "cancelled" &&
      new Date(e.dateTime).getTime() >= now &&
      !areSamePhone(e.hostPhone, userPhone) &&
      (e.attendingStatus === "going" || e.attendingStatus === "pending" || e.attendingStatus === "maybe"),
  );

  const upNextIds = new Set(upNextFiltered.map((e) => e.id));
  const upNextSorted = [...upNextFiltered].sort((a, b) => compareEventsDefaultChronological(a, b, now));

  const recommendedEvents = (() => {
    if (topPreferencedTypes.length === 0) return [];
    const futurePublic = publicEvents.filter((e) => {
      const t = new Date(e.dateTime).getTime();
      return (
        !Number.isNaN(t) &&
        t >= now &&
        e.status !== "cancelled" &&
        !upNextIds.has(e.id)
      );
    });
    const pickFromType = (type: EventType, count: number): Event[] =>
      futurePublic
        .filter((e) => e.eventType === type)
        .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime())
        .slice(0, count);
    const seen = new Set<string>();
    const result: Event[] = [];
    const add = (picks: Event[]) => {
      for (const e of picks) {
        if (!seen.has(e.id)) { seen.add(e.id); result.push(e); }
      }
    };
    if (topPreferencedTypes.length >= 2) {
      add(pickFromType(topPreferencedTypes[0], 2));
      add(pickFromType(topPreferencedTypes[1], 1));
    } else {
      add(pickFromType(topPreferencedTypes[0], 3));
    }
    return result;
  })();

  const featuredEvents = publicEvents
    .filter((e) => {
      const t = new Date(e.dateTime).getTime();
      return !Number.isNaN(t) && t >= now && e.status !== "cancelled" && !upNextIds.has(e.id);
    })
    .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime())
    .slice(0, 8);

  const [next, ...later] = upNextSorted;
  const publicPicks = recommendedEvents.length > 0 ? recommendedEvents : featuredEvents;
  const firstLoad = loading && upNextEvents.length === 0;
  const cardWidth = wide ? 210 : 168;
  const rowColumns = wide ? 2 : 1;
  const rowWidth = Math.floor((contentWidth - (rowColumns - 1) * spacing.xxxl) / rowColumns);

  return (
    <TabScreen active="home">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: pad.bottom }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: wide ? "flex-end" : "space-between",
            width: contentWidth,
            alignSelf: "center",
            paddingTop: pad.top,
            paddingBottom: spacing.lg,
          }}
        >
          {wide ? null : <LogoWord size={44} />}
          <AppButton title="Join with a code" icon="keypad-outline" variant="secondary" size="sm" onPress={() => setShowJoinModal(true)} />
        </View>

        {error ? (
          <View style={{ width: contentWidth, alignSelf: "center", paddingBottom: spacing.xxl }}>
            <ErrorState text="Your events did not load. Check your connection." onRetry={fetchEvents} />
          </View>
        ) : null}

        {calledOff.length > 0 ? (
          <View style={{ width: contentWidth, alignSelf: "center", paddingBottom: spacing.lg, gap: spacing.sm }}>
            {calledOff.map((event) => (
              <Pressable
                key={event.id}
                onPress={() => openEvent(event)}
                accessibilityRole="button"
                style={({ pressed }) => ({ minHeight: 44, borderLeftWidth: 3, borderLeftColor: colors.error, paddingLeft: spacing.lg, gap: 2, opacity: pressed ? 0.7 : 1 })}
              >
                <Text style={{ fontSize: typography.sizes.md, fontWeight: typography.weights.bold, color: colors.error }}>{event.title} is cancelled</Text>
                <Text numberOfLines={2} style={{ fontSize: typography.sizes.sm, lineHeight: 20, color: colors.textMuted }}>
                  {[`It was ${formatEventDate(event.dateTime).replace(/^(Today|Tonight|Tomorrow)/, (word) => word.toLowerCase())}.`, event.cancellationReason].filter(Boolean).join(" ")}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {next ? (
          <NextEvent event={next} userPhone={userPhone} width={contentWidth} gutter={gutter} wide={wide} screenHeight={height} />
        ) : firstLoad ? (
          <View style={{ width: contentWidth, alignSelf: "center" }}>
            <LoadingRows count={3} />
          </View>
        ) : error ? null : (
          <View style={{ width: contentWidth, alignSelf: "center" }}>
            <EmptyState
              quiet
              title="No plans yet"
              text="Start something, or open an invite with the code your host sent you."
              action={{ label: "Create an event", icon: "add", onPress: () => router.push("/events/create") }}
            />
          </View>
        )}

        {later.length > 0 ? (
          <View style={{ width: contentWidth, alignSelf: "center", marginTop: spacing.xxxl, gap: spacing.md }}>
            <HomeSectionHeader title="After that" action={{ label: "All events", onPress: () => router.push("/events") }} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: spacing.xxxl, rowGap: spacing.xl }}>
              {later.slice(0, 4).map((event) => (
                <EventRow key={event.id} event={event} userPhone={userPhone} width={rowWidth} onPress={() => openEvent(event)} />
              ))}
            </View>
          </View>
        ) : null}

        {publicPicks.length > 0 ? (
          <View style={{ marginTop: spacing.xxxxl, gap: spacing.md }}>
            <View style={{ width: contentWidth, alignSelf: "center" }}>
              <HomeSectionHeader title="Open to everyone" action={{ label: "See all", onPress: () => router.push("/discover") }} />
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              snapToInterval={cardWidth + spacing.lg}
              contentContainerStyle={{ gap: spacing.lg, paddingHorizontal: gutter }}
            >
              {publicPicks.map((event) => (
                <EventCard
                  key={event.id}
                  event={userEventsById.get(event.id) ?? event}
                  userPhone={userPhone}
                  width={cardWidth}
                  onPress={() => {
                    if (event.eventType) recordEventView(event.eventType, userPhone);
                    router.push({ pathname: "/events/[id]", params: { id: event.id } });
                  }}
                />
              ))}
            </ScrollView>
          </View>
        ) : null}
      </ScrollView>

      <JoinWithCodeModal
        visible={showJoinModal}
        onClose={() => setShowJoinModal(false)}
        onJoined={(id, eventType, inviteCode) => {
          if (eventType && userPhone) recordJoinWithCode(eventType as EventType, userPhone);
          router.push({ pathname: "/events/[id]", params: { id, inviteCode } });
        }}
      />
    </TabScreen>
  );
}

interface NextEventProps {
  event: Event;
  userPhone: string;
  width: number;
  gutter: number;
  wide: boolean;
  screenHeight: number;
}

/** The next thing you are part of, as big as the screen allows. */
function NextEvent({ event, userPhone, width, gutter, wide, screenHeight }: NextEventProps) {
  const status = getEventStatus(event, userPhone);
  const photoWidth = wide ? width : width + gutter * 2;
  const photoHeight = wide ? 420 : Math.round(Math.min(photoWidth * 0.98, screenHeight * 0.46));
  const markWidth = wide ? Math.min(560, width - 80) : width;
  return (
    <Pressable
      onPress={() => openEvent(event)}
      accessibilityRole="button"
      accessibilityLabel={`Next: ${describeEvent(event, userPhone)}`}
      style={({ pressed }) => ({ alignSelf: "center", width: photoWidth, opacity: pressed ? 0.85 : 1 })}
    >
      <Cover {...event} width={photoWidth} height={photoHeight} radius={wide ? radius.xs : 0} />
      <LinearGradient
        colors={["rgba(20,18,19,0)", "rgba(20,18,19,0.86)", colors.background]}
        locations={[0, wide ? 0.62 : 0.72, 1]}
        style={{ position: "absolute", left: 0, right: 0, top: photoHeight * (wide ? 0.25 : 0.42), height: photoHeight * (wide ? 0.75 : 0.58) + 1 }}
      />
      {wide ? (
        // The name sits on the photo here, so its side is darker whatever the photo shows.
        <LinearGradient
          colors={["rgba(20,18,19,0.72)", "rgba(20,18,19,0.6)", "rgba(20,18,19,0)"]}
          locations={[0, 0.45, 0.85]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ position: "absolute", left: 0, right: 0, top: 0, height: photoHeight }}
        />
      ) : null}
      <View style={{ marginTop: wide ? -190 : -86, paddingHorizontal: wide ? 40 : gutter, gap: spacing.md }}>
        <TitleMark title={event.title} width={markWidth} minHeight={wide ? 120 : 96} maxHeight={wide ? 150 : 170} />
        <View style={{ gap: spacing.xs }}>
          <Text style={{ fontSize: typography.sizes.xl, fontWeight: typography.weights.semibold, color: colors.text }}>
            {formatEventDate(event.dateTime)}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: spacing.lg, rowGap: 4 }}>
            {event.location ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 }}>
                <Ionicons name="location-outline" size={17} color={colors.textMuted} />
                <Text numberOfLines={1} style={{ fontSize: typography.sizes.md, color: colors.textMuted, flexShrink: 1 }}>
                  {event.location}
                </Text>
              </View>
            ) : null}
            {status ? <StatusText status={status} size={typography.sizes.md} /> : null}
          </View>
        </View>
      </View>
    </Pressable>
  );
}
