import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { AccessibilityInfo, StyleSheet, Text, View } from "react-native";
import Animated, { LinearTransition, ReduceMotion } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { IconButton } from "@/components/icon-button";
import { RemovedBar, type Removal } from "@/components/removed-bar";
import { SavedRow } from "@/components/saved-row";
import { TabRow } from "@/components/tab-row";
import { TitleRow } from "@/components/title-row";
import type { MediaItem } from "@/lib/api";
import { feelChoice, feelNext } from "@/lib/haptics";
import { marksStore, setMark, useHistory, type HistoryEntry, type Mark } from "@/lib/history";
import { removeSaved, restoreSaved, useSaved } from "@/lib/saved";
import { colors, space, type } from "@/lib/theme";

const LISTS = ["saved", "history"] as const;

const EMPTY = {
  saved: "Tap Save on a card to keep it here for later.",
  history: "Every pick you're shown is listed here, so you can go back to one.",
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
  const saved = useSaved();
  const history = useHistory();
  const entries: HistoryEntry[] =
    list === "history" ? history : saved.map((item) => ({ item, mark: null, at: 0 }));

  // Elsewhere the title may be saved again, so the offer ends with the screen.
  useFocusEffect(useCallback(() => () => setRemoval(null), []));

  function remove(item: MediaItem) {
    const markBefore = marksStore.get()[item.id]?.mark ?? null;
    setRemoval({ removed: removeSaved(item), markBefore, isSeen: markBefore === "seen" });
    AccessibilityInfo.announceForAccessibility(`Removed ${item.title}`);
  }

  // Taking a title off the list because it was watched isn't a dislike. The mark
  // says so, and keeps the title from being dealt again.
  function markSeen({ removed, markBefore }: Undoable) {
    feelChoice();
    setMark(removed.item, "seen");
    setRemoval({ removed, markBefore, isSeen: true });
  }

  function undo({ removed, markBefore, isSeen }: Undoable) {
    feelNext();
    restoreSaved(removed);
    if (isSeen && markBefore !== "seen") setMark(removed.item, markBefore);
    setRemoval(null);
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={styles.bar}>
        <TabRow values={LISTS} selected={list} onSelect={setList} />
      </View>
      <Animated.FlatList
        itemLayoutAnimation={CLOSE_GAP}
        // A new list starts at its own top, not where the other was scrolled to.
        key={list}
        data={entries}
        keyExtractor={({ item }) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>{EMPTY[list]}</Text>}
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
