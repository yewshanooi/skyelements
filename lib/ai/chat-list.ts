import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AiChat } from './models';

export async function loadChatList(supabase: SupabaseClient, userId: string): Promise<AiChat[]> {
  const { data, error } = await supabase.from('ai_chats')
    .select('id, title, is_pinned, updated_at')
    .eq('user_id', userId)
    .order('is_pinned', { ascending: false })
    .order('updated_at', { ascending: false });
  if (error) throw new Error('Failed to load chats.', { cause: error });
  return data;
}
