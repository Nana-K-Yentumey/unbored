import type { MediaItem } from "@/lib/api";
import { TYPE_PLURALS } from "@/lib/labels";
import { isReadable } from "@/lib/links";

export const FILTERS = ["type", "genre", "service"] as const;
export type FilterName = (typeof FILTERS)[number];

/** At most one choice for each, and a title has to fit them all. */
export type SavedFilter = Record<FilterName, string | null>;

export const NO_FILTER: SavedFilter = { type: null, genre: null, service: null };

/**
 * The services to watch it on. "HBO Max via Prime Video" counts as Prime Video,
 * the app that plays it. Where something can be read isn't a service to watch.
 */
function servicesOf(item: MediaItem): string[] {
  if (isReadable(item)) return [];
  return item.links
    .filter(({ kind }) => kind === "stream")
    .map(({ label }) => label.split(" via ").at(-1)!);
}

const VALUES: Record<FilterName, (item: MediaItem) => string[]> = {
  type: (item) => [TYPE_PLURALS[item.type]],
  genre: (item) => item.genres,
  service: servicesOf,
};

const fits = (item: MediaItem, filter: SavedFilter) =>
  FILTERS.every((name) => {
    const choice = filter[name];
    return choice === null || VALUES[name](item).includes(choice);
  });

export function filterSaved(saved: MediaItem[], filter: SavedFilter): MediaItem[] {
  return saved.filter((item) => fits(item, filter));
}

/** What can be chosen without ending up with an empty list, and what is chosen now. */
export function choicesFor(saved: MediaItem[], filter: SavedFilter, name: FilterName): string[] {
  const possible = filterSaved(saved, { ...filter, [name]: null }).flatMap(VALUES[name]);
  const chosen = filter[name];
  return [...new Set(chosen === null ? possible : [...possible, chosen])].sort((a, b) =>
    a.localeCompare(b)
  );
}
