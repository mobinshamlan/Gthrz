import { useEffect, useRef, type ReactNode } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeyboardInset } from "../../hooks/useKeyboardInset";
import { colors } from "../../theme/colors";
import { radius } from "../../theme/radius";
import { spacing } from "../../theme/spacing";
import { typography } from "../../theme/typography";
import { IconButton } from "./IconButton";

interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  text?: string;
  children?: ReactNode;
  /** Stays under the content, always visible. */
  footer?: ReactNode;
}

/** On the web, puts the keyboard back on what opened the sheet. A field that focuses itself loses that place. */
function useReturnFocus(visible: boolean) {
  const opener = useRef<HTMLElement | null>(null);
  if (Platform.OS === "web" && visible && !opener.current) opener.current = document.activeElement as HTMLElement | null;
  useEffect(() => {
    if (Platform.OS !== "web" || visible || !opener.current) return;
    const target = opener.current;
    opener.current = null;
    // After the sheet has faded out.
    const timer = setTimeout(() => {
      if (document.activeElement === document.body || !document.activeElement?.isConnected) target.focus();
    }, 350);
    return () => clearTimeout(timer);
  }, [visible]);
}

/** Comes up from the bottom on a phone and sits in the middle on a wide screen. */
export function Sheet({ visible, onClose, title, text, children, footer }: SheetProps) {
  useReturnFocus(visible);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardInset();
  const floating = width >= 640;
  return (
    <Modal visible={visible} transparent animationType={Platform.OS === "web" ? "fade" : "slide"} onRequestClose={onClose} accessibilityLabel={title ?? "Options"}>
      <View
        style={{
          flex: 1,
          justifyContent: floating ? "center" : "flex-end",
          alignItems: "center",
          padding: floating ? spacing.xxl : 0,
          backgroundColor: colors.overlay,
        }}
      >
        <Pressable
          onPress={onClose}
          // The close button does the same, so this one is only for a tap.
          aria-hidden
          tabIndex={-1}
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
        />
        <View
          accessibilityViewIsModal
          style={{
            width: "100%",
            maxWidth: floating ? 460 : undefined,
            maxHeight: (height - keyboard) * 0.88,
            marginBottom: keyboard,
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.xxl,
            borderTopRightRadius: radius.xxl,
            borderBottomLeftRadius: floating ? radius.xxl : 0,
            borderBottomRightRadius: floating ? radius.xxl : 0,
            paddingTop: spacing.lg,
            paddingBottom: keyboard > 0 || floating ? spacing.xl : spacing.xl + insets.bottom,
          }}
        >
          {title ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingLeft: spacing.gutter,
                paddingRight: spacing.sm,
              }}
            >
              <Text
                accessibilityRole="header"
                style={{ flex: 1, fontSize: typography.sizes.xl, fontWeight: typography.weights.bold, color: colors.text }}
              >
                {title}
              </Text>
              <IconButton icon="close" label="Close" onPress={onClose} color={colors.textMuted} />
            </View>
          ) : null}
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ paddingHorizontal: spacing.gutter, paddingTop: spacing.sm, gap: spacing.lg }}
          >
            {text ? <Text style={{ fontSize: typography.sizes.md, lineHeight: 23, color: colors.textMuted }}>{text}</Text> : null}
            {children}
          </ScrollView>
          {footer ? (
            <View style={{ paddingHorizontal: spacing.gutter, paddingTop: spacing.lg, gap: spacing.sm }}>{footer}</View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
