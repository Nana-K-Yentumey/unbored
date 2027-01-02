import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import SavedScreen from "@/app/(tabs)/saved";
import type { MediaItem } from "@/lib/api";
import { marksStore, setMark } from "@/lib/history";
import { savedStore } from "@/lib/saved";
import { SWIPE_MS } from "@/lib/swipe";

jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock")
);
// Leaving the screen is a call to what the screen gave useFocusEffect.
let mockLeaveScreen: (() => void) | undefined;
jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  useFocusEffect: (effect: () => (() => void) | undefined) => {
    const { useEffect } = jest.requireActual<typeof import("react")>("react");
    useEffect(() => {
      mockLeaveScreen = effect();
      return mockLeaveScreen;
    }, [effect]);
  },
}));
jest.mock("@/lib/haptics", () => ({ feelNext: jest.fn(), feelChoice: jest.fn() }));

function title(id: string, fields: Partial<MediaItem> = {}): MediaItem {
  return {
    id,
    type: "movie",
    title: `Film ${id}`,
    year: 2001,
    synopsis: "",
    posterUrl: null,
    genres: ["Drama"],
    rating: 8,
    popularity: 1,
    length: null,
    links: [],
    origin: null,
    trailer: null,
    ...fields,
  };
}

const savedIds = () => savedStore.get().map((item) => item.id);
const markOf = (id: string) => marksStore.get()[id]?.mark ?? null;
const button = (name: string) => screen.getByRole("button", { name });

/** Opens the screen with these titles saved, newest first. */
async function openWith(...titles: MediaItem[]) {
  await savedStore.load();
  await marksStore.load();
  savedStore.update(() => titles);
  marksStore.update(() => ({}));
  await render(<SavedScreen />, { wrapper: GestureHandlerRootView });
}

async function press(name: string) {
  await fireEvent.press(button(name));
}

const pass = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));

/** Taps the button at the end of a row, and waits until the row is gone. */
async function remove(id: string) {
  await press(`Remove Film ${id} from saved`);
  await pass(SWIPE_MS);
}

/** Drags a row sideways and lets go. */
async function swipe(id: string, translationX: number, { velocityX = 0, canceled = false } = {}) {
  const finger = createGestureController(`row ${id}`);
  await act(async () => {
    finger.begin();
    finger.activate();
    finger.update({ translationX });
    if (canceled) finger.cancel({ translationX, velocityX });
    else finger.end({ translationX, velocityX });
  });
  await pass(SWIPE_MS);
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

/** The titles on screen, from the top. */
const listedTitles = () =>
  screen.getAllByRole("button", { name: /^Remove Film/ }).map((row) => row.props.accessibilityLabel);
const rowsOf = (...ids: string[]) => ids.map((id) => `Remove Film ${id} from saved`);

describe("sorting out the saved titles", () => {
  const six = () => [
    title("f", { genres: ["Horror"] }),
    title("e", { type: "book", genres: ["Romance"] }),
    title("d", { genres: ["Comedy"] }),
    title("c", { type: "series", genres: ["Horror"] }),
    title("b", { genres: ["Comedy"] }),
    title("a", { genres: ["Horror"] }),
  ];
  const choose = (name: string) => fireEvent.press(screen.getByRole("checkbox", { name }));

  it("isn't offered for a short list", async () => {
    await openWith(...six().slice(1));
    expect(screen.queryByRole("button", { name: "Genre" })).toBeNull();
  });

  it("by type and genre together, and a second tap turns one off", async () => {
    await openWith(...six());
    await press("Genre");
    await choose("Horror");
    expect(listedTitles()).toEqual(rowsOf("f", "c", "a"));
    expect(screen.queryByRole("checkbox", { name: "Horror" })).toBeNull();

    await press("Type");
    await choose("Movies");
    expect(listedTitles()).toEqual(rowsOf("f", "a"));

    await press("Genre, Horror");
    await choose("Horror");
    expect(listedTitles()).toEqual(rowsOf("f", "d", "b", "a"));
  });

  it("oldest first", async () => {
    await openWith(...six());
    await choose("Oldest first");
    expect(listedTitles()).toEqual(rowsOf("a", "b", "c", "d", "e", "f"));
  });

  it("leaves out a filter that has nothing to choose from", async () => {
    await openWith(...six());
    expect(screen.queryByRole("button", { name: "Service" })).toBeNull();
  });

  it("says so when the last title that fits is removed, and undo brings it back", async () => {
    await openWith(...six());
    await press("Genre");
    await choose("Romance");
    await remove("e");
    expect(screen.getByText(/fits these filters any more/)).toBeTruthy();

    await press("Undo removing Film e");
    expect(listedTitles()).toEqual(rowsOf("e"));
    await press("Genre, Romance");
    await choose("Romance");
    expect(listedTitles()).toEqual(rowsOf("f", "e", "d", "c", "b", "a"));
  });
});

describe("swiping a saved title", () => {
  it("to the left removes it, and can be undone", async () => {
    await openWith(title("b"), title("a"));
    await swipe("b", -400);
    expect(savedIds()).toEqual(["a"]);
    await press("Undo removing Film b");
    expect(savedIds()).toEqual(["b", "a"]);
  });

  it("removes it from 35% of the width on", async () => {
    await openWith(title("a"));
    await swipe("a", -275);
    expect(savedIds()).toEqual([]);
  });

  it("removes it after a short flick", async () => {
    await openWith(title("a"));
    await swipe("a", -40, { velocityX: -1200 });
    expect(savedIds()).toEqual([]);
  });

  it.each([
    ["a drag of less than 35% of the width", -250, {}],
    ["a drag to the right", 400, { velocityX: 1200 }],
    ["a drag that is flicked back", -40, { velocityX: 1200 }],
    ["a drag that the phone takes over", -400, { canceled: true }],
  ])("%s changes nothing", async (_name, translationX, options) => {
    await openWith(title("a"));
    await swipe("a", translationX, options);
    expect(savedIds()).toEqual(["a"]);
  });
});

describe("removing a saved title", () => {
  it("can be undone, and puts the title back in its place", async () => {
    await openWith(title("c"), title("b"), title("a"));
    await remove("b");
    expect(savedIds()).toEqual(["c", "a"]);

    await press("Undo removing Film b");
    expect(savedIds()).toEqual(["c", "b", "a"]);
    expect(screen.queryByText("Removed Film b")).toBeNull();
  });

  it("can say that the title was seen, and undo takes that back too", async () => {
    await openWith(title("a"));
    await act(async () => setMark(title("a"), "hidden"));
    await remove("a");
    await press("Seen it, Film a");
    expect(markOf("a")).toBe("seen");
    expect(screen.getByText("Seen it. Removed Film a")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Seen it, Film a" })).toBeNull();

    await press("Undo removing Film a");
    expect(savedIds()).toEqual(["a"]);
    expect(markOf("a")).toBe("hidden");
  });

  it("keeps a mark that was there before when it is undone", async () => {
    await openWith(title("a"));
    await act(async () => setMark(title("a"), "seen"));
    await remove("a");
    expect(screen.queryByRole("button", { name: "Seen it, Film a" })).toBeNull();
    await press("Undo removing Film a");
    expect(markOf("a")).toBe("seen");
  });

  it("offers the way back for six seconds, and only for the last title", async () => {
    await openWith(title("b"), title("a"));
    await remove("b");
    await pass(4000);
    await remove("a");
    expect(screen.queryByText("Removed Film b")).toBeNull();

    await pass(4000);
    expect(screen.getByText("Removed Film a")).toBeTruthy();
    await pass(3000);
    expect(screen.queryByText("Removed Film a")).toBeNull();
    expect(savedIds()).toEqual([]);
  });

  it("tells a screen reader where the way back is", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await openWith(title("a"));
    await remove("a");
    expect(announce).toHaveBeenLastCalledWith(expect.stringMatching(/^Removed Film a\. Undo is/));
  });

  it("doesn't offer it either when the screen is left while the row slides away", async () => {
    await openWith(title("a"));
    await press("Remove Film a from saved");
    await act(async () => mockLeaveScreen?.());
    await pass(SWIPE_MS);
    expect(savedIds()).toEqual([]);
    expect(screen.queryByText("Removed Film a")).toBeNull();
  });

  it("stops offering the way back when the screen is left", async () => {
    await openWith(title("a"));
    await remove("a");
    await act(async () => mockLeaveScreen?.());
    expect(screen.queryByText("Removed Film a")).toBeNull();
  });
});
