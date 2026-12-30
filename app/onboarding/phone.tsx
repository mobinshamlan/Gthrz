import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { AppButton } from "../../src/components/AppButton";
import { AppInput } from "../../src/components/AppInput";
import { ColumnScreen } from "../../src/components/ColumnScreen";
import { ChoiceRow } from "../../src/components/ui/ChoiceRow";
import { Measured } from "../../src/components/ui/Measured";
import { Sheet } from "../../src/components/ui/Sheet";
import { TitleMark } from "../../src/components/ui/TitleMark";
import { completeDemoSkipLogin, friendlyAuthError, sendOtp } from "../../src/lib/auth";
import { onboardingStore } from "../../src/state/onboardingStore";
import { colors } from "../../src/theme/colors";
import { radius } from "../../src/theme/radius";
import { spacing } from "../../src/theme/spacing";
import { typography } from "../../src/theme/typography";

interface Country {
  code: string;
  name: string;
}

const COUNTRIES: Country[] = [
  { code: "+966", name: "Saudi Arabia" },
  { code: "+44", name: "United Kingdom" },
  { code: "+1", name: "United States" },
  { code: "+1", name: "Canada" },
  { code: "+971", name: "United Arab Emirates" },
  { code: "+20", name: "Egypt" },
];

export default function PhoneLoginScreen() {
  const [selectedCountry, setSelectedCountry] = useState<Country>(COUNTRIES[0]);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [left, setLeft] = useState(false);

  // Validate: at least 10 digits for US/Canada, else at least 8
  const typed = phoneNumber.replace(/\D/g, "");
  // People write 05… at home; abroad the number has no leading zero.
  const digitsOnly = typed.replace(/^0+/, "");
  const minLength = selectedCountry.code === "+1" ? 10 : 8;
  const isValid = digitsOnly.length >= minLength;

  const handleSendCode = async () => {
    if (!isValid) return;
    setLoading(true);
    setError(undefined);

    const fullPhone = `${selectedCountry.code}${digitsOnly}`;

    const result = await sendOtp(fullPhone);
    if (result.error) {
      setError(friendlyAuthError(result.error));
      setLoading(false);
      return;
    }

    await onboardingStore.savePhone(fullPhone);
    setLoading(false);

    router.push({
      pathname: "/onboarding/verify",
      params: { phone: fullPhone },
    });
  };

  const handleDemoSkip = async () => {
    if (!isValid) return;
    setLoading(true);
    const fullPhone = `${selectedCountry.code}${digitsOnly}`;
    const dest = await completeDemoSkipLogin(fullPhone);
    setLoading(false);
    if (dest === "home") {
      router.replace("/");
      return;
    }
    router.replace("/onboarding/profile");
  };

  return (
    <ColumnScreen footer={<AppButton title="Send me a code" onPress={handleSendCode} disabled={!isValid} loading={loading} size="lg" fullWidth />}>
      <View style={{ gap: spacing.lg }}>
        <Measured style={{ minHeight: 100 }}>
          {(width) => <TitleMark title="Your number" role="header" width={width} minHeight={100} maxHeight={150} />}
        </Measured>
        <Text style={{ fontSize: typography.sizes.md, lineHeight: 24, color: colors.textMuted }}>
          It is how you sign in, and how hosts know it is you.
        </Text>
      </View>

      <View style={{ gap: spacing.sm }}>
        <Text style={{ fontSize: typography.sizes.sm, fontWeight: typography.weights.medium, color: colors.textMuted }}>Phone number</Text>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Pressable
            onPress={() => setShowCountryPicker(true)}
            accessibilityRole="button"
            accessibilityLabel={`Country: ${selectedCountry.name}, ${selectedCountry.code}`}
            style={({ pressed }) => ({
              height: 60,
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
              paddingHorizontal: spacing.lg,
              borderRadius: radius.lg,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: pressed ? colors.surfaceLight : colors.surface,
            })}
          >
            <Text style={{ fontSize: typography.sizes.xl, fontWeight: typography.weights.semibold, color: colors.text }}>
              {selectedCountry.code}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <AppInput
              accessibilityLabel="Phone number"
              value={phoneNumber}
              onChangeText={(text) => {
                setPhoneNumber(text);
                setError(undefined);
              }}
              placeholder={selectedCountry.code === "+966" ? "50 000 0000" : ""}
              keyboardType="phone-pad"
              autoComplete="tel-national"
              textContentType="telephoneNumber"
              onFocus={() => setLeft(false)}
              onBlur={() => setLeft(true)}
              onSubmitEditing={handleSendCode}
              style={{ height: 60, fontSize: typography.sizes.xl, fontWeight: "600" }}
            />
          </View>
        </View>
        {error ? (
          <Text accessibilityRole="alert" style={{ fontSize: typography.sizes.sm, lineHeight: 20, color: colors.error }}>
            {error}
          </Text>
        ) : left && digitsOnly.length > 0 && !isValid ? (
          <Text style={{ fontSize: typography.sizes.sm, lineHeight: 20, color: colors.textMuted }}>
            This number is too short. Check that all the digits are there.
          </Text>
        ) : null}
      </View>

      {__DEV__ ? (
        <AppButton title="Skip the code (development only)" variant="quiet" size="sm" onPress={handleDemoSkip} disabled={!isValid || loading} />
      ) : null}

      <Sheet visible={showCountryPicker} onClose={() => setShowCountryPicker(false)} title="Country">
        {COUNTRIES.map((country, i) => (
          <ChoiceRow
            key={country.name}
            label={`${country.name}  ${country.code}`}
            selected={selectedCountry.name === country.name}
            last={i === COUNTRIES.length - 1}
            onPress={() => {
              setSelectedCountry(country);
              setShowCountryPicker(false);
            }}
          />
        ))}
      </Sheet>
    </ColumnScreen>
  );
}
