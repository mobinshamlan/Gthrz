import type { ReactNode } from "react";
import { View } from "react-native";
import { Stack } from "expo-router";
import { useLayout } from "../hooks/useLayout";
import { spacing } from "../theme/spacing";
import { BOTTOM_BAR_HEIGHT, BottomNavBar, type MainTab } from "./BottomNavBar";
import { Screen } from "./Screen";

/** A main screen: content with the bar under it on a phone. The side rail comes from the layout on a wide screen. */
export function TabScreen({ active, children }: { active: MainTab; children: ReactNode }) {
  const { wide } = useLayout();
  return (
    <Screen main={false}>
      <Stack.Screen options={{ headerShown: false, animation: active === "home" ? undefined : "none" }} />
      <View role="main" style={{ flex: 1 }}>{children}</View>
      {wide ? null : <BottomNavBar active={active} />}
    </Screen>
  );
}

/** Padding that keeps the last item clear of the bottom bar. */
export function useTabPadding() {
  const { wide, insets } = useLayout();
  return {
    top: insets.top + (wide ? spacing.xxxl : spacing.md),
    bottom: (wide ? spacing.xxxl : BOTTOM_BAR_HEIGHT + insets.bottom) + spacing.xxxl,
  };
}
