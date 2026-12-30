import { useSyncExternalStore } from "react";
import { Platform, View, type AlertButton } from "react-native";
import { dialogs } from "../../utils/alert";
import { spacing } from "../../theme/spacing";
import { AppButton } from "../AppButton";
import { Sheet } from "./Sheet";

/** Shows the questions and messages the app asks with Alert, in a browser. */
export function DialogHost() {
  const request = useSyncExternalStore(dialogs.subscribe, dialogs.current, dialogs.current);
  if (Platform.OS !== "web" || !request) return null;

  const cancel = request.buttons.find((button) => button.style === "cancel");
  const choose = (button?: AlertButton) => {
    dialogs.close(request.id);
    button?.onPress?.();
  };
  // The safe answer goes last, the main one first.
  const ordered = [...request.buttons.filter((b) => b !== cancel), ...(cancel ? [cancel] : [])];
  const main = ordered.find((button) => button.style !== "destructive" && button !== cancel);

  return (
    <Sheet visible title={request.title} text={request.message} onClose={() => choose(cancel ?? (ordered.length === 1 ? ordered[0] : undefined))}>
      <View style={{ gap: spacing.sm }}>
        {ordered.map((button, i) => (
          <AppButton
            key={i}
            title={button.text ?? "OK"}
            onPress={() => choose(button)}
            variant={button.style === "destructive" ? "danger" : button === main ? "primary" : "secondary"}
            fullWidth
          />
        ))}
      </View>
    </Sheet>
  );
}
