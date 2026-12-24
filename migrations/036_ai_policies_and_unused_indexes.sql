BEGIN;

-- Only the SECURITY DEFINER functions in 033 should access these rows.
-- Keep the existing privilege revocations and deny direct client access
-- even if a future migration grants table privileges.
CREATE POLICY deny_direct_request_events ON public.ai_request_events
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

CREATE POLICY deny_direct_usage_reservations ON public.ai_usage_reservations
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

-- Remove only the four secondary indexes reported unused. If query times
-- grow, see 033 for the quota indexes and 034 for the sidebar index.
DROP INDEX IF EXISTS public.ai_recent_calls;
DROP INDEX IF EXISTS public.ai_pending_usage;
DROP INDEX IF EXISTS public.ai_detached_usage;
DROP INDEX IF EXISTS public.idx_notes_user_sidebar;

COMMIT;
