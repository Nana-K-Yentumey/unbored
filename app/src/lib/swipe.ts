import { Easing, ReduceMotion } from "react-native-reanimated";

// How a swipe feels, so that the cards and the rows of a list feel the same.

/** How long it takes to leave after a swipe, which has already covered part of the way. */
export const SWIPE_MS = 300;

/** Let go faster than this, in points per second, and it leaves. */
export const SWIPE_VELOCITY = 800;

/** Less than this is a tap that slipped, or a drag up or down. */
export const DRAG_START = 14;

export const timing = (duration: number) => {
  "worklet";
  return { duration, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System };
};

export const springBack = { duration: 350, dampingRatio: 0.8, reduceMotion: ReduceMotion.System };

export const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
