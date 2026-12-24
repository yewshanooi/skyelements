import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AllMiniAppsGrid } from "./mini-apps-grid";
import { getPageSession } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Mini Apps",
  description: "SkyElements Mini Apps Suite",
};

export default async function AppsPage() {
  const { user } = await getPageSession();

  if (!user) {
    redirect("/");
  }

  return <AllMiniAppsGrid />;
}
