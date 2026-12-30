-- Someone who has not signed in can still see that a public event exists, but no longer the
-- host's phone number or the invite code. Before signing in, the app
-- asks only for the other columns.
REVOKE SELECT (host_phone, invite_code) ON public.events FROM anon;

-- The invite lookup has to work before signing in, so it leaves the phone number out until then.
CREATE OR REPLACE FUNCTION public.get_event_by_invite_code(p_code text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
  SELECT to_jsonb(e) - 'location_address' - 'location_lat' - 'location_lng'
    - CASE WHEN private.current_phone() IS NULL THEN ARRAY['host_phone'] ELSE ARRAY[]::text[] END
  FROM public.events e
  WHERE upper(e.invite_code) = upper(trim(p_code))
  LIMIT 1
$$;
