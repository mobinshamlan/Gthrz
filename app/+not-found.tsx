import { View } from "react-native";
import { router, Stack } from "expo-router";
import { Screen } from "../src/components/Screen";
import { EmptyState } from "../src/components/ui/EmptyState";
import { useLayout } from "../src/hooks/useLayout";
import { spacing } from "../src/theme/spacing";

export default function NotFoundScreen() {
  const { room, gutter, insets } = useLayout();
  return (
    <Screen>
      <Stack.Screen options={{ headerShown: false, title: "Not here" }} />
      <View style={{ width: Math.min(room - gutter * 2, 600), alignSelf: "center", paddingTop: insets.top + spacing.section }}>
        <EmptyState
          title="Not here"
          text="There is no page at this address. Check the link, or start from Home."
          action={{ label: "Go to Home", onPress: () => router.replace("/") }}
        />
      </View>
    </Screen>
  );
}
