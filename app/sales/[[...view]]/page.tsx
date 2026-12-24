import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPageSession } from "@/lib/supabase/server";
import { SalesClient } from "@/app/sales/sales-client";
import { salesViewPath } from "@/app/sales/lib/filters";
import { isViewMode } from "@/app/sales/types";
import { fetchSalesAction, fetchDashboardContext } from "@/app/sales/actions";

export const metadata: Metadata = {
  title: "Sales Dashboard",
  description: "Comprehensive multi-view sales analytics, Notion tables, and AI Assistant.",
};

export default async function SalesPage({
  params,
  searchParams,
}: {
  params: Promise<{ view?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { view } = await params;

  const activeView = view?.[0];
  if (!activeView || view?.length !== 1 || !isViewMode(activeView)) {
    redirect(salesViewPath("table", await searchParams));
  }

  const { user } = await getPageSession();

  if (!user) {
    const redirectTo = salesViewPath(activeView, await searchParams);
    redirect("/?" + new URLSearchParams({ auth: "login", redirectTo }));
  }

  const [initialSales, context] = await Promise.all([
    fetchSalesAction(),
    fetchDashboardContext(),
  ]);

  return (
    <SalesClient
      activeView={activeView}
      initialUser={user}
      initialSales={initialSales}
      {...context}
    />
  );
}
