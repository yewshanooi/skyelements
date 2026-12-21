'use client';

import { setItemPinned, sortByPinned } from "@/lib/utils";
import { useState, useEffect, useCallback, useRef } from "react";
import { NotebookPen } from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { NoteClient } from "./note-client";
import { listNotes, deleteNote, createNote, togglePinNote, type Note, type NoteSummary } from "./note-actions";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"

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
