import { Text } from "react-native";
import { ColumnScreen } from "../../src/components/ColumnScreen";
import { LogoWord } from "../../src/components/LogoWord";
import { colors } from "../../src/theme/colors";
import { typography } from "../../src/theme/typography";

export default function AboutScreen() {
  return (
    <ColumnScreen title="About">
      <LogoWord size={168} />
      <Text style={{ fontSize: typography.sizes.xl, lineHeight: 30, color: colors.text }}>
        Plan a gathering on your own terms. You decide who sees it, who comes, and when they learn where it is.
      </Text>
    </ColumnScreen>
  );
}
