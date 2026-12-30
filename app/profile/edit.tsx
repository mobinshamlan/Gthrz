import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { AppButton } from "../../src/components/AppButton";
import { AppInput } from "../../src/components/AppInput";
import { ColumnScreen } from "../../src/components/ColumnScreen";
import { PhotoPicker } from "../../src/components/PhotoPicker";
import { syncCurrentProfileFromServer, uploadAvatar, upsertProfile } from "../../src/lib/auth";
import { onboardingStore, type UserProfile } from "../../src/state/onboardingStore";
import { Alert } from "../../src/utils/alert";
import { goBack } from "../../src/utils/goBack";

export default function ProfileEditScreen() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editAvatarUri, setEditAvatarUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadProfile = useCallback(async () => {
    const [p, ph] = await Promise.all([
      onboardingStore.getProfile(),
      onboardingStore.getPhone(),
    ]);
    setProfile(p);
    setPhone(ph);
    setEditFirstName(p?.firstName ?? "");
    setEditLastName(p?.lastName ?? "");
    setEditAvatarUri(p?.avatarUri ?? null);
  }, []);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      syncCurrentProfileFromServer()
        .catch(() => {})
        .finally(() => {
          if (!cancelled) void loadProfile();
        });
      return () => {
        cancelled = true;
      };
    }, [loadProfile])
  );

  const handleSaveProfile = async () => {
    if (!phone) return;
    if (!editFirstName.trim()) {
      Alert.alert("Add your first name", "Hosts and guests see it.");
      return;
    }
    setSaving(true);
    try {
      let resolvedAvatarUri: string | undefined = editAvatarUri ?? undefined;
      if (editAvatarUri && !editAvatarUri.startsWith("http")) {
        const uploadResult = await uploadAvatar(editAvatarUri, phone);
        if ("error" in uploadResult) {
          Alert.alert("Your photo did not upload", uploadResult.error);
          setSaving(false);
          return;
        }
        resolvedAvatarUri = uploadResult.url;
      }

      const updated: UserProfile = {
        firstName: editFirstName.trim() || profile?.firstName || "",
        lastName: editLastName.trim() || profile?.lastName || "",
        phone,
        avatarUri: resolvedAvatarUri,
      };
      await onboardingStore.saveProfile(updated);
      await onboardingStore.saveProfileForPhone(phone, updated);

      const fullName = [updated.firstName, updated.lastName].filter(Boolean).join(" ");
      const upsert = await upsertProfile({ phone, fullName, avatarUrl: resolvedAvatarUri });
      if (upsert.error) {
        Alert.alert("Your profile was not saved", upsert.error);
        setSaving(false);
        return;
      }

      goBack();
    } catch (err) {
      Alert.alert("Your profile was not saved", err instanceof Error ? err.message : "Failed to save profile");
    } finally {
      setSaving(false);
    }
  };

  const isValid = editFirstName.trim().length > 0;

  return (
    <ColumnScreen
      title="Edit profile"
      footer={<AppButton title="Save" onPress={handleSaveProfile} disabled={!isValid} loading={saving} size="lg" fullWidth />}
    >
      <PhotoPicker uri={editAvatarUri} name={editFirstName} onPick={setEditAvatarUri} />
      <AppInput label="First name" value={editFirstName} onChangeText={setEditFirstName} autoComplete="given-name" />
      <AppInput label="Last name" value={editLastName} onChangeText={setEditLastName} autoComplete="family-name" />
    </ColumnScreen>
  );
}
