import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { BRING_SUGGESTIONS } from "../../constants/eventFormOptions";
import { colors } from "../../theme/colors";
import { spacing } from "../../theme/spacing";
import { typography } from "../../theme/typography";
import { bringTitleKey } from "../../utils/bringTitleKey";
import { AppButton } from "../AppButton";
import { AppInput } from "../AppInput";
import { IconButton } from "../ui/IconButton";
import { QuickPick } from "./OptionRow";
import { withBringItem, type BringItem } from "./useEventForm";

interface BringListProps {
  items: BringItem[];
  onChange: (items: BringItem[]) => void;
  onClose: () => void;
}

export function BringList({ items, onChange, onClose }: BringListProps) {
  const [text, setText] = useState("");
  const add = (title: string) => onChange(withBringItem(items, title));
  const addTyped = () => {
    add(text);
    setText("");
  };
  const unused = BRING_SUGGESTIONS.filter((title) => !items.some((item) => bringTitleKey(item.title) === bringTitleKey(title)));

  return (
    <>
      {items.length > 0 ? (
        <View>
          {items.map((item) => (
            <View
              key={item.id}
              style={{ minHeight: 48, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: colors.border }}
            >
              <Text style={{ flex: 1, fontSize: typography.sizes.md, color: colors.text }}>{item.title}</Text>
              <IconButton
                icon="close"
                label={`Remove ${item.title}`}
                size={19}
                color={colors.textMuted}
                onPress={() => onChange(items.filter((other) => other.id !== item.id))}
              />
            </View>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <AppInput label="Add something" value={text} onChangeText={setText} placeholder="Ice" onSubmitEditing={addTyped} submitBehavior="submit" returnKeyType="done" />
        </View>
        <AppButton title="Add" variant="secondary" disabled={!text.trim()} onPress={addTyped} style={{ minHeight: 52 }} />
      </View>
      {unused.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing.sm }} style={{ flexGrow: 0 }}>
          {unused.map((title) => (
            <QuickPick key={title} label={title} accessibilityLabel={`Add ${title}`} onPress={() => add(title)} />
          ))}
        </ScrollView>
      ) : null}
      <AppButton
        title="Done"
        onPress={() => {
          add(text);
          onClose();
        }}
        size="lg"
        fullWidth
      />
    </>
  );
}
