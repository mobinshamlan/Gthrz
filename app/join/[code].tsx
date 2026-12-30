import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Screen } from "../../src/components/Screen";
import { StackScreenTopBar } from "../../src/components/StackScreenTopBar";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { useLayout } from "../../src/hooks/useLayout";
import { useEvents } from "../../src/state/eventsStore";
import { colors } from "../../src/theme/colors";
import { spacing } from "../../src/theme/spacing";

/** Where an invite link lands: finds the event behind the code and opens it. */
export default function JoinScreen() {
  const { code = "" } = useLocalSearchParams<{ code: string }>();
  const { fetchEventByInviteCode } = useEvents();
  const { contentWidth } = useLayout();
  const [problem, setProblem] = useState<"code" | "connection" | null>(null);

  const find = useCallback(async () => {
    setProblem(null);
    const inviteCode = code.trim().toUpperCase();
    const result = await fetchEventByInviteCode(inviteCode);
    if (result.kind === "ok") router.replace({ pathname: "/events/[id]", params: { id: result.event.id, inviteCode } });
    else setProblem(result.kind === "invalid_code" ? "code" : "connection");
  }, [code, fetchEventByInviteCode]);

  useEffect(() => {
    void find();
  }, [find]);

  const home = { label: "Go to Home", onPress: () => router.replace("/") };
  return (
    <Screen>
      <Stack.Screen options={{ headerShown: false, title: "Invite" }} />
      <StackScreenTopBar />
      <View style={{ width: contentWidth, alignSelf: "center", paddingTop: spacing.xxl }}>
        {problem === "code" ? (
          <EmptyState title="Wrong code" text="No event has this code. Ask your host to send the invite again." action={home} />
        ) : problem === "connection" ? (
          <EmptyState title="No connection" text="The invite did not load. Check your connection." action={{ label: "Try again", icon: "refresh", onPress: () => void find() }} second={home} />
        ) : (
          <ActivityIndicator accessibilityLabel="Opening the invite" size="large" color={colors.text} style={{ marginTop: spacing.section }} />
        )}
      </View>
    </Screen>
  );
}
