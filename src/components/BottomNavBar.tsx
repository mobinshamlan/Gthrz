import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, usePathname } from "expo-router";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RAIL_WIDTH } from "../hooks/useLayout";
import { colors } from "../theme/colors";
import { radius } from "../theme/radius";
import { spacing } from "../theme/spacing";
import { typography } from "../theme/typography";
import type { IconName } from "./AppButton";
import { LogoWord } from "./LogoWord";

export type MainTab = "home" | "discover" | "events" | "profile";

type Item = { tab: MainTab | "create"; label: string; icon: IconName; iconOn: IconName };

const ITEMS: Item[] = [
  { tab: "home", label: "Home", icon: "home-outline", iconOn: "home" },
  { tab: "discover", label: "Discover", icon: "search-outline", iconOn: "search" },
  { tab: "create", label: "Create", icon: "add", iconOn: "add" },
  { tab: "events", label: "Events", icon: "calendar-outline", iconOn: "calendar" },
  { tab: "profile", label: "Profile", icon: "person-outline", iconOn: "person" },
];

/** Home stays at the bottom of the stack, so Back from any main screen goes home. */
function openTab(from: MainTab, to: MainTab | "create") {
  if (to === from) return;
  if (to === "create") router.push("/events/create");
  else if (to === "home") router.dismissTo("/");
  else if (from === "home") router.push(`/${to}`);
  else router.replace(`/${to}`);
}

export const BOTTOM_BAR_HEIGHT = 62;

export function BottomNavBar({ active }: { active: MainTab }) {
  const insets = useSafeAreaInsets();
  return (
    <BlurView
      intensity={50}
      tint="dark"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(20, 18, 19, 0.82)",
        borderTopWidth: 1,
        borderTopColor: colors.border,
        paddingBottom: insets.bottom,
      }}
    >
      <View
        accessibilityRole="tablist"
        style={{ height: BOTTOM_BAR_HEIGHT, flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.xs }}
      >
        {ITEMS.map((item) => {
          const selected = item.tab === active;
          if (item.tab === "create") {
            return (
              <View key={item.tab} style={{ flex: 1, alignItems: "center" }}>
                <CreateBlock onPress={() => openTab(active, "create")} />
              </View>
            );
          }
          return (
            <Pressable
              key={item.tab}
              onPress={() => openTab(active, item.tab)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={item.label}
              style={({ pressed }) => ({
                flex: 1,
                height: BOTTOM_BAR_HEIGHT,
                alignItems: "center",
                justifyContent: "center",
                gap: 3,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Ionicons name={selected ? item.iconOn : item.icon} size={23} color={selected ? colors.text : colors.textDim} />
              <Text
                style={{
                  fontSize: typography.sizes.xs,
                  fontWeight: selected ? typography.weights.semibold : typography.weights.normal,
                  color: selected ? colors.text : colors.textDim,
                }}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </BlurView>
  );
}

/** The logo's own two colours: near-black on a blue block. */
function CreateBlock({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Create an event"
      style={({ pressed }) => ({
        width: 52,
        height: 44,
        borderRadius: radius.lg,
        backgroundColor: pressed ? colors.primaryPressed : colors.primary,
        alignItems: "center",
        justifyContent: "center",
      })}
    >
      <Ionicons name="add" size={30} color={colors.onPrimary} />
    </Pressable>
  );
}

const PATHS: Record<MainTab, "/" | "/discover" | "/events" | "/profile"> = { home: "/", discover: "/discover", events: "/events", profile: "/profile" };

/** The same choices down the side of a wide screen, there on every page except forms. */
export function SideRail() {
  const pathname = usePathname();
  const active = ITEMS.find(({ tab }) => tab !== "home" && tab !== "create" && pathname.startsWith(`/${tab}`))?.tab ?? (pathname === "/" ? "home" : null);
  const open = (tab: MainTab) => {
    if (pathname === PATHS[tab]) return;
    if (pathname === "/") router.push(PATHS[tab]);
    else router.dismissTo(PATHS[tab]);
  };
  return (
    <View
      style={{
        width: RAIL_WIDTH,
        paddingVertical: spacing.xxl,
        alignItems: "center",
        gap: spacing.xxxl,
        borderRightWidth: 1,
        borderRightColor: colors.border,
      }}
    >
      <Pressable onPress={() => open("home")} accessibilityRole="link" accessibilityLabel="Gthrz, home">
        <LogoWord size={52} />
      </Pressable>
      <View accessibilityRole="tablist" style={{ gap: spacing.sm, alignItems: "center" }}>
        {ITEMS.map((item) => {
          const selected = item.tab === active;
          if (item.tab === "create") {
            return (
              <View key={item.tab} style={{ paddingVertical: spacing.sm }}>
                <CreateBlock onPress={() => router.push("/events/create")} />
              </View>
            );
          }
          return (
            <Pressable
              key={item.tab}
              onPress={() => open(item.tab as MainTab)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={item.label}
              style={({ pressed }) => ({
                width: 76,
                height: 60,
                alignItems: "center",
                justifyContent: "center",
                gap: 4,
                borderRadius: radius.lg,
                backgroundColor: pressed ? colors.surface : "transparent",
              })}
            >
              <Ionicons name={selected ? item.iconOn : item.icon} size={23} color={selected ? colors.text : colors.textDim} />
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: selected ? typography.weights.semibold : typography.weights.normal,
                  color: selected ? colors.text : colors.textDim,
                }}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
