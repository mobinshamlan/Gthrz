import { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { AppButton, type IconName } from "../src/components/AppButton";
import { EventCard } from "../src/components/EventCard";
import { HomeSectionHeader } from "../src/components/HomeSectionHeader";
import { TabScreen, useTabPadding } from "../src/components/TabScreen";
import { Avatar } from "../src/components/ui/Avatar";
import { TitleMark } from "../src/components/ui/TitleMark";
import { useLayout } from "../src/hooks/useLayout";
import { signOut as authSignOut, syncCurrentProfileFromServer } from "../src/lib/auth";
import { deactivatePushTokenForCurrentDevice } from "../src/lib/notifications";
import { useEvents, type Event } from "../src/state/eventsStore";
import { useFavorites } from "../src/state/favoritesStore";
import { onboardingStore, type UserProfile } from "../src/state/onboardingStore";
import { colors } from "../src/theme/colors";
import { spacing } from "../src/theme/spacing";
import { typography } from "../src/theme/typography";
import { Alert } from "../src/utils/alert";
import { showNotice } from "../src/utils/notice";
import { compareEventsDefaultChronological } from "../src/utils/eventListOrdering";
import { openEvent } from "../src/utils/openEvent";
import { areSamePhone } from "../src/utils/phone";
import { clearPreferences, clearPreferencesForPhone } from "../src/utils/preferences";

export default function ProfileScreen() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [publicEvents, setPublicEvents] = useState<Event[]>([]);
  const { events, loading, fetchEvents, fetchPublicEvents } = useEvents();
  const { favoriteIds, reloadFavorites } = useFavorites();
  const { wide, gutter, contentWidth } = useLayout();
  const pad = useTabPadding();

  const nowMs = Date.now();
  const createdEvents =
    phone != null && String(phone).trim() !== ""
      ? events
          .filter(
            (e) =>
              e.hostPhone != null &&
              String(e.hostPhone).trim() !== "" &&
              areSamePhone(e.hostPhone, phone)
          )
          .sort((a, b) => compareEventsDefaultChronological(a, b, nowMs))
      : [];
  const eventsById = new Map<string, Event>([...publicEvents, ...events].map((e) => [e.id, e]));
  const savedEvents = [...eventsById.values()]
    .filter((e) => favoriteIds.has(e.id))
    .sort((a, b) => compareEventsDefaultChronological(a, b, nowMs));

  const loadProfile = useCallback(async () => {
    const [p, ph] = await Promise.all([
      onboardingStore.getProfile(),
      onboardingStore.getPhone(),
    ]);
    setProfile(p);
    setPhone(ph);
  }, []);

  useFocusEffect(
    useCallback(() => {
      syncCurrentProfileFromServer().then(loadProfile);
      fetchEvents();
      fetchPublicEvents().then(setPublicEvents);
    }, [loadProfile, fetchEvents, fetchPublicEvents])
  );

  const fullName = profile
    ? [profile.firstName, profile.lastName].filter(Boolean).join(" ")
    : "";
  const displayPhone = phone || profile?.phone || "";

  const handleSignOut = async () => {
    const currentPhone = phone ?? (await onboardingStore.getPhone()) ?? "";
    await clearPreferencesForPhone(currentPhone);
    // Deactivate this device's push token while the session is still valid (best effort).
    await deactivatePushTokenForCurrentDevice();
    await authSignOut();
    await onboardingStore.reset();
    await reloadFavorites();
    await fetchEvents();
    await onboardingStore.setOnboarded(false);
    router.replace("/onboarding");
  };

  const handleResetRecommendations = async () => {
    const currentPhone = phone ?? (await onboardingStore.getPhone()) ?? "";
    await clearPreferences(currentPhone);
    showNotice("Suggestions reset");
  };

  const cardWidth = wide ? 190 : 150;
  const rail = (list: Event[]) => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      decelerationRate="fast"
      snapToInterval={cardWidth + spacing.lg}
      style={{ marginHorizontal: -gutter }}
      contentContainerStyle={{ gap: spacing.lg, paddingHorizontal: gutter }}
    >
      {list.map((event) => (
        <EventCard
          key={event.id}
          event={event}
          userPhone={phone ?? ""}
          width={cardWidth}
          past={new Date(event.dateTime).getTime() < nowMs}
          onPress={() => openEvent(event)}
        />
      ))}
    </ScrollView>
  );

  return (
    <TabScreen active="profile">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ width: contentWidth, alignSelf: "center", paddingTop: pad.top, paddingBottom: pad.bottom, gap: spacing.xxxl }}
      >
        <View style={{ gap: spacing.xl }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Avatar name={fullName} uri={profile?.avatarUri} size={76} />
            <AppButton title="Edit profile" icon="create-outline" variant="secondary" size="sm" onPress={() => router.push("/profile/edit")} />
          </View>
          <View style={{ gap: spacing.md }}>
            <TitleMark
              title={fullName || "Your name"}
              role="header"
              width={wide ? 520 : contentWidth}
              minHeight={90}
              maxHeight={150}
              color={fullName ? colors.text : colors.textDim}
            />
            {displayPhone ? <Text style={{ fontSize: typography.sizes.md, color: colors.textMuted }}>{displayPhone}</Text> : null}
          </View>
        </View>

        <View style={{ gap: spacing.md }}>
          <HomeSectionHeader
            title="Saved"
            action={savedEvents.length > 0 ? { label: "See all", onPress: () => router.push("/profile/saved") } : undefined}
          />
          {savedEvents.length > 0 ? (
            rail(savedEvents)
          ) : (
            <Hint text="Tap the heart on an event to keep it here." action="Discover events" onPress={() => router.replace("/discover")} />
          )}
        </View>

        <View style={{ gap: spacing.md }}>
          <HomeSectionHeader
            title="Hosted by you"
            action={createdEvents.length > 3 ? { label: "See all", onPress: () => router.push("/events/hosting") } : undefined}
          />
          {createdEvents.length > 0 ? (
            rail(createdEvents.slice(0, 6))
          ) : loading ? null : (
            <Hint text="You have not hosted anything yet." action="Create an event" onPress={() => router.push("/events/create")} />
          )}
        </View>

        <View style={{ maxWidth: 560 }}>
          <SettingRow
            icon="sparkles-outline"
            label="Reset event suggestions"
            onPress={() =>
              Alert.alert("Reset event suggestions?", "Home forgets what you like and learns again from what you open.", [
                { text: "Keep them", style: "cancel" },
                { text: "Reset", style: "destructive", onPress: () => void handleResetRecommendations() },
              ])
            }
          />
          <SettingRow icon="information-circle-outline" label="About Gthrz" onPress={() => router.push("/profile/about")} opens />
          <SettingRow
            icon="log-out-outline"
            label="Sign out"
            danger
            onPress={() =>
              Alert.alert("Sign out?", "You can come back with the same phone number.", [
                { text: "Stay", style: "cancel" },
                { text: "Sign out", style: "destructive", onPress: () => void handleSignOut() },
              ])
            }
          />
        </View>
      </ScrollView>
    </TabScreen>
  );
}

function Hint({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  return (
    <View style={{ gap: spacing.md, alignItems: "flex-start" }}>
      <Text style={{ fontSize: typography.sizes.md, lineHeight: 23, color: colors.textMuted }}>{text}</Text>
      <AppButton title={action} variant="secondary" size="sm" onPress={onPress} />
    </View>
  );
}

interface SettingRowProps {
  icon: IconName;
  label: string;
  onPress: () => void;
  opens?: boolean;
  danger?: boolean;
}

function SettingRow({ icon, label, onPress, opens, danger }: SettingRowProps) {
  const color = danger ? colors.error : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        minHeight: 56,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.lg,
        borderTopWidth: 1,
        borderTopColor: colors.border,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Ionicons name={icon} size={21} color={danger ? colors.error : colors.textMuted} />
      <Text style={{ flex: 1, fontSize: typography.sizes.md, color }}>{label}</Text>
      {opens ? <Ionicons name="chevron-forward" size={18} color={colors.textDim} /> : null}
    </Pressable>
  );
}
