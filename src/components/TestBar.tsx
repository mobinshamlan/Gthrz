import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { setDevMode, syncCurrentProfileFromServer } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { resetTestBackend } from "../lib/testBackend";
import { TEST_CODE, TEST_PEOPLE, type TestPerson } from "../lib/testPeople";
import { onboardingStore } from "../state/onboardingStore";
import { colors } from "../theme/colors";
import { spacing } from "../theme/spacing";
import { spoken } from "../utils/spokenState";

/** Signs in as one of the two test people, through the app's real sign-in. */
async function becomePerson(person: TestPerson) {
  const { phone } = TEST_PEOPLE[person];
  await onboardingStore.reset();
  await setDevMode(false);
  await supabase.auth.signInWithOtp({ phone });
  await supabase.auth.verifyOtp({ phone, token: TEST_CODE, type: "sms" });
  await onboardingStore.savePhone(phone);
  await syncCurrentProfileFromServer();
  await onboardingStore.setOnboarded(true);
  // Stay on the same event, to see it from the other side.
  const { pathname } = window.location;
  window.location.assign(/^\/events\/[0-9a-f-]{36}$/.test(pathname) ? pathname : "/");
}

async function startOver() {
  window.localStorage.clear();
  await resetTestBackend();
  window.location.assign("/");
}

/** Test version only: says so, and lets a visitor try both sides without a login. */
export function TestBar() {
  const [phone, setPhone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const read = () => void onboardingStore.getPhone().then(setPhone);
    read();
    const timer = setInterval(read, 1500);
    return () => clearInterval(timer);
  }, []);

  const run = (task: () => Promise<void>) => () => {
    setBusy(true);
    task().catch(() => setBusy(false));
  };

  const people = Object.keys(TEST_PEOPLE) as TestPerson[];
  return (
    <View
      role="region"
      aria-label="Test version"
      style={{
        minHeight: 44,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: spacing.md,
        columnGap: spacing.xs,
        backgroundColor: colors.text,
      }}
    >
      <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: "700", color: colors.onPrimary, marginRight: spacing.xs }}>
        {busy ? "One moment…" : "Test version"}
      </Text>
      {busy
        ? null
        : people.map((person) => {
            const { firstName, role, phone: theirs } = TEST_PEOPLE[person];
            const active = phone === theirs;
            return (
              <BarButton
                key={person}
                label={`${firstName}, ${role}`}
                active={active}
                onPress={active ? undefined : run(() => becomePerson(person))}
              />
            );
          })}
      {busy ? null : <BarButton label="Reset" onPress={run(startOver)} />}
    </View>
  );
}

function BarButton({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      {...spoken.pressed(active)}
      style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 2 }}
    >
      <Text
        style={{
          fontSize: 13,
          fontWeight: active ? "700" : "500",
          color: colors.onPrimary,
          textDecorationLine: active ? "none" : "underline",
          backgroundColor: active ? colors.primary : "transparent",
          paddingHorizontal: 6,
          paddingVertical: 4,
          borderRadius: 4,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
