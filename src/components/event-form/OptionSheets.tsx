import { useState } from "react";
import { Text, View } from "react-native";
import { CURRENCY_OPTIONS, DRESS_CODE_OPTIONS } from "../../constants/eventFormOptions";
import { colors } from "../../theme/colors";
import { spacing } from "../../theme/spacing";
import { typography } from "../../theme/typography";
import { getEntryFeePreviewLine } from "../../utils/entryFeePreview";
import { AppButton } from "../AppButton";
import { AppInput } from "../AppInput";
import { ChoiceRow } from "../ui/ChoiceRow";
import { QuickPick } from "./OptionRow";
import type { EventFormValues } from "./useEventForm";

interface ChoiceListProps<T> {
  options: readonly { value: T; label: string; detail?: string }[];
  value: T;
  onChange: (value: T) => void;
}

export function ChoiceList<T extends string | null>({ options, value, onChange }: ChoiceListProps<T>) {
  return (
    <View accessibilityRole="radiogroup">
      {options.map((option, i) => (
        <ChoiceRow
          key={option.value ?? "none"}
          label={option.label}
          detail={option.detail}
          selected={option.value === value}
          onPress={() => onChange(option.value)}
          last={i === options.length - 1}
        />
      ))}
    </View>
  );
}

interface NumberPickerProps {
  /** Up to three digits. */
  initial: string;
  label: string;
  quick: readonly number[];
  /** What is wrong with the number, or null. */
  check: (digits: string) => string | null;
  doneLabel: (digits: string) => string;
  onDone: (digits: string) => void;
  clearLabel: string;
  onClear: () => void;
}

/** A few usual numbers, or type any other. */
export function NumberPicker({ initial, label, quick, check, doneLabel, onDone, clearLabel, onClear }: NumberPickerProps) {
  const [digits, setDigits] = useState(initial);
  const problem = check(digits);
  return (
    <>
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        {quick.map((n) => (
          <QuickPick key={n} label={String(n)} accessibilityLabel={`${n}, ${label}`} selected={digits === String(n)} onPress={() => setDigits(String(n))} />
        ))}
      </View>
      <AppInput
        label={label}
        value={digits}
        onChangeText={(text) => setDigits(text.replace(/\D/g, "").slice(0, 3))}
        keyboardType="number-pad"
        inputMode="numeric"
        error={digits !== "" && problem ? problem : undefined}
      />
      <View style={{ gap: spacing.sm }}>
        <AppButton title={problem ? "Done" : doneLabel(digits)} disabled={problem !== null} onPress={() => onDone(digits)} size="lg" fullWidth />
        <AppButton title={clearLabel} variant="secondary" onPress={onClear} fullWidth />
      </View>
    </>
  );
}

const OTHER = "other";

export function DressCodePicker({ value, onDone }: { value: string; onDone: (dressCode: string) => void }) {
  const isOwn = value !== "" && !(DRESS_CODE_OPTIONS as readonly string[]).includes(value);
  const [writing, setWriting] = useState(isOwn);
  const [own, setOwn] = useState(isOwn ? value : "");
  return (
    <>
      <ChoiceList
        options={[{ value: "", label: "None" }, ...DRESS_CODE_OPTIONS.map((option) => ({ value: option, label: option })), { value: OTHER, label: "Something else" }]}
        value={writing ? OTHER : value}
        onChange={(next) => (next === OTHER ? setWriting(true) : onDone(next))}
      />
      {writing ? (
        <>
          <AppInput label="Dress code" autoFocus value={own} onChangeText={setOwn} placeholder="Thobe or abaya" maxLength={60} />
          <AppButton title="Done" disabled={!own.trim()} onPress={() => onDone(own.trim())} size="lg" fullWidth />
        </>
      ) : null}
    </>
  );
}

type Price = Pick<EventFormValues, "priceMode" | "priceAmount" | "priceCurrency">;

export function PricePicker({ value, onDone }: { value: Price; onDone: (price: Price) => void }) {
  const [price, setPrice] = useState(value);
  const [tried, setTried] = useState(false);
  const paid = price.priceMode === "paid";
  const valid = !paid || parseFloat(price.priceAmount) > 0;
  const preview = getEntryFeePreviewLine(price.priceAmount, price.priceCurrency);
  return (
    <>
      <ChoiceList
        options={[
          { value: "free", label: "Free" },
          { value: "paid", label: "Guests pay to enter" },
        ]}
        value={price.priceMode}
        onChange={(priceMode) => setPrice({ ...price, priceMode })}
      />
      {paid ? (
        <>
          <AppInput
            label="Price for one person"
            autoFocus
            value={price.priceAmount}
            onChangeText={(text) => setPrice({ ...price, priceAmount: text.replace(/[^\d.]/g, "") })}
            placeholder="50"
            keyboardType="decimal-pad"
            inputMode="decimal"
            error={tried && !valid ? "Enter a price above 0, or make it free." : undefined}
          />
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            {CURRENCY_OPTIONS.map((currency) => (
              <QuickPick
                key={currency}
                label={currency}
                selected={price.priceCurrency === currency}
                onPress={() => setPrice({ ...price, priceCurrency: currency })}
              />
            ))}
          </View>
          <Text style={{ fontSize: typography.sizes.sm, lineHeight: 20, color: colors.textMuted }}>
            {preview ? `Guests see “${preview}”. ` : ""}Gthrz only shows the price. It does not take payments.
          </Text>
        </>
      ) : null}
      <AppButton
        title="Done"
        onPress={() => (valid ? onDone(paid ? price : { ...price, priceAmount: "" }) : setTried(true))}
        size="lg"
        fullWidth
      />
    </>
  );
}
