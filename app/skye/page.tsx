import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SkyeClient } from "./skye-client";
import { getUserProfile } from "@/lib/profile";
import { loadChatList } from "@/lib/ai/chat-list";
import { isThinkingEffort, THINKING_EFFORT_PREFERENCE_KEY } from "@/lib/ai/models";

export const metadata: Metadata = {
  title: "Skye",
  description: "AI assistant for SkyElements with chat and reasoning.",
};

export default async function SkyePage() {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser) {
    redirect("/?auth=login&redirectTo=/skye");
  }

  const user = getUserProfile(authUser);
  // Stream the list without blocking the composer or re-authenticating on mount.
  const initialChats = loadChatList(supabase, authUser.id).catch(error => {
    console.error("Failed to load Skye chat list", error);
    return null;
  });

  const storedEffort = (await cookies()).get(THINKING_EFFORT_PREFERENCE_KEY)?.value;
  const initialThinkingEffort = isThinkingEffort(storedEffort) ? storedEffort : null;

  return (
    <SkyeClient
      user={user}
      initialChats={initialChats}
      initialThinkingEffort={initialThinkingEffort}
    />
  );
}
