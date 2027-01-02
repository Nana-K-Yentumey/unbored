import { useRef } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { Icon } from "@/components/icon";
import { IconButton } from "@/components/icon-button";
import { TitleRow } from "@/components/title-row";
import type { MediaItem } from "@/lib/api";
import { useColumnWidth } from "@/lib/column";
import { ignoreClickAfterDrag } from "@/lib/drag-click";
import { feelNext } from "@/lib/haptics";
import { DRAG_START, pause, springBack, SWIPE_MS, SWIPE_VELOCITY, timing } from "@/lib/swipe";
import { colors, MAX_FONT_SCALE, radius, space, type } from "@/lib/theme";

const IS_WEB = Platform.OS === "web";

// Further than a card has to go, because a list is also scrolled with the thumb.
const REMOVE_DISTANCE = 0.35;

/** A saved title. A swipe to the left takes it off the list, and so does its button. */
export function SavedRow({
  item,
  onRemove,
}: {
  item: MediaItem;
  /** Called once the row has slid away. */
  onRemove: () => void;
}) {
  const width = useColumnWidth();
  const isStill = useReducedMotion();
  const x = useSharedValue(0);
  const isLeaving = useRef(false);

  async function removeWhenGone() {
    if (isLeaving.current) return;
    isLeaving.current = true;
    feelNext();
    if (!isStill) await pause(SWIPE_MS);
    onRemove();
  }

  function leave() {
    x.set(withTiming(-width, timing(SWIPE_MS)));
    void removeWhenGone();
  }

  const pan = usePanGesture({
    testID: `row ${item.id}`,
    // To the left only.
    activeOffsetX: -DRAG_START,
    failOffsetY: [-DRAG_START, DRAG_START],
    onActivate: () => {
      "worklet";
      if (IS_WEB) scheduleOnRN(ignoreClickAfterDrag);
    },
    onUpdate: (event) => {
      "worklet";
      x.set(Math.min(0, event.translationX));
    },
    onDeactivate: (event) => {
      "worklet";
      const isFlick = event.velocityX < -SWIPE_VELOCITY && event.translationX < 0;
      const isFar = -event.translationX > width * REMOVE_DISTANCE;
      if (event.canceled || !(isFlick || isFar)) {
        x.set(withSpring(0, springBack));
        return;
      }
      x.set(withTiming(-width, timing(SWIPE_MS)));
      scheduleOnRN(removeWhenGone);
    },
  });

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  // Turns bright when letting go will do it. Hidden at rest, or a red line could
  // show along the edge of the row.
  const hintStyle = useAnimatedStyle(() => ({
    opacity: x.get() < 0 ? 1 : 0,
    backgroundColor: -x.get() > width * REMOVE_DISTANCE ? colors.removeReady : colors.remove,
  }));

  return (
    <GestureDetector gesture={pan} touchAction="pan-y">
      <View collapsable={false}>
        {/* Only an explanation of the swipe; the button says the same to a screen reader. */}
        <Animated.View
          style={[styles.hint, hintStyle]}
          aria-hidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text style={styles.hintText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            Remove
          </Text>
          <Icon name="remove" />
        </Animated.View>
        <Animated.View style={[styles.row, rowStyle]}>
          <TitleRow
            item={item}
            action={
              <IconButton icon="saved" label={`Remove ${item.title} from saved`} onPress={leave} />
            }
          />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  hint: {
    ...StyleSheet.absoluteFill,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: space.sm,
    paddingRight: space.md,
    borderRadius: radius.sm,
  },
  hintText: { ...type.label, color: colors.text },
  // Covers the hint until the row is moved.
  row: { backgroundColor: colors.background },
});
