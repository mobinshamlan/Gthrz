import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { AppButton } from "../../src/components/AppButton";
import { AppInput } from "../../src/components/AppInput";
import { ColumnScreen } from "../../src/components/ColumnScreen";
import { PhotoPicker } from "../../src/components/PhotoPicker";
import { Measured } from "../../src/components/ui/Measured";
import { TitleMark } from "../../src/components/ui/TitleMark";
import { uploadAvatar, upsertProfile } from "../../src/lib/auth";
import { onboardingStore } from "../../src/state/onboardingStore";
import { colors } from "../../src/theme/colors";
import { spacing } from "../../src/theme/spacing";
import { typography } from "../../src/theme/typography";
import { Alert } from "../../src/utils/alert";

export default function ProfileScreen() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [avatarUri, setAvatarUri] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);

  const isValid = firstName.trim().length > 0;

  const complete = async () => {
    const phone = await onboardingStore.getPhone();
    const fullName = [firstName.trim(), lastName.trim()].filter(Boolean).join(" ");

    let remoteAvatarUrl: string | undefined;
    if (avatarUri && phone) {
      const uploadResult = await uploadAvatar(avatarUri, phone);
      if ("error" in uploadResult) {
        Alert.alert("Your photo did not upload", uploadResult.error);
        return;
      }
      remoteAvatarUrl = uploadResult.url;
    }

    const profile = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone: phone || undefined,
      avatarUri: remoteAvatarUrl || avatarUri || undefined,
    };
    await onboardingStore.saveProfile(profile);
    if (phone) {
      await onboardingStore.saveProfileForPhone(phone, profile);
      const upsert = await upsertProfile({ phone, fullName, avatarUrl: remoteAvatarUrl });
      if (upsert.error) {
        Alert.alert("Your profile was not saved", upsert.error);
        return;
      }
    }

    await onboardingStore.setOnboarded(true);
    router.replace("/");
  };

  const handleComplete = async () => {
    if (!isValid || saving) return;
    setSaving(true);
    try {
      await complete();
    } finally {
      setSaving(false);
    }
  };

  const typedName = [firstName.trim(), lastName.trim()].filter(Boolean).join(" ");

  return (
    <ColumnScreen footer={<AppButton title="Start using Gthrz" onPress={handleComplete} disabled={!isValid} loading={saving} size="lg" fullWidth />}>
      <View style={{ gap: spacing.lg }}>
        <Measured style={{ minHeight: 150, justifyContent: "flex-end" }}>
          {(width) => (
            <TitleMark
              title={typedName || "Who are you?"}
              role="header"
              width={width}
              minHeight={100}
              maxHeight={150}
              color={typedName ? colors.primary : colors.text}
            />
          )}
        </Measured>
        <Text style={{ fontSize: typography.sizes.md, lineHeight: 24, color: colors.textMuted }}>
          Hosts see this name when you ask to join.
        </Text>
      </View>
      <PhotoPicker uri={avatarUri} name={firstName} onPick={setAvatarUri} />
      <AppInput label="First name" value={firstName} onChangeText={setFirstName} autoComplete="given-name" />
      <AppInput label="Last name (optional)" value={lastName} onChangeText={setLastName} autoComplete="family-name" onSubmitEditing={handleComplete} />
    </ColumnScreen>
  );
}
