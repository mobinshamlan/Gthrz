BEGIN;
SELECT plan(9);

INSERT INTO public.events (
  id, title, date_time, visibility, host_phone, invite_code,
  hide_guest_names, hide_guest_avatars, location_address, location_lat, location_lng,
  location_visibility, reveal_hours_before, location_exact_audience
) VALUES
  ('10000000-0000-0000-0000-000000000001', 'Private test', now() + interval '2 days', 'private', '+15550000001', 'PRIV01', true, true, '12 Secret Road', 24.0, 46.0, 'reveal', 1, 'going_only'),
  ('10000000-0000-0000-0000-000000000002', 'Public test', now() + interval '2 days', 'public', '+15550000003', 'PUB001', false, false, 'Public venue', 25.0, 47.0, 'now', NULL, 'all_viewers');

INSERT INTO public.rsvps (event_id, user_phone, status, plus_one, declined_by_host)
VALUES
  ('10000000-0000-0000-0000-000000000001', '+15550000002', 'going', false, false),
  ('10000000-0000-0000-0000-000000000001', '+15550000004', 'going', false, false);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"role":"authenticated","phone":"+15550000002"}', true);
SELECT is(
  (SELECT count(*)::integer FROM public.events WHERE id = '10000000-0000-0000-0000-000000000001'),
  1,
  'a guest with an RSVP can read their private event'
);
SELECT is(
  (SELECT count(*)::integer FROM public.rsvps WHERE event_id = '10000000-0000-0000-0000-000000000001'),
  1,
  'hidden guest names and avatars hide other RSVP rows'
);
SELECT ok(
  public.get_event_exact_location('10000000-0000-0000-0000-000000000001') IS NULL,
  'a guest cannot read exact location before reveal time'
);
SELECT ok(
  NOT has_column_privilege('authenticated', 'public.events', 'location_address', 'SELECT'),
  'exact address is not selectable from the events table'
);
RESET ROLE;

UPDATE public.events
SET date_time = now() + interval '30 minutes'
WHERE id = '10000000-0000-0000-0000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"role":"authenticated","phone":"+15550000002"}', true);
SELECT is(
  public.get_event_exact_location('10000000-0000-0000-0000-000000000001') ->> 'location_address',
  '12 Secret Road',
  'an approved guest can read exact location after reveal time'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"role":"authenticated","phone":"+15550000001"}', true);
SELECT is(
  public.get_event_exact_location('10000000-0000-0000-0000-000000000001') ->> 'location_address',
  '12 Secret Road',
  'the host can read exact location before the reveal time'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"role":"authenticated","phone":"+15550000005"}', true);
SELECT is(
  (SELECT count(*)::integer FROM public.events WHERE id = '10000000-0000-0000-0000-000000000001'),
  0,
  'a stranger cannot read a private event'
);
RESET ROLE;

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SELECT is(
  (SELECT count(*)::integer FROM public.events WHERE id = '10000000-0000-0000-0000-000000000001'),
  0,
  'anonymous users cannot read a private event'
);
SELECT ok(
  NOT (public.get_event_by_invite_code('PRIV01') ? 'location_address'),
  'invite code lookup does not return exact location columns'
);

SELECT * FROM finish();
ROLLBACK;
