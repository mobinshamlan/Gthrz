import { View, Text } from "react-native";
import { router } from "expo-router";
import { Screen } from "../../src/components/Screen";
import { AppButton } from "../../src/components/AppButton";
import { LogoWord } from "../../src/components/LogoWord";
import { colors } from "../../src/theme/colors";
import { spacing } from "../../src/theme/spacing";
import { typography } from "../../src/theme/typography";

export default function WelcomeScreen() {
  return (
    <Screen>
      <View
        style={{
          flex: 1,
          justifyContent: "space-between",
          paddingVertical: spacing.xxxxl,
        }}
      >
        {/* Logo and branding */}
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          {/* The name is the logo */}
          <View style={{ marginBottom: spacing.xxl }}>
            <LogoWord size={168} />
          </View>

          {/* Tagline */}
          <Text
            style={{
              fontSize: typography.sizes.md,
              color: colors.textMuted,
              textAlign: "center",
              lineHeight: 24,
            }}
          >
            Private events.{"\n"}Full control over every guest.
          </Text>
        </View>

        {/* Get started and Log in buttons */}
        <View style={{ gap: spacing.md }}>
          <AppButton
            title="Get started"
            onPress={() => router.push("/onboarding/value-props")}
            variant="primary"
            size="lg"
            fullWidth
          />

          <AppButton
            title="Log in"
            onPress={() => router.push({ pathname: "/onboarding/phone", params: { mode: "login" } })}
            variant="ghost"
            size="lg"
            fullWidth
          />

          <Text
            style={{
              fontSize: typography.sizes.xs,
              color: colors.textDim,
              textAlign: "center",
            }}
          >
            #GTHRZ
          </Text>
        </View>
      </View>
    </Screen>
  );
}
