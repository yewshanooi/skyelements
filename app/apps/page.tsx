import type { Metadata } from "next";
import { AllMiniAppsGrid, MiniAppsLanding } from "./mini-apps-grid";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Mini Apps",
  description: "SkyElements Mini Apps Suite",
};

export default async function AppsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user ? <AllMiniAppsGrid /> : <MiniAppsLanding />;
}
