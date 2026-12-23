'use client';

import { createEditor, type SerializedEditorState } from 'lexical';
import { $convertFromMarkdownString } from '@lexical/markdown';
import { EDITOR_TRANSFORMERS } from '@/components/editor/transformers';
import { nodes } from '@/components/editor/nodes';
import { useState, useEffect, useRef, useCallback } from 'react';
import { LoadingBar } from '@/components/ui/loading-bar';
import {
  getNote,
  updateNote,
  type Note,
  listNotes,
  deleteNote,
  createNote,
  togglePinNote,
  type NoteSummary,
} from './actions';
import { Editor } from '@/components/editor/editor';
import { setItemPinned, sortByPinned } from '@/lib/utils';
import { NotebookPen } from 'lucide-react';
import { AppSidebar } from '@/components/app-sidebar';
import { Button } from '@/components/ui/button';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList } from '@/components/ui/breadcrumb';
import { Separator } from '@/components/ui/separator';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';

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
    $convertFromMarkdownString(content, EDITOR_TRANSFORMERS);
  }, { discrete: true });

  return editor.getEditorState().toJSON();
}

interface NoteClientProps {
  noteId: string;
  initialNote?: Note | null;
  onNoteActivity?: (noteId: string, title: string) => void;
}

function NoteClient({ noteId, initialNote, onNoteActivity }: NoteClientProps) {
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
      <div className="flex-1 overflow-y-auto scrollbar-thin pt-4 sm:pt-8 md:pt-12 pb-0 flex flex-col md:scrollbar-gutter-stable">
        <div className="px-2 sm:px-3 md:px-8 pb-12 flex-1">
          <div className="w-full max-w-3xl mx-auto space-y-4 md:px-4">
            <input
              type="text"
              maxLength={50}
              placeholder="New note"
              value={title}
              onChange={handleTitleChange}
              className="pl-2 sm:pl-4 w-full bg-transparent text-2xl sm:text-3xl font-semibold outline-none placeholder:text-muted-foreground/50"
            />
            <Editor
              editorSerializedState={editorState}
              onSerializedChange={handleSerializedChange}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

interface PageClientProps {
  initialNotes?: NoteSummary[];
  initialActiveNote?: Note | null;
}

export function PageClient({ initialNotes, initialActiveNote }: PageClientProps) {
  const [notes, setNotes] = useState<NoteSummary[]>(initialNotes ?? []);
  const [selectedId, setSelectedId] = useState<string | null>(initialNotes?.[0]?.id ?? null);
  const activeNote = notes.find(note => note.id === selectedId) ?? notes[0];
  // Keep the fallback selected even if pinning later reorders the list.
  if (activeNote && activeNote.id !== selectedId) setSelectedId(activeNote.id);
  const activeNoteId = activeNote?.id ?? null;
  const noteTitle = activeNote ? activeNote.title || "New note" : "Notes";
  const [isLoading, setIsLoading] = useState(initialNotes === undefined);
  const [initialNote, setInitialNote] = useState<Note | null>(initialActiveNote ?? null);

  const initialLoadStartedRef = useRef(false);

  // Load notes on mount if not provided from server
  useEffect(() => {
    if (initialNotes !== undefined) return;
    if (initialLoadStartedRef.current) return;
    initialLoadStartedRef.current = true;

    listNotes()
      .then((loadedNotes) => {
        setNotes(loadedNotes);
        setSelectedId(loadedNotes[0]?.id ?? null);
      })
      .catch(console.error)
      .finally(() => {
        setIsLoading(false);
      });
  }, [initialNotes]);

  const [previousNotes, setPreviousNotes] = useState(initialNotes);
  if (previousNotes !== initialNotes) {
    setPreviousNotes(initialNotes);
    if (initialNotes) {
      setNotes(initialNotes);
      setIsLoading(false);
    }
  }

  // Listen for notes cleared event from settings dialog
  useEffect(() => {
    const handleNotesCleared = () => {
      setNotes([]);
      setSelectedId(null);
      setInitialNote(null);
    };
    window.addEventListener("skyelements:notes-cleared", handleNotesCleared);
    return () => window.removeEventListener("skyelements:notes-cleared", handleNotesCleared);
  }, []);

  // --- Note handlers ---

  const handleNewNote = useCallback(async () => {
    try {
      const note = await createNote();
      setInitialNote(note);
      setNotes(prev => sortByPinned([note, ...prev]));
      setSelectedId(note.id);
    } catch (error) {
      console.error('Failed to create note:', error);
    }
  }, []);

  const handleSelectNote = useCallback((noteId: string) => {
    setInitialNote(null);
    setSelectedId(noteId);
  }, []);

  const handleNoteActivity = useCallback((noteId: string, title: string) => {
    setNotes(prev => sortByPinned(
      prev.map(n => n.id === noteId ? { ...n, title, updated_at: new Date().toISOString() } : n)
    ));
  }, []);

  const handleTogglePinNote = useCallback(async (noteId: string, currentPinStatus: boolean) => {
    const newPinStatus = !currentPinStatus;
    // Optimistic update — flip pin state immediately without touching updated_at
    setNotes(prev => setItemPinned(prev, noteId, newPinStatus));
    try {
      await togglePinNote(noteId, newPinStatus);
    } catch (error) {
      console.error('Failed to toggle pin on note:', error);
      // Roll back on failure
      setNotes(prev => setItemPinned(prev, noteId, currentPinStatus));
    }
  }, []);

  const handleDeleteNote = useCallback(async (noteId: string) => {
    try {
      await deleteNote(noteId);
      setInitialNote(note => note?.id === noteId ? null : note);
      setNotes(previous => previous.filter(note => note.id !== noteId));
    } catch (error) {
      console.error('Failed to delete note:', error);
    }
  }, []);

  return (
    <div className="h-full w-full overflow-hidden flex flex-col flex-1 min-h-0">
      <SidebarProvider className="relative h-full min-h-0 w-full overflow-hidden">
        <AppSidebar
          kind="note"
          items={notes}
          activeId={activeNoteId}
          onSelect={handleSelectNote}
          onDelete={handleDeleteNote}
          onNew={handleNewNote}
          onTogglePin={handleTogglePinNote}
        />
        <SidebarInset className="overflow-hidden">
          <header className="flex h-12 shrink-0 items-center gap-2 bg-background">
            <div className="flex h-5 items-center gap-2 px-4">
              <SidebarTrigger className="-ml-1" />
              <Separator
                orientation="vertical"
                className="mr-2"
              />
              <Breadcrumb>
                <BreadcrumbList>
                  <BreadcrumbItem>
                    {noteTitle}
                  </BreadcrumbItem>
                </BreadcrumbList>
              </Breadcrumb>
            </div>
          </header>

          <div className="flex-1 overflow-hidden h-[calc(100%-3rem)]">
            {activeNoteId ? (
              <NoteClient
                key={activeNoteId}
                noteId={activeNoteId}
                initialNote={activeNoteId === initialNote?.id ? initialNote : undefined}
                onNoteActivity={handleNoteActivity}
              />
            ) : isLoading ? (
              <div className="flex-1 w-full h-full" />
            ) : (
              <div className="flex flex-col items-center justify-center h-full gap-4 text-center px-6">
                <div className="flex items-center justify-center size-14 rounded-2xl bg-muted">
                  <NotebookPen className="size-7 text-muted-foreground" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold">No notes yet</h2>
                  <p className="text-sm text-muted-foreground max-w-xs">
                    Create your first note to start writing.
                  </p>
                </div>
                <Button onClick={handleNewNote} size="sm">
                  New note
                </Button>
              </div>
            )}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}
