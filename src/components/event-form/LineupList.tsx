import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { LineupEntry } from "../../state/eventsStore";
import { colors } from "../../theme/colors";
import { radius } from "../../theme/radius";
import { spacing } from "../../theme/spacing";
import { typography } from "../../theme/typography";
import { Alert } from "../../utils/alert";
import { dateToTime24, formatLineupTimeRange, formatTime24ToDisplay, isEndAfterStart, parseTime24ToDate } from "../../utils/lineupTime";
import { AppButton } from "../AppButton";
import { AppInput } from "../AppInput";
import { DateTimeField } from "../ui/DateTimeField";
import { FieldError } from "./OptionRow";

interface LineupListProps {
  lineup: LineupEntry[];
  onChange: (lineup: LineupEntry[]) => void;
  onClose: () => void;
}

const NEW_ENTRY: LineupEntry = { name: "", startTime: "", endTime: "", note: "", endDayOffset: 0 };
const nextDay = (entry: LineupEntry) => (entry.endDayOffset ? 1 : 0);

export function LineupList({ lineup, onChange, onClose }: LineupListProps) {
  /** Position of the entry being changed. The end of the list is a new one. */
  const [editing, setEditing] = useState<number | null>(lineup.length === 0 ? 0 : null);

  if (editing !== null) {
    const existing = lineup[editing];
    return (
      <LineupEntryForm
        key={editing}
        initial={existing ?? NEW_ENTRY}
        onSave={(entry) => {
          onChange(existing ? lineup.map((other, i) => (i === editing ? entry : other)) : [...lineup, entry]);
          setEditing(null);
        }}
        onCancel={() => (lineup.length === 0 ? onClose() : setEditing(null))}
        onRemove={
          existing
            ? () => {
                onChange(lineup.filter((_, i) => i !== editing));
                setEditing(null);
              }
            : undefined
        }
      />
    );
  }

  return (
    <>
      <View>
        {lineup.map((entry, i) => {
          const detail = [formatLineupTimeRange(entry.startTime, entry.endTime, nextDay(entry)), entry.note?.trim()].filter(Boolean).join(", ");
          return (
            <Pressable
              key={i}
              onPress={() => setEditing(i)}
              accessibilityRole="button"
              accessibilityLabel={`Change ${entry.name}`}
              style={({ pressed }) => ({
                minHeight: 56,
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.md,
                paddingVertical: spacing.sm,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: typography.sizes.md, color: colors.text }}>{entry.name}</Text>
                {detail ? <Text style={{ fontSize: typography.sizes.sm, color: colors.textMuted }}>{detail}</Text> : null}
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </Pressable>
          );
        })}
      </View>
      <View style={{ gap: spacing.sm }}>
        <AppButton title={lineup.length > 0 ? "Add another" : "Add someone"} icon="add" variant="secondary" onPress={() => setEditing(lineup.length)} fullWidth />
        <AppButton title="Done" onPress={onClose} size="lg" fullWidth />
      </View>
    </>
  );
}

interface LineupEntryFormProps {
  initial: LineupEntry;
  onSave: (entry: LineupEntry) => void;
  onCancel: () => void;
  onRemove?: () => void;
}

type TimeName = "startTime" | "endTime";

function LineupEntryForm({ initial, onSave, onCancel, onRemove }: LineupEntryFormProps) {
  const [entry, setEntry] = useState(initial);
  const [picking, setPicking] = useState<TimeName | null>(null);
  const [error, setError] = useState<string>();

  const change = (patch: Partial<LineupEntry>) => {
    setError(undefined);
    setEntry((prev) => {
      const next = { ...prev, ...patch };
      // An end before the start means it runs past midnight.
      if (patch.startTime || patch.endTime) next.endDayOffset = isEndAfterStart(next.startTime, next.endTime) ? 0 : 1;
      return next;
    });
  };

  const suggestedTime = (name: TimeName) => {
    const date = parseTime24ToDate(entry[name] || (name === "endTime" ? entry.startTime : undefined));
    if (!entry[name] && name === "endTime" && entry.startTime) date.setHours(date.getHours() + 1);
    return date;
  };

  const pick = (name: TimeName) => {
    setPicking(picking === name ? null : name);
    // Android's dialog has its own OK. Elsewhere the time shown is the time chosen.
    if (Platform.OS !== "android" && !entry[name]) change({ [name]: dateToTime24(suggestedTime(name)) });
  };

  const save = () => {
    const name = entry.name.trim();
    const startTime = entry.startTime?.trim();
    const endTime = entry.endTime?.trim();
    if (!name || !startTime || !endTime) {
      setError(!name ? "Add a name." : !startTime ? "Choose a start time." : "Choose an end time.");
      return;
    }
    if (!nextDay(entry) && !isEndAfterStart(startTime, endTime)) {
      setError("The end must be after the start.");
      return;
    }
    onSave({ name, startTime, endTime, endDayOffset: nextDay(entry), note: entry.note?.trim() ?? "" });
  };

  const remove = () =>
    Alert.alert(`Remove ${initial.name}?`, "They will no longer be in the line-up.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: onRemove },
    ]);

  const picker = (name: TimeName) => (
    <DateTimeField
      key={name}
      mode="time"
      value={suggestedTime(name)}
      onChange={(event, date) => {
        if (Platform.OS === "android") setPicking(null);
        if (date && (event as { type?: string }).type !== "dismissed") change({ [name]: dateToTime24(date) });
      }}
    />
  );

  const timeField = (name: TimeName, label: string) => (
    <View style={{ flex: 1, minWidth: 0, gap: spacing.sm }}>
      <Text style={{ fontSize: typography.sizes.sm, fontWeight: typography.weights.medium, color: colors.textMuted }}>{label}</Text>
      {Platform.OS === "web" && entry[name] ? (
        picker(name)
      ) : (
        <Pressable
          onPress={() => pick(name)}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${formatTime24ToDisplay(entry[name]) || "choose a time"}`}
          style={({ pressed }) => ({
            height: 54,
            justifyContent: "center",
            paddingHorizontal: spacing.lg,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: picking === name ? colors.primary : colors.borderStrong,
            backgroundColor: pressed ? colors.surfaceLighter : colors.surfaceLight,
          })}
        >
          <Text style={{ fontSize: typography.sizes.md, color: entry[name] ? colors.text : colors.textMuted }}>
            {formatTime24ToDisplay(entry[name]) || "Choose"}
          </Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <>
      <AppInput label="Name" value={entry.name} onChangeText={(name) => change({ name })} placeholder="DJ or performer" />
      <View style={{ flexDirection: "row", gap: spacing.md }}>
        {timeField("startTime", "Starts")}
        {timeField("endTime", "Ends")}
      </View>
      {picking && Platform.OS !== "web" ? picker(picking) : null}
      <Text style={{ fontSize: typography.sizes.sm, color: colors.textMuted }}>
        {entry.startTime && entry.endTime ? (nextDay(entry) ? "Ends the next day." : null) : "Guests see both times, so choose a start and an end."}
      </Text>
      <AppInput label="Note (optional)" value={entry.note ?? ""} onChangeText={(note) => change({ note })} placeholder="Live set" />
      <FieldError>{error}</FieldError>
      <View style={{ gap: spacing.sm }}>
        <AppButton title={onRemove ? "Save" : "Add to line-up"} onPress={save} size="lg" fullWidth />
        <AppButton title="Cancel" variant="secondary" onPress={onCancel} fullWidth />
        {onRemove ? <AppButton title="Remove from line-up" variant="danger" onPress={remove} fullWidth /> : null}
      </View>
    </>
  );
}
