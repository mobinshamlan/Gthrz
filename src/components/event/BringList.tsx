import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BRING_SUGGESTIONS } from "../../constants/eventFormOptions";
import {
  bringGuestLabelForPicker,
  bringItemBlocksGuestClaim,
  getBringAssigneeRowLabel,
  type EventDetails,
} from "../../hooks/useEventDetails";
import { colors } from "../../theme/colors";
import { radius } from "../../theme/radius";
import { spacing } from "../../theme/spacing";
import { typography } from "../../theme/typography";
import { Alert } from "../../utils/alert";
import { bringTitleKey } from "../../utils/bringTitleKey";
import { AppButton } from "../AppButton";
import { AppInput } from "../AppInput";
import { ChoiceRow } from "../ui/ChoiceRow";
import { IconButton } from "../ui/IconButton";
import { Sheet } from "../ui/Sheet";

type Item = EventDetails["contributions"][number];

/** Who brings what. Guests who are going take an item; the host adds items and gives them out. */
export function BringList({ event }: { event: EventDetails }) {
  const { contributions, isHostMode, isCancelled, bringToast } = event;
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const canAdd = isHostMode && !isCancelled;
  const taken = new Set(contributions.map((item) => bringTitleKey(item.title)));
  const suggestions = BRING_SUGGESTIONS.filter((title) => !taken.has(bringTitleKey(title)));

  const add = async (title: string) => {
    if (await event.addBringItem(title)) setDraft("");
  };

  return (
    <View>
      {contributions.map((item) => (
        <ItemRow key={item.id} event={event} item={item} onOpen={() => setOpenId(item.id)} />
      ))}

      {bringToast ? (
        <View
          accessibilityLiveRegion="polite"
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: spacing.md,
            paddingLeft: spacing.lg,
            borderRadius: radius.lg,
            backgroundColor: colors.surfaceLight,
          }}
        >
          <Text style={{ flex: 1, fontSize: typography.sizes.md, color: colors.text }}>You're bringing: {bringToast.itemTitle}</Text>
          <AppButton title="Undo" variant="quiet" onPress={() => void event.undoBringToast()} />
        </View>
      ) : null}

      {canAdd ? (
        <View style={{ gap: spacing.md, paddingTop: contributions.length > 0 ? spacing.lg : 0 }}>
          <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-end" }}>
            <View style={{ flex: 1 }}>
              <AppInput
                label="Add something to bring"
                placeholder="Ice, chairs, a speaker"
                value={draft}
                onChangeText={setDraft}
                editable={!event.addingBringItem}
                returnKeyType="done"
                onSubmitEditing={() => void add(draft)}
              />
            </View>
            <AppButton
              title="Add"
              variant="secondary"
              loading={event.addingBringItem}
              disabled={!draft.trim()}
              onPress={() => void add(draft)}
              style={{ minHeight: 52 }}
            />
          </View>
          {suggestions.length > 0 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {suggestions.map((title) => (
                <AppButton key={title} title={title} icon="add" variant="secondary" size="sm" disabled={event.addingBringItem} onPress={() => void add(title)} style={{ paddingHorizontal: spacing.md }} />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      <ItemSheet event={event} item={contributions.find((item) => item.id === openId)} onClose={() => setOpenId(null)} />
    </View>
  );
}

function useItemState(event: EventDetails, item: Item) {
  const mine = item.assigned_user_phone === event.userPhone;
  const who = mine ? "You" : getBringAssigneeRowLabel(item.assigned_user_phone, event.rsvpsByStatus.going, event.goingProfiles);
  const done = item.status === "done";
  return {
    mine,
    done,
    text: done ? (who ? `Done, ${who === "You" ? "by you" : `by ${who}`}` : "Done") : who === "You" ? "You're bringing this" : who ? `${who} is bringing this` : "Nobody yet",
    canTake:
      event.bringGuestCanInteract &&
      !done &&
      !bringItemBlocksGuestClaim(item, event.userPhone, event.rsvpsByStatus.going, event.goingProfiles),
  };
}

function ItemRow({ event, item, onOpen }: { event: EventDetails; item: Item; onOpen: () => void }) {
  const { mine, done, text, canTake } = useItemState(event, item);
  const canOpen = event.isHostMode || (event.bringGuestCanInteract && mine);
  return (
    <View
      style={{
        minHeight: 64,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        paddingVertical: spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
      }}
    >
      <Ionicons
        name={done ? "checkmark-circle" : mine ? "checkmark-circle" : "ellipse-outline"}
        size={22}
        color={mine && !done ? colors.primary : colors.textDim}
      />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={2} style={{ fontSize: typography.sizes.md, fontWeight: typography.weights.semibold, color: done ? colors.textMuted : colors.text }}>
          {item.title}
        </Text>
        <Text numberOfLines={1} style={{ fontSize: typography.sizes.sm, color: mine && !done ? colors.primary : colors.textMuted }}>
          {text}
        </Text>
      </View>
      {canTake ? (
        <AppButton title="I'll bring it" size="sm" variant="secondary" onPress={() => void event.giveItem(item.id, event.userPhone)} style={{ paddingHorizontal: spacing.md }} />
      ) : canOpen ? (
        <IconButton icon="ellipsis-horizontal" label={`Change ${item.title}`} color={colors.textMuted} onPress={onOpen} />
      ) : null}
    </View>
  );
}

/** Gives an item to someone, marks it done, or drops it. */
function ItemSheet({ event, item, onClose }: { event: EventDetails; item?: Item; onClose: () => void }) {
  if (!item) return null;
  return <OpenItem event={event} item={item} onClose={onClose} />;
}

function OpenItem({ event, item, onClose }: { event: EventDetails; item: Item; onClose: () => void }) {
  const { done, text } = useItemState(event, item);
  const { isHostMode, userPhone, goingProfiles, rsvpsByStatus } = event;
  const act = (action: Promise<unknown>) => {
    onClose();
    void action;
  };
  return (
    <Sheet
      visible
      onClose={onClose}
      title={item.title}
      text={isHostMode && !done ? undefined : text}
      footer={
        <>
          <AppButton
            title={done ? "Not done yet" : "Mark as done"}
            icon={done ? "refresh" : "checkmark"}
            variant="secondary"
            fullWidth
            onPress={() => act(event.toggleItemDone(item.id, !done))}
          />
          {isHostMode ? (
            <AppButton
              title="Remove from the list"
              variant="danger"
              fullWidth
              onPress={() => {
                onClose();
                Alert.alert(`Remove ${item.title}?`, "Your guests will no longer see it.", [
                  { text: "Keep it", style: "cancel" },
                  { text: "Remove", style: "destructive", onPress: () => void event.removeItem(item.id) },
                ]);
              }}
            />
          ) : (
            <AppButton title="I can't bring it" variant="danger" fullWidth onPress={() => act(event.giveItem(item.id, null))} />
          )}
        </>
      }
    >
      {isHostMode && !done ? (
        <View accessibilityRole="radiogroup" accessibilityLabel="Who brings it">
          <Text style={{ fontSize: typography.sizes.md, color: colors.textMuted }}>Who brings it?</Text>
          <ChoiceRow label="Nobody yet" selected={!item.assigned_user_phone} onPress={() => act(event.giveItem(item.id, null))} />
          {rsvpsByStatus.going.map((guest, i) => (
            <ChoiceRow
              key={guest.user_phone}
              label={bringGuestLabelForPicker(guest.user_phone, userPhone, goingProfiles)}
              selected={item.assigned_user_phone === guest.user_phone}
              onPress={() => act(event.giveItem(item.id, guest.user_phone))}
              last={i === rsvpsByStatus.going.length - 1}
            />
          ))}
        </View>
      ) : null}
    </Sheet>
  );
}
