import { useState } from "react";
import { Text, View } from "react-native";
import { Stack, router } from "expo-router";
import { AppButton } from "../../src/components/AppButton";
import { LogoWord } from "../../src/components/LogoWord";
import { Screen } from "../../src/components/Screen";
import { useLayout } from "../../src/hooks/useLayout";
import { colors } from "../../src/theme/colors";
import { spacing } from "../../src/theme/spacing";
import { typography } from "../../src/theme/typography";
import { waitingInvite } from "../../src/utils/inviteLink";

/** The logo, opened up to fill the screen. The only screen that is all blue. */
export default function WelcomeScreen() {
  const [invited] = useState(waitingInvite.has);
  const { width, height, insets, wide } = useLayout();
  const mark = Math.floor(wide ? Math.min(height * 0.72, width * 0.46) : Math.min(width - spacing.gutter * 2, height * 0.5));
  return (
    <Screen style={{ backgroundColor: colors.primary }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View
        style={{
          flex: 1,
          flexDirection: wide ? "row" : "column",
          justifyContent: wide ? "center" : "space-between",
          alignItems: wide ? "center" : "stretch",
          gap: wide ? 72 : spacing.xxl,
          paddingHorizontal: spacing.gutter,
          paddingTop: insets.top + spacing.xl,
          paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.sm,
        }}
      >
        <LogoWord size={mark} color={colors.onPrimary} />
        <View style={{ gap: spacing.xxl, width: wide ? 360 : undefined }}>
          <Text
            style={{
              fontSize: wide ? 32 : 26,
              lineHeight: wide ? 40 : 33,
              fontWeight: typography.weights.bold,
              letterSpacing: -0.5,
              color: colors.onPrimary,
            }}
          >
            {invited ? "You're invited.\nSign in with your phone to see the event." : "Your event.\nYour guest list.\nYour timing."}
          </Text>
          <View style={{ gap: spacing.sm }}>
            {invited ? (
              <InkButton title="See the invite" onPress={() => router.push("/onboarding/phone")} />
            ) : (
              <>
                <InkButton title="Get started" onPress={() => router.push("/onboarding/value-props")} />
                <AppButton
                  title="I already have an account"
                  variant="quiet"
                  size="lg"
                  fullWidth
                  ink={colors.onPrimary}
                  onPress={() => router.push({ pathname: "/onboarding/phone", params: { mode: "login" } })}
                />
              </>
            )}
          </View>
        </View>
      </View>
    </Screen>
  );
}

/** On blue the main action is the other half of the logo: near-black. */
function InkButton({ title, onPress }: { title: string; onPress: () => void }) {
  return <AppButton title={title} onPress={onPress} size="lg" fullWidth ground={colors.onPrimary} ink={colors.text} />;
}
