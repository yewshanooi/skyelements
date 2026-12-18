'use client';

import { useState, useEffect, useRef, useCallback } from "react";
import { LoadingBar } from "@/components/ui/loading-bar";
import { createEditor, type SerializedEditorState } from "lexical";
import { $convertFromMarkdownString, TRANSFORMERS } from "@lexical/markdown";
import {
  getNote,
  updateNote,
  type Note,
} from "./note-actions";
import { Editor } from "@/components/editor/editor";
import { nodes } from "@/components/editor/nodes";

interface NoteClientProps {
  noteId: string;
  initialNote?: Note | null;
  onNoteActivity?: (noteId: string, title: string) => void;
}

function parseNoteContent(content?: string): SerializedEditorState | undefined {
  if (!content) return undefined;

  try {
    const parsed = JSON.parse(content) as { root?: unknown };
    if (parsed?.root) return parsed as SerializedEditorState;
  } catch {
    // AI-created notes may contain markdown/plain text instead of editor JSON.
  }

  const editor = createEditor({ namespace: "NoteMarkdownParser", nodes });
  editor.update(() => {
    $convertFromMarkdownString(content, TRANSFORMERS);
  }, { discrete: true });

  return editor.getEditorState().toJSON();
}

export function NoteClient({ noteId, initialNote, onNoteActivity }: NoteClientProps) {
  // The parent keys this editor by note ID, so each note owns its request and draft.
  const [seed] = useState(() => initialNote?.id === noteId ? initialNote : null);
  const [title, setTitle] = useState(seed?.title ?? "");
  const [editorState, setEditorState] = useState(() => parseNoteContent(seed?.content));
  const [loading, setLoading] = useState(!seed);
  const [failed, setFailed] = useState(false);
  const requestRef = useRef<Promise<Note> | null>(null);
  const titleSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (seed) return;
    let active = true;
    requestRef.current ??= getNote(noteId);
    requestRef.current.then((note) => {
      if (!active) return;
      setTitle(note.title);
      setEditorState(parseNoteContent(note.content));
      setLoading(false);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [noteId, seed]);

  const debouncedSave = useCallback(
    (field: "title" | "content", value: string, nId: string) => {
      const timerRef = field === "title" ? titleSaveTimerRef : contentSaveTimerRef;
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(async () => {
        if (field === "title") {
          await updateNote(nId, { title: value });
          onNoteActivity?.(nId, value);
        } else {
          await updateNote(nId, { content: value });
        }
      }, 500);
    },
    [onNoteActivity]
  );

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTitle = e.target.value;
    setTitle(newTitle);
    debouncedSave("title", newTitle, noteId);
  };

  const handleSerializedChange = useCallback((serialized: SerializedEditorState) => {
    const json = JSON.stringify(serialized);
    debouncedSave("content", json, noteId);
  }, [noteId, debouncedSave]);

  if (failed) return <p role="alert" className="p-5">Could not load this note. Reopen it to try again.</p>;
  if (loading) return <div className="relative h-full"><LoadingBar /></div>;

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto scrollbar-thin pt-4 sm:pt-8 md:pt-12 pb-0 flex flex-col scrollbar-gutter-stable">
        <div className="px-5 sm:px-6 md:px-8 pb-12 flex-1">
          <div className="w-full max-w-3xl mx-auto space-y-4 sm:px-4">
            <input
              type="text"
              maxLength={50}
              placeholder="New note"
              value={title}
              onChange={handleTitleChange}
              className="ml-2 sm:ml-4 w-full bg-transparent text-2xl sm:text-3xl font-semibold outline-none placeholder:text-muted-foreground/50"
            />
            <Editor
              editorSerializedState={editorState}
              onSerializedChange={handleSerializedChange}
              className="bg-transparent"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
