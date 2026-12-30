import { useState, useRef, useEffect } from "react";
import * as ImagePicker from "expo-image-picker";
import {
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Pressable,
  Modal,
  Keyboard,
  ImageBackground,
  StatusBar,
  useWindowDimensions,
  TextInput,
} from "react-native";
import { Alert } from "../../src/utils/alert";
import { router, Stack } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useEvents, type LineupEntry } from "@/src/state/eventsStore";
import { onboardingStore } from "@/src/state/onboardingStore";
import { EventType } from "@/src/lib/supabase";
import { StackScreenTopBar } from "@/src/components/StackScreenTopBar";
import { AppButton } from "@/src/components/AppButton";
import { AppInput } from "@/src/components/AppInput";
import { colors } from "@/src/theme/colors";
import { spacing } from "@/src/theme/spacing";
import { radius } from "@/src/theme/radius";
import { typography } from "@/src/theme/typography";
import { formatEventDate } from "@/src/utils/formatEventDate";
import { getCoverOptions, getCoverSource, getDefaultCoverKey, getEventFormHeroCoverSource } from "@/src/utils/covers";
import { LocationCardWithPicker, type LocationSelection } from "@/src/components/LocationCardWithPicker";
import { isValidCoverUrl } from "@/src/utils/coverUrl";
import { uploadEventCover } from "@/src/utils/uploadEventCover";
import { useKeyboardInset } from "@/src/hooks/useKeyboardInset";
import {
  formatTime24ToDisplay,
  formatLineupTimeRange,
  parseTime24ToDate,
  dateToTime24,
  isEndAfterStart,
} from "@/src/utils/lineupTime";
import type { EndDayOffset } from "@/src/lib/supabase";
import { BRING_SUGGESTIONS, EVENT_TYPE_OPTIONS } from "@/src/constants/eventFormOptions";
import { bringTitleKey } from "@/src/utils/bringTitleKey";
import { getEntryFeePreviewLine } from "@/src/utils/entryFeePreview";
import { isValidPositiveWholeCapacityString } from "@/src/utils/capacityInput";
import {
  EVENT_FORM_HERO_PADDING_H,
  eventFormScrollPaddingBottom,
  EventFormSectionCard,
  EventFormHero,
  EventFormEventTypeChips,
  EventFormErrorBanner,
  EventFormFooter,
  EventFormEssentialsHeading,
  EventFormTogglePair,
  EventFormAudienceChips,
  EventFormCapacityControl,
  EventFormDressCodeControl,
  EventFormLocationVisibilityControl,
  EventFormPriceSection,
  EventFormCapacitySheetModal,
  EventFormRevealAddressSheetModal,
  EventFormDressCodeSheetModal,
  EventFormSmartPlannerCard,
  EventFormSmartPlannerModal,
  type SmartPlannerCardState,
  EVENT_FORM_DRESS_CODE_CUSTOM,
} from "@/src/components/event-form";
import { requestSmartPlan, type SmartPlan } from "@/src/lib/smartPlanner";
import {
  SmartPlannerSuggestion,
  SmartPlannerFieldHighlight,
} from "@/src/components/event-form";
import { isEventType } from "@/src/lib/supabase";
import { EVENT_FORM_DRESS_CODE_PRESETS } from "@/src/components/event-form/eventFormDressCode";

/** Keys for tracking which Smart Planner suggestions have been accepted. */
type AcceptedSuggestionKey =
  | "title"
  | "details"
  | "eventType"
  | "visibility"
  | "approvalRequired"
  | "capacityValue"
  | "dressCode"
  | "audience"
  | "bringItems";

const AUDIENCE_VALUES = ["Men only", "Mixed", "Women only"] as const;
const DRESS_PRESETS = EVENT_FORM_DRESS_CODE_PRESETS.filter(
  (p) => p !== EVENT_FORM_DRESS_CODE_CUSTOM,
);

/** Returns suggestion keys that currently have a usable value in the plan. */
function getOfferedSuggestionKeys(
  plan: SmartPlan | null,
  bringOfferedItems: string[] = [],
): AcceptedSuggestionKey[] {
  if (!plan) return [];
  const keys: AcceptedSuggestionKey[] = [];

  if (typeof plan.title?.value === "string" && plan.title.value.trim()) keys.push("title");
  if (typeof plan.details?.value === "string" && plan.details.value.trim()) keys.push("details");
  if (typeof plan.eventType?.value === "string" && isEventType(plan.eventType.value)) {
    keys.push("eventType");
  }
  if (plan.visibility?.value === "public" || plan.visibility?.value === "private") {
    keys.push("visibility");
  }
  if (typeof plan.approvalRequired?.value === "boolean") keys.push("approvalRequired");
  if (
    typeof plan.capacityValue?.value === "number" &&
    Number.isFinite(plan.capacityValue.value)
  ) {
    keys.push("capacityValue");
  }
  if (typeof plan.dressCode?.value === "string" && plan.dressCode.value.trim()) {
    keys.push("dressCode");
  }
  if (
    typeof plan.audience?.value === "string" &&
    (AUDIENCE_VALUES as readonly string[]).includes(plan.audience.value)
  ) {
    keys.push("audience");
  }
  if (bringOfferedItems.length > 0) keys.push("bringItems");

  return keys;
}

function serializeLocationForDirty(loc: LocationSelection): string {
  return JSON.stringify({
    name: (loc.name ?? "").trim(),
    address: loc.address ?? undefined,
    lat: loc.lat ?? undefined,
    lng: loc.lng ?? undefined,
  });
}

function serializeBringStringsForDirty(items: string[]): string {
  return JSON.stringify([...items]);
}

const HERO_PADDING_H = EVENT_FORM_HERO_PADDING_H;

export default function CreateEventScreen() {
  const { createEvent, addContribution } = useEvents();
  const insets = useSafeAreaInsets();
  const keyboardInset = useKeyboardInset();

  const [title, setTitle] = useState("");
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [locationData, setLocationData] = useState<LocationSelection>({ name: "" });
  const [details, setDetails] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [approvalRequired, setApprovalRequired] = useState(false);
  const [allowPlusOne, setAllowPlusOne] = useState(false);
  const [hideGuestNames, setHideGuestNames] = useState(false);
  const [hideGuestAvatars, setHideGuestAvatars] = useState(false);
  const [eventType, setEventType] = useState<EventType | null>(null);
  const [selectedCoverType, setSelectedCoverType] = useState<EventType | null>(null);
  const [coverKey, setCoverKey] = useState<string>("");
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [showCoverModal, setShowCoverModal] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [userPhone, setUserPhone] = useState<string | null>(null);
  const [locationVisibility, setLocationVisibility] = useState<"now" | "reveal">("now");
  const [revealHoursBefore, setRevealHoursBefore] = useState<number | null>(null);
  const [locationExactAudience, setLocationExactAudience] = useState<"all_viewers" | "going_only">("going_only");
  const [capacityMode, setCapacityMode] = useState<"unlimited" | "set">("unlimited");
  const [capacityValue, setCapacityValue] = useState("");
  const [showCapacitySheet, setShowCapacitySheet] = useState(false);
  const [capacitySheetTemp, setCapacitySheetTemp] = useState("");
  const [showRevealSheet, setShowRevealSheet] = useState(false);
  const [revealSheetTemp, setRevealSheetTemp] = useState<number>(24);
  const [revealSheetCustom, setRevealSheetCustom] = useState("");
  const [lineup, setLineup] = useState<LineupEntry[]>([]);
  const [draftLineup, setDraftLineup] = useState<LineupEntry | null>(null);
  const [draftEditingIndex, setDraftEditingIndex] = useState<number | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [lineupTimePicker, setLineupTimePicker] = useState<{ index: number; field: "startTime" | "endTime" } | null>(null);
  const [lineupTimePickerValue, setLineupTimePickerValue] = useState<Date>(() => {
    const d = new Date();
    d.setHours(20, 0, 0, 0);
    return d;
  });

  const [dressCode, setDressCode] = useState<string>("");
  const [dressCodeCustom, setDressCodeCustom] = useState<string>("");
  const [showDressCodeSheet, setShowDressCodeSheet] = useState(false);
  const [dressCodeSheetTemp, setDressCodeSheetTemp] = useState<string>("");
  const [dressCodeSheetCustom, setDressCodeSheetCustom] = useState<string>("");
  const [audience, setAudience] = useState<string>("");
  const [bringItems, setBringItems] = useState<string[]>([]);
  const [bringInput, setBringInput] = useState("");
  const [priceMode, setPriceMode] = useState<"free" | "paid">("free");
  const [priceAmount, setPriceAmount] = useState("");
  const [priceCurrency, setPriceCurrency] = useState("SAR");
  const [showSmartPlannerSheet, setShowSmartPlannerSheet] = useState(false);
  const [smartPlannerPrompt, setSmartPlannerPrompt] = useState("");
  const [smartPlannerCardState, setSmartPlannerCardState] = useState<SmartPlannerCardState>("idle");
  const [smartPlannerModalError, setSmartPlannerModalError] = useState<string | null>(null);
  const [smartPlan, setSmartPlan] = useState<SmartPlan | null>(null);
  const smartPlannerRequestId = useRef(0);
  const [acceptedSuggestions, setAcceptedSuggestions] = useState<Set<AcceptedSuggestionKey>>(new Set());
  const [highlightedField, setHighlightedField] = useState<AcceptedSuggestionKey | null>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Snapshot of bring-item suggestions for the current plan (stable across accepts). */
  const bringSuggestionItemsRef = useRef<string[]>([]);

  const offeredSuggestionKeys = getOfferedSuggestionKeys(
    smartPlan,
    bringSuggestionItemsRef.current,
  );
  const remainingSuggestionCount = offeredSuggestionKeys.filter(
    (key) => !acceptedSuggestions.has(key),
  ).length;
  const totalSuggestionCount = offeredSuggestionKeys.length;

  /** Mark a suggestion as accepted (hides it from the UI after exit animation). */
  const dismissSuggestion = (key: AcceptedSuggestionKey) => {
    setAcceptedSuggestions((prev) => new Set(prev).add(key));
  };

  /** Brief purple pulse on the field that just received a suggestion. */
  const highlightField = (key: AcceptedSuggestionKey) => {
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    setHighlightedField(key);
    highlightTimerRef.current = setTimeout(() => {
      setHighlightedField((current) => (current === key ? null : current));
      highlightTimerRef.current = null;
    }, 320);
  };

  /** Check if a suggestion should be shown (exists and not yet accepted). */
  const shouldShowSuggestion = (key: AcceptedSuggestionKey): boolean => {
    return smartPlan != null && !acceptedSuggestions.has(key);
  };

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const dressCodeValue = dressCode === EVENT_FORM_DRESS_CODE_CUSTOM ? dressCodeCustom.trim() : dressCode;

  const DRAFT_INDEX = -1;

  const openDraft = () => {
    setDraftError(null);
    setDraftLineup({ name: "", startTime: "", endTime: "", note: "", endDayOffset: 0 });
    setDraftEditingIndex(null);
  };

  const openEditDraft = (index: number) => {
    const source = lineup[index];
    if (!source) return;
    setDraftError(null);
    setDraftLineup({
      name: source.name ?? "",
      startTime: source.startTime?.trim() || "",
      endTime: source.endTime?.trim() || "",
      endDayOffset: Math.min(1, source.endDayOffset ?? 0) as EndDayOffset,
      note: source.note ?? "",
    });
    setDraftEditingIndex(index);
  };

  const cancelDraft = () => {
    setLineupTimePicker(null);
    setDraftLineup(null);
    setDraftEditingIndex(null);
    setDraftError(null);
  };

  const updateLineupEntry = (index: number, field: keyof LineupEntry, value: string | number) =>
    setLineup((prev) => prev.map((e, i) => (i === index ? { ...e, [field]: value } : e)));

  const updateDraftEntry = (field: keyof LineupEntry, value: string | number) => {
    setDraftLineup((prev) => (prev ? { ...prev, [field]: value } : null));
    setDraftError(null);
  };

  const validateDraft = (): string | null => {
    if (!draftLineup) return null;
    if (!draftLineup.name?.trim() || !draftLineup.startTime?.trim() || !draftLineup.endTime?.trim())
      return "Name, start and end are required";
    const startTime = draftLineup.startTime.trim();
    const endTime = draftLineup.endTime.trim();
    const crossesMidnight = Math.min(1, draftLineup.endDayOffset ?? 0) === 1;
    if (!crossesMidnight && !isEndAfterStart(startTime, endTime)) {
      return "End time must be after start time";
    }
    return null;
  };

  const confirmDraft = () => {
    if (!draftLineup) return;
    const err = validateDraft();
    if (err) {
      setDraftError(err);
      return;
    }
    const startTime = draftLineup.startTime?.trim();
    const endTime = draftLineup.endTime?.trim();
    if (!startTime || !endTime) {
      setDraftError("Name, start and end are required");
      return;
    }
    const entry: LineupEntry = {
      name: draftLineup.name.trim(),
      startTime,
      endTime,
      endDayOffset: Math.min(1, draftLineup.endDayOffset ?? 0) as EndDayOffset,
      note: (draftLineup.note ?? "").trim(),
    };
    if (draftEditingIndex === null) {
      setLineup((prev) => [...prev, entry]);
    } else {
      setLineup((prev) => {
        if (draftEditingIndex < 0 || draftEditingIndex >= prev.length) return prev;
        const next = [...prev];
        next[draftEditingIndex] = entry;
        return next;
      });
    }
    cancelDraft();
  };

  const removeLineupEntry = (index: number) =>
    setLineup((prev) => prev.filter((_, i) => i !== index));

  const requestDeleteLineupEntry = () => {
    if (draftEditingIndex === null) return;
    const name = draftLineup?.name?.trim() || lineup[draftEditingIndex]?.name?.trim() || "this performer";
    Alert.alert(
      "Remove performer?",
      `This will remove ${name} from the lineup.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Remove", style: "destructive", onPress: () => {
          removeLineupEntry(draftEditingIndex);
          cancelDraft();
        } },
      ]
    );
  };

  const { width: screenWidth } = useWindowDimensions();
  const heroWidth = screenWidth - HERO_PADDING_H * 2;

  const pickerClosedAt = useRef(0);

  useEffect(() => {
    onboardingStore.getPhone().then(setUserPhone);
  }, []);

  const effectiveCapacity = capacityMode === "unlimited" ? "" : capacityValue;

  const initialValues = useRef({
    title: "",
    dateTime: null as number | null,
    locationJson: serializeLocationForDirty({ name: "" }),
    details: "",
    capacityMode: "unlimited" as const,
    capacityValue: "",
    visibility: "private" as const,
    approvalRequired: false,
    eventType: null as EventType | null,
    selectedCoverType: null as EventType | null,
    coverKey: "",
    coverUrl: null as string | null,
    locationVisibility: "now" as const,
    revealHoursBefore: null as number | null,
    locationExactAudience: "going_only" as "all_viewers" | "going_only",
    allowPlusOne: false,
    hideGuestNames: false,
    hideGuestAvatars: false,
    dressEffective: "",
    audience: "",
    lineupJson: "[]" as string,
    bringItemsJson: "[]" as string,
  });

  const isDirty =
    draftLineup !== null ||
    title.trim() !== initialValues.current.title ||
    (selectedDate ? selectedDate.getTime() : null) !== initialValues.current.dateTime ||
    serializeLocationForDirty(locationData) !== initialValues.current.locationJson ||
    details.trim() !== initialValues.current.details ||
    capacityMode !== initialValues.current.capacityMode ||
    capacityValue !== initialValues.current.capacityValue ||
    visibility !== initialValues.current.visibility ||
    approvalRequired !== initialValues.current.approvalRequired ||
    locationVisibility !== initialValues.current.locationVisibility ||
    revealHoursBefore !== initialValues.current.revealHoursBefore ||
    locationExactAudience !== initialValues.current.locationExactAudience ||
    eventType !== initialValues.current.eventType ||
    selectedCoverType !== initialValues.current.selectedCoverType ||
    coverKey !== initialValues.current.coverKey ||
    coverUrl !== initialValues.current.coverUrl ||
    allowPlusOne !== initialValues.current.allowPlusOne ||
    hideGuestNames !== initialValues.current.hideGuestNames ||
    hideGuestAvatars !== initialValues.current.hideGuestAvatars ||
    dressCodeValue !== initialValues.current.dressEffective ||
    audience !== initialValues.current.audience ||
    JSON.stringify(lineup) !== initialValues.current.lineupJson ||
    serializeBringStringsForDirty(bringItems) !== initialValues.current.bringItemsJson;

  const handleBack = () => {
    if (isDirty) {
      Alert.alert(
        "Discard changes?",
        "You have unsaved changes. Are you sure you want to leave?",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Discard", style: "destructive", onPress: () => router.back() },
        ]
      );
    } else {
      router.back();
    }
  };

  const handlePickPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Please allow access to your photo library.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      const localUri = result.assets[0].uri;
      setUploadingCover(true);
      try {
        const publicUrl = await uploadEventCover(localUri);
        if (publicUrl) {
          setCoverUrl(publicUrl);
          setCoverKey("");
          setShowCoverModal(false);
        } else {
          Alert.alert("Upload failed", "Could not upload the image. Try again or pick a preset cover.");
        }
      } finally {
        setUploadingCover(false);
      }
    }
  };

  const hasLineupTimeError = false;
  const hasPaidAmountError = priceMode === "paid" && (priceAmount.trim() === "" || Number.isNaN(parseFloat(priceAmount)) || parseFloat(priceAmount) <= 0);
  const hasPastDateError = selectedDate !== null && selectedDate <= new Date();
  const hasCapacityError =
    capacityMode === "set" && !isValidPositiveWholeCapacityString(capacityValue);

  const isValid =
    title.trim().length > 0 &&
    selectedDate !== null &&
    selectedDate > new Date() &&
    !hasLineupTimeError &&
    !hasPaidAmountError &&
    !hasCapacityError;

  const handleCreate = async () => {
    if (creating) return;
    if (!isValid || !selectedDate) {
      setShowValidationErrors(true);
      return;
    }
    setShowValidationErrors(false);
    setError(null);
    setCreating(true);
    try {
      const phone = await onboardingStore.getPhone();
      const eventId = await createEvent({
        title: title.trim(),
        dateTime: selectedDate.toISOString(),
        locationName: locationData.name.trim() || undefined,
        locationAddress: locationData.address || undefined,
        locationLat: locationData.lat,
        locationLng: locationData.lng,
        details: details.trim() || undefined,
        capacity: effectiveCapacity.trim() || undefined,
        visibility,
        approvalRequired,
        eventType: eventType ?? undefined,
        coverKey: coverKey || undefined,
        coverUrl: isValidCoverUrl(coverUrl) ? coverUrl ?? undefined : undefined,
        lineup: lineup.length > 0
          ? lineup.map((e) => ({
              name: e.name.trim(),
              startTime: e.startTime?.trim() || undefined,
              endTime: e.endTime?.trim() || undefined,
              endDayOffset: Math.min(1, e.endDayOffset ?? 0) as EndDayOffset,
              note: e.note?.trim() || undefined,
            })).filter((e) => e.name)
          : undefined,
        locationVisibility,
        revealHoursBefore: locationVisibility === "reveal" && revealHoursBefore != null && revealHoursBefore > 0 ? revealHoursBefore : undefined,
        locationExactAudience,
        hideGuestNames,
        hideGuestAvatars,
        dressCode: dressCodeValue || undefined,
        audience: audience || undefined,
        allowPlusOne,
        priceMode,
        priceAmount: priceMode === "paid" && priceAmount.trim() !== "" ? parseFloat(priceAmount) : null,
        priceCurrency: priceMode === "paid" ? priceCurrency : undefined,
      });
      if (eventId && bringItems.length > 0) {
        await Promise.all(bringItems.map((item) => addContribution(eventId, item)));
      }
      setCreating(false);
      Alert.alert("Event created", "Your event is ready.", [
        { text: "OK", onPress: () => router.replace("/events") },
      ]);
    } catch (err) {
      const raw = err instanceof Error ? err.message : "Failed to create event";
      const isNetworkFailure =
        raw.includes("Network request failed") ||
        raw.includes("network request failed") ||
        (err instanceof TypeError && err.message?.includes("Network"));
      setError(
        isNetworkFailure
          ? "Can't reach the server. Check your internet connection and that EXPO_PUBLIC_SUPABASE_URL in .env is a public URL (e.g. https://xxx.supabase.co), not localhost. Restart with: npx expo start -c"
          : raw
      );
      setCreating(false);
    }
  };

  const handleDateChange = (_: unknown, date?: Date) => {
    if (!date) { setShowDatePicker(false); return; }
    const next = selectedDate ? new Date(selectedDate) : new Date();
    next.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
    setSelectedDate(next);
    if (Platform.OS === "android") { setShowDatePicker(false); setShowTimePicker(true); }
  };

  const handleTimeChange = (_: unknown, date?: Date) => {
    if (!date) { setShowTimePicker(false); return; }
    const next = selectedDate ? new Date(selectedDate) : new Date();
    next.setHours(date.getHours(), date.getMinutes(), 0, 0);
    setSelectedDate(next);
    if (Platform.OS === "android") setShowTimePicker(false);
  };

  const handleDateNext = () => {
    setShowDatePicker(false);
    setShowTimePicker(true);
    pickerClosedAt.current = Date.now();
  };

  const handleTimeDone = () => {
    setShowTimePicker(false);
    pickerClosedAt.current = Date.now();
  };

  const openDatePicker = () => {
    if (Date.now() - pickerClosedAt.current < 250) return;
    Keyboard.dismiss();
    setShowDatePicker(true);
  };

  const ctaBottom = Math.max(spacing.lg, insets.bottom);
  const entryFeePreviewLine = getEntryFeePreviewLine(priceAmount, priceCurrency);
  const coverSource = getEventFormHeroCoverSource(coverUrl, coverKey, eventType);

  const handleEventTypeChange = (type: EventType | null) => {
    setEventType(type);
    // Keep current cover unchanged. Event type selection should not
    // implicitly change preset or uploaded cover.
  };

  const openLineupTimePicker = (index: number, field: "startTime" | "endTime") => {
    const entry = index === DRAFT_INDEX ? draftLineup : lineup[index];
    const current = field === "startTime" ? entry?.startTime : entry?.endTime;
    setLineupTimePickerValue(parseTime24ToDate(current));
    setLineupTimePicker({ index, field });
  };

  const applyPickedLineupTime = (
    index: number,
    field: "startTime" | "endTime",
    t: string
  ) => {
    if (index === DRAFT_INDEX) {
      setDraftLineup((prev) => {
        if (!prev) return null;
        const next = { ...prev, [field]: t };
        if (field === "startTime") {
          next.endDayOffset = prev.endTime && !isEndAfterStart(t, prev.endTime) ? 1 : 0;
        } else {
          next.endDayOffset = prev.startTime && !isEndAfterStart(prev.startTime, t) ? 1 : 0;
        }
        return next;
      });
      return;
    }
    updateLineupEntry(index, field, t);
  };

  const handleLineupTimeChange = (_: unknown, date?: Date) => {
    if (date != null && lineupTimePicker != null) {
      const t = dateToTime24(date);
      // Keep draft lineup times in sync immediately (especially on iOS spinner),
      // so saving right after editing does not reuse stale times.
      applyPickedLineupTime(lineupTimePicker.index, lineupTimePicker.field, t);
    }
    if (Platform.OS === "android") {
      setLineupTimePicker(null);
      return;
    }
    if (date != null) setLineupTimePickerValue(date);
  };

  const confirmLineupTime = () => {
    if (lineupTimePicker == null) return;
    const t = dateToTime24(lineupTimePickerValue);
    applyPickedLineupTime(lineupTimePicker.index, lineupTimePicker.field, t);
    setLineupTimePicker(null);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <StatusBar barStyle="light-content" />
      <Stack.Screen options={{ headerShown: false }} />
      <StackScreenTopBar title="New Event" onBack={handleBack} />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: eventFormScrollPaddingBottom(ctaBottom), gap: spacing.lg }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <EventFormHero
          heroWidth={heroWidth}
          coverSource={coverSource}
          title={title}
          selectedDate={selectedDate}
          onPressChangeCover={() => {
            setSelectedCoverType(eventType);
            setShowCoverModal(true);
          }}
        />

        <EventFormSmartPlannerCard
          state={smartPlannerCardState}
          remainingCount={
            smartPlannerCardState === "ready" ? remainingSuggestionCount : undefined
          }
          totalCount={
            smartPlannerCardState === "ready" ? totalSuggestionCount : undefined
          }
          onPress={() => {
            if (smartPlannerCardState === "generating") return;
            // In any state (idle, ready, error), open the modal to generate (again)
            Keyboard.dismiss();
            setSmartPlannerModalError(null);
            setShowSmartPlannerSheet(true);
          }}
        />

        <View style={{ marginHorizontal: EVENT_FORM_HERO_PADDING_H }}>
          <SmartPlannerFieldHighlight active={highlightedField === "eventType"}>
            <EventFormEventTypeChips eventType={eventType} onSelect={handleEventTypeChange} />
          </SmartPlannerFieldHighlight>
          {shouldShowSuggestion("eventType") &&
            smartPlan?.eventType?.value &&
            isEventType(smartPlan.eventType.value) && (
              <SmartPlannerSuggestion
                value={smartPlan.eventType.value.charAt(0).toUpperCase() + smartPlan.eventType.value.slice(1)}
                onAccept={() => {
                  setEventType(smartPlan.eventType!.value as EventType);
                  highlightField("eventType");
                }}
                onDismiss={() => dismissSuggestion("eventType")}
              />
            )}
        </View>

        {error ? <EventFormErrorBanner message={error} /> : null}

        {/* ── Essentials: Title, Date/Time, Location ── */}
        <View style={{ paddingHorizontal: HERO_PADDING_H, marginBottom: spacing.xl }}>
          <EventFormEssentialsHeading />
          <View style={{ gap: spacing.xl }}>
            <View>
              <SmartPlannerFieldHighlight active={highlightedField === "title"}>
                <AppInput
                  label="Title *"
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g., Eid gathering, Istiraha night..."
                  error={showValidationErrors && !title.trim() ? "Title is required" : undefined}
                />
              </SmartPlannerFieldHighlight>
              {shouldShowSuggestion("title") && smartPlan?.title?.value && (
                <SmartPlannerSuggestion
                  value={smartPlan.title.value}
                  onAccept={() => {
                    setTitle(smartPlan.title!.value!);
                    highlightField("title");
                  }}
                  onDismiss={() => dismissSuggestion("title")}
                />
              )}
            </View>
            <View style={{ gap: spacing.sm }}>
              <Text style={{ fontSize: typography.sizes.sm, fontWeight: typography.weights.medium, color: colors.textMuted }}>
                Date & Time *
              </Text>
              <Pressable
                onPress={openDatePicker}
                style={({ pressed }) => ({
                  backgroundColor: colors.surfaceLight,
                  borderRadius: radius.md,
                  paddingVertical: spacing.md,
                  paddingHorizontal: spacing.lg,
                  minHeight: 48,
                  justifyContent: "center",
                  borderWidth: 0.5,
                  borderColor: showValidationErrors && (!selectedDate || hasPastDateError) ? colors.error : colors.border,
                  opacity: pressed ? 0.9 : 1,
                })}
              >
                <Text style={{ fontSize: typography.sizes.md, color: selectedDate ? colors.text : colors.textDim }}>
                  {selectedDate ? formatEventDate(selectedDate.toISOString()) : "Tap to choose date and time"}
                </Text>
              </Pressable>
              {showValidationErrors && !selectedDate && (
                <Text style={{ fontSize: typography.sizes.xs, color: colors.error }}>
                  Date & time is required
                </Text>
              )}
              {showValidationErrors && hasPastDateError && (
                <Text style={{ fontSize: typography.sizes.xs, color: colors.error }}>
                  Event date must be in the future.
                </Text>
              )}
            </View>
            <View style={{ gap: spacing.sm }}>
              <LocationCardWithPicker
                value={locationData}
                onChange={setLocationData}
                userPhone={userPhone}
              />
            </View>
            <View>
              <SmartPlannerFieldHighlight active={highlightedField === "details"}>
                <AppInput
                  label="About"
                  value={details}
                  onChangeText={setDetails}
                  placeholder="What's this event about?"
                  multiline
                  numberOfLines={4}
                />
              </SmartPlannerFieldHighlight>
              {shouldShowSuggestion("details") && smartPlan?.details?.value && (
                <SmartPlannerSuggestion
                  value={smartPlan.details.value}
                  onAccept={() => {
                    setDetails(smartPlan.details!.value!);
                    highlightField("details");
                  }}
                  onDismiss={() => dismissSuggestion("details")}
                />
              )}
            </View>
          </View>
        </View>

        {/* ── Access: visibility, approval, capacity ── */}
        <EventFormSectionCard title="Access">
          <>
            <View>
              <SmartPlannerFieldHighlight active={highlightedField === "visibility"}>
                <EventFormTogglePair
                  label="Who can join"
                  options={[
                    { value: "private", label: "Private" },
                    { value: "public", label: "Public" },
                  ]}
                  value={visibility}
                  onChange={setVisibility}
                  helperText={(v) =>
                    v === "private"
                      ? "Only people with the code can find this event."
                      : "Visible in Discover. Share the code for quick access."
                  }
                />
              </SmartPlannerFieldHighlight>
              {shouldShowSuggestion("visibility") &&
                smartPlan?.visibility?.value &&
                (smartPlan.visibility.value === "public" || smartPlan.visibility.value === "private") && (
                  <SmartPlannerSuggestion
                    value={smartPlan.visibility.value === "public" ? "Public" : "Private"}
                    onAccept={() => {
                      setVisibility(smartPlan.visibility!.value as "public" | "private");
                      highlightField("visibility");
                    }}
                    onDismiss={() => dismissSuggestion("visibility")}
                  />
                )}
            </View>
            <View>
              <SmartPlannerFieldHighlight active={highlightedField === "approvalRequired"}>
                <EventFormTogglePair
                  label="Guest approval"
                  options={[
                    { value: "auto", label: "Auto approve" },
                    { value: "manual", label: "Manual approval" },
                  ]}
                  value={approvalRequired ? "manual" : "auto"}
                  onChange={(v) => setApprovalRequired(v === "manual")}
                  helperText={(v) =>
                    v === "manual" ? "You approve each request" : "Anyone can join instantly"
                  }
                />
              </SmartPlannerFieldHighlight>
              {shouldShowSuggestion("approvalRequired") &&
                typeof smartPlan?.approvalRequired?.value === "boolean" && (
                  <SmartPlannerSuggestion
                    value={smartPlan.approvalRequired.value ? "Manual approval" : "Auto approve"}
                    onAccept={() => {
                      setApprovalRequired(smartPlan.approvalRequired!.value!);
                      highlightField("approvalRequired");
                    }}
                    onDismiss={() => dismissSuggestion("approvalRequired")}
                  />
                )}
            </View>
            <EventFormTogglePair
              label="Allow extra"
              options={[
                { value: "no", label: "No" },
                { value: "yes", label: "Yes" },
              ]}
              value={allowPlusOne ? "yes" : "no"}
              onChange={(v) => setAllowPlusOne(v === "yes")}
              helperText="Guests can bring one additional person"
            />
            <View>
              <SmartPlannerFieldHighlight active={highlightedField === "capacityValue"}>
                <EventFormCapacityControl
                  mode={capacityMode}
                  value={capacityValue}
                  onSelectUnlimited={() => setCapacityMode("unlimited")}
                  onOpenSheet={() => {
                    setCapacitySheetTemp(capacityValue || "50");
                    setShowCapacitySheet(true);
                  }}
                  showValidationError={showValidationErrors && hasCapacityError}
                />
              </SmartPlannerFieldHighlight>
              {shouldShowSuggestion("capacityValue") &&
                typeof smartPlan?.capacityValue?.value === "number" &&
                Number.isFinite(smartPlan.capacityValue.value) && (
                  <SmartPlannerSuggestion
                    value={`${Math.trunc(smartPlan.capacityValue.value)} guests`}
                    onAccept={() => {
                      const asString = String(Math.trunc(smartPlan.capacityValue!.value!));
                      if (isValidPositiveWholeCapacityString(asString)) {
                        setCapacityValue(asString);
                        setCapacityMode("set");
                      }
                      highlightField("capacityValue");
                    }}
                    onDismiss={() => dismissSuggestion("capacityValue")}
                  />
                )}
            </View>
            <View>
              <SmartPlannerFieldHighlight active={highlightedField === "dressCode"}>
                <EventFormDressCodeControl
                  dressCode={dressCode}
                  dressCodeValue={dressCodeValue}
                  onClear={() => { setDressCode(""); setDressCodeCustom(""); }}
                  onOpenSheet={() => {
                    setDressCodeSheetTemp(dressCode || "");
                    setDressCodeSheetCustom(dressCode === EVENT_FORM_DRESS_CODE_CUSTOM ? dressCodeCustom : "");
                    setShowDressCodeSheet(true);
                  }}
                />
              </SmartPlannerFieldHighlight>
              {shouldShowSuggestion("dressCode") && smartPlan?.dressCode?.value && (
                <SmartPlannerSuggestion
                  value={smartPlan.dressCode.value}
                  onAccept={() => {
                    const raw = smartPlan.dressCode!.value!;
                    const exact = DRESS_PRESETS.find((p) => p === raw);
                    if (exact) {
                      setDressCode(exact);
                      setDressCodeCustom("");
                    } else {
                      const loose = DRESS_PRESETS.find((p) => p.toLowerCase() === raw.toLowerCase());
                      if (loose) {
                        setDressCode(loose);
                        setDressCodeCustom("");
                      } else {
                        setDressCode(EVENT_FORM_DRESS_CODE_CUSTOM);
                        setDressCodeCustom(raw);
                      }
                    }
                    highlightField("dressCode");
                  }}
                  onDismiss={() => dismissSuggestion("dressCode")}
                />
              )}
            </View>
            <View>
              <SmartPlannerFieldHighlight active={highlightedField === "audience"}>
                <EventFormAudienceChips value={audience} onChange={setAudience} />
              </SmartPlannerFieldHighlight>
              {shouldShowSuggestion("audience") &&
                smartPlan?.audience?.value &&
                (AUDIENCE_VALUES as readonly string[]).includes(smartPlan.audience.value) && (
                  <SmartPlannerSuggestion
                    value={smartPlan.audience.value}
                    onAccept={() => {
                      setAudience(smartPlan.audience!.value!);
                      highlightField("audience");
                    }}
                    onDismiss={() => dismissSuggestion("audience")}
                  />
                )}
            </View>
          </>
        </EventFormSectionCard>

        {/* ── Privacy: location visibility + guest visibility toggles ── */}
        <EventFormSectionCard title="Privacy">
          <>
            <EventFormLocationVisibilityControl
              visibility={locationVisibility}
              revealHoursBefore={revealHoursBefore}
              onSelectNow={() => { setLocationVisibility("now"); setRevealHoursBefore(null); }}
              onOpenSheet={() => {
                setRevealSheetTemp(revealHoursBefore ?? 24);
                setRevealSheetCustom(revealHoursBefore != null && revealHoursBefore > 0 && ![1, 2, 5, 24].includes(revealHoursBefore) ? String(revealHoursBefore) : "");
                setShowRevealSheet(true);
              }}
            />
            <EventFormTogglePair
              label="Who sees exact location"
              options={[
                { value: "all_viewers", label: "All viewers" },
                { value: "going_only", label: "Going only" },
              ]}
              value={locationExactAudience}
              onChange={setLocationExactAudience}
              helperText={locationExactAudience === "going_only" ? "Only confirmed guests see the address" : "Anyone who views the event can see the address"}
            />
            <EventFormTogglePair
              label="Guest names"
              options={[
                { value: "show", label: "Show names" },
                { value: "hide", label: "Hide names" },
              ]}
              value={hideGuestNames ? "hide" : "show"}
              onChange={(v) => setHideGuestNames(v === "hide")}
              helperText="Guests can see attendee names"
            />
            <EventFormTogglePair
              label="Guest photos"
              options={[
                { value: "show", label: "Show photos" },
                { value: "hide", label: "Hide photos" },
              ]}
              value={hideGuestAvatars ? "hide" : "show"}
              onChange={(v) => setHideGuestAvatars(v === "hide")}
              helperText="Guests can see attendee profile photos"
            />
          </>
        </EventFormSectionCard>

        {/* ── Extras: optional lineup ── */}
        <EventFormSectionCard title="Extras">
          <>
            <Text style={{ fontSize: typography.sizes.xs, color: colors.textDim, marginBottom: spacing.xs }}>
              Optional - add a lineup
            </Text>
            <View style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ fontSize: typography.sizes.sm, fontWeight: typography.weights.medium, color: colors.textMuted }}>
                  Lineup
                </Text>
                    {!draftLineup && (
                      <Pressable
                        onPress={openDraft}
                        style={({ pressed }) => ({
                          paddingVertical: 4,
                          paddingHorizontal: spacing.sm,
                          borderRadius: radius.full,
                          backgroundColor: pressed ? colors.surfaceLighter : colors.surfaceLight,
                          borderWidth: 0.5,
                          borderColor: colors.border,
                        })}
                      >
                        <Text style={{ fontSize: typography.sizes.xs, fontWeight: typography.weights.semibold, color: colors.primary }}>
                          {lineup.length > 0 ? "+ Add item" : "Add lineup"}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                  {lineup.map((entry, i) => (
                    <Pressable
                      key={i}
                      onPress={() => openEditDraft(i)}
                      style={({ pressed }) => ({
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        backgroundColor: colors.surfaceLight,
                        borderRadius: radius.lg,
                        paddingVertical: spacing.sm,
                        paddingHorizontal: spacing.md,
                        borderWidth: 0.5,
                        borderColor: colors.border,
                        opacity: pressed ? 0.9 : 1,
                      })}
                    >
                      <Text style={{ fontSize: typography.sizes.sm, color: colors.text, flex: 1 }} numberOfLines={1}>
                        {entry.name}
                        {entry.startTime && entry.endTime && (
                          <Text style={{ color: colors.textMuted, fontWeight: typography.weights.normal }}>
                            {" · "}
                            {formatLineupTimeRange(entry.startTime, entry.endTime, Math.min(1, entry.endDayOffset ?? 0) as EndDayOffset)}
                            {entry.note?.trim() ? ` · ${entry.note.trim()}` : ""}
                          </Text>
                        )}
                      </Text>
                      <Text style={{ fontSize: typography.sizes.xs, color: colors.primary, fontWeight: typography.weights.semibold }}>
                        Edit
                      </Text>
                    </Pressable>
                  ))}
                  {draftLineup && draftEditingIndex === null && (
                    <View
                      style={{
                        backgroundColor: colors.surfaceLight,
                        borderRadius: radius.lg,
                        padding: spacing.md,
                        gap: spacing.md,
                        borderWidth: 0.5,
                        borderColor: colors.border,
                      }}
                    >
                      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: spacing.sm }}>
                        <View style={{ flex: 1 }}>
                          <AppInput
                            label="Name *"
                            value={draftLineup.name}
                            onChangeText={(v) => updateDraftEntry("name", v)}
                            placeholder="DJ / Performer name"
                          />
                        </View>
                      </View>
                      <View style={{ gap: spacing.xs }}>
                        <View style={{ flexDirection: "row", gap: spacing.sm }}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: typography.sizes.xs, color: colors.textMuted, marginBottom: 4 }}>
                              Start
                            </Text>
                            <Pressable
                              onPress={() => openLineupTimePicker(DRAFT_INDEX, "startTime")}
                              style={({ pressed }) => ({
                                backgroundColor: colors.surface,
                                borderRadius: radius.md,
                                paddingVertical: spacing.sm,
                                paddingHorizontal: spacing.md,
                                borderWidth: 0.5,
                                borderColor: "rgba(255,255,255,0.08)",
                                opacity: pressed ? 0.9 : 1,
                              })}
                            >
                              <Text style={{ fontSize: typography.sizes.sm, color: draftLineup.startTime ? colors.text : colors.textDim }}>
                                {draftLineup.startTime ? formatTime24ToDisplay(draftLineup.startTime) : "Start time"}
                              </Text>
                            </Pressable>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: typography.sizes.xs, color: colors.textMuted, marginBottom: 4 }}>
                              End
                            </Text>
                            <Pressable
                              onPress={() => openLineupTimePicker(DRAFT_INDEX, "endTime")}
                              style={({ pressed }) => ({
                                backgroundColor: colors.surface,
                                borderRadius: radius.md,
                                paddingVertical: spacing.sm,
                                paddingHorizontal: spacing.md,
                                borderWidth: 0.5,
                                borderColor: "rgba(255,255,255,0.08)",
                                opacity: pressed ? 0.9 : 1,
                              })}
                            >
                              <Text style={{ fontSize: typography.sizes.sm, color: draftLineup.endTime ? colors.text : colors.textDim }}>
                                {draftLineup.endTime ? formatTime24ToDisplay(draftLineup.endTime) : "End time"}
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                        {(draftLineup.endDayOffset ?? 0) === 1 && (
                          <Text style={{ fontSize: typography.sizes.xs, color: colors.textMuted, marginTop: 2 }}>
                            Ends next day
                          </Text>
                        )}
                      </View>
                      <AppInput
                        label="Note"
                        value={draftLineup.note ?? ""}
                        onChangeText={(v) => updateDraftEntry("note", v)}
                        placeholder="Optional note"
                      />
                      {draftError && (
                        <Text style={{ fontSize: typography.sizes.xs, color: colors.error }}>
                          {draftError}
                        </Text>
                      )}
                      <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.xs }}>
                        <Pressable
                          onPress={cancelDraft}
                          style={({ pressed }) => ({
                            flex: 1,
                            paddingVertical: spacing.md,
                            borderRadius: radius.md,
                            backgroundColor: colors.surface,
                            borderWidth: 0.5,
                            borderColor: colors.border,
                            alignItems: "center",
                            opacity: pressed ? 0.9 : 1,
                          })}
                        >
                          <Text style={{ fontSize: typography.sizes.sm, fontWeight: typography.weights.semibold, color: colors.textMuted }}>
                            Cancel
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={confirmDraft}
                          style={({ pressed }) => ({
                            flex: 1,
                            paddingVertical: spacing.md,
                            borderRadius: radius.md,
                            backgroundColor: colors.primary,
                            alignItems: "center",
                            opacity: pressed ? 0.9 : 1,
                          })}
                        >
                          <Text style={{ fontSize: typography.sizes.sm, fontWeight: typography.weights.semibold, color: colors.text }}>
                            Add
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  )}
                  {draftLineup && draftEditingIndex !== null && (
                    <Modal visible transparent animationType="slide" onRequestClose={cancelDraft}>
                      <Pressable
                        style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" }}
                        onPress={cancelDraft}
                      >
                        <Pressable
                          style={{
                            backgroundColor: colors.surface,
                            borderTopLeftRadius: radius.xl,
                            borderTopRightRadius: radius.xl,
                            padding: spacing.lg,
                            paddingBottom: spacing.xxl + 24,
                            borderWidth: 0.5,
                            borderColor: "rgba(255,255,255,0.08)",
                          }}
                          onPress={(e) => e.stopPropagation()}
                        >
                          <Text style={{ fontSize: typography.sizes.md, fontWeight: typography.weights.semibold, color: colors.text, marginBottom: spacing.md }}>
                            Edit lineup item
                          </Text>
                          <View style={{ gap: spacing.md }}>
                            <AppInput
                              label="Name *"
                              value={draftLineup.name}
                              onChangeText={(v) => updateDraftEntry("name", v)}
                              placeholder="DJ / Performer name"
                            />
                            <View style={{ flexDirection: "row", gap: spacing.sm }}>
                              <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: typography.sizes.xs, color: colors.textMuted, marginBottom: 4 }}>
                                  Start
                                </Text>
                                <Pressable
                                  onPress={() => openLineupTimePicker(DRAFT_INDEX, "startTime")}
                                  style={({ pressed }) => ({
                                    backgroundColor: colors.surfaceLight,
                                    borderRadius: radius.md,
                                    paddingVertical: spacing.sm,
                                    paddingHorizontal: spacing.md,
                                    borderWidth: 0.5,
                                    borderColor: "rgba(255,255,255,0.08)",
                                    opacity: pressed ? 0.9 : 1,
                                  })}
                                >
                                  <Text style={{ fontSize: typography.sizes.sm, color: draftLineup.startTime ? colors.text : colors.textDim }}>
                                    {draftLineup.startTime ? formatTime24ToDisplay(draftLineup.startTime) : "Start time"}
                                  </Text>
                                </Pressable>
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: typography.sizes.xs, color: colors.textMuted, marginBottom: 4 }}>
                                  End
                                </Text>
                                <Pressable
                                  onPress={() => openLineupTimePicker(DRAFT_INDEX, "endTime")}
                                  style={({ pressed }) => ({
                                    backgroundColor: colors.surfaceLight,
                                    borderRadius: radius.md,
                                    paddingVertical: spacing.sm,
                                    paddingHorizontal: spacing.md,
                                    borderWidth: 0.5,
                                    borderColor: "rgba(255,255,255,0.08)",
                                    opacity: pressed ? 0.9 : 1,
                                  })}
                                >
                                  <Text style={{ fontSize: typography.sizes.sm, color: draftLineup.endTime ? colors.text : colors.textDim }}>
                                    {draftLineup.endTime ? formatTime24ToDisplay(draftLineup.endTime) : "End time"}
                                  </Text>
                                </Pressable>
                              </View>
                            </View>
                            {Platform.OS === "ios" &&
                              lineupTimePicker != null &&
                              lineupTimePicker.index === DRAFT_INDEX && (
                                <View
                                  style={{
                                    marginTop: spacing.xs,
                                    backgroundColor: colors.surfaceLight,
                                    borderRadius: radius.lg,
                                    padding: spacing.sm,
                                    borderWidth: 0.5,
                                    borderColor: "rgba(255,255,255,0.08)",
                                  }}
                                >
                                  <DateTimePicker
                                    value={lineupTimePickerValue}
                                    mode="time"
                                    display="spinner"
                                    onChange={handleLineupTimeChange}
                                    textColor={colors.text}
                                  />
                                  <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm }}>
                                    <Pressable
                                      onPress={() => setLineupTimePicker(null)}
                                      style={({ pressed }) => ({
                                        flex: 1,
                                        paddingVertical: spacing.sm,
                                        borderRadius: radius.md,
                                        backgroundColor: colors.surface,
                                        alignItems: "center",
                                        opacity: pressed ? 0.9 : 1,
                                      })}
                                    >
                                      <Text style={{ fontSize: typography.sizes.sm, fontWeight: typography.weights.semibold, color: colors.textMuted }}>
                                        Cancel
                                      </Text>
                                    </Pressable>
                                    <Pressable
                                      onPress={confirmLineupTime}
                                      style={({ pressed }) => ({
                                        flex: 1,
                                        paddingVertical: spacing.sm,
                                        borderRadius: radius.md,
                                        backgroundColor: colors.primary,
                                        alignItems: "center",
                                        opacity: pressed ? 0.9 : 1,
                                      })}
                                    >
                                      <Text style={{ fontSize: typography.sizes.sm, fontWeight: typography.weights.semibold, color: colors.text }}>
                                        Done
                                      </Text>
                                    </Pressable>
                                  </View>
                                </View>
                              )}
                            {(draftLineup.endDayOffset ?? 0) === 1 && (
                              <Text style={{ fontSize: typography.sizes.xs, color: colors.textMuted, marginTop: 2 }}>
                                Ends next day
                              </Text>
                            )}
                            <AppInput
                              label="Note"
                              value={draftLineup.note ?? ""}
                              onChangeText={(v) => updateDraftEntry("note", v)}
                              placeholder="Optional note"
                            />
                            {draftError && (
                              <Text style={{ fontSize: typography.sizes.xs, color: colors.error }}>
                                {draftError}
                              </Text>
                            )}
                          </View>
                          <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.md }}>
                            <Pressable
                              onPress={cancelDraft}
                              style={({ pressed }) => ({
                                flex: 1,
                                paddingVertical: spacing.md,
                                borderRadius: radius.md,
                                backgroundColor: colors.surfaceLight,
                                alignItems: "center",
                                opacity: pressed ? 0.9 : 1,
                              })}
                            >
                              <Text style={{ fontSize: typography.sizes.sm, fontWeight: typography.weights.semibold, color: colors.textMuted }}>
                                Cancel
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={confirmDraft}
                              style={({ pressed }) => ({
                                flex: 1,
                                paddingVertical: spacing.md,
                                borderRadius: radius.md,
                                backgroundColor: colors.primary,
                                alignItems: "center",
                                opacity: pressed ? 0.9 : 1,
                              })}
                            >
                              <Text style={{ fontSize: typography.sizes.sm, fontWeight: typography.weights.semibold, color: colors.text }}>
                                Save
                              </Text>
                            </Pressable>
                          </View>
                          <Pressable
                            onPress={requestDeleteLineupEntry}
                            style={({ pressed }) => ({
                              paddingVertical: spacing.md,
                              marginTop: spacing.sm,
                              alignItems: "center",
                              borderRadius: radius.md,
                              backgroundColor: "rgba(255,71,87,0.10)",
                              borderWidth: 0.5,
                              borderColor: "rgba(255,71,87,0.35)",
                              opacity: pressed ? 0.9 : 1,
                            })}
                          >
                            <Text style={{ fontSize: typography.sizes.sm, fontWeight: typography.weights.semibold, color: colors.error }}>
                              Delete lineup item
                            </Text>
                          </Pressable>
                        </Pressable>
                      </Pressable>
                    </Modal>
                  )}
                </View>
              </>
        </EventFormSectionCard>

        {/* ── Bring ── */}
        <EventFormSectionCard title="Bring">
          <>
            <Text style={{ fontSize: typography.sizes.xs, color: colors.textDim, marginBottom: spacing.xs }}>
              Add items guests can bring
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: spacing.xs, paddingVertical: spacing.xs }}
            >
              {BRING_SUGGESTIONS.map((s) => {
                const alreadyAdded = bringItems.some((b) => bringTitleKey(b) === bringTitleKey(s));
                return (
                  <Pressable
                    key={s}
                    disabled={alreadyAdded}
                    onPress={() => {
                      if (alreadyAdded) return;
                      setBringItems((prev) => {
                        if (prev.some((b) => bringTitleKey(b) === bringTitleKey(s))) return prev;
                        return [...prev, s];
                      });
                    }}
                    style={({ pressed }) => ({
                      paddingVertical: spacing.xs,
                      paddingHorizontal: spacing.sm,
                      borderRadius: 999,
                      opacity: alreadyAdded ? 0.45 : 1,
                      backgroundColor: colors.surfaceLight,
                      borderWidth: 0.5,
                      borderColor: colors.border,
                    })}
                  >
                    <Text
                      style={{
                        fontSize: typography.sizes.xs,
                        color: alreadyAdded ? colors.textDim : colors.textMuted,
                      }}
                    >
                      {s}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.xs }}>
              <TextInput
                value={bringInput}
                onChangeText={setBringInput}
                placeholder="Add custom item"
                placeholderTextColor={colors.textDim}
                style={{
                  flex: 1,
                  backgroundColor: colors.surfaceLight,
                  borderRadius: radius.md,
                  paddingVertical: spacing.sm,
                  paddingHorizontal: spacing.md,
                  fontSize: typography.sizes.sm,
                  color: colors.text,
                  borderWidth: 0.5,
                  borderColor: colors.border,
                }}
              />
              <Pressable
                onPress={() => {
                  const t = bringInput.trim();
                  if (!t) return;
                  setBringItems((prev) => {
                    if (prev.some((b) => bringTitleKey(b) === bringTitleKey(t))) return prev;
                    return [...prev, t];
                  });
                  setBringInput("");
                }}
                style={({ pressed }) => ({
                  paddingVertical: spacing.sm,
                  paddingHorizontal: spacing.md,
                  borderRadius: radius.md,
                  backgroundColor: pressed ? colors.primaryDark : colors.primary,
                  justifyContent: "center",
                })}
              >
                <Text style={{ fontSize: typography.sizes.sm, fontWeight: typography.weights.semibold, color: colors.text }}>Add</Text>
              </Pressable>
            </View>
            {bringItems.length > 0 && (
              <View style={{ gap: spacing.xs, marginTop: spacing.xs }}>
                <Text style={{ fontSize: typography.sizes.xs, color: colors.textDim }}>
                  {bringItems.length} {bringItems.length === 1 ? "item" : "items"} added
                </Text>
                {bringItems.map((item) => (
                  <View key={item} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.surfaceLight, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderWidth: 0.5, borderColor: colors.border }}>
                    <Text style={{ fontSize: typography.sizes.sm, color: colors.text }}>{item}</Text>
                    <Pressable
                      onPress={() =>
                        setBringItems((prev) => prev.filter((x) => bringTitleKey(x) !== bringTitleKey(item)))
                      }
                    >
                      <Text style={{ fontSize: typography.sizes.sm, color: colors.textMuted }}>✕</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
            {/* Smart Planner bring items suggestions */}
            {shouldShowSuggestion("bringItems") && bringSuggestionItemsRef.current.length > 0 && (
              <SmartPlannerSuggestion
                key={`bring-suggest-${smartPlannerRequestId.current}`}
                value=""
                items={bringSuggestionItemsRef.current}
                onAccept={() => {}}
                onAcceptItem={(item) => {
                  setBringItems((prev) => {
                    if (prev.some((b) => bringTitleKey(b) === bringTitleKey(item))) return prev;
                    return [...prev, item];
                  });
                  highlightField("bringItems");
                }}
                onDismiss={() => dismissSuggestion("bringItems")}
              />
            )}
          </>
        </EventFormSectionCard>

        {/* ── Price ── */}
        <EventFormSectionCard title="Price">
          <EventFormPriceSection
            priceMode={priceMode}
            priceAmount={priceAmount}
            priceCurrency={priceCurrency}
            entryFeePreviewLine={entryFeePreviewLine}
            showValidationError={showValidationErrors && hasPaidAmountError}
            onSelectFree={() => { setPriceMode("free"); setPriceAmount(""); }}
            onSelectPaid={() => setPriceMode("paid")}
            onAmountChange={setPriceAmount}
            onCurrencyChange={setPriceCurrency}
          />
        </EventFormSectionCard>
      </ScrollView>

      {/* ── Sticky CTA: Create event → ── */}
      <EventFormFooter bottomInset={ctaBottom}>
        {creating ? (
          <View
            style={{
              flexDirection: "row",
              height: spacing.buttonHeightLg,
              justifyContent: "center",
              alignItems: "center",
              gap: spacing.sm,
              backgroundColor: colors.surfaceLight,
              borderRadius: radius.lg,
              borderWidth: 0.5,
              borderColor: colors.border,
            }}
          >
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={{ fontSize: typography.sizes.md, fontWeight: typography.weights.semibold, color: colors.textMuted }}>
              Creating…
            </Text>
          </View>
        ) : (
          <Pressable
            onPress={handleCreate}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: spacing.sm,
              height: spacing.buttonHeightLg,
              borderRadius: radius.lg,
              backgroundColor: isValid ? colors.primary : colors.surfaceLight,
              borderWidth: 0.5,
              borderColor: isValid ? colors.primary : colors.border,
              opacity: pressed ? 0.9 : 1,
            })}
          >
            <Text
              style={{
                fontSize: typography.sizes.lg,
                fontWeight: typography.weights.semibold,
                color: isValid ? colors.text : colors.textMuted,
              }}
            >
              Create event
            </Text>
            <Text style={{ fontSize: typography.sizes.md, color: isValid ? colors.text : colors.textMuted }}>
              →
            </Text>
          </Pressable>
        )}
      </EventFormFooter>

      {/* ── Date/time picker modal ── */}
      <Modal
        visible={showDatePicker || showTimePicker}
        transparent
        animationType="slide"
        onRequestClose={() => { setShowDatePicker(false); setShowTimePicker(false); }}
      >
        <Pressable
          style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" }}
          onPress={() => { setShowDatePicker(false); setShowTimePicker(false); }}
        >
          <Pressable
            style={{
              backgroundColor: colors.background,
              borderTopLeftRadius: radius.xl,
              borderTopRightRadius: radius.xl,
              padding: spacing.xxl,
              paddingBottom: spacing.xxl + 34,
            }}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={{ gap: spacing.lg }}>
              <DateTimePicker
                value={selectedDate || new Date()}
                mode={showTimePicker ? "time" : "date"}
                display="spinner"
                onChange={showTimePicker ? handleTimeChange : handleDateChange}
                minimumDate={showTimePicker ? undefined : new Date()}
                {...(Platform.OS === "ios" && { textColor: colors.text })}
              />
              <AppButton
                title="Done"
                onPress={showTimePicker ? handleTimeDone : handleDateNext}
                variant="primary"
                size="md"
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <EventFormCapacitySheetModal
        visible={showCapacitySheet}
        onClose={() => setShowCapacitySheet(false)}
        keyboardInset={keyboardInset}
        bottomSafeInset={insets?.bottom ?? 0}
        capacitySheetTemp={capacitySheetTemp}
        onCapacitySheetTempChange={setCapacitySheetTemp}
        onApply={(trimmed) => {
          setCapacityValue(trimmed);
          setCapacityMode("set");
          setShowCapacitySheet(false);
        }}
      />

      <EventFormRevealAddressSheetModal
        visible={showRevealSheet}
        onClose={() => setShowRevealSheet(false)}
        keyboardInset={keyboardInset}
        bottomSafeInset={insets?.bottom ?? 0}
        revealSheetTemp={revealSheetTemp}
        onRevealSheetTempChange={setRevealSheetTemp}
        revealSheetCustom={revealSheetCustom}
        onRevealSheetCustomChange={setRevealSheetCustom}
        onApply={(hours) => {
          setRevealHoursBefore(hours);
          setLocationVisibility("reveal");
          setShowRevealSheet(false);
        }}
      />

      <EventFormSmartPlannerModal
        visible={showSmartPlannerSheet}
        onClose={() => {
          if (smartPlannerCardState === "generating") return;
          setSmartPlannerModalError(null);
          setShowSmartPlannerSheet(false);
        }}
        keyboardInset={keyboardInset}
        bottomSafeInset={insets?.bottom ?? 0}
        prompt={smartPlannerPrompt}
        onPromptChange={(value) => {
          setSmartPlannerPrompt(value);
          if (smartPlannerModalError) setSmartPlannerModalError(null);
        }}
        isGenerating={smartPlannerCardState === "generating"}
        errorMessage={smartPlannerModalError}
        onGenerate={async (trimmedPrompt) => {
          const requestId = ++smartPlannerRequestId.current;
          setSmartPlannerModalError(null);
          setSmartPlannerCardState("generating");

          const result = await requestSmartPlan(trimmedPrompt);
          if (requestId !== smartPlannerRequestId.current) {
            return;
          }

          if (!result.ok) {
            setSmartPlannerModalError(result.message);
            setSmartPlannerCardState("error");
            return;
          }

          // Store plan and reset accepted suggestions so inline suggestions appear fresh
          setSmartPlan(result.plan);
          setAcceptedSuggestions(new Set());
          bringSuggestionItemsRef.current = Array.isArray(result.plan.bringItems?.value)
            ? result.plan.bringItems.value
                .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
                .map((item) => item.trim())
                .filter((item) => !bringItems.some((b) => bringTitleKey(b) === bringTitleKey(item)))
            : [];
          setSmartPlannerCardState("ready");
          setSmartPlannerModalError(null);
          setShowSmartPlannerSheet(false);
        }}
      />

      <EventFormDressCodeSheetModal
        visible={showDressCodeSheet}
        onClose={() => setShowDressCodeSheet(false)}
        keyboardInset={keyboardInset}
        bottomSafeInset={insets?.bottom ?? 0}
        dressCodeSheetTemp={dressCodeSheetTemp}
        onDressCodeSheetTempChange={setDressCodeSheetTemp}
        dressCodeSheetCustom={dressCodeSheetCustom}
        onDressCodeSheetCustomChange={setDressCodeSheetCustom}
        onApply={(preset, customTrimmed) => {
          setDressCode(preset);
          setDressCodeCustom(preset === EVENT_FORM_DRESS_CODE_CUSTOM ? customTrimmed : "");
          setShowDressCodeSheet(false);
        }}
      />

      {/* ── Cover picker modal ── */}
      <Modal
        visible={showCoverModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCoverModal(false)}
      >
        <Pressable
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", padding: spacing.lg }}
          onPress={() => setShowCoverModal(false)}
        >
          <Pressable
            style={{
              backgroundColor: colors.surface,
              borderRadius: radius.xl,
              padding: spacing.lg,
              maxWidth: 400,
              alignSelf: "center",
              width: "100%",
            }}
            onPress={(e) => e.stopPropagation()}
          >
            <Text
              style={{
                fontSize: typography.sizes.md,
                fontWeight: typography.weights.semibold,
                color: colors.text,
                marginBottom: spacing.md,
              }}
            >
              Choose cover
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: spacing.sm, marginBottom: spacing.md }}
            >
              {EVENT_TYPE_OPTIONS.map((option) => (
                <Pressable
                  key={option.value}
                  onPress={() => setSelectedCoverType(option.value)}
                  style={{
                    paddingVertical: spacing.sm,
                    paddingHorizontal: spacing.md,
                    borderRadius: radius.full,
                    backgroundColor: selectedCoverType === option.value ? colors.primary : colors.surfaceLight,
                    borderWidth: 0.5,
                    borderColor: selectedCoverType === option.value ? colors.primary : "rgba(255,255,255,0.06)",
                  }}
                >
                  <Text
                    style={{
                      fontSize: typography.sizes.sm,
                      color: colors.text,
                      fontWeight: selectedCoverType === option.value ? typography.weights.semibold : typography.weights.medium,
                    }}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable
              onPress={handlePickPhoto}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.sm,
                paddingVertical: spacing.md,
                paddingHorizontal: spacing.md,
                borderRadius: radius.lg,
                backgroundColor: pressed ? colors.surfaceLighter : colors.surfaceLight,
                borderWidth: coverUrl ? 1 : 0.5,
                borderColor: coverUrl ? colors.primary : colors.border,
                marginBottom: spacing.md,
              })}
            >
              <Text style={{ fontSize: 20 }}>🖼️</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: typography.sizes.sm, fontWeight: typography.weights.semibold, color: colors.text }}>
                  Upload photo
                </Text>
                {coverUrl && (
                  <Text style={{ fontSize: typography.sizes.xs, color: colors.primary, marginTop: 1 }}>
                    Photo selected
                  </Text>
                )}
              </View>
              {coverUrl && <Text style={{ fontSize: typography.sizes.xs, color: colors.primary }}>✓</Text>}
            </Pressable>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
              {getCoverOptions(selectedCoverType).map((opt) => (
                <Pressable
                  key={opt.key}
                  onPress={() => {
                    setCoverKey(opt.key);
                    setCoverUrl(null);
                    setShowCoverModal(false);
                  }}
                  style={{
                    width: "47%",
                    alignItems: "center",
                    padding: spacing.sm,
                    borderRadius: radius.lg,
                    backgroundColor: coverKey === opt.key ? colors.primaryLight20 : "transparent",
                    borderWidth: coverKey === opt.key ? 1 : 0,
                    borderColor: coverKey === opt.key ? colors.primary : "transparent",
                  }}
                >
                  <ImageBackground
                    source={getCoverSource(opt.key, selectedCoverType)}
                    resizeMode="cover"
                    style={{ width: "100%", aspectRatio: 1, borderRadius: radius.md, marginBottom: spacing.xs }}
                    imageStyle={{ borderRadius: radius.md }}
                  />
                  <Text style={{ fontSize: typography.sizes.xs, color: colors.textMuted }} numberOfLines={1}>
                    Cover {opt.key.split("_")[1]}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable onPress={() => setShowCoverModal(false)} style={{ paddingVertical: spacing.md, marginTop: spacing.sm }}>
              <Text style={{ fontSize: typography.sizes.sm, color: colors.primary, fontWeight: typography.weights.medium }}>
                Cancel
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Lineup time picker: Android = native dialog, iOS = bottom sheet */}
      {lineupTimePicker && Platform.OS === "android" && (
        <DateTimePicker
          value={lineupTimePickerValue}
          mode="time"
          display="default"
          onChange={handleLineupTimeChange}
        />
      )}
      {lineupTimePicker &&
        Platform.OS === "ios" &&
        !(draftEditingIndex !== null && lineupTimePicker.index === DRAFT_INDEX) && (
        <Modal visible transparent animationType="slide" onRequestClose={() => setLineupTimePicker(null)}>
          <Pressable
            style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" }}
            onPress={() => setLineupTimePicker(null)}
          >
            <Pressable
              style={{
                backgroundColor: colors.surface,
                borderTopLeftRadius: radius.xl,
                borderTopRightRadius: radius.xl,
                paddingHorizontal: HERO_PADDING_H,
                paddingTop: spacing.lg,
                paddingBottom: spacing.xxl + 24,
                borderWidth: 0.5,
                borderColor: "rgba(255,255,255,0.08)",
              }}
              onPress={(e) => e.stopPropagation()}
            >
              <DateTimePicker
                value={lineupTimePickerValue}
                mode="time"
                display="spinner"
                onChange={handleLineupTimeChange}
                textColor={colors.text}
              />
              <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.md }}>
                <Pressable
                  onPress={() => setLineupTimePicker(null)}
                  style={({ pressed }) => ({
                    flex: 1,
                    paddingVertical: spacing.md,
                    borderRadius: radius.md,
                    backgroundColor: colors.surfaceLight,
                    alignItems: "center",
                    opacity: pressed ? 0.9 : 1,
                  })}
                >
                  <Text style={{ fontSize: typography.sizes.md, fontWeight: typography.weights.semibold, color: colors.textMuted }}>
                    Cancel
                  </Text>
                </Pressable>
                <Pressable
                  onPress={confirmLineupTime}
                  style={({ pressed }) => ({
                    flex: 1,
                    paddingVertical: spacing.md,
                    borderRadius: radius.md,
                    backgroundColor: colors.primary,
                    alignItems: "center",
                    opacity: pressed ? 0.9 : 1,
                  })}
                >
                  <Text style={{ fontSize: typography.sizes.md, fontWeight: typography.weights.semibold, color: colors.text }}>
                    Done
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </KeyboardAvoidingView>
  );
}
