import type { ReactNode } from "react";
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
}

/** One readable column with the main action under it: forms, sign-in and settings. */
export function ColumnScreen({ title, onBack, right, children, footer }: ColumnScreenProps) {
  const { insets, wide } = useLayout();
  const column = { width: "100%", maxWidth: MAX_COLUMN, alignSelf: "center", paddingHorizontal: spacing.gutter } as const;
  return (
    <Screen>
      <Stack.Screen options={{ headerShown: false }} />
      <StackScreenTopBar title={title} onBack={onBack} right={right} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView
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
    </Screen>
  );
}
