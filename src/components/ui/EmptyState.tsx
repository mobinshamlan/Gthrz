import { Text, View } from "react-native";
import { AppButton, type IconName } from "../AppButton";
import { colors } from "../../theme/colors";
import { spacing } from "../../theme/spacing";
import { typography } from "../../theme/typography";
import { Measured } from "./Measured";
import { TitleMark } from "./TitleMark";

type Action = { label: string; onPress: () => void; icon?: IconName };

interface EmptyStateProps {
  /** Two to four words, set as a mark. */
  title: string;
  text: string;
  action?: Action;
  second?: Action;
  /** The screen already has a blue button for this. */
  quiet?: boolean;
}

/** Nothing here yet: say so in the app's own voice, and offer the next step. */
export function EmptyState({ title, text, action, second, quiet }: EmptyStateProps) {
  return (
    <View style={{ gap: spacing.xl, paddingVertical: spacing.xxl, width: "100%", maxWidth: 420 }}>
      <Measured>{(width) => <TitleMark title={title} width={width} minHeight={70} maxHeight={150} color={colors.textDim} />}</Measured>
      <Text style={{ fontSize: typography.sizes.md, lineHeight: 24, color: colors.textMuted }}>{text}</Text>
      {action || second ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
          {action ? <AppButton title={action.label} icon={action.icon} onPress={action.onPress} variant={quiet ? "secondary" : "primary"} /> : null}
          {second ? <AppButton title={second.label} icon={second.icon} onPress={second.onPress} variant="secondary" /> : null}
        </View>
      ) : null}
    </View>
  );
}

/** Something failed: what happened, and a way to try again. */
export function ErrorState({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <View
      accessibilityRole="alert"
      style={{ borderLeftWidth: 3, borderLeftColor: colors.error, paddingLeft: spacing.lg, gap: spacing.md, alignItems: "flex-start" }}
    >
      <Text style={{ fontSize: typography.sizes.md, lineHeight: 24, color: colors.text }}>{text}</Text>
      {onRetry ? <AppButton title="Try again" icon="refresh" onPress={onRetry} variant="secondary" size="sm" /> : null}
    </View>
  );
}
