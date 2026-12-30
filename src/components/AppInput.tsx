import { useState } from "react";
import { Text, TextInput, View, type TextInputProps } from "react-native";
import { colors } from "../theme/colors";
import { radius } from "../theme/radius";
import { spacing } from "../theme/spacing";
import { typography } from "../theme/typography";

interface AppInputProps extends TextInputProps {
  label?: string;
  error?: string;
  hint?: string;
}

export function AppInput({ label, error, hint, multiline = false, style, onFocus, onBlur, ...rest }: AppInputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: spacing.sm }}>
      {label ? (
        <Text style={{ fontSize: typography.sizes.sm, fontWeight: typography.weights.medium, color: colors.textMuted }}>{label}</Text>
      ) : null}
      <TextInput
        accessibilityLabel={label}
        {...rest}
        multiline={multiline}
        placeholderTextColor={colors.textDim}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          {
            backgroundColor: colors.surface,
            borderRadius: radius.lg,
            // One line is centred by its height; padding would cut the tails of Arabic letters.
            paddingVertical: multiline ? spacing.md : 0,
            paddingHorizontal: spacing.lg,
            fontSize: typography.sizes.md,
            color: colors.text,
            minHeight: multiline ? 104 : 52,
            textAlignVertical: multiline ? "top" : "center",
            borderWidth: 1,
            borderColor: error ? colors.error : focused ? colors.primary : colors.border,
          },
          style,
        ]}
      />
      {error ? (
        <Text accessibilityRole="alert" style={{ fontSize: typography.sizes.sm, color: colors.error }}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={{ fontSize: typography.sizes.sm, color: colors.textDim }}>{hint}</Text>
      ) : null}
    </View>
  );
}
