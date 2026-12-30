import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";
import { radius } from "../../theme/radius";
import { spacing } from "../../theme/spacing";
import { typography } from "../../theme/typography";
import { spoken } from "../../utils/spokenState";

const ROW = { minHeight: 52, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md } as const;
const labelText = { fontSize: typography.sizes.md, color: colors.text } as const;

export function FieldError({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <Text accessibilityRole="alert" style={{ fontSize: typography.sizes.sm, lineHeight: 20, color: colors.error }}>
      {children}
    </Text>
  );
}

interface OptionRowProps {
  label: string;
  value: string;
  /** Something was chosen, so the value reads stronger than "None". */
  filled?: boolean;
  onPress: () => void;
  error?: string;
  /** Shown under the row, such as a suggestion. */
  children?: ReactNode;
}

/** A setting with its current value. Opens a sheet to change it. */
export function OptionRow({ label, value, filled, onPress, error, children }: OptionRowProps) {
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: error ? colors.error : colors.border }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        style={({ pressed }) => [ROW, { opacity: pressed ? 0.7 : 1 }]}
      >
        <Text style={labelText}>{label}</Text>
        <Text
          numberOfLines={1}
          style={{ flex: 1, textAlign: "right", fontSize: typography.sizes.md, color: filled ? colors.text : colors.textDim }}
        >
          {value}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
      </Pressable>
      {error || children ? (
        <View style={{ paddingBottom: spacing.md, gap: spacing.sm }}>
          <FieldError>{error}</FieldError>
          {children}
        </View>
      ) : null}
    </View>
  );
}

interface SwitchRowProps {
  label: string;
  /** What the current position means. */
  detail: string;
  on: boolean;
  onChange: (on: boolean) => void;
  children?: ReactNode;
}

export function SwitchRow({ label, detail, on, onChange, children }: SwitchRowProps) {
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <Pressable
        onPress={() => onChange(!on)}
        accessibilityRole="switch"
        accessibilityLabel={label}
        accessibilityHint={detail}
        accessibilityState={{ checked: on }}
        aria-checked={on}
        style={({ pressed }) => [ROW, { opacity: pressed ? 0.7 : 1 }]}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={labelText}>{label}</Text>
          <Text style={{ fontSize: typography.sizes.sm, lineHeight: 20, color: colors.textMuted }}>{detail}</Text>
        </View>
        <View
          style={{
            width: 48,
            height: 28,
            padding: 3,
            borderRadius: radius.md,
            alignItems: on ? "flex-end" : "flex-start",
            backgroundColor: on ? colors.primary : colors.surfaceLighter,
          }}
        >
          <View style={{ width: 22, height: 22, borderRadius: radius.sm, backgroundColor: on ? colors.onPrimary : colors.textMuted }} />
        </View>
      </Pressable>
      {children ? <View style={{ paddingBottom: spacing.md }}>{children}</View> : null}
    </View>
  );
}

/** A quick answer in a row of a few. The chosen one is outlined in blue and bold. */
export function QuickPick({ label, selected, onPress, accessibilityLabel }: { label: string; selected?: boolean; onPress: () => void; accessibilityLabel?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      {...spoken.pressed(selected)}
      style={({ pressed }) => ({
        minHeight: 48,
        minWidth: 48,
        flexGrow: 1,
        paddingHorizontal: spacing.lg,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: radius.lg,
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: pressed ? colors.surfaceLighter : colors.surfaceLight,
      })}
    >
      <Text
        style={{
          fontSize: typography.sizes.md,
          fontWeight: selected ? typography.weights.bold : typography.weights.normal,
          color: colors.text,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
