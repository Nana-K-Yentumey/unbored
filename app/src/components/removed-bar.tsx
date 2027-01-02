import { useEffect, useEffectEvent } from "react";
import { AccessibilityInfo, Platform, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { IconButton } from "@/components/icon-button";
import type { RemovedTitle } from "@/lib/saved";
import { colors, radius, space, type } from "@/lib/theme";

// Long enough to read the bar and decide. Android makes it longer for people who
// asked for more time in its accessibility settings.
const SHOWN_MS = 6000;

// With less room than this for the message, the buttons move below it.
const MESSAGE_WIDTH = 96;

/** Null when it stays: with a screen reader, finding the bar can take longer than that. */
async function shownFor(): Promise<number | null> {
  if (Platform.OS !== "android") return SHOWN_MS;
  if (await AccessibilityInfo.isScreenReaderEnabled()) return null;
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
      if (!isGone && ms !== null) timer = setTimeout(() => onEnd(), ms);
    });
    return () => {
      isGone = true;
      clearTimeout(timer);
    };
  }, [removal]);

  const { fontScale } = useWindowDimensions();
  const { title } = removal.removed.item;
  return (
    <View style={styles.bar}>
      <Text style={[styles.message, { flexBasis: MESSAGE_WIDTH * fontScale }]} numberOfLines={2}>
        {/* First, so that a long title can't push it out. */}
        {removal.isSeen && "Seen it. "}
        {`Removed ${title}`}
      </Text>
      <View style={styles.buttons}>
        {!removal.isSeen && (
          <IconButton icon="seen" text="Seen it" label={`Seen it, ${title}`} onPress={onSeen} />
        )}
        <IconButton icon="undo" text="Undo" label={`Undo removing ${title}`} onPress={onUndo} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: space.xs,
    marginHorizontal: space.sm,
    marginBottom: space.sm,
    paddingLeft: space.md,
    paddingRight: space.xs,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  message: { ...type.label, flexGrow: 1, flexShrink: 1, color: colors.text },
  buttons: { flexDirection: "row", gap: space.xs },
});
