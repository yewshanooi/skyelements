import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { SupabaseClient, User } from "@supabase/supabase-js";
import { getSupabasePublishableKey, getSupabaseUrl } from "./config";

/**
 * Creates a server-side Supabase client supporting both Server Components
 * and Server Actions / Route Handlers with safe cookie management.
 */
export async function createClient(): Promise<SupabaseClient> {
    const cookieStore = await cookies();

    return createServerClient(
        getSupabaseUrl(),
        getSupabasePublishableKey(),
        {
            cookies: {
                getAll() {
                    return cookieStore.getAll().map(({ name, value }) => ({ name, value }));
                },
                setAll(cookiesToSet) {
                    try {
                        cookiesToSet.forEach(({ name, value, options }) => {
                            cookieStore.set(name, value, options);
                        });
                    } catch {
                        // In Server Components, cookie setting is restricted.
                        // Handled gracefully via middleware or action context.
                    }
                },
            },
        }
    );
}

// Share the lookup between the layout and page within one server render only.
export const getPageSession = cache(async () => {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    return { supabase, user };
});

/**
 * Helper to fetch both the Supabase server client and the authenticated user in one call.
 * Throws an error if the user is not authenticated.
 */
export async function getAuthenticatedClient(): Promise<{ supabase: SupabaseClient; user: User }> {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
        throw new Error('Not authenticated');
    }

    return { supabase, user };
}
