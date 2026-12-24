-- Support the Notes sidebar order and resolve timestamp ties consistently.
BEGIN;

CREATE INDEX IF NOT EXISTS idx_notes_user_sidebar
  ON public.notes (user_id, is_pinned DESC, updated_at DESC, id);

-- One snapshot for the ordered summaries and the first editor. Keep large
-- document bodies out of the sort and read just the first one by primary key.
CREATE OR REPLACE FUNCTION public.get_notes_overview()
RETURNS TABLE (id uuid, title text, is_pinned boolean, updated_at timestamptz, content text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT n.id, n.title, n.is_pinned, n.updated_at,
    CASE WHEN row_number() OVER sidebar = 1 THEN
      (SELECT body.content FROM public.notes body WHERE body.id = n.id)
    END
  FROM public.notes n
  WHERE n.user_id = (SELECT auth.uid())
  WINDOW sidebar AS (ORDER BY n.is_pinned DESC, n.updated_at DESC, n.id)
  ORDER BY n.is_pinned DESC, n.updated_at DESC, n.id
$$;

REVOKE ALL ON FUNCTION public.get_notes_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_notes_overview() TO authenticated;

COMMIT;
