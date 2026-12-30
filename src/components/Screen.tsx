import type { ReactNode } from "react";
import { StatusBar, View, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "../theme/colors";

/** The ground of a screen. Margins come from the content, so photos can reach the edges. */
export function Screen({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flex: 1, backgroundColor: colors.background }, style]}>
      <StatusBar barStyle="light-content" />
      {children}
    </View>
  );
}
