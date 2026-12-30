import { useState, type ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

/** Tells its content how wide it is, for things that must fill the width exactly. */
export function Measured({ children, style }: { children: (width: number) => ReactNode; style?: StyleProp<ViewStyle> }) {
  const [width, setWidth] = useState(0);
  return (
    <View style={style} onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>
      {width > 0 ? children(width) : null}
    </View>
  );
}
