import { useRef, useState, type ReactNode, type RefObject } from "react";
import { Keyboard, Platform, Text, View, type ScrollView } from "react-native";
import { AUDIENCE_OPTIONS, EVENT_TYPE_OPTIONS } from "../../constants/eventFormOptions";
import { useLayout } from "../../hooks/useLayout";
import { colors } from "../../theme/colors";
import { spacing } from "../../theme/spacing";
import { typography } from "../../theme/typography";
import { Alert } from "../../utils/alert";
import { getEventCapacityFormErrorMessage } from "../../utils/capacityInput";
import { getEntryFeePreviewLine } from "../../utils/entryFeePreview";
import { getEventTypeLabel } from "../../utils/eventTypeBadge";
import { formatEventDate } from "../../utils/formatEventDate";
import { formatHours as hours } from "../../utils/formatHours";
import { goBack } from "../../utils/goBack";
import { AppButton } from "../AppButton";
import { AppInput } from "../AppInput";
import { ColumnScreen } from "../ColumnScreen";
import { ChoiceRow } from "../ui/ChoiceRow";
import { Sheet } from "../ui/Sheet";
import { BringList } from "./BringList";
import { CoverSheet } from "./CoverSheet";
import { EventPreview } from "./EventPreview";
import { LineupList } from "./LineupList";
import { FieldError, OptionRow, SwitchRow } from "./OptionRow";
import { ChoiceList, DressCodePicker, NumberPicker, PricePicker } from "./OptionSheets";
import { FieldButton, PlaceSearch } from "./PlaceField";
import { PlannerBringSuggestions, PlannerSuggestion, SmartPlannerPrompt, SmartPlannerRow, type SmartPlanner } from "./SmartPlanner";
import { getEventFormErrors, type EventFormErrors, type EventFormState, type EventFormValues } from "./useEventForm";
import { WhenDialogs, WhenPicker } from "./WhenPicker";

type SheetName =
  | "cover"
  | "planner"
  | "when"
  | "place"
  | "type"
  | "about"
  | "dress"
  | "price"
  | "lineup"
  | "bring"
  | "capacity"
  | "audience"
  | "reveal"
  | "addressFor";

interface EventFormProps {
  title: string;
  form: EventFormState;
  submitLabel: string;
  saving: boolean;
  /** Something else is happening to the event, so it cannot be saved now. */
  busy?: boolean;
  error?: string | null;
  /** Only called when nothing is missing. */
  onSubmit: (date: Date) => void;
  eventId?: string;
  planner?: SmartPlanner;
  /** Takes over switching "Approve each guest" off, which can affect people already waiting. */
  onStopApproving?: () => void;
  /** Goes after the options. */
  children?: ReactNode;
}

const ERROR_ORDER: (keyof EventFormErrors)[] = ["title", "date", "price", "capacity"];

/** Who gets the address and when, in one plain sentence. */
function describeAddressRule({ location, locationVisibility, revealHoursBefore, locationExactAudience }: EventFormValues): string {
  const who = locationExactAudience === "going_only" ? "Only guests who are going see the address" : "Everyone who opens the event sees the address";
  const name = location.lat == null ? "" : "Everyone can see the name of the place. ";
  if (locationVisibility === "now") return `${name}${who}.`;
  if (!revealHoursBefore) return `${name}The address stays hidden until you choose a time to show it.`;
  return `${name}${who}, starting ${hours(revealHoursBefore)} before the event.`;
}

function formatPrice({ priceMode, priceAmount, priceCurrency }: EventFormValues): string {
  if (priceMode === "free") return "Free";
  return getEntryFeePreviewLine(priceAmount, priceCurrency)?.replace("Entry fee: ", "") ?? "No price yet";
}

/** The one form for making and changing an event. */
export function EventForm({
  title,
  form,
  submitLabel,
  saving,
  busy = false,
  error,
  onSubmit,
  eventId,
  planner,
  onStopApproving,
  children,
}: EventFormProps) {
  const { values, set, dirty } = form;
  const { wide, height } = useLayout();
  /** The preview does not scroll on a wide screen, so the photo gives way on a short one. */
  const wideRatio = Math.min(1.18, Math.max(0.6, (height - 380) / 360));
  const [sheet, setSheet] = useState<SheetName>("cover");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [ownPhoto, setOwnPhoto] = useState<{ url: string | null; file?: string }>({ url: null });
  const scroll = useRef<ScrollView>(null);
  const content = useRef<View>(null);
  const fields: Record<keyof EventFormErrors, RefObject<View | null>> = {
    title: useRef<View>(null),
    date: useRef<View>(null),
    price: useRef<View>(null),
    capacity: useRef<View>(null),
  };
  const errors = showErrors ? getEventFormErrors(values) : {};

  const open = (name: SheetName) => () => {
    Keyboard.dismiss();
    setSheet(name);
    setSheetOpen(true);
  };
  const close = () => {
    if (sheet === "planner" && planner?.state === "working") return;
    setSheetOpen(false);
  };
  /** Keeps the choice and closes the sheet it was made in. */
  const choose = (patch: Partial<EventFormValues>) => {
    set(patch);
    setSheetOpen(false);
  };

  const pickCover = (cover: Pick<EventFormValues, "coverKey" | "coverUrl">, file?: string) => {
    setOwnPhoto({ url: cover.coverUrl, file });
    choose(cover);
  };
  const localPhoto = values.coverUrl && values.coverUrl === ownPhoto.url ? ownPhoto.file : undefined;

  const submit = () => {
    const found = getEventFormErrors(values);
    const first = ERROR_ORDER.find((name) => found[name]);
    if (!first && values.date) {
      setShowErrors(false);
      onSubmit(values.date);
      return;
    }
    setShowErrors(true);
    if (!first || !content.current) return;
    fields[first].current?.measureLayout(content.current, (_x, y) => scroll.current?.scrollTo({ y: Math.max(0, y - spacing.sm), animated: true }));
  };

  const leave = () => {
    if (!dirty) return goBack();
    Alert.alert("Discard changes?", "What you changed here is not saved yet.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: goBack },
    ]);
  };

  const sheets: Record<SheetName, { title: string; text?: string; body: () => ReactNode }> = {
    cover: { title: "Change photo", body: () => <CoverSheet values={values} eventId={eventId} onPick={pickCover} /> },
    planner: {
      title: "Smart Planner",
      text: "Describe your event. You get suggestions to use or ignore.",
      body: () => (planner ? <SmartPlannerPrompt planner={planner} onReady={() => setSheetOpen(false)} /> : null),
    },
    when: { title: "Date and time", body: () => <WhenPicker value={values.date} onDone={(date) => choose({ date })} /> },
    place: { title: "Place", body: () => <PlaceSearch value={values.location} onSelect={(location) => choose({ location })} /> },
    type: {
      title: "Type of event",
      body: () => (
        <ChoiceList
          options={[{ value: null, label: "None" }, ...EVENT_TYPE_OPTIONS]}
          value={values.eventType}
          onChange={(eventType) => choose({ eventType })}
        />
      ),
    },
    about: {
      title: "About",
      body: () => (
        <>
          <AppInput
            autoFocus
            accessibilityLabel="About the event"
            value={values.details}
            onChangeText={(details) => set({ details })}
            placeholder="What should guests know?"
            multiline
            style={{ minHeight: 160 }}
          />
          <AppButton title="Done" onPress={close} size="lg" fullWidth />
        </>
      ),
    },
    dress: { title: "Dress code", body: () => <DressCodePicker value={values.dressCode} onDone={(dressCode) => choose({ dressCode })} /> },
    price: { title: "Price", body: () => <PricePicker value={values} onDone={({ priceMode, priceAmount, priceCurrency }) => choose({ priceMode, priceAmount, priceCurrency })} /> },
    lineup: { title: "Line-up", body: () => <LineupList lineup={values.lineup} onChange={(lineup) => set({ lineup })} onClose={close} /> },
    bring: {
      title: "Things to bring",
      text: "Guests who are going can pick what they bring.",
      body: () => <BringList items={values.bring} onChange={(bring) => set({ bring })} onClose={close} />,
    },
    capacity: {
      title: "Capacity",
      body: () => (
        <NumberPicker
          initial={values.capacity || "50"}
          label="Number of people"
          quick={[10, 20, 50, 100]}
          check={getEventCapacityFormErrorMessage}
          doneLabel={(n) => `Limit to ${n} ${n === "1" ? "person" : "people"}`}
          onDone={(digits) => choose({ capacity: digits })}
          clearLabel="No limit"
          onClear={() => choose({ capacity: "" })}
        />
      ),
    },
    audience: {
      title: "Who it is for",
      body: () => (
        <ChoiceList
          options={[{ value: "", label: "Not set" }, ...AUDIENCE_OPTIONS.map((option) => ({ value: option, label: option }))]}
          value={values.audience}
          onChange={(audience) => choose({ audience })}
        />
      ),
    },
    reveal: {
      title: "When guests see the address",
      text: "Keep it hidden until a few hours before the start, or show it right away.",
      body: () => (
        <NumberPicker
          initial={String(values.revealHoursBefore || 24)}
          label="Hours before the start"
          quick={[1, 2, 5, 24]}
          check={(digits) => (parseInt(digits, 10) >= 1 ? null : "Enter 1 hour or more.")}
          doneLabel={(n) => `Show it ${hours(parseInt(n, 10))} before`}
          onDone={(digits) => choose({ locationVisibility: "reveal", revealHoursBefore: parseInt(digits, 10) })}
          clearLabel="Show it right away"
          onClear={() => choose({ locationVisibility: "now", revealHoursBefore: null })}
        />
      ),
    },
    addressFor: {
      title: "Who sees the address",
      body: () => (
        <ChoiceList
          options={[
            { value: "going_only", label: "Only guests who are going" },
            { value: "all_viewers", label: "Everyone who opens the event" },
          ]}
          value={values.locationExactAudience}
          onChange={(locationExactAudience) => choose({ locationExactAudience })}
        />
      ),
    },
  };
  const shown = sheets[sheet];
  const androidWhen = Platform.OS === "android" && sheet === "when";

  return (
    <ColumnScreen
      title={title}
      onBack={leave}
      scrollRef={scroll}
      aside={<EventPreview values={values} onChangePhoto={open("cover")} localPhoto={localPhoto} ratio={wideRatio} />}
      footer={
        <>
          <FieldError>{error ?? undefined}</FieldError>
          <AppButton title={submitLabel} onPress={submit} loading={saving} disabled={busy} size="lg" fullWidth />
        </>
      }
    >
      <View ref={content} style={{ gap: spacing.xl }}>
        {wide ? null : <EventPreview values={values} onChangePhoto={open("cover")} localPhoto={localPhoto} ratio={height < 800 ? 0.36 : 0.5} />}
        <View ref={fields.title} style={{ gap: spacing.sm }}>
          <AppInput
            label="Name"
            value={values.title}
            onChangeText={(next) => set({ title: next })}
            placeholder="Eid gathering, istiraha night"
            error={errors.title}
          />
          <PlannerSuggestion planner={planner} name="title" />
        </View>

        <View ref={fields.date} style={{ gap: spacing.sm }}>
          <FieldButton
            label="Date and time"
            icon="calendar-outline"
            value={values.date ? formatEventDate(values.date.toISOString()) : undefined}
            placeholder="Choose a date and time"
            onPress={open("when")}
            invalid={!!errors.date}
          />
          <FieldError>{errors.date}</FieldError>
        </View>

        <View style={{ gap: spacing.sm }}>
          <FieldButton
            label="Place"
            icon="location-outline"
            value={values.location.name.trim() || undefined}
            detail={values.location.address}
            placeholder="Add a place (optional)"
            onPress={open("place")}
            onClear={() => set({ location: { name: "" } })}
          />
          {values.location.name.trim() ? (
            <>
              <Text style={{ fontSize: typography.sizes.sm, lineHeight: 20, color: colors.textMuted }}>{describeAddressRule(values)}</Text>
              <View>
              <OptionRow
                label="Show address"
                value={
                  values.locationVisibility === "now"
                    ? "Right away"
                    : values.revealHoursBefore
                      ? `${hours(values.revealHoursBefore)} before`
                      : "No time chosen"
                }
                filled={values.locationVisibility === "reveal"}
                onPress={open("reveal")}
              />
              <OptionRow
                label="Show address to"
                value={values.locationExactAudience === "going_only" ? "Guests who are going" : "Everyone"}
                filled={values.locationExactAudience === "all_viewers"}
                onPress={open("addressFor")}
              />
              </View>
            </>
          ) : null}
        </View>

        <View>
          <Text style={{ fontSize: typography.sizes.sm, fontWeight: typography.weights.medium, color: colors.textMuted }}>Who can see it</Text>
          <View accessibilityRole="radiogroup">
            <ChoiceRow
              label="Private"
              detail="Only people with the code can find it."
              selected={values.visibility === "private"}
              onPress={() => set({ visibility: "private" })}
            />
            <ChoiceRow
              label="Public"
              detail="Everyone can find it in Discover."
              selected={values.visibility === "public"}
              onPress={() => set({ visibility: "public" })}
            />
          </View>
          <View style={{ paddingTop: planner?.suggestion("visibility") ? spacing.md : 0 }}>
            <PlannerSuggestion planner={planner} name="visibility" />
          </View>
        </View>

        {planner ? <SmartPlannerRow planner={planner} onPress={open("planner")} /> : null}

        <View>
          <Text accessibilityRole="header" style={{ fontSize: typography.sizes.xl, fontWeight: typography.weights.bold, color: colors.text, paddingTop: spacing.md }}>
            More options
          </Text>

          <OptionRow label="About" value={values.details.trim() || "None"} filled={!!values.details.trim()} onPress={open("about")}>
            {planner?.suggestion("details") ? <PlannerSuggestion planner={planner} name="details" /> : null}
          </OptionRow>
          <OptionRow label="Type" value={getEventTypeLabel(values.eventType).label || "None"} filled={!!values.eventType} onPress={open("type")}>
            {planner?.suggestion("eventType") ? <PlannerSuggestion planner={planner} name="eventType" /> : null}
          </OptionRow>
          <OptionRow label="Dress code" value={values.dressCode || "None"} filled={!!values.dressCode} onPress={open("dress")}>
            {planner?.suggestion("dressCode") ? <PlannerSuggestion planner={planner} name="dressCode" /> : null}
          </OptionRow>
          <View ref={fields.price}>
            <OptionRow label="Price" value={formatPrice(values)} filled={values.priceMode === "paid"} onPress={open("price")} error={errors.price} />
          </View>
          <OptionRow label="Line-up" value={values.lineup.map((entry) => entry.name).join(", ") || "None"} filled={values.lineup.length > 0} onPress={open("lineup")} />
          <OptionRow label="Things to bring" value={values.bring.map((item) => item.title).join(", ") || "None"} filled={values.bring.length > 0} onPress={open("bring")}>
            {planner && planner.bringLeft.length > 0 ? <PlannerBringSuggestions planner={planner} /> : null}
          </OptionRow>

          <OptionsGroup title="Guests" />
          <View ref={fields.capacity}>
            <OptionRow
              label="Capacity"
              value={values.capacity ? `${values.capacity} ${values.capacity === "1" ? "person" : "people"}` : "No limit"}
              filled={!!values.capacity}
              onPress={open("capacity")}
              error={errors.capacity}
            >
              {planner?.suggestion("capacity") ? <PlannerSuggestion planner={planner} name="capacity" /> : null}
            </OptionRow>
          </View>
          <OptionRow label="Who it is for" value={values.audience || "Not set"} filled={!!values.audience} onPress={open("audience")}>
            {planner?.suggestion("audience") ? <PlannerSuggestion planner={planner} name="audience" /> : null}
          </OptionRow>
          <SwitchRow
            label="Approve each guest"
            detail={values.approvalRequired ? "You say yes or no to every request." : "Guests join right away."}
            on={values.approvalRequired}
            onChange={(on) => (!on && onStopApproving ? onStopApproving() : set({ approvalRequired: on }))}
          >
            {planner?.suggestion("approvalRequired") ? <PlannerSuggestion planner={planner} name="approvalRequired" /> : null}
          </SwitchRow>
          <SwitchRow
            label="Guests can bring someone"
            detail={values.allowPlusOne ? "Each guest can bring one more person." : "Each guest comes alone."}
            on={values.allowPlusOne}
            onChange={(allowPlusOne) => set({ allowPlusOne })}
          />
          <SwitchRow
            label="Show guest names"
            detail={values.hideGuestNames ? "Guests do not see who else is coming." : "Guests see who else is coming."}
            on={!values.hideGuestNames}
            onChange={(on) => set({ hideGuestNames: !on })}
          />
          <SwitchRow
            label="Show guest photos"
            detail={values.hideGuestAvatars ? "Guests do not see each other's photos." : "Guests see each other's photos."}
            on={!values.hideGuestAvatars}
            onChange={(on) => set({ hideGuestAvatars: !on })}
          />
        </View>

        {children}
      </View>

      {androidWhen ? (
        sheetOpen ? <WhenDialogs value={values.date} onChange={(date) => set({ date })} onClose={close} /> : null
      ) : (
        <Sheet visible={sheetOpen} onClose={close} title={shown.title} text={shown.text}>
          {sheetOpen ? <SheetBody key={sheet} render={shown.body} /> : null}
        </Sheet>
      )}
    </ColumnScreen>
  );
}

function SheetBody({ render }: { render: () => ReactNode }) {
  return <>{render()}</>;
}

function OptionsGroup({ title }: { title: string }) {
  return (
    <Text
      accessibilityRole="header"
      style={{ fontSize: typography.sizes.md, fontWeight: typography.weights.semibold, color: colors.text, paddingTop: spacing.xxl, paddingBottom: spacing.xs }}
    >
      {title}
    </Text>
  );
}
