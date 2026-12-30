-- The app stores phone numbers with a leading plus (+9665...), but Supabase Auth puts the
-- digits alone in the login token. Every rule that compares the two refused signed-in users.

BEGIN;

CREATE OR REPLACE FUNCTION private.current_phone()
RETURNS text
LANGUAGE sql
STABLE
SET search_path = pg_catalog, auth
AS $$
  SELECT '+' || NULLIF(regexp_replace(auth.jwt() ->> 'phone', '\D', '', 'g'), '')
$$;

-- Older rows may hold the digits alone. Add the plus, unless the same person already has the
-- plus version, so nobody loses sight of their own data.
UPDATE public.events SET host_phone = '+' || host_phone WHERE host_phone ~ '^[1-9][0-9]{7,14}$';
UPDATE public.event_contributions SET assigned_user_phone = '+' || assigned_user_phone
  WHERE assigned_user_phone ~ '^[1-9][0-9]{7,14}$';
UPDATE public.user_push_tokens SET user_phone = '+' || user_phone WHERE user_phone ~ '^[1-9][0-9]{7,14}$';
UPDATE public.profiles p SET phone = '+' || p.phone
  WHERE p.phone ~ '^[1-9][0-9]{7,14}$'
    AND NOT EXISTS (SELECT 1 FROM public.profiles o WHERE o.phone = '+' || p.phone);
UPDATE public.rsvps r SET user_phone = '+' || r.user_phone
  WHERE r.user_phone ~ '^[1-9][0-9]{7,14}$'
    AND NOT EXISTS (
      SELECT 1 FROM public.rsvps o WHERE o.event_id = r.event_id AND o.user_phone = '+' || r.user_phone
    );

-- These four rules read the token directly, so they had the same mismatch.
DROP POLICY IF EXISTS "Users select own push tokens" ON public.user_push_tokens;
CREATE POLICY "Users select own push tokens"
  ON public.user_push_tokens FOR SELECT TO authenticated
  USING (user_phone = private.current_phone());

DROP POLICY IF EXISTS "Users insert own push tokens" ON public.user_push_tokens;
CREATE POLICY "Users insert own push tokens"
  ON public.user_push_tokens FOR INSERT TO authenticated
  WITH CHECK (user_phone = private.current_phone());

DROP POLICY IF EXISTS "Users update own push tokens" ON public.user_push_tokens;
CREATE POLICY "Users update own push tokens"
  ON public.user_push_tokens FOR UPDATE TO authenticated
  USING (user_phone = private.current_phone())
  WITH CHECK (user_phone = private.current_phone());

DROP POLICY IF EXISTS "Users delete own push tokens" ON public.user_push_tokens;
CREATE POLICY "Users delete own push tokens"
  ON public.user_push_tokens FOR DELETE TO authenticated
  USING (user_phone = private.current_phone());

COMMIT;
