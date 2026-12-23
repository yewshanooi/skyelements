import { redirect, notFound } from 'next/navigation';
import { sanitizeRedirectTo } from '@/lib/auth/redirect';
import { createClient } from '@/lib/supabase/server';
import { type User } from '@supabase/supabase-js';
import { type Metadata } from 'next';

/**
 * Redirects the user to the specified path if they are already authenticated.
 * Used on guest-only pages like login, signup, forgot-password.
 */
async function redirectIfAuthenticated(path: string = '/apps'): Promise<void> {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();

    if (data?.user) {
        redirect(sanitizeRedirectTo(path, '/apps'));
    }
}

/**
 * Redirects the user to the specified path if they are NOT authenticated.
 * Returns the authenticated User if valid.
 */
async function redirectIfNotAuthenticated(path: string = '/login'): Promise<User> {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();

    if (!data?.user) {
        redirect(sanitizeRedirectTo(path, '/login'));
    }

    return data.user;
}

const VALID_AUTH_MODES = ["login", "signup", "forgot-password", "reset-password"] as const;
type AuthMode = typeof VALID_AUTH_MODES[number];

export function generateStaticParams() {
  return VALID_AUTH_MODES.map((mode) => ({ mode }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ mode: string }>;
}): Promise<Metadata> {
  const { mode } = await params;

  switch (mode as AuthMode) {
    case "login":
      return {
        title: "Login",
        description: "Welcome back! Enter your details to login",
      };
    case "signup":
      return {
        title: "Sign Up",
        description: "Welcome to the home of everything elements",
      };
    case "forgot-password":
      return {
        title: "Forgot Password",
        description: "Reset your password by entering your email address",
      };
    case "reset-password":
      return {
        title: "Reset Password",
        description: "Enter your new password",
      };
    default:
      return {};
  }
}

export default async function AuthModePage({
  params,
  searchParams,
}: {
  params: Promise<{ mode: string }>;
  searchParams: Promise<{ redirectTo?: string }>;
}) {
  const { mode } = await params;

  if (!VALID_AUTH_MODES.includes(mode as AuthMode)) {
    notFound();
  }

  const { redirectTo } = await searchParams;
  const targetRedirect = sanitizeRedirectTo(redirectTo, "/apps");

  if (mode === "login" || mode === "signup") {
    await redirectIfAuthenticated(targetRedirect);
    const redirectQuery = `&redirectTo=${encodeURIComponent(targetRedirect)}`;
    redirect(`/?auth=${mode}${redirectQuery}`);
  }

  if (mode === "forgot-password") {
    await redirectIfAuthenticated(targetRedirect);
    redirect("/?auth=forgot-password");
  }

  if (mode === "reset-password") {
    await redirectIfNotAuthenticated("/?auth=login");
    redirect("/?auth=reset-password");
  }

  notFound();
}
