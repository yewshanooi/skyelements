'use server';

import { getAuthenticatedClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getUserProfile, getProfileMetadata, type ProfileInput, type UserProfile } from '@/lib/profile';

const USER_STORAGE_BUCKETS = ['avatars', 'chat-uploads', 'chat-images', 'invoices'] as const;

type StorageEntry = {
  name: string;
  id: string | null;
};

async function listStoragePaths(
  supabase: Awaited<ReturnType<typeof getAuthenticatedClient>>['supabase'],
  bucket: string,
  prefix: string,
): Promise<string[]> {
  const paths: string[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await supabase.storage.from(bucket).list(prefix, {
      limit: 1000,
      offset,
    });

    if (error) throw error;
    const entries = (data ?? []) as StorageEntry[];
    if (entries.length === 0) break;

    for (const entry of entries) {
      const path = `${prefix}/${entry.name}`;
      if (entry.id) {
        paths.push(path);
      } else {
        paths.push(...await listStoragePaths(supabase, bucket, path));
      }
    }

    if (entries.length < 1000) break;
    offset += entries.length;
  }

  return paths;
}

async function deleteUserStorage(
  supabase: Awaited<ReturnType<typeof getAuthenticatedClient>>['supabase'],
  userId: string,
) {
  for (const bucket of USER_STORAGE_BUCKETS) {
    const paths = await listStoragePaths(supabase, bucket, userId);
    for (let index = 0; index < paths.length; index += 1000) {
      const { error } = await supabase.storage.from(bucket).remove(paths.slice(index, index + 1000));
      if (error) throw error;
    }
  }
}

export async function updateProfile(input: ProfileInput): Promise<UserProfile> {
  const { supabase, user } = await getAuthenticatedClient();
  const { data, error } = await supabase.auth.updateUser({
    data: {
      ...user.user_metadata,
      ...getProfileMetadata(input),
    },
  });

  if (error || !data.user) {
    throw new Error(error?.message ?? 'Failed to update your profile.');
  }

  return getUserProfile(data.user);
}

export async function deleteAccount(): Promise<void> {
  const { supabase, user } = await getAuthenticatedClient();
  const admin = createAdminClient();

  try {
    await deleteUserStorage(supabase, user.id);
  } catch (error) {
    console.error('[profile-actions] delete account storage error:', error);
    throw new Error(`Failed to delete your account files: ${error instanceof Error ? error.message : 'Storage cleanup failed.'}`);
  }

  const { error } = await admin.rpc('delete_current_user', { p_user_id: user.id });

  if (error) {
    console.error('[profile-actions] delete account error:', {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    throw new Error(`Failed to permanently delete your account: ${error.message}`);
  }

  // Return to the caller so it can close the dialogs and clear browser auth state.
  await supabase.auth.signOut({ scope: 'local' });
}
