import type { ReactNode, Ref } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { Stack } from "expo-router";
import { MAX_COLUMN, useLayout } from "../hooks/useLayout";
import { colors } from "../theme/colors";
import { spacing } from "../theme/spacing";
import { Screen } from "./Screen";
import { StackScreenTopBar, type StackScreenTopBarProps } from "./StackScreenTopBar";

interface ColumnScreenProps extends Pick<StackScreenTopBarProps, "title" | "onBack" | "right"> {
  children: ReactNode;
  /** The main action, always in reach at the bottom. */
  footer?: ReactNode;
  /** Stays next to the column on a wide screen. Not shown on a phone. */
  aside?: ReactNode;
  scrollRef?: Ref<ScrollView>;
}

const ASIDE_WIDTH = 360 + spacing.gutter;

/** One readable column with the main action under it: forms, sign-in and settings. */
export function ColumnScreen({ title, onBack, right, children, footer, aside, scrollRef }: ColumnScreenProps) {
  const { insets, wide } = useLayout();
  const column = { width: "100%", maxWidth: MAX_COLUMN, alignSelf: "center", paddingHorizontal: spacing.gutter } as const;
  const beside = wide && aside ? aside : null;
  return (
    <Screen>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={wide ? { width: "100%", maxWidth: beside ? MAX_COLUMN + spacing.xxxl + ASIDE_WIDTH : MAX_COLUMN, alignSelf: "center" } : null}>
        <StackScreenTopBar title={title} onBack={onBack} right={right} />
      </View>
      <View style={{ flex: 1, flexDirection: "row", justifyContent: "center", gap: spacing.xxxl }}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, maxWidth: beside ? MAX_COLUMN : undefined }}>
          <ScrollView
            ref={scrollRef}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[column, { paddingTop: wide ? spacing.xxxxl : spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.xl }]}
          >
            {children}
          </ScrollView>
          {footer ? (
            <View style={{ backgroundColor: colors.background }}>
              <View style={[column, { paddingTop: spacing.md, paddingBottom: Math.max(insets.bottom, spacing.lg), gap: spacing.sm }]}>{footer}</View>
            </View>
          ) : null}
        </KeyboardAvoidingView>
        {beside ? <View style={{ width: ASIDE_WIDTH, paddingRight: spacing.gutter, paddingTop: spacing.xxxxl }}>{beside}</View> : null}
      </View>
    </Screen>
  );
}
