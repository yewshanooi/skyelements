import type { EditorState } from "lexical";

type Draft = { title?: string; body?: EditorState };

// Each keyed editor owns one queue. Lexical snapshots are immutable, so we
// can defer traversing the document until the user pauses typing.
export function createAutosave(
  save: (changes: { title?: string; content?: string }) => Promise<void>,
  onError: (failed: boolean) => void,
) {
  let draft: Draft = {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  let saving = false;
  let flushRequested = false;

  async function flush() {
    clearTimeout(timer);
    if (saving) {
      flushRequested = true;
      return;
    }
    if (draft.title === undefined && !draft.body) return;
    const changes = draft;
    draft = {};
    saving = true;
    try {
      const patch: { title?: string; content?: string } = {};
      if (changes.title !== undefined) patch.title = changes.title;
      if (changes.body) patch.content = JSON.stringify(changes.body.toJSON());
      await save(patch);
      onError(false);
    } catch (error) {
      console.error("Could not save note", error);
      draft = { ...changes, ...draft };
      onError(true);
    } finally {
      saving = false;
      if (flushRequested) {
        flushRequested = false;
        void flush();
      }
    }
  }

  function schedule(change: Draft) {
    Object.assign(draft, change);
    clearTimeout(timer);
    timer = setTimeout(flush, 500);
  }

  return { schedule, flush };
}
