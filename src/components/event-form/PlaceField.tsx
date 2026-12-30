import { useEffect, useState } from "react";
import { ActivityIndicator, Keyboard, Platform, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { onboardingStore } from "../../state/onboardingStore";
import { colors } from "../../theme/colors";
import { radius } from "../../theme/radius";
import { spacing } from "../../theme/spacing";
import { typography } from "../../theme/typography";
import { addRecentLocation, getRecentLocations } from "../../utils/recentLocations";
import type { IconName } from "../AppButton";
import { AppInput } from "../AppInput";
import { IconButton } from "../ui/IconButton";
import type { LocationSelection } from "./useEventForm";

interface FieldButtonProps {
  label: string;
  value?: string;
  detail?: string;
  placeholder: string;
  icon: IconName;
  onPress: () => void;
  onClear?: () => void;
  invalid?: boolean;
}

/** Looks like a text field and opens a sheet. */
export function FieldButton({ label, value, detail, placeholder, icon, onPress, onClear, invalid }: FieldButtonProps) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={{ fontSize: typography.sizes.sm, fontWeight: typography.weights.medium, color: colors.textMuted }}>{label}</Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          minHeight: 52,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: invalid ? colors.error : colors.border,
          backgroundColor: colors.surface,
        }}
      >
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${value || placeholder}`}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: 50,
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.md,
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.sm,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Ionicons name={icon} size={19} color={colors.textMuted} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={2} style={{ fontSize: typography.sizes.md, color: value ? colors.text : colors.textDim }}>
              {value || placeholder}
            </Text>
            {detail ? (
              <Text numberOfLines={1} style={{ fontSize: typography.sizes.sm, color: colors.textMuted }}>
                {detail}
              </Text>
            ) : null}
          </View>
        </Pressable>
        {value && onClear ? <IconButton icon="close" label={`Remove ${label.toLowerCase()}`} size={19} color={colors.textMuted} onPress={onClear} /> : null}
      </View>
    </View>
  );
}

interface SearchResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  name?: string;
}

const DEBOUNCE_MS = 350;
const MIN_QUERY = 2;

function readResult(result: SearchResult): { title: string; subtitle: string } {
  const parts = result.display_name.split(",").map((part) => part.trim());
  const name = result.name?.trim();
  if (!name) return { title: parts[0] || result.display_name, subtitle: parts.slice(1, 4).join(", ") };
  const rest = parts.filter((part) => part.toLowerCase() !== name.toLowerCase()).slice(0, 3);
  return { title: name, subtitle: rest.join(", ") || parts.slice(1, 4).join(", ") };
}

async function searchPlaces(query: string, signal: AbortSignal): Promise<SearchResult[]> {
  const response = await fetch(
    `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query)}&addressdetails=1&limit=8`,
    {
      signal,
      headers: {
        Accept: "application/json",
        // The search service refuses browser requests that carry a custom header.
        ...(Platform.OS === "web" ? null : { "X-Requested-With": "gthrz-university-project" }),
      },
    },
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

interface PlaceSearchProps {
  value: LocationSelection;
  onSelect: (location: LocationSelection) => void;
}

/** Search for a place, or keep exactly what was typed. */
export function PlaceSearch({ value, onSelect }: PlaceSearchProps) {
  // Only typed addresses come back for editing; a picked place is searched for again.
  const [start] = useState(value.lat == null ? value.name.trim() : "");
  const [query, setQuery] = useState(start);
  const [phone, setPhone] = useState<string | null>(null);
  const [recents, setRecents] = useState<string[]>([]);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [status, setStatus] = useState<"idle" | "searching" | "done" | "failed">("idle");
  const typed = query.trim();
  const canUse = typed.length >= MIN_QUERY;

  useEffect(() => {
    void onboardingStore.getPhone().then(async (saved) => {
      setPhone(saved);
      setRecents(await getRecentLocations(saved));
    });
  }, []);

  useEffect(() => {
    setResults([]);
    // A saved address is not sent to the search service until the host changes it.
    if (typed.length < MIN_QUERY || typed === start) {
      setStatus("idle");
      return;
    }
    setStatus("searching");
    const request = new AbortController();
    const timer = setTimeout(() => {
      searchPlaces(typed, request.signal)
        .then((found) => {
          if (request.signal.aborted) return;
          setResults(found);
          setStatus("done");
        })
        .catch(() => {
          if (!request.signal.aborted) setStatus("failed");
        });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [typed, start]);

  const select = (location: LocationSelection) => {
    Keyboard.dismiss();
    void addRecentLocation(location.name, phone);
    onSelect(location);
  };

  return (
    <>
      <AppInput
        autoFocus
        accessibilityLabel="Place or address"
        placeholder="Search for a place, or type an address"
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={() => canUse && select({ name: typed })}
      />
      <View>
        {canUse ? <PlaceRow icon="pencil" title={`Use “${typed}”`} subtitle="Exactly as you typed it" onPress={() => select({ name: typed })} /> : null}
        {results.map((result) => {
          const { title, subtitle } = readResult(result);
          return (
            <PlaceRow
              key={result.place_id}
              icon="location-outline"
              title={title}
              subtitle={subtitle}
              onPress={() => select({ name: title, address: subtitle || undefined, lat: parseFloat(result.lat), lng: parseFloat(result.lon) })}
            />
          );
        })}
        {typed.length < MIN_QUERY && recents.length > 0 ? (
          <>
            <Text style={{ fontSize: typography.sizes.sm, color: colors.textMuted, paddingBottom: spacing.xs }}>Places you used before</Text>
            {recents.map((place) => (
              <PlaceRow key={place} icon="time-outline" title={place} onPress={() => select({ name: place })} />
            ))}
          </>
        ) : null}
      </View>
      {status === "searching" ? <ActivityIndicator color={colors.textMuted} accessibilityLabel="Searching" /> : null}
      {status === "failed" ? <Note>Place search is not working right now. You can still use what you typed.</Note> : null}
      {status === "done" && results.length === 0 ? <Note>No places found. You can still use what you typed.</Note> : null}
    </>
  );
}

function Note({ children }: { children: string }) {
  return (
    <Text accessibilityLiveRegion="polite" style={{ fontSize: typography.sizes.sm, lineHeight: 20, color: colors.textMuted }}>
      {children}
    </Text>
  );
}

function PlaceRow({ icon, title, subtitle, onPress }: { icon: IconName; title: string; subtitle?: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        minHeight: 52,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        paddingVertical: spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Ionicons name={icon} size={19} color={colors.textMuted} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={2} style={{ fontSize: typography.sizes.md, color: colors.text, textAlign: "left" }}>
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} style={{ fontSize: typography.sizes.sm, color: colors.textMuted, textAlign: "left" }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
