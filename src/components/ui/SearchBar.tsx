import { useState } from "react";
import { TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";
import { radius } from "../../theme/radius";
import { spacing } from "../../theme/spacing";
import { typography } from "../../theme/typography";
import { IconButton } from "./IconButton";

interface SearchBarProps {
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
  onSort?: () => void;
  /** Something other than the usual order is on. */
  sorted?: boolean;
}

export function SearchBar({ value, onChange, placeholder, onSort, sorted }: SearchBarProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ flexDirection: "row", gap: spacing.sm }}>
      <View
        style={{
          flex: 1,
          height: 48,
          flexDirection: "row",
          alignItems: "center",
          paddingLeft: spacing.lg,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: focused ? colors.primary : colors.border,
          backgroundColor: colors.surface,
        }}
      >
        <Ionicons name="search" size={19} color={colors.textDim} />
        <TextInput
          accessibilityLabel={placeholder}
          placeholder={placeholder}
          placeholderTextColor={colors.textDim}
          value={value}
          onChangeText={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoCorrect={false}
          returnKeyType="search"
          style={{ flex: 1, minWidth: 0, height: 46, paddingHorizontal: spacing.md, fontSize: typography.sizes.md, color: colors.text, outlineWidth: 0 }}
        />
        {value ? <IconButton icon="close" label="Clear search" onPress={() => onChange("")} color={colors.textMuted} size={20} /> : null}
      </View>
      {onSort ? (
        <IconButton
          icon="swap-vertical"
          label="Change the order"
          onPress={onSort}
          color={sorted ? colors.primary : colors.text}
          style={{ width: 48, height: 48, borderWidth: 1, borderColor: colors.border }}
        />
      ) : null}
    </View>
  );
}
