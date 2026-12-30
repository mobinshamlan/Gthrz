import { useState } from "react";
import { Text, View } from "react-native";
import { colors } from "../../theme/colors";
import { spacing } from "../../theme/spacing";
import { typography } from "../../theme/typography";
import { formatEventDate } from "../../utils/formatEventDate";
import { AppButton } from "../AppButton";
import { DateTimeField } from "../ui/DateTimeField";
import { FieldError } from "./OptionRow";

/** Where the picker starts when nothing is chosen: the next 8 PM. */
function nextEvening(): Date {
  const date = new Date();
  if (date.getHours() >= 20) date.setDate(date.getDate() + 1);
  date.setHours(20, 0, 0, 0);
  return date;
}

function withDay(base: Date, day: Date): Date {
  const next = new Date(base);
  next.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());
  return next;
}

function withTime(base: Date, time: Date): Date {
  const next = new Date(base);
  next.setHours(time.getHours(), time.getMinutes(), 0, 0);
  return next;
}

interface WhenPickerProps {
  value: Date | null;
  onDone: (date: Date) => void;
}

/** Date and time together, for the iPhone and the browser. */
export function WhenPicker({ value, onDone }: WhenPickerProps) {
  const [date, setDate] = useState(() => value ?? nextEvening());
  const [tried, setTried] = useState(false);
  const past = date <= new Date();
  const label = { fontSize: typography.sizes.sm, fontWeight: typography.weights.medium, color: colors.textMuted };
  return (
    <>
      <View style={{ gap: spacing.sm }}>
        <Text style={label}>Date</Text>
        <DateTimeField mode="date" value={date} minimumDate={new Date()} onChange={(_, day) => day && setDate((prev) => withDay(prev, day))} />
      </View>
      <View style={{ gap: spacing.sm }}>
        <Text style={label}>Time</Text>
        <DateTimeField mode="time" value={date} onChange={(_, time) => time && setDate((prev) => withTime(prev, time))} />
      </View>
      <Text style={{ fontSize: typography.sizes.md, fontWeight: typography.weights.semibold, color: colors.text }}>
        {formatEventDate(date.toISOString())}
      </Text>
      <FieldError>{tried && past ? "This time has already passed. Choose a later one." : undefined}</FieldError>
      <AppButton title="Done" onPress={() => (past ? setTried(true) : onDone(date))} size="lg" fullWidth />
    </>
  );
}

interface WhenDialogsProps {
  value: Date | null;
  onChange: (date: Date) => void;
  onClose: () => void;
}

/** Android has its own dialogs: the date first, then the time. */
export function WhenDialogs({ value, onChange, onClose }: WhenDialogsProps) {
  const [step, setStep] = useState<"date" | "time">("date");
  const [date, setDate] = useState(() => value ?? nextEvening());
  return (
    <DateTimeField
      key={step}
      mode={step}
      value={date}
      minimumDate={step === "date" ? new Date() : undefined}
      onChange={(event, picked) => {
        const next = !picked ? null : step === "date" ? withDay(date, picked) : withTime(date, picked);
        if (!next || (event as { type?: string }).type === "dismissed") return onClose();
        setDate(next);
        onChange(next);
        if (step === "date") setStep("time");
        else onClose();
      }}
    />
  );
}
