'use server';

import { createClient, getAuthenticatedClient } from '@/lib/supabase/server';
import { sanitizeRedirectTo } from './redirect';
import { redirect } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import { getUserProfile, getProfileMetadata, type ProfileInput, type UserProfile } from '@/lib/profile';

type ActionState = {
    error?: string;
    success?: boolean;
}

function validatePassword(password: string): string | null {
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
        return 'Password should be at least 8 characters and contain both letters and numbers.';
    }
    return null;
}

export async function login(prevState: ActionState | null, formData: FormData): Promise<ActionState> {
    const supabase = await createClient();

    const email = String(formData.get('email') || '');
    const password = String(formData.get('password') || '');
    const captchaToken = String(formData.get('captchaToken') || '');
    const redirectTo = sanitizeRedirectTo(formData.get('redirectTo'), '/apps');

    const { error } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken } });

    if (error) {
        return { error: error.message };
    }

    redirect(redirectTo);
}

export async function signup(prevState: ActionState | null, formData: FormData): Promise<ActionState> {
    const supabase = await createClient();

    const email = String(formData.get('email') || '');
    const password = String(formData.get('password') || '');
    const captchaToken = String(formData.get('captchaToken') || '');
    const displayName = String(formData.get('displayName') || '').trim();
    const redirectTo = sanitizeRedirectTo(formData.get('redirectTo'), '/apps');

    if (!displayName) {
        return { error: 'Name is required.' };
    }

    if (displayName.length > 80) {
        return { error: 'Name must be 80 characters or fewer.' };
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
        return { error: passwordError };
    }

    const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
            captchaToken,
            data: { display_name: displayName },
        },
    });

    if (error) {
        return { error: error.message };
    }

    redirect(redirectTo);
}

export async function forgotPassword(prevState: ActionState | null, formData: FormData): Promise<ActionState> {
    const supabase = await createClient();

    const email = String(formData.get('email') || '');
    const captchaToken = String(formData.get('captchaToken') || '');

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || ''}/auth/callback?next=/reset-password`,
        captchaToken,
    });

    if (error) {
        return { error: error.message };
    }

    return { success: true };
}

export async function resetPassword(prevState: ActionState | null, formData: FormData): Promise<ActionState> {
    const supabase = await createClient();

    const password = String(formData.get('password') || '');
    const confirmPassword = String(formData.get('confirmPassword') || '');

    if (password !== confirmPassword) {
        return { error: 'Passwords do not match.' };
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
        return { error: passwordError };
    }

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
        return { error: error.message };
    }

    return { success: true };
}

export async function signout() {
    const supabase = await createClient();

    await supabase.auth.signOut();

    redirect('/');
}

async function signInWithOAuthProvider(provider: 'google' | 'notion', redirectTo: unknown = '/apps') {
    const supabase = await createClient();
    const safeRedirectTo = sanitizeRedirectTo(redirectTo, '/apps');
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || '';

    const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
            redirectTo: `${siteUrl}/auth/callback?next=${encodeURIComponent(safeRedirectTo)}`,
        },
    });

    if (error) {
        console.error(error.message);
        return;
    }

    if (data.url) {
        redirect(data.url);
    }
}

export async function signInWithGoogle(formData?: FormData) {
    return signInWithOAuthProvider('google', formData?.get('redirectTo'));
}

export async function signInWithNotion(formData?: FormData) {
    return signInWithOAuthProvider('notion', formData?.get('redirectTo'));
}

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
