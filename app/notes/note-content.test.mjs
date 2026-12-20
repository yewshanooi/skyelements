import { expect, test } from "bun:test";
import { createEditor } from "lexical";
import { nodes } from "@/components/editor/nodes";
import { parseNoteContent } from "./note-content";

function reload(content) {
  const editor = createEditor({ nodes, onError: error => { throw error; } });
  const state = parseNoteContent(content);
  editor.setEditorState(editor.parseEditorState(JSON.stringify(state)));
  return editor.getEditorState().toJSON().root.children;
}

test("saved note blocks retain their types and data after reopening", () => {
  const text = { type: "text", version: 1, text: "Total", format: 1, mode: "normal", detail: 0, style: "" };
  const block = (type, children, fields = {}) => ({
    type, version: 1, children, direction: null, format: "", indent: 0, ...fields,
  });
  const paragraph = block("paragraph", [text]);
  const blocks = [
    block("paragraph", [{
      type: "image", version: 1, src: "/photo.jpg", altText: "Sample", width: 320, height: 160, maxWidth: 640,
    }]),
    block("code", [{ ...text, type: "code-highlight", format: 0, highlightType: "keyword" }], { language: "js" }),
    block("table", [block("tablerow", [block("tablecell", [paragraph], { headerState: 0 })])]),
    block("layout-container", [block("layout-item", [paragraph])], { templateColumns: "1fr" }),
    { type: "youtube", version: 1, videoID: "abcdefghijk", format: "center" },
  ];
  const saved = JSON.stringify({ root: block("root", blocks) });
  expect(parseNoteContent(saved)).toEqual(JSON.parse(saved));
  expect(reload(saved)).toMatchObject(blocks);
});

test("Markdown notes retain headings, links and text formatting after saving", () => {
  const markdown = "# Title\n\n**Bold** and [link](https://example.com)";
  const blocks = reload(markdown);
  expect(blocks).toMatchObject([
    { type: "heading", tag: "h1", children: [{ text: "Title" }] },
    { type: "paragraph", children: [
      { text: "Bold", format: 1 }, { text: " and " }, { type: "link", url: "https://example.com" },
    ] },
  ]);
  expect(reload(JSON.stringify(parseNoteContent(markdown)))).toEqual(blocks);
});

test("empty notes start blank and plain text survives conversion", () => {
  expect(parseNoteContent("")).toBeUndefined();
  expect(reload("Plain text")[0].children[0].text).toBe("Plain text");
});
