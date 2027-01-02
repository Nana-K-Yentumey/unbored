import type { MediaItem, MediaLink } from "@/lib/api";
import { choicesFor, filterSaved, NO_FILTER } from "@/lib/saved-filter";
import { title } from "@/lib/test-support";

const on = (label: string): MediaLink => ({ label, url: "https://watch.test", kind: "stream" });
const ids = (items: MediaItem[]) => items.map((item) => item.id);

const SAVED = [
  title("alien", { genres: ["Horror", "Science Fiction"], links: [on("Netflix")] }),
  title("dune", { genres: ["Science Fiction"], links: [on("HBO Max via Prime Video")] }),
  title("dark", { type: "series", genres: ["Mystery", "Horror"], links: [on("Netflix")] }),
  title("emma", { type: "book", genres: ["Romance"] }),
  title("berserk", { type: "manga", genres: ["Horror"], links: [on("Manga Plus")] }),
];

test("without a choice, everything is listed in its order", () => {
  expect(filterSaved(SAVED, NO_FILTER)).toEqual(SAVED);
});

test("a title has to fit every choice, with any of its genres and services", () => {
  const horror = { ...NO_FILTER, genre: "Horror" };
  expect(ids(filterSaved(SAVED, horror))).toEqual(["alien", "dark", "berserk"]);
  expect(ids(filterSaved(SAVED, { ...horror, service: "Netflix" }))).toEqual(["alien", "dark"]);
  expect(ids(filterSaved(SAVED, { ...horror, type: "Movies" }))).toEqual(["alien"]);
});

test("a resold service counts as the app that plays it, and places to read don't count", () => {
  expect(choicesFor(SAVED, NO_FILTER, "service")).toEqual(["Netflix", "Prime Video"]);
});

test("only offers what goes with the other choices", () => {
  const movies = { ...NO_FILTER, type: "Movies" };
  expect(choicesFor(SAVED, movies, "genre")).toEqual(["Horror", "Science Fiction"]);
  expect(choicesFor(SAVED, movies, "type")).toEqual(["Books", "Manga", "Movies", "Series"]);
});

test("keeps offering what is chosen, so that it can be turned off", () => {
  const gone = { ...NO_FILTER, genre: "Western" };
  expect(filterSaved(SAVED, gone)).toEqual([]);
  expect(choicesFor(SAVED, gone, "genre")).toContain("Western");
});
