import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AllMiniAppsGrid } from "./mini-apps-grid";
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

  if (!user) {
    redirect("/");
  }

  return <AllMiniAppsGrid />;
}
