import { useEffect, useRef } from "react";
import { AccessibilityInfo, Animated, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { EventDetails } from "../../hooks/useEventDetails";
import { colors } from "../../theme/colors";
import { radius } from "../../theme/radius";
import { spacing } from "../../theme/spacing";
import { typography } from "../../theme/typography";
import { Alert } from "../../utils/alert";
import { AppButton, type IconName } from "../AppButton";

/**
 * What the guest answered, or the question. The block turns blue once they are going.
 * Public events only have Going; private invites also have Maybe and Can't go.
 */
export function AnswerBar({ event }: { event: EventDetails }) {
  const { rsvpStatus, userDeclinedByHost, showRsvpOptions, setShowRsvpOptions, answer, eventData } = event;
  const isPublic = eventData.visibility === "public";

  if (!rsvpStatus || (showRsvpOptions && !isPublic)) {
    const said = rsvpStatus === "going" ? "You're going." : rsvpStatus === "maybe" ? "You said maybe." : "You can't go.";
    const choice = (status: "going" | "maybe" | "cant", title: string, flex: number) => (
      <AppButton
        title={title}
        accessibilityLabel={rsvpStatus === status ? `${title}, your answer now` : title}
        onPress={() => answer(status)}
        variant={status === "going" ? "primary" : "secondary"}
        size="lg"
        style={{ flex, paddingHorizontal: spacing.sm, ...(rsvpStatus === status ? { borderWidth: 2, borderColor: colors.text } : null) }}
      />
    );
    return (
      <View style={{ gap: spacing.xs }}>
        {rsvpStatus ? (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ fontSize: typography.sizes.md, color: colors.textMuted }}>{said} Change it to:</Text>
            <AppButton title="Keep it" accessibilityLabel="Keep my answer" variant="quiet" size="sm" onPress={() => setShowRsvpOptions(false)} style={{ minHeight: 44 }} />
          </View>
        ) : null}
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          {choice("going", rsvpStatus === "going" ? "Going" : eventData.approvalRequired ? "Ask to join" : isPublic ? "I'm going" : "Going", isPublic ? 1 : 1.3)}
          {isPublic ? null : choice("maybe", "Maybe", 1)}
          {isPublic ? null : choice("cant", "Can't go", 1)}
        </View>
      </View>
    );
  }

  if (rsvpStatus === "pending") {
    return (
      <Answer icon="time-outline" title="Waiting for the host" text="You're in once they say yes." action="Cancel" onAction={() => answer("pending")} />
    );
  }
  if (rsvpStatus === "cant" && userDeclinedByHost) {
    return (
      <Answer
        icon="close-circle-outline"
        title="The host said no"
        text="You can ask one more time."
        action="Ask again"
        onAction={() =>
          Alert.alert("Ask again?", "The host gets a new request from you.", [
            { text: "Not now", style: "cancel" },
            { text: "Ask again", onPress: () => answer("going") },
          ])
        }
      />
    );
  }

  const going = rsvpStatus === "going" || isPublic;
  return (
    <Answer
      icon={going ? "checkmark-circle" : rsvpStatus === "maybe" ? "help-circle-outline" : "remove-circle-outline"}
      title={going ? "You're going" : rsvpStatus === "maybe" ? "You said maybe" : "You can't go"}
      chosen={going}
      action={isPublic ? "Leave" : "Change"}
      onAction={() => (isPublic ? answer(rsvpStatus) : setShowRsvpOptions(true))}
    />
  );
}

interface AnswerProps {
  icon: IconName;
  title: string;
  text?: string;
  action: string;
  onAction: () => void;
  chosen?: boolean;
}

function Answer({ icon, title, text, action, onAction, chosen }: AnswerProps) {
  const ink = chosen ? colors.onPrimary : colors.text;
  const arrive = useRef(new Animated.Value(0)).current;
  // The block settles into place when the answer changes, so it is clear that it was saved.
  useEffect(() => {
    let gone = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (gone) return;
      arrive.setValue(reduced ? 1 : 0);
      if (!reduced) Animated.spring(arrive, { toValue: 1, damping: 14, stiffness: 220, mass: 0.8, useNativeDriver: true }).start();
    });
    return () => {
      gone = true;
    };
  }, [arrive, title]);
  return (
    <Animated.View
      style={{
        transform: [{ scale: arrive.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
        minHeight: 54,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        paddingLeft: spacing.lg,
        borderRadius: radius.lg,
        backgroundColor: chosen ? colors.primary : colors.surfaceLight,
      }}
    >
      <Ionicons name={icon} size={24} color={ink} />
      <View accessibilityLiveRegion="polite" style={{ flex: 1, paddingVertical: spacing.sm }}>
        <Text style={{ fontSize: typography.sizes.lg, fontWeight: typography.weights.bold, color: ink }}>{title}</Text>
        {text ? <Text style={{ fontSize: typography.sizes.sm, color: colors.textMuted }}>{text}</Text> : null}
      </View>
      <Pressable
        onPress={onAction}
        accessibilityRole="button"
        style={({ pressed }) => ({ minHeight: 54, justifyContent: "center", paddingHorizontal: spacing.lg, opacity: pressed ? 0.6 : 1 })}
      >
        <Text style={{ fontSize: typography.sizes.md, fontWeight: typography.weights.semibold, color: ink, textDecorationLine: "underline" }}>
          {action}
        </Text>
      </Pressable>
    </Animated.View>
  );
}
