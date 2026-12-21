import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SalesClient } from "@/sales/layout/SalesClient";
import { salesViewPath } from "@/sales/lib/filterUtils";
import { isViewMode } from "@/sales/types";
import { fetchSalesAction } from "@/sales/services/salesActions";
import { fetchOptionsAction } from "@/sales/services/optionsActions";
import { fetchSettingsAction } from "@/sales/services/settingsActions";
import { getPacificCalendarDate } from "@/lib/ai/models";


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

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const redirectTo = salesViewPath(activeView, await searchParams);
    redirect("/?" + new URLSearchParams({ auth: "login", redirectTo }));
  }

  const savedInsightPromise = (async () => {
    try {
      const { data, error } = await supabase
        .from('sales_ai_insights')
        .select('summary')
        .eq('user_id', user.id)
        .eq('insight_date', getPacificCalendarDate())
        .maybeSingle();

      if (error) {
        console.error('[Sales Page] Error loading daily sales insight:', error);
        return null;
      }
      return typeof data?.summary === 'string' && data.summary.trim()
        ? data.summary
        : null;
    } catch (error) {
      console.error('[Sales Page] Error loading daily sales insight:', error);
      return null;
    }
  })();

  const [initialSales, initialOptions, initialSettings, initialSalesInsight] = await Promise.all([
    fetchSalesAction(),
    fetchOptionsAction(),
    fetchSettingsAction(),
    savedInsightPromise,
  ]);

  return (
    <SalesClient
      activeView={activeView}
      initialUser={user}
      initialSales={initialSales}
      initialOptions={initialOptions}
      initialSettings={initialSettings}
      initialSalesInsight={initialSalesInsight}
    />
  );
}
