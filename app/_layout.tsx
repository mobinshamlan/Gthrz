import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Stack, Redirect, useGlobalSearchParams, useSegments, useRootNavigationState } from "expo-router";
import { EventsProvider } from "../src/state/eventsStore";
import { FavoritesProvider } from "../src/state/favoritesStore";
import { onboardingStore } from "../src/state/onboardingStore";
import { isDevMode, syncCurrentProfileFromServer } from "../src/lib/auth";
import { savePushTokenForUser } from "../src/lib/notifications";
import { supabase } from "../src/lib/supabase";
import { SideRail } from "../src/components/BottomNavBar";
import { useLayout } from "../src/hooks/useLayout";
import { LogoWord } from "../src/components/LogoWord";
import { TestBar } from "../src/components/TestBar";
import { NoticeHost } from "../src/components/ui/NoticeHost";
import { DialogHost } from "../src/components/ui/DialogHost";
import { TEST_BACKEND } from "../src/lib/testBackend";
import { colors } from "../src/theme/colors";
import { waitingInvite } from "../src/utils/inviteLink";

function OnboardingGate({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [isOnboarded, setIsOnboarded] = useState(false);
  const segments = useSegments();
  const { wide } = useLayout();
  const { code } = useGlobalSearchParams<{ code?: string }>();
  const navigationState = useRootNavigationState();
  const pushTokenRegistrationAttempted = useRef(false);
  const prevInOnboarding = useRef<boolean | null>(null);

  const checkOnboarding = async () => {
    const onboarded = await onboardingStore.isOnboarded();
    if (onboarded) {
      syncCurrentProfileFromServer().catch(() => {});
      // Returning OTP users never hit verify again. Register once per launch, and only
      // when a real Supabase session exists (demo / Skip OTP has none → no permission prompt).
      if (!pushTokenRegistrationAttempted.current) {
        pushTokenRegistrationAttempted.current = true;
        void (async () => {
          try {
            const { data, error } = await supabase.auth.getSession();
            if (!data.session) {
              // The sign-in ran out (an error here means offline: leave them in). Nothing loads
              // without it, so ask for the phone again; the profile comes back after the code.
              if (!error && !(await isDevMode())) {
                await onboardingStore.setOnboarded(false);
                setIsOnboarded(false);
              }
              return;
            }
            const phone = (await onboardingStore.getPhone())?.trim();
            if (!phone) return;
            savePushTokenForUser(phone).catch(() => {});
          } catch {
            // Token registration must never block or crash startup.
          }
        })();
      }
    }
    setIsOnboarded(onboarded);
    setIsLoading(false);
  };

  const inOnboarding = segments[0] === "onboarding";

  // After profile Done → home, React still has isOnboarded=false for one paint.
  // Hold the gate only when crossing onboarding ↔ home, not on every segments[0] identity change.
  useLayoutEffect(() => {
    if (prevInOnboarding.current !== null && prevInOnboarding.current !== inOnboarding) {
      setIsLoading(true);
    }
    prevInOnboarding.current = inOnboarding;
  }, [inOnboarding]);

  useEffect(() => {
    checkOnboarding();
  }, [inOnboarding]);

  if (isLoading || !navigationState?.key) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <LogoWord size={96} />
      </View>
    );
  }

  if (!isOnboarded && !inOnboarding) {
    if ((segments[0] as string) === "join" && typeof code === "string") waitingInvite.keep(code);
    return <Redirect href="/onboarding" />;
  }
  if (isOnboarded && inOnboarding) {
    return <Redirect href="/" />;
  }

  // Forms have no rail: one click there would lose what was typed.
  const parts = segments as string[];
  const inForm = parts[0] === "events" && (parts[1] === "create" || parts[1] === "edit");
  return (
    <View style={{ flex: 1, flexDirection: "row" }}>
      {wide && !inOnboarding && !inForm ? <SideRail /> : null}
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

/** Screens draw their own top bar, so the stack only decides how they come and go. */
export default function RootLayout() {
  return (
    <EventsProvider>
      <FavoritesProvider>
        <View style={{ flex: 1, backgroundColor: colors.background }}>
          {TEST_BACKEND ? <TestBar /> : null}
          <View style={{ flex: 1 }}>
            <OnboardingGate>
              <Stack screenOptions={{ headerShown: false, title: "Gthrz", contentStyle: { backgroundColor: colors.background } }} />
            </OnboardingGate>
          </View>
          <NoticeHost />
          <DialogHost />
        </View>
      </FavoritesProvider>
    </EventsProvider>
  );
}
