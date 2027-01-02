import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AccessibilityInfo, StyleSheet, Text, View } from "react-native";
import Animated, { LinearTransition, ReduceMotion } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { IconButton } from "@/components/icon-button";
import { RemovedBar, type Removal } from "@/components/removed-bar";
import { FilterChoices, SavedFilters } from "@/components/saved-filters";
import { SavedRow } from "@/components/saved-row";
import { TabRow } from "@/components/tab-row";
import { TitleRow } from "@/components/title-row";
import type { MediaItem } from "@/lib/api";
import { feelChoice, feelNext } from "@/lib/haptics";
import { marksStore, setMark, useHistory, type HistoryEntry, type Mark } from "@/lib/history";
import { removeSaved, restoreSaved, useSaved } from "@/lib/saved";
import { filterSaved, NO_FILTER, type FilterName, type SavedFilter } from "@/lib/saved-filter";
import { colors, space, type } from "@/lib/theme";

const LISTS = ["saved", "history"] as const;

// Fewer fit on the screen, and need no sorting out.
const ENOUGH_TO_FILTER = 6;

const EMPTY = {
  saved: "Tap Save on a card to keep it here for later.",
  history: "Every pick you're shown is listed here, so you can go back to one.",
  filtered: "Nothing you've saved fits these filters any more.",
};

/** A removal, with the mark the title had, so that undo can bring both back. */
interface Undoable extends Removal {
  markBefore: Mark | null;
}

// The rows below a removed one move up.
const CLOSE_GAP = LinearTransition.duration(200).reduceMotion(ReduceMotion.System);

export default function SavedScreen() {
  const [list, setList] = useState<(typeof LISTS)[number]>("saved");
  const [removal, setRemoval] = useState<Undoable | null>(null);
  const [filter, setFilter] = useState<SavedFilter>(NO_FILTER);
  const [isOldestFirst, setIsOldestFirst] = useState(false);
  const [open, setOpen] = useState<FilterName | null>(null);
  const saved = useSaved();
  const history = useHistory();

  const isFiltered = Object.values(filter).some((choice) => choice !== null);
  // Stays while it is in use, or what it does couldn't be turned off.
  const showsFilters =
    list === "saved" && (saved.length >= ENOUGH_TO_FILTER || isFiltered || isOldestFirst);
  const fitting = filterSaved(saved, filter);
  const listed = isOldestFirst ? [...fitting].reverse() : fitting;
  const entries: HistoryEntry[] =
    list === "history" ? history : listed.map((item) => ({ item, mark: null, at: 0 }));
  const empty = list === "saved" && isFiltered ? "filtered" : list;

  // Elsewhere the title may be saved again, so the offer ends with the screen.
  const isFocused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      isFocused.current = true;
      return () => {
        isFocused.current = false;
        setRemoval(null);
      };
    }, [])
  );

  function choose(next: SavedFilter) {
    setFilter(next);
    setOpen(null);
    const count = filterSaved(saved, next).length;
    AccessibilityInfo.announceForAccessibility(count === 1 ? "1 title" : `${count} titles`);
  }

  function remove(item: MediaItem) {
    const markBefore = marksStore.get()[item.id]?.mark ?? null;
    const removed = removeSaved(item);
    // The screen may have been left while the row was sliding away.
    if (!isFocused.current) return;
    setRemoval({ removed, markBefore, isSeen: markBefore === "seen" });
    AccessibilityInfo.announceForAccessibility(
      `Removed ${item.title}. Undo is at the bottom of the screen.`
    );
  }

  // Taking a title off the list because it was watched isn't a dislike. The mark
  // says so, and keeps the title from being dealt again.
  function markSeen({ removed, markBefore }: Undoable) {
    feelChoice();
    setMark(removed.item, "seen");
    setRemoval({ removed, markBefore, isSeen: true });
    AccessibilityInfo.announceForAccessibility(`Marked ${removed.item.title} as seen`);
  }

  function undo({ removed, markBefore, isSeen }: Undoable) {
    feelNext();
    restoreSaved(removed);
    if (isSeen && markBefore !== "seen") setMark(removed.item, markBefore);
    setRemoval(null);
    AccessibilityInfo.announceForAccessibility(`${removed.item.title} is back in saved`);
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={styles.bar}>
        <TabRow values={LISTS} selected={list} onSelect={setList} />
      </View>
      {showsFilters && (
        <SavedFilters
          saved={saved}
          filter={filter}
          open={open}
          isOldestFirst={isOldestFirst}
          onOpen={setOpen}
          onOldestFirst={setIsOldestFirst}
        />
      )}
      <Animated.FlatList
        itemLayoutAnimation={CLOSE_GAP}
        // A new list starts at its own top, not where the other was scrolled to.
        key={[list, open, isOldestFirst, ...Object.values(filter)].join()}
        data={entries}
        keyExtractor={({ item }) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          showsFilters && open ? (
            <FilterChoices saved={saved} filter={filter} name={open} onChoose={choose} />
          ) : undefined
        }
        ListEmptyComponent={<Text style={styles.empty}>{EMPTY[empty]}</Text>}
        renderItem={({ item: { item, mark } }) =>
          list === "saved" ? (
            <SavedRow item={item} onRemove={() => remove(item)} />
          ) : (
            <TitleRow
              item={item}
              note={mark === "seen" ? "seen it" : mark === "hidden" ? "not for me" : undefined}
              action={
                mark && (
                  <IconButton
                    icon="undo"
                    label={`Let ${item.title} be picked again`}
                    onPress={() => setMark(item, null)}
                  />
                )
              }
            />
          )
        }
      />
      {removal && (
        <RemovedBar
          removal={removal}
          onSeen={() => markSeen(removal)}
          onUndo={() => undo(removal)}
          onDone={() => setRemoval(null)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  bar: { paddingHorizontal: space.md, paddingVertical: space.sm },
  list: { padding: space.md, paddingBottom: space.xxl, gap: space.md },
  empty: { ...type.body, color: colors.textSecondary, padding: space.sm },
});
