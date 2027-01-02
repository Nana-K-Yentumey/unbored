import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import SavedScreen from "@/app/(tabs)/saved";
import type { MediaItem } from "@/lib/api";
import { marksStore, setMark } from "@/lib/history";
import { savedStore } from "@/lib/saved";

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

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe("removing a saved title", () => {
  it("can be undone, and puts the title back in its place", async () => {
    await openWith(title("c"), title("b"), title("a"));
    await press("Remove Film b from saved");
    expect(savedIds()).toEqual(["c", "a"]);

    await press("Undo removing Film b");
    expect(savedIds()).toEqual(["c", "b", "a"]);
    expect(screen.queryByText("Removed Film b")).toBeNull();
  });

  it("can say that the title was seen, and undo takes that back too", async () => {
    await openWith(title("a"));
    await act(async () => setMark(title("a"), "hidden"));
    await press("Remove Film a from saved");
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
    await press("Remove Film a from saved");
    expect(screen.queryByRole("button", { name: "Seen it, Film a" })).toBeNull();
    await press("Undo removing Film a");
    expect(markOf("a")).toBe("seen");
  });

  it("offers the way back for six seconds, and only for the last title", async () => {
    await openWith(title("b"), title("a"));
    await press("Remove Film b from saved");
    await act(async () => jest.advanceTimersByTimeAsync(4000));
    await press("Remove Film a from saved");
    expect(screen.queryByText("Removed Film b")).toBeNull();

    await act(async () => jest.advanceTimersByTimeAsync(4000));
    expect(screen.getByText("Removed Film a")).toBeTruthy();
    await act(async () => jest.advanceTimersByTimeAsync(3000));
    expect(screen.queryByText("Removed Film a")).toBeNull();
    expect(savedIds()).toEqual([]);
  });

  it("stops offering the way back when the screen is left", async () => {
    await openWith(title("a"));
    await press("Remove Film a from saved");
    await act(async () => mockLeaveScreen?.());
    expect(screen.queryByText("Removed Film a")).toBeNull();
  });
});
