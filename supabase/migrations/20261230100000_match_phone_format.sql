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
