import type { ReactNode } from "react";
import { View } from "react-native";
import { Stack } from "expo-router";
import { useLayout } from "../hooks/useLayout";
import { colors } from "../theme/colors";
import { spacing } from "../theme/spacing";
import { BOTTOM_BAR_HEIGHT, BottomNavBar, SideRail, type MainTab } from "./BottomNavBar";
import { Screen } from "./Screen";

/** A main screen: content with the bar under it on a phone, or beside a rail on a wide screen. */
export function TabScreen({ active, children }: { active: MainTab; children: ReactNode }) {
  const { wide } = useLayout();
  return (
    <Screen>
      <Stack.Screen options={{ headerShown: false, animation: active === "home" ? undefined : "none" }} />
      {wide ? (
        <View style={{ flex: 1, flexDirection: "row", backgroundColor: colors.background }}>
          <SideRail active={active} />
          <View style={{ flex: 1 }}>{children}</View>
        </View>
      ) : (
        <>
          <View style={{ flex: 1 }}>{children}</View>
          <BottomNavBar active={active} />
        </>
      )}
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
