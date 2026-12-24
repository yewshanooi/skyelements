-- Load the sidebar options, preferences and today's saved insight together.
-- Keep the larger sales list separate so PostgREST's row limit still applies.
BEGIN;

CREATE OR REPLACE FUNCTION public.get_sales_dashboard_context()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'options', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', o.id, 'type', o.type, 'name', o.name, 'color', o.color
      ) ORDER BY o.created_at, o.name, o.id)
      FROM public.sales_options o WHERE o.user_id = (SELECT auth.uid())
    ), '[]'::jsonb),
    'settings', coalesce((
      SELECT s.settings FROM public.sales_settings s WHERE s.user_id = (SELECT auth.uid())
    ), '{}'::jsonb),
    'summary', (
      SELECT i.summary FROM public.sales_ai_insights i
      WHERE i.user_id = (SELECT auth.uid())
        AND i.insight_date = (now() AT TIME ZONE 'America/Los_Angeles')::date
    )
  )
$$;

REVOKE ALL ON FUNCTION public.get_sales_dashboard_context() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_sales_dashboard_context() TO authenticated;

COMMIT;
