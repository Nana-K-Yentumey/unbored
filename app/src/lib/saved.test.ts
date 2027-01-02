import { act, renderHook } from "@testing-library/react-native";

import { deferred, disk, resetPhone, startApp, storage, title } from "@/lib/test-support";

const KEY = "saved:v1";
const storedTitles = () => JSON.parse(disk.get(KEY) ?? "[]");

beforeEach(resetPhone);

async function renderSaved() {
  const app = startApp();
  const { result } = await renderHook(() => app.saved.useSaved());
  await act(() => app.saved.loadSaved());
  return { ...app, result };
}

test("lists titles stored by earlier versions as they are", async () => {
  const existing = [title("b"), title("gbooks:1", { type: "book" })];
  disk.set(KEY, JSON.stringify(existing));

  const { result } = await renderSaved();

  expect(result.current).toEqual(existing);
  expect(storage.setItem).not.toHaveBeenCalled();
});

test("saves the newest first, and a second toggle removes it", async () => {
  const { saved, result } = await renderSaved();

  await act(async () => saved.toggleSaved(title("a")));
  await act(async () => saved.toggleSaved(title("b")));
  expect(result.current.map((item) => item.id)).toEqual(["b", "a"]);

  await act(async () => saved.toggleSaved(title("b")));
  expect(result.current.map((item) => item.id)).toEqual(["a"]);
  expect(storedTitles()).toEqual([title("a")]);
});

test("saving before the list is read keeps the stored titles, without a duplicate", async () => {
  const read = deferred<string | null>();
  storage.getItem.mockReturnValueOnce(read.promise);
  const { saved } = startApp();

  const loading = saved.loadSaved();
  saved.toggleSaved(title("new"));
  saved.toggleSaved(title("old"));
  expect(storage.setItem).not.toHaveBeenCalled();
  read.resolve(JSON.stringify([title("older"), title("old")]));
  await loading;

  expect(storedTitles().map((item: { id: string }) => item.id)).toEqual(["old", "new", "older"]);
});

test("a removed title goes back to its place, also when more were saved meanwhile", async () => {
  disk.set(KEY, JSON.stringify([title("c"), title("b"), title("a")]));
  const { saved, result } = await renderSaved();

  let removed!: ReturnType<typeof saved.removeSaved>;
  await act(async () => void (removed = saved.removeSaved(title("b"))));
  expect(storedTitles()).toEqual([title("c"), title("a")]);
  await act(async () => saved.toggleSaved(title("d")));
  await act(async () => saved.restoreSaved(removed));

  expect(result.current.map((item) => item.id)).toEqual(["d", "c", "b", "a"]);
  expect(storedTitles()).toEqual(result.current);
});

test("restoring a title that was saved again meanwhile doesn't list it twice", async () => {
  disk.set(KEY, JSON.stringify([title("b"), title("a")]));
  const { saved, result } = await renderSaved();

  await act(async () => {
    const removed = saved.removeSaved(title("a"));
    saved.toggleSaved(title("a"));
    saved.restoreSaved(removed);
  });

  expect(result.current.map((item) => item.id)).toEqual(["a", "b"]);
});

test("writes only a bookmark of a Google Books title, and shows all of it until a restart", async () => {
  const book = title("gbooks:1", { type: "book" });
  const { saved, result } = await renderSaved();

  await act(async () => saved.toggleSaved(book));

  expect(result.current).toEqual([book]);
  const bookmark = { ...book, synopsis: "", posterUrl: null, rating: null, length: null };
  expect(storedTitles()).toEqual([bookmark]);
  expect((await renderSaved()).result.current).toEqual([bookmark]);
});
