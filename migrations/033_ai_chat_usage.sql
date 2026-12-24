-- Apply before deploying the new server. All app instances must share one
-- Gemini project. No prompt text or attachment data is logged here.
BEGIN;

CREATE TABLE public.ai_model_limits (
  model_id text PRIMARY KEY,
  rpm integer NOT NULL CHECK (rpm > 0),
  tpm integer NOT NULL CHECK (tpm > 0),
  rpd integer NOT NULL CHECK (rpd > 0),
  personal_limit integer NOT NULL CHECK (personal_limit > 0)
);
INSERT INTO public.ai_model_limits VALUES
  ('gemini-3.5-flash-lite', 15, 250000, 500, 50),
  ('gemini-helium', 5, 250000, 20, 5),
  ('gemini-4-hydrogen', 5, 250000, 20, 5);
ALTER TABLE public.ai_model_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_model_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT (model_id, personal_limit) ON public.ai_model_limits TO authenticated;
CREATE POLICY "Read personal model limits" ON public.ai_model_limits FOR SELECT TO authenticated USING (true);

CREATE OR REPLACE FUNCTION public.get_ai_daily_usage()
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$
  SELECT jsonb_object_agg(l.model_id, jsonb_build_object(
    'user_count', coalesce(u.request_count, 0), 'user_limit', l.personal_limit))
  FROM public.ai_model_limits l LEFT JOIN public.ai_user_daily_usage u
    ON u.user_id = auth.uid() AND u.model_id = l.model_id
    AND u.usage_date = (now() AT TIME ZONE 'America/Los_Angeles')::date
$$;
REVOKE ALL ON FUNCTION public.get_ai_daily_usage() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_ai_daily_usage() TO authenticated;

ALTER TABLE public.ai_global_daily_usage ADD COLUMN cooldown_until timestamptz;
CREATE TABLE public.ai_request_events (
  id uuid PRIMARY KEY,
  model_id text NOT NULL REFERENCES public.ai_model_limits,
  sent_at timestamptz NOT NULL,
  input_tokens integer NOT NULL CHECK (input_tokens >= 0)
);
CREATE INDEX ai_recent_calls ON public.ai_request_events(model_id, sent_at);
ALTER TABLE public.ai_request_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_request_events FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public.ai_usage_reservations (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  model_id text NOT NULL,
  -- A deleted chat must not erase a pending charge or become an insight.
  is_chat boolean NOT NULL,
  message_id uuid UNIQUE REFERENCES public.ai_messages(id) ON DELETE SET NULL,
  usage_date date NOT NULL,
  dispatched_at timestamptz,
  expires_at timestamptz,
  held boolean NOT NULL DEFAULT true,
  CHECK (is_chat OR message_id IS NULL)
);
CREATE INDEX ai_pending_usage ON public.ai_usage_reservations(user_id, model_id, usage_date, expires_at)
  WHERE expires_at IS NOT NULL;
CREATE INDEX ai_detached_usage ON public.ai_usage_reservations(model_id)
  WHERE message_id IS NULL;
ALTER TABLE public.ai_usage_reservations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_usage_reservations FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.reserve_ai_turn(
  p_id uuid, p_user_id uuid, p_model_id text, p_message_id uuid, p_followup boolean
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  today date;
  used integer;
  pending integer;
  shared_used integer;
  personal_limit integer;
  shared_limit integer;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  SELECT l.personal_limit, l.rpd INTO personal_limit, shared_limit
    FROM public.ai_model_limits l WHERE l.model_id = p_model_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid model'; END IF;

  -- Serialize admissions and completions for this model, including at reset.
  INSERT INTO public.ai_global_daily_usage (model_id, usage_date, request_count) VALUES
    (p_model_id, (clock_timestamp() AT TIME ZONE 'America/Los_Angeles')::date, 0)
    ON CONFLICT (model_id) DO NOTHING;
  PERFORM 1 FROM public.ai_global_daily_usage WHERE model_id = p_model_id FOR UPDATE;
  today := (clock_timestamp() AT TIME ZONE 'America/Los_Angeles')::date;
  SELECT CASE WHEN usage_date = today THEN request_count ELSE 0 END INTO shared_used
    FROM public.ai_global_daily_usage WHERE model_id = p_model_id;

  -- A message deleted after settlement leaves a detached claim. Reclaim it
  -- here, along with abandoned insights, without dropping pending charges.
  DELETE FROM public.ai_usage_reservations
    WHERE model_id = p_model_id AND message_id IS NULL
      AND (expires_at IS NULL OR (expires_at <= clock_timestamp()
        AND (dispatched_at IS NULL OR usage_date < today)));

  IF p_followup THEN
    IF NOT EXISTS (SELECT 1 FROM public.ai_usage_reservations
      WHERE id = p_id AND message_id IS NOT DISTINCT FROM p_message_id AND user_id = p_user_id
        AND is_chat = (p_message_id IS NOT NULL) AND dispatched_at IS NOT NULL
        AND model_id = p_model_id AND expires_at > clock_timestamp()) THEN
      RAISE EXCEPTION 'Missing active chat reservation';
    END IF;
  ELSE
    IF p_message_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.ai_messages m JOIN public.ai_chats c ON c.id = m.chat_id
      WHERE m.id = p_message_id AND m.role = 'user' AND c.user_id = p_user_id
    ) THEN
      RAISE EXCEPTION 'Chat turn unavailable';
    END IF;
    IF EXISTS (SELECT 1 FROM public.ai_usage_reservations WHERE message_id = p_message_id) THEN
      RETURN jsonb_build_object('allowed', false, 'reason', 'duplicate');
    END IF;
    SELECT request_count INTO used FROM public.ai_user_daily_usage
      WHERE user_id = p_user_id AND model_id = p_model_id AND usage_date = today;
    -- Expiry releases unused slots. Once sent, keep the personal slot until
    -- settlement or the Pacific reset, even if the provider responds late.
    SELECT count(*) INTO pending FROM public.ai_usage_reservations
      WHERE user_id = p_user_id AND model_id = p_model_id AND usage_date = today
        AND expires_at IS NOT NULL AND (dispatched_at IS NOT NULL OR expires_at > clock_timestamp());
    IF coalesce(used, 0) + pending >= personal_limit THEN
      RETURN jsonb_build_object('allowed', false, 'reason', 'user_limit');
    END IF;
  END IF;

  -- Hold RPD before running tools. RPM/TPM start only at dispatch, after
  -- their results have been included in the actual model input.
  SELECT count(*) INTO pending FROM public.ai_usage_reservations
    WHERE model_id = p_model_id AND held AND expires_at > clock_timestamp() AND id <> p_id;
  IF shared_used + pending >= shared_limit THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'global_limit');
  END IF;
  IF NOT p_followup THEN
    INSERT INTO public.ai_usage_reservations (id, user_id, model_id, is_chat, message_id, usage_date, expires_at)
      VALUES (p_id, p_user_id, p_model_id, p_message_id IS NOT NULL, p_message_id,
        today, clock_timestamp() + interval '5 minutes')
      ON CONFLICT DO NOTHING;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('allowed', false, 'reason', 'duplicate');
    END IF;
  ELSE
    UPDATE public.ai_usage_reservations SET held = true WHERE id = p_id;
  END IF;
  RETURN jsonb_build_object('allowed', true);
END;
$$;

CREATE FUNCTION public.finish_ai_turn(p_id uuid, p_charge boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  turn public.ai_usage_reservations%ROWTYPE;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  PERFORM 1 FROM public.ai_global_daily_usage
    WHERE model_id = (SELECT model_id FROM public.ai_usage_reservations WHERE id = p_id)
    FOR UPDATE;
  SELECT * INTO turn FROM public.ai_usage_reservations
    WHERE id = p_id AND expires_at IS NOT NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;

  -- Charge the reserved day only. A late completion must never replace a
  -- newer day's counter, and a hold that never dispatched cannot be charged.
  IF p_charge AND turn.dispatched_at IS NOT NULL THEN
    INSERT INTO public.ai_user_daily_usage AS u (user_id, model_id, usage_date, request_count)
      VALUES (turn.user_id, turn.model_id, turn.usage_date, 1)
      ON CONFLICT (user_id, model_id) DO UPDATE SET
        usage_date = excluded.usage_date,
        request_count = CASE WHEN u.usage_date = excluded.usage_date THEN u.request_count + 1 ELSE 1 END
      WHERE u.usage_date <= excluded.usage_date;
  END IF;
  -- Only live messages need replay protection after settlement.
  IF turn.message_id IS NULL THEN
    DELETE FROM public.ai_usage_reservations WHERE id = p_id;
  ELSE
    UPDATE public.ai_usage_reservations SET expires_at = NULL, held = false WHERE id = p_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_ai_turn(uuid, uuid, text, uuid, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.finish_ai_turn(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_ai_turn(uuid, uuid, text, uuid, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.finish_ai_turn(uuid, boolean) TO service_role;

-- The same per-model lock guards holds, dispatches, token adjustments and
-- completions. A wait result doesn't consume a request or extend the window.
CREATE FUNCTION public.dispatch_ai_request(p_id uuid, p_event uuid, p_tokens integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  limits public.ai_model_limits%ROWTYPE;
  usage_row public.ai_global_daily_usage%ROWTYPE;
  instant timestamptz;
  today date;
  calls integer;
  tokens bigint;
  retry_at timestamptz;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' OR p_tokens IS NULL OR p_tokens < 1 THEN
    RAISE EXCEPTION 'Invalid dispatch';
  END IF;
  SELECT * INTO usage_row FROM public.ai_global_daily_usage
    WHERE model_id = (SELECT model_id FROM public.ai_usage_reservations WHERE id = p_id)
    FOR UPDATE;
  instant := clock_timestamp();
  today := (instant AT TIME ZONE 'America/Los_Angeles')::date;
  SELECT * INTO STRICT limits FROM public.ai_model_limits WHERE model_id = usage_row.model_id;
  IF NOT EXISTS (SELECT 1 FROM public.ai_usage_reservations
      WHERE id = p_id AND held AND expires_at > instant
        AND (NOT is_chat OR message_id IS NOT NULL) FOR UPDATE) THEN
    RAISE EXCEPTION 'Missing request hold';
  END IF;
  IF p_tokens > limits.tpm THEN
    RETURN jsonb_build_object('reason', 'oversized');
  END IF;
  IF usage_row.usage_date = today AND usage_row.request_count >= limits.rpd THEN
    RETURN jsonb_build_object('reason', 'global_limit');
  END IF;
  DELETE FROM public.ai_request_events
    WHERE model_id = limits.model_id AND sent_at <= instant - interval '60 seconds';
  SELECT count(*), coalesce(sum(input_tokens),0), min(sent_at) + interval '60 seconds'
    INTO calls, tokens, retry_at FROM public.ai_request_events WHERE model_id = limits.model_id;
  IF calls < limits.rpm AND tokens + p_tokens <= limits.tpm THEN
    retry_at := NULL;
  END IF;
  retry_at := greatest(retry_at, usage_row.cooldown_until);
  IF retry_at > instant THEN
    RETURN jsonb_build_object('reason', 'wait',
      'wait_ms', ceil(extract(epoch FROM retry_at - instant) * 1000));
  END IF;
  INSERT INTO public.ai_request_events VALUES (p_event, limits.model_id, instant, p_tokens);
  UPDATE public.ai_usage_reservations
    SET held = false, dispatched_at = coalesce(dispatched_at, instant)
    WHERE id = p_id;
  UPDATE public.ai_global_daily_usage SET usage_date = today,
    request_count = CASE WHEN usage_date = today THEN request_count + 1 ELSE 1 END
    WHERE model_id = limits.model_id;
  RETURN jsonb_build_object('allowed', true);
END;
$$;

CREATE FUNCTION public.record_ai_response(p_event uuid, p_tokens integer, p_cooldown_ms integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  model text;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Not authorized'; END IF;
  SELECT model_id INTO model FROM public.ai_request_events WHERE id = p_event;
  IF NOT FOUND THEN RETURN; END IF;
  PERFORM 1 FROM public.ai_global_daily_usage WHERE model_id = model FOR UPDATE;
  IF p_tokens > 0 THEN
    UPDATE public.ai_request_events SET input_tokens = p_tokens WHERE id = p_event;
  END IF;
  IF p_cooldown_ms > 0 THEN
    UPDATE public.ai_global_daily_usage SET cooldown_until =
      greatest(cooldown_until, clock_timestamp() + p_cooldown_ms * interval '1 millisecond')
      WHERE model_id = model;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.dispatch_ai_request(uuid, uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_ai_response(uuid, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_ai_request(uuid, uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_ai_response(uuid, integer, integer) TO service_role;

COMMIT;
