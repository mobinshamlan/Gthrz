import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AUDIENCE_OPTIONS, DRESS_CODE_OPTIONS } from "../../constants/eventFormOptions";
import { requestSmartPlan, SMART_PLANNER_PROMPT_MAX_LENGTH, type SmartPlan } from "../../lib/smartPlanner";
import { isEventType } from "../../lib/supabase";
import { colors } from "../../theme/colors";
import { radius } from "../../theme/radius";
import { spacing } from "../../theme/spacing";
import { typography } from "../../theme/typography";
import { bringTitleKey } from "../../utils/bringTitleKey";
import { isValidPositiveWholeCapacityString } from "../../utils/capacityInput";
import { getEventTypeLabel } from "../../utils/eventTypeBadge";
import { AppButton } from "../AppButton";
import { AppInput } from "../AppInput";
import { QuickPick } from "./OptionRow";
import { withBringItem, type EventFormState, type EventFormValues } from "./useEventForm";

export type SuggestionKey = "title" | "details" | "eventType" | "visibility" | "approvalRequired" | "capacity" | "dressCode" | "audience";
type Suggestions = Partial<Record<SuggestionKey, { text: string; patch: Partial<EventFormValues> }>>;

/** The usable parts of a plan. The host accepts each one; nothing is filled in alone. */
function readPlan(plan: SmartPlan): Suggestions {
  const found: Suggestions = {};
  const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

  const title = text(plan.title?.value);
  if (title) found.title = { text: title, patch: { title } };

  const details = text(plan.details?.value);
  if (details) found.details = { text: details, patch: { details } };

  const eventType = plan.eventType?.value;
  if (isEventType(eventType)) found.eventType = { text: getEventTypeLabel(eventType).label, patch: { eventType } };

  const visibility = plan.visibility?.value;
  if (visibility === "public" || visibility === "private") {
    found.visibility = { text: visibility === "public" ? "Public" : "Private", patch: { visibility } };
  }

  const approvalRequired = plan.approvalRequired?.value;
  if (typeof approvalRequired === "boolean") {
    found.approvalRequired = { text: approvalRequired ? "Approve each guest" : "Let guests join right away", patch: { approvalRequired } };
  }

  const capacity = String(Math.trunc(Number(plan.capacityValue?.value ?? NaN)));
  if (isValidPositiveWholeCapacityString(capacity)) found.capacity = { text: `${capacity} people`, patch: { capacity } };

  const dress = text(plan.dressCode?.value);
  const dressCode = DRESS_CODE_OPTIONS.find((option) => option.toLowerCase() === dress.toLowerCase()) ?? dress;
  if (dressCode) found.dressCode = { text: dressCode, patch: { dressCode } };

  const audience = AUDIENCE_OPTIONS.find((option) => option === plan.audience?.value);
  if (audience) found.audience = { text: audience, patch: { audience } };

  return found;
}

export function useSmartPlanner({ values, set }: EventFormState) {
  const [state, setState] = useState<"idle" | "working" | "ready" | "failed">("idle");
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState<string>();
  const [plan, setPlan] = useState<SmartPlan | null>(null);
  const [used, setUsed] = useState<SuggestionKey[]>([]);
  const [bringLeft, setBringLeft] = useState<string[]>([]);
  const all = useMemo(() => (plan ? readPlan(plan) : {}), [plan]);
  /** Offers what is not used yet and would still change something. */
  const suggestion = (key: SuggestionKey) => {
    const offer = used.includes(key) ? undefined : all[key];
    const changes = offer && Object.entries(offer.patch).some(([field, value]) => values[field as keyof EventFormValues] !== value);
    return changes ? offer : undefined;
  };
  const left = (Object.keys(all) as SuggestionKey[]).filter(suggestion).length + (bringLeft.length > 0 ? 1 : 0);

  return {
    state,
    prompt,
    error,
    left,
    bringLeft,
    setPrompt(text: string) {
      setPrompt(text);
      setError(undefined);
    },
    /** True when there is a new plan. */
    async generate(): Promise<boolean> {
      setError(undefined);
      setState("working");
      const result = await requestSmartPlan(prompt.trim());
      if (!result.ok) {
        setError(result.message);
        setState("failed");
        return false;
      }
      const bring = result.plan.bringItems?.value;
      const have = new Set(values.bring.map((item) => bringTitleKey(item.title)));
      setBringLeft(
        (Array.isArray(bring) ? bring : [])
          .filter((item): item is string => typeof item === "string" && item.trim() !== "")
          .map((item) => item.trim())
          .filter((item) => !have.has(bringTitleKey(item))),
      );
      setPlan(result.plan);
      setUsed([]);
      setState("ready");
      return true;
    },
    suggestion,
    accept(key: SuggestionKey) {
      const suggestion = all[key];
      if (suggestion) set(suggestion.patch);
      setUsed((prev) => [...prev, key]);
    },
    acceptBring(title: string) {
      set({ bring: withBringItem(values.bring, title) });
      setBringLeft((prev) => prev.filter((item) => item !== title));
    },
  };
}

export type SmartPlanner = ReturnType<typeof useSmartPlanner>;

export function SmartPlannerRow({ planner, onPress }: { planner: SmartPlanner; onPress: () => void }) {
  const { state, left } = planner;
  const detail = {
    idle: "Describe your event and get a first draft.",
    working: "Writing your draft…",
    failed: "The draft did not work. Tap to try again.",
    ready: left > 0 ? `${left} ${left === 1 ? "suggestion" : "suggestions"} left, each under its own field.` : "All suggestions used. Tap to start again.",
  }[state];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Smart Planner. ${detail}`}
      style={({ pressed }) => ({
        minHeight: 56,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        paddingVertical: spacing.md,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: colors.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Ionicons name="create-outline" size={20} color={colors.textMuted} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: typography.sizes.md, color: colors.text }}>Smart Planner</Text>
        <Text style={{ fontSize: typography.sizes.sm, lineHeight: 20, color: colors.textMuted }}>{detail}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
    </Pressable>
  );
}

export function SmartPlannerPrompt({ planner, onReady }: { planner: SmartPlanner; onReady: () => void }) {
  const working = planner.state === "working";
  return (
    <>
      <AppInput
        label="Your event"
        value={planner.prompt}
        onChangeText={planner.setPrompt}
        editable={!working}
        placeholder="Birthday for 20 friends. Pizza and games at home."
        multiline
        maxLength={SMART_PLANNER_PROMPT_MAX_LENGTH}
        error={planner.error}
        hint={`More detail gives a better draft. ${planner.prompt.length} of ${SMART_PLANNER_PROMPT_MAX_LENGTH} letters used.`}
      />
      <AppButton
        title={working ? "Writing your draft" : "Write a draft"}
        loading={working}
        disabled={!working && !planner.prompt.trim()}
        onPress={async () => {
          if (await planner.generate()) onReady();
        }}
        size="lg"
        fullWidth
      />
    </>
  );
}

const suggested = { borderLeftWidth: 3, borderLeftColor: colors.borderStrong, paddingLeft: spacing.md } as const;

/** An offer from the planner, right under the field it would fill. */
export function PlannerSuggestion({ planner, name }: { planner?: SmartPlanner; name: SuggestionKey }) {
  const suggestion = planner?.suggestion(name);
  if (!suggestion) return null;
  return (
    <View style={[suggested, { flexDirection: "row", alignItems: "center", gap: spacing.md }]}>
      <Text numberOfLines={4} style={{ flex: 1, fontSize: typography.sizes.sm, lineHeight: 20, color: colors.textMuted }}>
        Suggested: <Text style={{ color: colors.text }}>{suggestion.text}</Text>
      </Text>
      <Pressable
        onPress={() => planner?.accept(name)}
        accessibilityRole="button"
        accessibilityLabel={`Use ${suggestion.text}`}
        style={({ pressed }) => ({
          minHeight: 44,
          minWidth: 60,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: radius.lg,
          backgroundColor: pressed ? colors.surfaceLighter : colors.surfaceLight,
        })}
      >
        <Text style={{ fontSize: typography.sizes.sm, fontWeight: typography.weights.semibold, color: colors.text }}>Use</Text>
      </Pressable>
    </View>
  );
}

export function PlannerBringSuggestions({ planner }: { planner?: SmartPlanner }) {
  if (!planner || planner.bringLeft.length === 0) return null;
  return (
    <View style={[suggested, { gap: spacing.sm }]}>
      <Text style={{ fontSize: typography.sizes.sm, color: colors.textMuted }}>Suggested. Tap one to add it.</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        {planner.bringLeft.map((title) => (
          <QuickPick key={title} label={title} accessibilityLabel={`Add ${title}`} onPress={() => planner.acceptBring(title)} />
        ))}
      </ScrollView>
    </View>
  );
}
