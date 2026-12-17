import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MiniAppsLanding } from "@/app/apps/mini-apps-grid";
import { sanitizeRedirectTo } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "SkyElements",
  description: "Home of everything elements",
};

export default async function Page({
  searchParams,
}: {
  searchParams?: Promise<{ auth?: string; redirectTo?: string }>;
}) {
  const sp = searchParams ? await searchParams : {};
  const auth = sp.auth;
  const redirectTo = sp.redirectTo;

  if (auth && (auth === "login" || auth === "signup" || auth === "forgot-password")) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const safeRedirect = sanitizeRedirectTo(redirectTo);

      if (safeRedirect && safeRedirect !== "/") {
        redirect(safeRedirect);
      } else {
        redirect("/");
      }
    }
  }
  return <MiniAppsLanding />;
}
