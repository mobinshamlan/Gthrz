import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Stack } from "expo-router";
import { useLayout } from "../hooks/useLayout";
import type { Event } from "../state/eventsStore";
import { colors } from "../theme/colors";
import { spacing } from "../theme/spacing";
import { typography } from "../theme/typography";
import { openEvent } from "../utils/openEvent";
import { EventRow } from "./EventRow";
import { Screen } from "./Screen";
import { SortSheet, type SortOption, type SortSheetProps } from "./SortSheet";
import { StackScreenTopBar } from "./StackScreenTopBar";
import { EmptyState } from "./ui/EmptyState";
import { LoadingRows } from "./ui/Loading";
import { SearchBar } from "./ui/SearchBar";

interface EventListScreenProps {
  title: string;
  events: Event[];
  userPhone: string;
  loading: boolean;
  past?: boolean;
  countLabel?: string;
  search: string;
  onSearch: (text: string) => void;
  sort: SortOption;
  usualSort: SortOption;
  onSort: (sort: SortOption) => void;
  sortSheet?: Pick<SortSheetProps, "showCancelledOption" | "showGoingPendingOptions">;
  empty: Parameters<typeof EmptyState>[0];
}

/** A full list of events with search: Hosting, Going and Saved. */
export function EventListScreen({
  title,
  events,
  userPhone,
  loading,
  past,
  countLabel,
  search,
  onSearch,
  sort,
  usualSort,
  onSort,
  sortSheet,
  empty,
}: EventListScreenProps) {
  const { width, insets, wide } = useLayout();
  const [choosing, setChoosing] = useState(false);
  const gutter = wide ? 40 : spacing.gutter;
  const room = Math.min(width, 1040) - gutter * 2;
  const columns = wide ? 2 : 1;
  const rowWidth = Math.floor((room - (columns - 1) * spacing.xxxl) / columns);
  const filtered = search.trim() !== "" || sort !== usualSort;

  return (
    <Screen>
      <Stack.Screen options={{ headerShown: false }} />
      <StackScreenTopBar title={title} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          width: "100%",
          maxWidth: 1040,
          alignSelf: "center",
          paddingHorizontal: gutter,
          paddingTop: spacing.sm,
          paddingBottom: insets.bottom + spacing.xxxxl,
          gap: spacing.xl,
        }}
      >
        {events.length > 0 || filtered ? (
          <SearchBar
            value={search}
            onChange={onSearch}
            placeholder="Search by name"
            onSort={() => setChoosing(true)}
            sorted={sort !== usualSort}
          />
        ) : null}
        {loading && events.length === 0 ? (
          <LoadingRows />
        ) : events.length === 0 ? (
          filtered ? (
            <EmptyState
              title="No match"
              text="Nothing here fits what you searched for."
              action={{
                label: "Show everything",
                onPress: () => {
                  onSearch("");
                  onSort(usualSort);
                },
              }}
            />
          ) : (
            <EmptyState {...empty} />
          )
        ) : (
          <>
            {countLabel ? <Text style={{ fontSize: typography.sizes.sm, color: colors.textMuted }}>{countLabel}</Text> : null}
            <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: spacing.xxxl, rowGap: spacing.xl }}>
              {events.map((event) => (
                <EventRow
                  key={event.id}
                  event={event}
                  userPhone={userPhone}
                  width={rowWidth}
                  past={past || new Date(event.dateTime).getTime() < Date.now()}
                  onPress={() => openEvent(event)}
                />
              ))}
            </View>
          </>
        )}
      </ScrollView>
      <SortSheet visible={choosing} onClose={() => setChoosing(false)} value={sort} onSelect={onSort} {...sortSheet} />
    </Screen>
  );
}
