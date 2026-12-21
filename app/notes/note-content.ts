import { createEditor, type SerializedEditorState } from "lexical";
import { $convertFromMarkdownString } from "@lexical/markdown";
import { EDITOR_TRANSFORMERS } from "@/components/editor/transformers";
import { nodes } from "@/components/editor/nodes";

export function parseNoteContent(content?: string): SerializedEditorState | undefined {
  if (!content) return undefined;

  try {
    const parsed = JSON.parse(content) as { root?: unknown };
    if (parsed?.root) return parsed as SerializedEditorState;
  } catch {
    // AI-created notes may contain markdown/plain text instead of editor JSON.
  }

  const editor = createEditor({ namespace: "NoteMarkdownParser", nodes });
  editor.update(() => {
    $convertFromMarkdownString(content, EDITOR_TRANSFORMERS);
  }, { discrete: true });

  return editor.getEditorState().toJSON();
}
