import { useEffect, useEffectEvent } from "react";
import { AccessibilityInfo, Platform, StyleSheet, Text, View } from "react-native";

import { IconButton } from "@/components/icon-button";
import type { RemovedTitle } from "@/lib/saved";
import { colors, radius, space, type } from "@/lib/theme";

// Long enough to read the bar and decide. Android makes it longer for people who
// asked for more time in its accessibility settings.
const SHOWN_MS = 6000;

async function shownFor(): Promise<number> {
  if (Platform.OS !== "android") return SHOWN_MS;
  return AccessibilityInfo.getRecommendedTimeoutMillis(SHOWN_MS);
}

export interface Removal {
  removed: RemovedTitle;
  /** Whether it is marked as seen, so there is no point in offering that. */
  isSeen: boolean;
}

/** What was just removed from saved, with a way back. Goes away by itself. */
export function RemovedBar({
  removal,
  onSeen,
  onUndo,
  onDone,
}: {
  /** A new object starts the time again. */
  removal: Removal;
  onSeen: () => void;
  onUndo: () => void;
  onDone: () => void;
}) {
  const onEnd = useEffectEvent(onDone);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isGone = false;
    void shownFor().then((ms) => {
      if (!isGone) timer = setTimeout(() => onEnd(), ms);
    });
    return () => {
      isGone = true;
      clearTimeout(timer);
    };
  }, [removal]);

  const { title } = removal.removed.item;
  return (
    <View style={styles.bar}>
      <Text style={styles.message} numberOfLines={2}>
        {/* First, so that a long title can't push it out. */}
        {removal.isSeen && "Seen it. "}
        {`Removed ${title}`}
      </Text>
      {!removal.isSeen && (
        <IconButton icon="seen" text="Seen it" label={`Seen it, ${title}`} onPress={onSeen} />
      )}
      <IconButton icon="undo" text="Undo" label={`Undo removing ${title}`} onPress={onUndo} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    marginHorizontal: space.sm,
    marginBottom: space.sm,
    paddingLeft: space.md,
    paddingRight: space.xs,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  message: { ...type.label, flex: 1, color: colors.text },
});
