import { ScrollView, StyleSheet, Text, View } from "react-native";

import { Chip } from "@/components/chip";
import type { MediaItem } from "@/lib/api";
import { JUSTWATCH_CREDIT } from "@/lib/credits";
import { capitalized } from "@/lib/labels";
import { choicesFor, FILTERS, NO_FILTER, type FilterName, type SavedFilter } from "@/lib/saved-filter";
import { colors, space, type } from "@/lib/theme";

/** The buttons above the saved titles. Each filter opens its choices below the row. */
export function SavedFilters({
  saved,
  filter,
  open,
  isOldestFirst,
  onOpen,
  onOldestFirst,
}: {
  saved: MediaItem[];
  filter: SavedFilter;
  open: FilterName | null;
  isOldestFirst: boolean;
  onOpen: (name: FilterName | null) => void;
  onOldestFirst: (isOn: boolean) => void;
}) {
  // With one choice or none, there is nothing to narrow down. Going by all saved
  // titles, so that the buttons don't move when another filter is chosen.
  const useful = FILTERS.filter(
    // An open one stays, or its choices couldn't be closed.
    (name) =>
      open === name ||
      filter[name] !== null ||
      choicesFor(saved, NO_FILTER, name).length > 1
  );
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.place}
      contentContainerStyle={styles.row}
    >
      {useful.map((name) => (
        <Chip
          key={name}
          label={filter[name] ?? capitalized(name)}
          selected={filter[name] !== null}
          menu={{ name: capitalized(name), isOpen: open === name }}
          onPress={() => onOpen(open === name ? null : name)}
        />
      ))}
      <Chip
        label="Oldest first"
        selected={isOldestFirst}
        onPress={() => onOldestFirst(!isOldestFirst)}
      />
    </ScrollView>
  );
}

/** The choices of the filter that is open. Choosing the chosen one again turns it off. */
export function FilterChoices({
  saved,
  filter,
  name,
  onChoose,
}: {
  saved: MediaItem[];
  filter: SavedFilter;
  name: FilterName;
  onChoose: (filter: SavedFilter) => void;
}) {
  return (
    <View style={styles.choices}>
      <View style={styles.chips}>
        {choicesFor(saved, filter, name).map((choice) => (
          <Chip
            key={choice}
            label={choice}
            selected={filter[name] === choice}
            onPress={() => onChoose({ ...filter, [name]: filter[name] === choice ? null : choice })}
          />
        ))}
      </View>
      {name === "service" && (
        <Text style={styles.note}>
          {`From when each title was picked, so it may have moved since. ${JUSTWATCH_CREDIT}`}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Otherwise it takes half of the screen's height, as a list does.
  place: { flexGrow: 0, flexShrink: 0 },
  row: { gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.sm },
  choices: { gap: space.sm, paddingBottom: space.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  note: { ...type.caption, color: colors.textMuted },
});
