BEGIN;

-- Keep model_id first for foreign-key checks and sent_at for rate-limit cleanup.
CREATE INDEX IF NOT EXISTS ai_recent_calls
  ON public.ai_request_events (model_id, sent_at);

-- Account deletion must also find settled reservations with NULL expires_at.
-- The remaining columns support the per-user daily quota lookup.
CREATE INDEX IF NOT EXISTS ai_reservations_user_model_date
  ON public.ai_usage_reservations (user_id, model_id, usage_date);

COMMIT;
