import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { AppButton } from "../../src/components/AppButton";
import { ColumnScreen } from "../../src/components/ColumnScreen";
import { Avatar } from "../../src/components/ui/Avatar";
import { Measured } from "../../src/components/ui/Measured";
import { TitleMark } from "../../src/components/ui/TitleMark";
import { colors } from "../../src/theme/colors";
import { radius } from "../../src/theme/radius";
import { spacing } from "../../src/theme/spacing";
import { typography } from "../../src/theme/typography";
import { goBack } from "../../src/utils/goBack";

const line = { fontSize: typography.sizes.md, color: colors.text } as const;
const small = { fontSize: typography.sizes.sm, color: colors.textMuted } as const;

function Piece({ children, last }: { children: ReactNode; last?: boolean }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        minHeight: 64,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: colors.border,
      }}
    >
      {children}
    </View>
  );
}

/** Each step shows a small piece of the real app, not a drawing of an idea. */
const STEPS: { title: string; text: string; piece: ReactNode }[] = [
  {
    title: "Hide the address",
    text: "Guests see when it opens. The place appears when you say so.",
    piece: (
      <>
        <Piece>
          <Ionicons name="lock-closed" size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={line}>The place is shown Saturday, 8 AM</Text>
            <Text style={small}>What guests see today</Text>
          </View>
        </Piece>
        <Piece last>
          <Ionicons name="location-outline" size={22} color={colors.text} />
          <View style={{ flex: 1 }}>
            <Text style={line}>Villa 12, Olive Street</Text>
            <Text style={small}>What guests see on Saturday</Text>
          </View>
        </Piece>
      </>
    ),
  },
  {
    title: "Pick your people",
    text: "Share a code, then say yes or no to each person who asks.",
    piece: (
      <>
        {[
          ["Reem", "Wants to come"],
          ["Hamad", "Wants to come, with a guest"],
        ].map(([name, text], i) => (
          <Piece key={name} last={i === 1}>
            <Avatar name={name} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={line}>{name}</Text>
              <Text style={small}>{text}</Text>
            </View>
            <Ionicons name="close" size={22} color={colors.textMuted} />
            <View style={{ width: 40, height: 36, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="checkmark" size={22} color={colors.onPrimary} />
            </View>
          </Piece>
        ))}
      </>
    ),
  },
  {
    title: "Share the work",
    text: "List what is needed. Guests take what they can bring.",
    piece: (
      <>
        {[
          ["Speaker", "Faisal is bringing it", true],
          ["Ice", "Omar is bringing it", true],
          ["Dessert", "Nobody yet", false],
        ].map(([title, text, taken], i) => (
          <Piece key={String(title)} last={i === 2}>
            <Ionicons name={taken ? "checkmark-circle" : "ellipse-outline"} size={24} color={taken ? colors.primary : colors.textDim} />
            <View style={{ flex: 1 }}>
              <Text style={line}>{title}</Text>
              <Text style={small}>{text}</Text>
            </View>
          </Piece>
        ))}
      </>
    ),
  },
];

export default function ValuePropsScreen() {
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  return (
    <ColumnScreen
      onBack={() => (index > 0 ? setIndex(index - 1) : goBack())}
      right={
        <Text style={[small, { paddingRight: spacing.md }]} accessibilityLabel={`Step ${index + 1} of ${STEPS.length}`}>
          {index + 1} / {STEPS.length}
        </Text>
      }
      footer={
        <AppButton
          title={index < STEPS.length - 1 ? "Next" : "Continue with your phone"}
          onPress={() => (index < STEPS.length - 1 ? setIndex(index + 1) : router.push("/onboarding/phone"))}
          size="lg"
          fullWidth
        />
      }
    >
      <Measured style={{ minHeight: 150 }}>
        {(width) => <TitleMark title={step.title} role="header" width={width} height={150} />}
      </Measured>
      <Text style={{ fontSize: typography.sizes.lg, lineHeight: 26, color: colors.textMuted }}>{step.text}</Text>
      <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, paddingHorizontal: spacing.lg }}>{step.piece}</View>
    </ColumnScreen>
  );
}
