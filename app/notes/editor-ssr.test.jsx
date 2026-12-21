import { expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import { Editor } from "@/components/editor/editor";
import { parseNoteContent } from "./note-content";

const emptyNote = JSON.stringify({
  root: { type: "root", version: 1, children: [], direction: null, format: "", indent: 0 },
});

test.each(["", emptyNote, "Saved **note**"])(
  "Notes editor renders without browser APIs for content %j",
  (content) => {
    const html = renderToString(
      <Editor
        editorSerializedState={parseNoteContent(content)}
        onSerializedChange={() => {}}
      />,
    );
    expect(html).toContain('aria-label="Note content"');
    expect(html).toMatch(/<input[^>]*aria-label="Font size"[^>]*value="14"/);
  },
);
