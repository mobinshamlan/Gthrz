-- Enforce event privacy in Postgres. App settings alone are not an access boundary.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO anon, authenticated;

CREATE OR REPLACE FUNCTION private.current_phone()
RETURNS text
LANGUAGE sql
STABLE
SET search_path = pg_catalog, auth
AS $$
  SELECT NULLIF(auth.jwt() ->> 'phone', '')
$$;

CREATE OR REPLACE FUNCTION private.is_event_host(p_event_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.events e
    WHERE e.id = p_event_id AND e.host_phone = private.current_phone()
  )
$$;

CREATE OR REPLACE FUNCTION private.can_view_guest_list(p_event_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.events e
    WHERE e.id = p_event_id
      AND (
        e.host_phone = private.current_phone()
        OR (
          NOT e.hide_guest_names AND NOT e.hide_guest_avatars
          AND EXISTS (
            SELECT 1 FROM public.rsvps viewer
            WHERE viewer.event_id = e.id
              AND viewer.user_phone = private.current_phone()
              AND viewer.status = 'going'
          )
        )
      )
  )
$$;

REVOKE ALL ON FUNCTION private.current_phone() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_event_host(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.can_view_guest_list(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.current_phone() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION private.is_event_host(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_view_guest_list(uuid) TO authenticated;

-- Remove every old policy on these tables so an earlier permissive policy cannot OR
-- around the new rules. Policies for storage buckets are intentionally unaffected.
DO $$
DECLARE p record;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('events', 'rsvps', 'event_contributions', 'profiles')
  LOOP
    EXECUTE format('DROP POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
  END LOOP;
END
$$;

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rsvps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY events_read_visible
  ON public.events FOR SELECT TO anon, authenticated
  USING (
    (visibility = 'public' AND status = 'active')
    OR host_phone = private.current_phone()
    OR EXISTS (
      SELECT 1 FROM public.rsvps r
      WHERE r.event_id = events.id AND r.user_phone = private.current_phone()
    )
  );

CREATE POLICY events_insert_as_host
  ON public.events FOR INSERT TO authenticated
  WITH CHECK (host_phone = private.current_phone());

CREATE POLICY events_update_as_host
  ON public.events FOR UPDATE TO authenticated
  USING (host_phone = private.current_phone())
  WITH CHECK (host_phone = private.current_phone());

CREATE POLICY events_delete_as_host
  ON public.events FOR DELETE TO authenticated
  USING (host_phone = private.current_phone());

CREATE POLICY rsvps_read_self_host_or_visible_roster
  ON public.rsvps FOR SELECT TO authenticated
  USING (
    user_phone = private.current_phone()
    OR private.is_event_host(event_id)
    OR private.can_view_guest_list(event_id)
  );

CREATE POLICY rsvps_insert_self
  ON public.rsvps FOR INSERT TO authenticated
  WITH CHECK (
    user_phone = private.current_phone()
    AND EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = event_id
        AND e.visibility = 'public'
        AND (NOT e.approval_required OR status = 'pending')
    )
    AND declined_by_host = false
  );

CREATE POLICY rsvps_update_self_or_host
  ON public.rsvps FOR UPDATE TO authenticated
  USING (user_phone = private.current_phone() OR private.is_event_host(event_id))
  WITH CHECK (
    (user_phone = private.current_phone() AND declined_by_host = false)
    OR private.is_event_host(event_id)
  );

CREATE POLICY rsvps_delete_self_or_host
  ON public.rsvps FOR DELETE TO authenticated
  USING (user_phone = private.current_phone() OR private.is_event_host(event_id));

CREATE OR REPLACE FUNCTION private.guard_rsvp_identity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  IF OLD.user_phone = private.current_phone()
     AND NOT private.is_event_host(OLD.event_id) THEN
    IF NEW.event_id <> OLD.event_id
       OR NEW.user_phone <> OLD.user_phone
       OR NEW.declined_by_host THEN
      RAISE EXCEPTION 'Users can only change their own RSVP';
    END IF;
    IF NEW.status = 'going' AND EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = NEW.event_id AND e.approval_required
    ) THEN
      RAISE EXCEPTION 'Host approval is required';
    END IF;
  END IF;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS guard_rsvp_identity ON public.rsvps;
CREATE TRIGGER guard_rsvp_identity
  BEFORE UPDATE ON public.rsvps
  FOR EACH ROW EXECUTE FUNCTION private.guard_rsvp_identity();
REVOKE ALL ON FUNCTION private.guard_rsvp_identity() FROM PUBLIC;

CREATE POLICY contributions_read_host_or_going_guest
  ON public.event_contributions FOR SELECT TO authenticated
  USING (
    private.is_event_host(event_id)
    OR EXISTS (
      SELECT 1 FROM public.rsvps r
      WHERE r.event_id = event_contributions.event_id
        AND r.user_phone = private.current_phone() AND r.status = 'going'
    )
  );

CREATE POLICY contributions_insert_host_or_going_guest
  ON public.event_contributions FOR INSERT TO authenticated
  WITH CHECK (
    private.is_event_host(event_id)
    OR EXISTS (
      SELECT 1 FROM public.rsvps r
      WHERE r.event_id = event_contributions.event_id
        AND r.user_phone = private.current_phone() AND r.status = 'going'
    )
  );

CREATE POLICY contributions_update_host_or_going_guest
  ON public.event_contributions FOR UPDATE TO authenticated
  USING (
    private.is_event_host(event_id)
    OR EXISTS (
      SELECT 1 FROM public.rsvps r
      WHERE r.event_id = event_contributions.event_id
        AND r.user_phone = private.current_phone() AND r.status = 'going'
    )
  )
  WITH CHECK (
    private.is_event_host(event_id)
    OR EXISTS (
      SELECT 1 FROM public.rsvps r
      WHERE r.event_id = event_contributions.event_id
        AND r.user_phone = private.current_phone() AND r.status = 'going'
    )
    OR assigned_user_phone IS NULL
  );

CREATE POLICY contributions_delete_host_or_going_guest
  ON public.event_contributions FOR DELETE TO authenticated
  USING (
    private.is_event_host(event_id)
    OR EXISTS (
      SELECT 1 FROM public.rsvps r
      WHERE r.event_id = event_contributions.event_id
        AND r.user_phone = private.current_phone() AND r.status = 'going'
    )
  );

CREATE OR REPLACE FUNCTION private.guard_contribution_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  IF NOT private.is_event_host(OLD.event_id)
     AND NOT EXISTS (
       SELECT 1 FROM public.rsvps r
       WHERE r.event_id = OLD.event_id
         AND r.user_phone = private.current_phone() AND r.status = 'going'
     ) THEN
    IF OLD.assigned_user_phone IS DISTINCT FROM private.current_phone()
       OR NEW.assigned_user_phone IS NOT NULL
       OR NEW.event_id <> OLD.event_id
       OR NEW.title <> OLD.title
       OR NEW.status <> OLD.status THEN
      RAISE EXCEPTION 'Only the host or an approved guest can manage contributions';
    END IF;
  END IF;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS guard_contribution_update ON public.event_contributions;
CREATE TRIGGER guard_contribution_update
  BEFORE UPDATE ON public.event_contributions
  FOR EACH ROW EXECUTE FUNCTION private.guard_contribution_update();
REVOKE ALL ON FUNCTION private.guard_contribution_update() FROM PUBLIC;

CREATE POLICY profiles_read_self_or_visible_event_peers
  ON public.profiles FOR SELECT TO authenticated
  USING (
    phone = private.current_phone()
    OR EXISTS (
      SELECT 1
      FROM public.rsvps target
      JOIN public.events e ON e.id = target.event_id
      WHERE target.user_phone = profiles.phone
        AND target.status = 'going'
        AND NOT e.hide_guest_names AND NOT e.hide_guest_avatars
        AND (
          e.host_phone = private.current_phone()
          OR EXISTS (
            SELECT 1 FROM public.rsvps viewer
            WHERE viewer.event_id = e.id
              AND viewer.user_phone = private.current_phone()
              AND viewer.status = 'going'
          )
        )
    )
  );

CREATE POLICY profiles_insert_self
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (phone = private.current_phone());

CREATE POLICY profiles_update_self
  ON public.profiles FOR UPDATE TO authenticated
  USING (phone = private.current_phone())
  WITH CHECK (phone = private.current_phone());

-- Exact address and coordinates never travel through the ordinary events SELECT grant.
REVOKE SELECT ON public.events FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id, title, date_time, location, details, capacity, created_at, visibility,
  host_phone, host_name, approval_required, event_type, invite_code, cover_key,
  cover_url, lineup, location_visibility, location_reveal_hours,
  reveal_hours_before, location_name, show_guest_avatars, hide_guest_names,
  hide_guest_avatars, status, cancellation_reason, dress_code, audience,
  allow_plus_one, price_currency, price_amount, price_mode, location_exact_audience
) ON public.events TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_event_by_invite_code(p_code text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT to_jsonb(e) - 'location_address' - 'location_lat' - 'location_lng'
  FROM public.events e
  WHERE upper(e.invite_code) = upper(trim(p_code))
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.get_event_exact_location(p_event_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
  SELECT jsonb_build_object(
    'location_address', e.location_address,
    'location_lat', e.location_lat,
    'location_lng', e.location_lng
  )
  FROM public.events e
  WHERE e.id = p_event_id
    AND (
      e.host_phone = private.current_phone()
      OR (
        e.location_exact_audience = 'all_viewers'
        AND e.visibility = 'public'
        AND (e.location_visibility IS DISTINCT FROM 'reveal'
          OR (e.reveal_hours_before > 0 AND now() >= e.date_time - make_interval(hours => e.reveal_hours_before)))
      )
      OR (
        EXISTS (
          SELECT 1 FROM public.rsvps r
          WHERE r.event_id = e.id AND r.user_phone = private.current_phone() AND r.status = 'going'
        )
        AND (e.location_visibility IS DISTINCT FROM 'reveal'
          OR (e.reveal_hours_before > 0 AND now() >= e.date_time - make_interval(hours => e.reveal_hours_before)))
      )
    )
$$;

REVOKE ALL ON FUNCTION public.get_event_by_invite_code(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_event_by_invite_code(text) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.get_event_exact_location(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_event_exact_location(uuid) TO anon, authenticated;

-- RSVP creation is a narrow invitation capability: the event UUID is only obtained
-- after a valid invite code lookup. Authenticated identity comes from the JWT phone.
CREATE OR REPLACE FUNCTION public.request_event_rsvp(p_event_id uuid, p_status text, p_invite_code text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  e public.events%ROWTYPE;
  v_status text;
  v_phone text := private.current_phone();
BEGIN
  IF v_phone IS NULL THEN RAISE EXCEPTION 'Sign in to RSVP'; END IF;
  IF p_status NOT IN ('going', 'maybe', 'cant') THEN RAISE EXCEPTION 'Invalid RSVP status'; END IF;
  SELECT * INTO e FROM public.events WHERE id = p_event_id;
  IF NOT FOUND OR e.status = 'cancelled' THEN RAISE EXCEPTION 'Event is unavailable'; END IF;
  IF e.date_time < now() THEN RAISE EXCEPTION 'Event has already passed'; END IF;
  IF e.visibility = 'private'
    AND NOT private.is_event_host(e.id)
    AND NOT EXISTS (SELECT 1 FROM public.rsvps r WHERE r.event_id = e.id AND r.user_phone = v_phone)
    AND upper(e.invite_code) IS DISTINCT FROM upper(trim(coalesce(p_invite_code, '')))
  THEN RAISE EXCEPTION 'Invite required'; END IF;
  v_status := CASE WHEN p_status = 'going' AND e.approval_required THEN 'pending' ELSE p_status END;
  INSERT INTO public.rsvps (event_id, user_phone, status, plus_one, declined_by_host)
  VALUES (e.id, v_phone, v_status, false, false)
  ON CONFLICT (event_id, user_phone) DO UPDATE
    SET status = EXCLUDED.status,
        plus_one = CASE WHEN EXCLUDED.status = 'going' THEN public.rsvps.plus_one ELSE false END,
        declined_by_host = false;
  RETURN v_status;
END
$$;

REVOKE ALL ON FUNCTION public.request_event_rsvp(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_event_rsvp(uuid, text, text) TO authenticated;

COMMENT ON COLUMN public.events.location_address IS
  'Only returned by get_event_exact_location after host, audience, and reveal-time checks.';
