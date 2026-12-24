import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPageSession } from "@/lib/supabase/server";
import { PageClient } from "./notes-client";
import { getNote, listNotes, type Note, type NoteSummary } from "./actions";

export const metadata: Metadata = {
  title: "Notes",
  description: "Note-taking app with rich markdown editor and seamless organisation.",
};

export default async function NotesPage() {
  const { supabase, user: authUser } = await getPageSession();

  if (!authUser) {
    redirect("/?auth=login&redirectTo=/notes");
  }

  let initialNotes: NoteSummary[] | undefined = undefined;
  let initialActiveNote: Note | null = null;

  try {
    const { data, error } = await supabase.rpc("get_notes_overview");
    if (error?.code === "PGRST202") {
      // Keep the previous read path available during the migration rollout.
      initialNotes = await listNotes();
      if (initialNotes.length) initialActiveNote = await getNote(initialNotes[0].id);
    } else {
      if (error) throw error;
      const rows = data as (NoteSummary & { content: string | null })[];
      initialNotes = rows.map(({ id, title, updated_at, is_pinned }) => ({ id, title, updated_at, is_pinned }));
      const first = rows[0];
      if (first && first.content !== null) {
        initialActiveNote = { id: first.id, title: first.title, content: first.content };
      }
    }
  } catch (error) {
    console.error("[notes/page] Failed to load initial notes:", error);
    initialNotes = undefined;
  }

  return (
    <PageClient
      initialNotes={initialNotes}
      initialActiveNote={initialActiveNote}
    />
  );
}
