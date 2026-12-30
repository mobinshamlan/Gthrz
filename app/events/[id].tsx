import { useState, type ReactNode } from "react";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router, Stack, useLocalSearchParams } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { AppButton, type IconName } from "../../src/components/AppButton";
import { AnswerBar } from "../../src/components/event/AnswerBar";
import { BringList } from "../../src/components/event/BringList";
import { GuestsSheet, guestFor } from "../../src/components/event/GuestsSheet";
import { ManageSheet } from "../../src/components/event/ManageSheet";
import { SwitchRow } from "../../src/components/event-form/OptionRow";
import { FavoriteButton } from "../../src/components/FavoriteButton";
import { HomeSectionHeader } from "../../src/components/HomeSectionHeader";
import { Screen } from "../../src/components/Screen";
import { StackScreenTopBar } from "../../src/components/StackScreenTopBar";
import { Avatar } from "../../src/components/ui/Avatar";
import { Cover } from "../../src/components/ui/Cover";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { IconButton } from "../../src/components/ui/IconButton";
import { TitleMark } from "../../src/components/ui/TitleMark";
import { useEventDetails, type EventDetails } from "../../src/hooks/useEventDetails";
import { useLayout } from "../../src/hooks/useLayout";
import { colors } from "../../src/theme/colors";
import { radius } from "../../src/theme/radius";
import { spacing } from "../../src/theme/spacing";
import { typography } from "../../src/theme/typography";
import { Alert } from "../../src/utils/alert";
import { getEventTypeLabel } from "../../src/utils/eventTypeBadge";
import { formatEventDate } from "../../src/utils/formatEventDate";
import { formatLineupTimeRange } from "../../src/utils/lineupTime";

const MAX_WIDTH = 1080;

export default function EventDetailScreen() {
  const event = useEventDetails();
  const { eventData, isHostMode, isCancelled, isPastEvent, loadState } = event;
  const { room: width, height, insets, gutter } = useLayout();
  const [guestsOpen, setGuestsOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [pastPhoto, setPastPhoto] = useState(false);

  const wide = width >= 820;
  const content = Math.min(width - gutter * 2, MAX_WIDTH);
  const photoWidth = wide ? Math.floor(content * 0.46) : width;
  const photoHeight = wide ? Math.round(Math.min(photoWidth * 1.1, height - 220)) : Math.round(Math.min(width * 0.98, height * 0.42));
  const columnWidth = wide ? content - photoWidth - spacing.section : content;
  const over = isCancelled || isPastEvent;

  const { created } = useLocalSearchParams<{ created?: string }>();
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const wasCopied = await event.shareInvite();
    if (created) router.setParams({ created: undefined });
    if (!wasCopied) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const topBar = (
    <StackScreenTopBar
      overPhoto={!wide && !pastPhoto}
      title={pastPhoto ? eventData.title : undefined}
      right={
        loadState === "ready" ? (
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            {isCancelled ? null : (
              <IconButton icon={copied ? "checkmark" : "share-outline"} label={copied ? "Invite copied" : "Share this event"} onPress={() => void share()} onPhoto={!wide && !pastPhoto} />
            )}
            {isHostMode ? null : <FavoriteButton eventId={event.id} title={eventData.title} eventType={eventData.eventType} />}
          </View>
        ) : null
      }
    />
  );

  if (loadState !== "ready") {
    return (
      <Screen>
        <Stack.Screen options={{ headerShown: false, title: "Event" }} />
        <StackScreenTopBar />
        <View style={{ width: content, alignSelf: "center", paddingTop: spacing.xxl }}>
          {loadState === "error" ? (
            <EmptyState
              title="Not here"
              text="This event did not open. It may be private, or the connection dropped. If your host sent a code, use it from Home."
              action={{ label: "Try again", icon: "refresh", onPress: event.reload }}
              second={{ label: "Go to Home", onPress: () => router.replace("/") }}
            />
          ) : (
            <LoadingEvent photoHeight={photoHeight - 40} />
          )}
        </View>
      </Screen>
    );
  }

  const waiting = isHostMode ? event.rsvpsByStatus.pending.length : 0;
  const hostActions = (
    <View style={{ flexDirection: "row", gap: spacing.sm }}>
      {isPastEvent ? null : waiting > 0 ? (
        <AppButton title={`${waiting} asking to join`} icon="person-add-outline" size="lg" onPress={() => setGuestsOpen(true)} style={{ flex: 1.6, paddingHorizontal: spacing.md }} />
      ) : (
        <AppButton title={copied ? "Invite copied" : "Invite people"} icon={copied ? "checkmark" : "share-outline"} size="lg" onPress={() => void share()} style={{ flex: 1.4 }} />
      )}
      <AppButton title="Manage" variant="secondary" size="lg" onPress={() => setManageOpen(true)} style={{ flex: 1 }} />
    </View>
  );
  const actions = isCancelled ? (
    <AppButton
      title={isHostMode ? "Create another event" : "See what else is on"}
      variant="secondary"
      size="lg"
      fullWidth
      onPress={() => (isHostMode ? router.push("/events/create") : router.replace("/discover"))}
    />
  ) : isHostMode ? (
    created && !isPastEvent ? (
      <View style={{ gap: spacing.md }}>
        <Text accessibilityLiveRegion="polite" style={{ fontSize: typography.sizes.lg, fontWeight: typography.weights.bold, color: colors.text }}>
          It's on. Now invite people.
        </Text>
        {hostActions}
      </View>
    ) : (
      hostActions
    )
  ) : isPastEvent ? null : (
    <AnswerBar event={event} />
  );

  const essentials = (
    <View style={{ gap: spacing.lg }}>
      <TitleMark title={eventData.title} width={columnWidth} minHeight={wide ? 110 : 92} maxHeight={wide ? 230 : 190} role="header" color={over ? colors.textMuted : colors.text} />
      {isCancelled ? (
        <View accessibilityRole="alert" style={{ borderLeftWidth: 3, borderLeftColor: colors.error, paddingLeft: spacing.lg, gap: 2 }}>
          <Text style={{ fontSize: typography.sizes.lg, fontWeight: typography.weights.bold, color: colors.error }}>This event is cancelled</Text>
          {eventData.cancellationReason ? <Body>{eventData.cancellationReason}</Body> : null}
        </View>
      ) : null}
      <View style={{ gap: spacing.md }}>
        <Text style={{ fontSize: typography.sizes.xxl, lineHeight: 30, fontWeight: typography.weights.bold, color: over ? colors.textMuted : colors.text, letterSpacing: -0.4 }}>
          {formatEventDate(eventData.dateTime)}
          {isPastEvent && !isCancelled ? " (over)" : ""}
        </Text>
        <Place event={event} />
        <HostLine event={event} />
      </View>
      {wide ? actions : null}
    </View>
  );

  const more = (
    <View style={{ gap: spacing.xxxl }}>
      <Guests event={event} onOpen={() => setGuestsOpen(true)} />
      {isHostMode && !isCancelled && eventData.inviteCode ? <InviteCode code={eventData.inviteCode} /> : null}
      <Facts event={event} />
      {eventData.lineup.length > 0 ? (
        <Section title="Line-up">
          {eventData.lineup.map((entry, i) => {
            const time = formatLineupTimeRange(entry.startTime, entry.endTime, Math.min(1, entry.endDayOffset ?? 0) as 0 | 1);
            const note = entry.note?.trim();
            return (
              <Row key={i} last={i === eventData.lineup.length - 1}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontSize: typography.sizes.md, fontWeight: typography.weights.semibold, color: colors.text }}>{entry.name}</Text>
                  {note ? <Text style={{ fontSize: typography.sizes.sm, lineHeight: 20, color: colors.textMuted }}>{note}</Text> : null}
                </View>
                {time ? (
                  <Text style={{ fontSize: typography.sizes.sm, color: colors.textMuted, fontVariant: ["tabular-nums"], textAlign: "right" }}>{time}</Text>
                ) : null}
              </Row>
            );
          })}
        </Section>
      ) : null}
      {event.contributions.length > 0 || (isHostMode && !isCancelled) ? (
        <Section title="Who brings what">
          <BringList event={event} />
        </Section>
      ) : null}
    </View>
  );

  return (
    <Screen>
      <Stack.Screen options={{ headerShown: false, title: eventData.title }} />
      {wide ? <View style={{ width: content + 22, alignSelf: "center" }}>{topBar}</View> : null}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={(e) => setPastPhoto(e.nativeEvent.contentOffset.y > (wide ? 240 : photoHeight - 40))}
        contentContainerStyle={{ paddingBottom: spacing.section + (actions && !wide ? 0 : insets.bottom) }}
      >
        {wide ? (
          <View style={{ width: content, alignSelf: "center", flexDirection: "row", alignItems: "flex-start", gap: spacing.section, paddingTop: spacing.lg }}>
            <Cover {...eventData} width={photoWidth} height={photoHeight} radius={radius.xs} dimmed={over} />
            <View style={{ width: columnWidth, gap: spacing.xxxl }}>
              {essentials}
              {more}
            </View>
          </View>
        ) : (
          <>
            <Cover {...eventData} width={photoWidth} height={photoHeight} dimmed={over} />
            <LinearGradient
              colors={["rgba(20,18,19,0)", "rgba(20,18,19,0.86)", colors.background]}
              locations={[0, 0.72, 1]}
              style={{ position: "absolute", left: 0, right: 0, top: photoHeight * 0.45, height: photoHeight * 0.55 + 1 }}
            />
            <View style={{ width: content, alignSelf: "center", marginTop: -80, gap: spacing.xxxl }}>
              {essentials}
              {more}
            </View>
          </>
        )}
      </ScrollView>
      {wide ? null : <View style={{ position: "absolute", top: 0, left: 0, right: 0, pointerEvents: "box-none" }}>{topBar}</View>}

      {actions && !wide ? (
        <View
          style={{
            paddingHorizontal: gutter,
            paddingTop: spacing.md,
            paddingBottom: Math.max(insets.bottom, spacing.md),
            backgroundColor: colors.background,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          {actions}
        </View>
      ) : null}

      <GuestsSheet event={event} visible={guestsOpen} onClose={() => setGuestsOpen(false)} />
      <ManageSheet event={event} visible={manageOpen} onClose={() => setManageOpen(false)} />
    </Screen>
  );
}

function Body({ children }: { children: ReactNode }) {
  return <Text style={{ fontSize: typography.sizes.md, lineHeight: 25, color: colors.text }}>{children}</Text>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <HomeSectionHeader title={title} />
      <View>{children}</View>
    </View>
  );
}

function Row({ children, last }: { children: ReactNode; last?: boolean }) {
  return (
    <View
      style={{
        minHeight: 52,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: spacing.lg,
        paddingVertical: spacing.md,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: colors.border,
      }}
    >
      {children}
    </View>
  );
}

function IconLine({ icon, color = colors.textMuted, children }: { icon: IconName; color?: string; children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", gap: spacing.sm }}>
      <Ionicons name={icon} size={20} color={color} style={{ marginTop: 2 }} />
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

/** The place, or when and to whom it will be shown. */
function Place({ event }: { event: EventDetails }) {
  const { eventData, isHostMode, hasLocation, showLocationText, isLocationRevealed, canGuestSeeExactLocation } = event;
  if (!hasLocation) {
    return (
      <IconLine icon="location-outline">
        <Text style={{ fontSize: typography.sizes.md, lineHeight: 24, color: colors.textMuted }}>No place yet</Text>
      </IconLine>
    );
  }

  const when = event.revealTime ?? "closer to the time";
  if (!showLocationText) {
    if (event.isCancelled) return null;
    const text = !canGuestSeeExactLocation
      ? isLocationRevealed
        ? "The place is shown once you're going"
        : `The place is shown ${when}, to people who are going`
      : isLocationRevealed
        ? "The address is not available yet"
        : `The place is shown ${when}`;
    return (
      <IconLine icon="lock-closed-outline">
        <Text style={{ fontSize: typography.sizes.md, lineHeight: 24, color: colors.textMuted }}>{text}</Text>
      </IconLine>
    );
  }

  const openMap = () =>
    Linking.openURL(`https://maps.google.com/maps/search/?api=1&query=${event.mapQuery}`).catch(() =>
      Alert.alert("The map did not open", eventData.location),
    );
  const audience = eventData.locationExactAudience === "all_viewers" ? "Guests" : "People who are going";
  return (
    <View>
      <Pressable
        onPress={() => void openMap()}
        accessibilityRole="link"
        accessibilityLabel={`${eventData.location}. Open in maps`}
        style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.7 : 1 })}
      >
        <IconLine icon="location-outline">
          <Text style={{ fontSize: typography.sizes.md, lineHeight: 24, color: colors.text }}>
            {eventData.location}
            {"   "}
            <Text style={{ color: colors.textMuted, textDecorationLine: "underline" }}>Map</Text>
          </Text>
        </IconLine>
      </Pressable>
      {isHostMode && !isLocationRevealed && !event.isCancelled ? (
        <Text style={{ paddingLeft: 28, fontSize: typography.sizes.sm, lineHeight: 20, color: colors.textMuted }}>
          {audience} see this {event.revealTime ? `from ${event.revealTime}` : when}
        </Text>
      ) : null}
    </View>
  );
}

function HostLine({ event }: { event: EventDetails }) {
  const { eventData, isHostMode } = event;
  const type = getEventTypeLabel(eventData.eventType).label;
  const isPublic = eventData.visibility === "public";
  return (
    <IconLine icon={isPublic ? "globe-outline" : "mail-outline"}>
      <Text style={{ fontSize: typography.sizes.md, lineHeight: 24, color: colors.textMuted }}>
        {type || "Event"} by{" "}
        <Text style={{ color: colors.text }}>{isHostMode ? "you" : eventData.hostName || "the host"}</Text>, {isPublic ? "open to everyone" : "invite only"}
      </Text>
    </IconLine>
  );
}

/** Faces first, then the numbers. */
function Guests({ event, onOpen }: { event: EventDetails; onOpen: () => void }) {
  const { rsvpsByStatus, attendanceCount, capacity, isHostMode, rsvpStatus, isCancelled, isPastEvent } = event;
  const over = isCancelled || isPastEvent;
  const shown = rsvpsByStatus.going.slice(0, 4);
  const left = capacity === null || over ? null : Math.max(0, capacity - attendanceCount);
  const detail = [
    left === null ? null : left === 0 ? "Full" : `${left} ${left === 1 ? "place" : "places"} left`,
    rsvpsByStatus.maybe.length > 0 ? `${rsvpsByStatus.maybe.length} maybe` : null,
  ]
    .filter(Boolean)
    .join(", ");
  const count = attendanceCount === 0 ? (over ? "No guests" : "No guests yet") : `${attendanceCount} ${isPastEvent && !isCancelled ? "went" : "going"}`;

  // The server keeps the guest list from some viewers, so any number shown to them would be wrong.
  if (!event.seesGuests) {
    if (over) return null;
    return (
      <IconLine icon="people-outline">
        <Text style={{ fontSize: typography.sizes.md, lineHeight: 24, color: colors.textMuted }}>
          {rsvpStatus === "going" || event.eventData.hideGuestNames || event.eventData.hideGuestAvatars
            ? "The host keeps the guest list private"
            : "You'll see the guests once you're going"}
        </Text>
      </IconLine>
    );
  }

  return (
    <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border }}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`Guests: ${[count, detail].filter(Boolean).join(", ")}`}
        style={({ pressed }) => ({ minHeight: 76, flexDirection: "row", alignItems: "center", gap: spacing.md, opacity: pressed ? 0.7 : 1 })}
      >
        {shown.length > 0 ? (
          <View style={{ flexDirection: "row" }}>
            {shown.map((guest, i) => {
              const { name, uri } = guestFor(event, guest.user_phone);
              return (
                <View key={guest.user_phone} style={{ marginLeft: i === 0 ? 0 : -12, borderRadius: 22, borderWidth: 2, borderColor: colors.background }}>
                  <Avatar name={name} uri={uri} size={40} />
                </View>
              );
            })}
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: typography.sizes.lg, fontWeight: typography.weights.semibold, color: colors.text }}>{count}</Text>
          {detail ? <Text style={{ fontSize: typography.sizes.sm, color: colors.textMuted }}>{detail}</Text> : null}
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textDim} />
      </Pressable>
    </View>
  );
}

function InviteCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.lg }}>
      <View style={{ flexShrink: 1 }}>
        <Text style={{ fontSize: typography.sizes.sm, color: colors.textMuted }}>Invite code</Text>
        <Text
          selectable
          accessibilityLabel={`Invite code ${code.split("").join(" ")}`}
          style={{ fontSize: typography.sizes.titleLg, fontWeight: typography.weights.heavy, color: colors.text, letterSpacing: 3 }}
        >
          {code}
        </Text>
      </View>
      <AppButton
        title={copied ? "Copied" : "Copy"}
        icon={copied ? "checkmark" : "copy-outline"}
        variant="secondary"
        size="sm"
        onPress={async () => {
          await Clipboard.setStringAsync(code);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      />
    </View>
  );
}

/** What the host wrote, and the practical things to know before going. */
function Facts({ event }: { event: EventDetails }) {
  const { eventData } = event;
  const rows = [
    eventData.priceMode === "paid" && eventData.priceAmount != null
      ? { label: "Price", value: `${eventData.priceAmount} ${eventData.priceCurrency}` }
      : null,
    eventData.dressCode ? { label: "Dress code", value: eventData.dressCode } : null,
    eventData.audience ? { label: "Who it's for", value: eventData.audience } : null,
  ].filter((row) => row !== null);
  const canBringExtra = eventData.allowPlusOne && !event.isHostMode && !event.isCancelled && !event.isPastEvent && event.rsvpStatus === "going";
  if (!eventData.details && rows.length === 0 && !canBringExtra) return null;

  return (
    <Section title="Good to know">
      {eventData.details ? (
        <View style={{ paddingBottom: spacing.md }}>
          <Body>{eventData.details}</Body>
        </View>
      ) : null}
      {rows.map((row, i) => (
        <Row key={row.label} last={i === rows.length - 1 && !canBringExtra}>
          <Text style={{ fontSize: typography.sizes.md, color: colors.textMuted }}>{row.label}</Text>
          <Text style={{ flexShrink: 1, fontSize: typography.sizes.md, fontWeight: typography.weights.semibold, color: colors.text, textAlign: "right" }}>
            {row.value}
          </Text>
        </Row>
      ))}
      {canBringExtra ? (
        <SwitchRow
          label="I'm bringing one more person"
          detail="They count as one of the places."
          on={event.userPlusOne}
          onChange={(on) => void event.saveMyExtra(on)}
        />
      ) : null}
    </Section>
  );
}

function LoadingEvent({ photoHeight }: { photoHeight: number }) {
  const block = { backgroundColor: colors.surface, borderRadius: radius.xs };
  return (
    <View accessibilityLabel="Loading the event" accessibilityRole="progressbar" style={{ gap: spacing.lg, width: "100%", maxWidth: 600 }}>
      <View style={[block, { height: photoHeight * 0.8 }]} />
      <View style={[block, { height: 96 }]} />
      <View style={[block, { height: 24, width: "60%" }]} />
      <View style={[block, { height: 18, width: "45%" }]} />
    </View>
  );
}
