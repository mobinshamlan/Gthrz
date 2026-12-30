import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { AppButton } from "../../src/components/AppButton";
import { ColumnScreen } from "../../src/components/ColumnScreen";
import { Measured } from "../../src/components/ui/Measured";
import { TitleMark } from "../../src/components/ui/TitleMark";
import {
  completeDemoSkipLogin,
  friendlyAuthError,
  sendOtp,
  setDevMode,
  syncCurrentProfileFromServer,
  verifyOtp,
} from "../../src/lib/auth";
import { savePushTokenForUser } from "../../src/lib/notifications";
import { TEST_BACKEND } from "../../src/lib/testBackend";
import { TEST_CODE } from "../../src/lib/testPeople";
import { onboardingStore } from "../../src/state/onboardingStore";
import { colors } from "../../src/theme/colors";
import { radius } from "../../src/theme/radius";
import { spacing } from "../../src/theme/spacing";
import { typography } from "../../src/theme/typography";
import { Alert } from "../../src/utils/alert";
import { areSamePhone } from "../../src/utils/phone";

const CODE_LENGTH = 6;
const RESEND_COOLDOWN = 30; // seconds

export default function VerifyScreen() {
  const params = useLocalSearchParams<{ phone?: string }>();
  const phone = (params.phone ?? "").trim();

  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(RESEND_COOLDOWN);
  const [sentAgain, setSentAgain] = useState(false);
  const inputRef = useRef<TextInput>(null);

  // Auto-focus the hidden input
  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 300);
    return () => clearTimeout(t);
  }, []);

  // Resend countdown
  useEffect(() => {
    if (resendTimer <= 0) return;
    const interval = setInterval(() => setResendTimer((t) => t - 1), 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  useEffect(() => {
    if (!phone) {
      Alert.alert("Start again", "We lost your number. Type it once more.", [
        { text: "OK", onPress: () => router.replace("/onboarding/phone") },
      ]);
    }
  }, [phone]);

  const handleVerify = async (typed = code) => {
    if (!phone || loading) return;
    if (typed.length < CODE_LENGTH) return;
    setLoading(true);
    setError(null);

    const result = await verifyOtp(phone, typed);

    if (result.error) {
      setError(/expired|invalid/i.test(result.error) ? "That code is not right, or it is too old." : friendlyAuthError(result.error));
      setCode("");
      setLoading(false);
      return;
    }

    // Real Supabase verify succeeded. Clear leftover Skip OTP flag.
    await setDevMode(false);

    // Auth succeeded. Save phone locally and sync profile from server (server wins).
    await onboardingStore.savePhone(phone);
    await syncCurrentProfileFromServer();

    // Register this device for push notifications (best effort, never blocks login).
    // Only meaningful for real OTP sessions; no-ops in dev/skip-OTP mode.
    savePushTokenForUser(phone).catch(() => {});

    const p = await onboardingStore.getProfile();
    if (areSamePhone(p?.phone, phone) && (p?.firstName || p?.avatarUri)) {
      await onboardingStore.setOnboarded(true);
      router.replace("/");
    } else {
      const localProfile = await onboardingStore.getProfileForPhone(phone);
      if (localProfile) {
        await onboardingStore.saveProfile({ ...localProfile, phone });
        await onboardingStore.setOnboarded(true);
        router.replace("/");
      } else {
        router.replace("/onboarding/profile");
      }
    }

    setLoading(false);
  };

  const handleResend = async () => {
    if (!phone) return;
    if (resendTimer > 0) return;
    setResendTimer(RESEND_COOLDOWN);
    const result = await sendOtp(phone);
    if (result.error) {
      setError(friendlyAuthError(result.error));
    } else {
      setSentAgain(true);
    }
  };

  const handleDemoSkip = async () => {
    if (!phone) return;
    setLoading(true);
    const dest = await completeDemoSkipLogin(phone);
    setLoading(false);
    if (dest === "home") {
      router.replace("/");
      return;
    }
    router.replace("/onboarding/profile");
  };

  return (
    <ColumnScreen
      footer={<AppButton title="Continue" onPress={() => handleVerify()} disabled={code.length < CODE_LENGTH} loading={loading} size="lg" fullWidth />}
    >
      <View style={{ gap: spacing.lg }}>
        <Measured style={{ minHeight: 100 }}>
          {(width) => <TitleMark title="Enter the code" role="header" width={width} minHeight={100} maxHeight={150} />}
        </Measured>
        <Text style={{ fontSize: typography.sizes.md, lineHeight: 24, color: colors.textMuted }}>
          {TEST_BACKEND ? `Test version: no message is sent. The code is ${TEST_CODE}.` : `We sent six digits to ${phone}.`}
        </Text>
      </View>

      <Pressable onPress={() => inputRef.current?.focus()} accessible={false} focusable={false}>
        <View style={{ flexDirection: "row", gap: spacing.sm, pointerEvents: "none" }}>
          {Array.from({ length: CODE_LENGTH }, (_, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                height: 64,
                borderRadius: radius.lg,
                backgroundColor: colors.surface,
                borderWidth: i === code.length ? 2 : 1,
                borderColor: error ? colors.error : i === code.length ? colors.primary : colors.border,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 26, fontWeight: typography.weights.bold, color: colors.text }}>{code[i] ?? ""}</Text>
            </View>
          ))}
        </View>
        <TextInput
          ref={inputRef}
          accessibilityLabel="Six-digit code"
          value={code}
          onChangeText={(text) => {
            const digits = text.replace(/\D/g, "").slice(0, CODE_LENGTH);
            setCode(digits);
            setError(null);
            if (digits.length === CODE_LENGTH) void handleVerify(digits);
          }}
          keyboardType="number-pad"
          maxLength={CODE_LENGTH}
          autoComplete={Platform.OS === "android" ? "sms-otp" : "one-time-code"}
          textContentType="oneTimeCode"
          caretHidden
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: 0.01, fontSize: 16 }}
        />
      </Pressable>

      {error ? (
        <Text accessibilityRole="alert" style={{ fontSize: typography.sizes.md, color: colors.error }}>
          {error}
        </Text>
      ) : sentAgain ? (
        <Text accessibilityRole="alert" style={{ fontSize: typography.sizes.md, color: colors.textMuted }}>
          A new code is on its way.
        </Text>
      ) : null}

      <AppButton
        title={resendTimer > 0 ? `Send again in ${resendTimer}s` : "Send the code again"}
        onPress={handleResend}
        disabled={resendTimer > 0}
        variant="secondary"
        size="sm"
        style={{ alignSelf: "flex-start" }}
      />

      {__DEV__ ? (
        <AppButton title="Skip the code (development only)" variant="quiet" size="sm" onPress={handleDemoSkip} disabled={loading} />
      ) : null}
    </ColumnScreen>
  );
}
