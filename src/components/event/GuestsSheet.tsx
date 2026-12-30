import { useState } from "react";
import { Text, View } from "react-native";
import { getDisplayName, type EventDetails } from "../../hooks/useEventDetails";
import { colors } from "../../theme/colors";
import { spacing } from "../../theme/spacing";
import { typography } from "../../theme/typography";
import { Alert } from "../../utils/alert";
import { AppButton } from "../AppButton";
import { Avatar } from "../ui/Avatar";
import { IconButton } from "../ui/IconButton";
import { Sheet } from "../ui/Sheet";

type Guest = EventDetails["rsvpsByStatus"]["cant"][number];

/** What this viewer may see of a guest: the host can hide names and photos. Phone numbers are only for the host. */
export function guestFor(event: EventDetails, phone: string): { name?: string; label: string; uri?: string } {
  const { eventData, isHostMode, userPhone } = event;
  const profile = event.guestProfiles[phone] ?? event.goingProfiles[phone];
  if (phone === userPhone) return { name: getDisplayName(profile, "You"), label: "You", uri: profile?.avatarUri };
  const known = getDisplayName(profile, "");
  const name = isHostMode ? known || phone : eventData.hideGuestNames ? "" : known;
  return {
    name: known && name ? name : undefined,
    label: name || "Guest",
    uri: isHostMode || !eventData.hideGuestAvatars ? profile?.avatarUri : undefined,
  };
}

/** Everyone who answered. The host lets people in, or takes them off the list, here. */
export function GuestsSheet({ event, visible, onClose }: { event: EventDetails; visible: boolean; onClose: () => void }) {
  const { rsvpsByStatus, isHostMode, eventData, plusOneCount } = event;
  const [busy, setBusy] = useState<string | null>(null);
  // Only the host sees whom they turned down.
  const notGoing = rsvpsByStatus.cant.filter((guest) => !guest.declined_by_host);
  const refused = isHostMode ? rsvpsByStatus.cant.filter((guest) => guest.declined_by_host) : [];
  const { going, pending, maybe } = rsvpsByStatus;
  const empty = going.length + pending.length + maybe.length + notGoing.length + refused.length === 0;

  const run = async (phone: string, action: (phone: string) => Promise<boolean>) => {
    setBusy(phone);
    await action(phone);
    setBusy(null);
  };

  const decline = (guest: Guest) => {
    const { label } = guestFor(event, guest.user_phone);
    Alert.alert(`Say no to ${label}?`, "They will see that you said no. They can ask again.", [
      { text: "Go back", style: "cancel" },
      { text: "Say no", style: "destructive", onPress: () => void run(guest.user_phone, event.declineGuest) },
    ]);
  };

  const manage = (guest: Guest) => {
    const { label } = guestFor(event, guest.user_phone);
    Alert.alert(label, guest.plus_one ? "Going, with one extra guest." : "Going.", [
      { text: "Go back", style: "cancel" },
      ...(guest.plus_one
        ? [{ text: "Remove their extra guest", onPress: () => void run(guest.user_phone, event.removeGuestExtra) }]
        : []),
      { text: `Take ${label} off the list`, style: "destructive" as const, onPress: () => void run(guest.user_phone, event.removeGuest) },
    ]);
  };

  const isHost = (guest: Guest) => guest.user_phone === eventData.hostPhone;

  return (
    <Sheet visible={visible} onClose={onClose} title="Guests">
      {empty ? (
        <Text style={{ fontSize: typography.sizes.md, lineHeight: 24, color: colors.textMuted }}>
          {isHostMode ? "Nobody has answered yet. Send the invite and their names show up here." : "Nobody has answered yet."}
        </Text>
      ) : null}

      <Group title={`Asking to join (${pending.length})`} guests={pending}>
        {(guest) => (
          <GuestRow key={guest.user_phone} event={event} guest={guest} below={isHostMode}>
            {isHostMode ? (
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                <AppButton title="Let in" accessibilityLabel={`Let ${guestFor(event, guest.user_phone).label} in`} size="sm" style={{ paddingHorizontal: spacing.md }} loading={busy === guest.user_phone} onPress={() => void run(guest.user_phone, event.approveGuest)} />
                <AppButton title="Say no" accessibilityLabel={`Say no to ${guestFor(event, guest.user_phone).label}`} size="sm" style={{ paddingHorizontal: spacing.md }} variant="secondary" disabled={busy === guest.user_phone} onPress={() => decline(guest)} />
              </View>
            ) : null}
          </GuestRow>
        )}
      </Group>

      <Group title={`Going (${going.length}${plusOneCount > 0 ? `, and ${plusOneCount} extra` : ""})`} guests={going}>
        {(guest) => (
          <GuestRow key={guest.user_phone} event={event} guest={guest} note={isHost(guest) ? "Host" : guest.plus_one ? "Bringing one extra guest" : undefined}>
            {isHostMode && !isHost(guest) ? (
              <IconButton
                icon="ellipsis-horizontal"
                label={`Manage ${guestFor(event, guest.user_phone).label}`}
                color={colors.textMuted}
                onPress={() => manage(guest)}
              />
            ) : null}
          </GuestRow>
        )}
      </Group>

      <Group title={`Maybe (${maybe.length})`} guests={maybe}>
        {(guest) => <GuestRow key={guest.user_phone} event={event} guest={guest} />}
      </Group>

      <Group title={`Can't go (${notGoing.length})`} guests={notGoing}>
        {(guest) => <GuestRow key={guest.user_phone} event={event} guest={guest} />}
      </Group>

      <Group title={`You said no (${refused.length})`} guests={refused}>
        {(guest) => <GuestRow key={guest.user_phone} event={event} guest={guest} />}
      </Group>
    </Sheet>
  );
}

function Group({ title, guests, children }: { title: string; guests: Guest[]; children: (guest: Guest) => React.ReactNode }) {
  if (guests.length === 0) return null;
  return (
    <View>
      <Text accessibilityRole="header" style={{ fontSize: typography.sizes.md, fontWeight: typography.weights.bold, color: colors.text, paddingBottom: spacing.xs }}>
        {title}
      </Text>
      {guests.map(children)}
    </View>
  );
}

interface GuestRowProps {
  event: EventDetails;
  guest: Guest;
  note?: string;
  children?: React.ReactNode;
  /** Two buttons need their own line on a phone. */
  below?: boolean;
}

function GuestRow({ event, guest, note, children, below }: GuestRowProps) {
  const { name, label, uri } = guestFor(event, guest.user_phone);
  return (
    <View
      style={{
        minHeight: 60,
        flexDirection: "row",
        flexWrap: below ? "wrap" : "nowrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: spacing.md,
        paddingVertical: spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, flexShrink: 1 }}>
        <Avatar name={name} uri={uri} size={40} />
        <View style={{ flexShrink: 1 }}>
          <Text numberOfLines={1} style={{ fontSize: typography.sizes.md, color: colors.text }}>
            {label}
          </Text>
          {note ? <Text style={{ fontSize: typography.sizes.sm, color: colors.textMuted }}>{note}</Text> : null}
        </View>
      </View>
      {children}
    </View>
  );
}
