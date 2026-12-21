-- Restrict table-wide Sales privileges and require sign-in for Sales settings RPCs.
-- Run the entire script as postgres. No Sales rows or RLS policies are changed.
BEGIN;
SET LOCAL lock_timeout = '5s';

REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE
  public.sales, public.sales_ai_insights, public.sales_options, public.sales_settings
  FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.patch_sales_settings(jsonb),
  public.rename_sales_option(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.patch_sales_settings(jsonb),
  public.rename_sales_option(text, text, text) TO authenticated;

-- Inherited grants can survive a direct revoke. Abort on unexpected results.
DO $check$
DECLARE
  t regclass;
  f regprocedure;
BEGIN
  FOREACH t IN ARRAY ARRAY['public.sales', 'public.sales_ai_insights',
      'public.sales_options', 'public.sales_settings']::regclass[] LOOP
    IF has_table_privilege('anon', t, 'TRUNCATE, REFERENCES, TRIGGER')
       OR has_table_privilege('authenticated', t, 'TRUNCATE, REFERENCES, TRIGGER') THEN
      RAISE EXCEPTION 'Unexpected table privileges remain on %', t;
    END IF;
  END LOOP;
  FOREACH f IN ARRAY ARRAY['public.patch_sales_settings(jsonb)',
      'public.rename_sales_option(text,text,text)']::regprocedure[] LOOP
    IF has_function_privilege('anon', f, 'EXECUTE')
       OR NOT has_function_privilege('authenticated', f, 'EXECUTE')
       OR (SELECT prosecdef FROM pg_proc WHERE oid = f) THEN
      RAISE EXCEPTION 'Unexpected permissions or security mode on %', f;
    END IF;
  END LOOP;
END;
$check$;
COMMIT;
