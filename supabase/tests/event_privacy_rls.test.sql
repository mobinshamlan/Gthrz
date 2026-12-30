BEGIN;
SELECT plan(29);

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
RESET ROLE;

-- Hand-typed addresses. The app sends the typed text as the place name, with no map pin.
INSERT INTO public.events (
  id, title, date_time, visibility, host_phone, invite_code, location, location_name,
  location_address, location_lat, location_lng,
  location_visibility, reveal_hours_before, location_exact_audience
) VALUES
  ('10000000-0000-0000-0000-000000000003', 'Typed address', now() + interval '2 days', 'private', '+15550000001', 'TYPE01', '7 Typed Street', '7 Typed Street', NULL, NULL, NULL, 'reveal', 1, 'going_only'),
  ('10000000-0000-0000-0000-000000000004', 'Typed public', now() + interval '2 days', 'public', '+15550000001', 'TYPE02', '8 Typed Street', '8 Typed Street', NULL, NULL, NULL, 'reveal', 1, 'all_viewers'),
  ('10000000-0000-0000-0000-000000000005', 'Searched place', now() + interval '2 days', 'public', '+15550000001', 'SRCH01', 'City Park', 'City Park', 'Hittin, Riyadh', 24.0, 46.0, 'reveal', 1, 'all_viewers');

-- Rows saved before the typed-address rule existed, then the same backfill as the migration.
ALTER TABLE public.events DISABLE TRIGGER protect_typed_address;
INSERT INTO public.events (
  id, title, date_time, visibility, host_phone, invite_code, location, location_name,
  location_address, location_visibility, reveal_hours_before, location_exact_audience
) VALUES
  ('10000000-0000-0000-0000-000000000006', 'Old typed', now() + interval '2 days', 'private', '+15550000001', 'OLD001', '9 Old Street', '9 Old Street', NULL, 'reveal', 1, 'going_only'),
  ('10000000-0000-0000-0000-000000000007', 'Old location column', now() + interval '2 days', 'private', '+15550000001', 'OLD002', '10 Old Street', NULL, NULL, 'reveal', 1, 'going_only'),
  ('10000000-0000-0000-0000-000000000008', 'Old name and address', now() + interval '2 days', 'private', '+15550000001', 'OLD003', 'Villa 11', 'Villa 11', 'Olaya, Riyadh', 'reveal', 1, 'going_only');
ALTER TABLE public.events ENABLE TRIGGER protect_typed_address;
UPDATE public.events
SET location_name = location_name
WHERE location IS NOT NULL OR location_name IS NOT NULL;

INSERT INTO public.rsvps (event_id, user_phone, status)
SELECT id, '+15550000002', 'going' FROM public.events
WHERE invite_code IN ('TYPE01', 'OLD001', 'OLD002', 'OLD003');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"role":"authenticated","phone":"+15550000002"}', true);
SELECT results_eq(
  $$SELECT invite_code, location, location_name, location_is_typed FROM public.events
    WHERE invite_code IN ('TYPE01', 'TYPE02', 'OLD001', 'OLD002', 'OLD003') ORDER BY invite_code$$,
  $$VALUES ('OLD001', NULL::text, NULL::text, true), ('OLD002', NULL, NULL, true),
           ('OLD003', NULL, NULL, true), ('TYPE01', NULL, NULL, true), ('TYPE02', NULL, NULL, true)$$,
  'a guest sees that an address was typed, but not its text'
);
SELECT is(
  (SELECT count(*)::integer FROM public.events e
   WHERE concat_ws(' ', e.title, e.location, e.location_name, e.details) ~ '(Typed|Old) Street|Villa'),
  0,
  'no readable event column contains a typed address'
);
SELECT ok(
  public.get_event_by_invite_code('TYPE01')::text NOT LIKE '%Typed Street%',
  'invite code lookup does not return a typed address'
);
SELECT is(
  public.get_event_by_invite_code('TYPE01') ->> 'location_is_typed', 'true',
  'invite code lookup says there is an address to come'
);
SELECT ok(
  public.get_event_exact_location('10000000-0000-0000-0000-000000000003') IS NULL,
  'a going guest cannot read a typed address before reveal time'
);
SELECT ok(
  public.get_event_exact_location('10000000-0000-0000-0000-000000000004') IS NULL,
  'a viewer of a public event cannot read a typed address before reveal time'
);
SELECT ok(
  public.get_event_exact_location('10000000-0000-0000-0000-000000000006') IS NULL,
  'a guest cannot read an older typed address before reveal time'
);
SELECT results_eq(
  $$SELECT location, location_name, location_is_typed FROM public.events WHERE invite_code = 'SRCH01'$$,
  $$VALUES ('City Park'::text, 'City Park'::text, false)$$,
  'a place picked from search keeps its public name'
);
SELECT throws_ok(
  $$SELECT id FROM public.events WHERE location_address LIKE '7 Typed%'$$,
  '42501', NULL,
  'a guest cannot search events by the hidden address'
);

SELECT set_config('request.jwt.claims', '{"role":"authenticated","phone":"+15550000001"}', true);
SELECT is(
  public.get_event_exact_location('10000000-0000-0000-0000-000000000003') ->> 'location_address',
  '7 Typed Street',
  'the host can read a typed address before the reveal time'
);
SELECT is(
  public.get_event_exact_location('10000000-0000-0000-0000-000000000006') ->> 'location_address',
  '9 Old Street',
  'the host keeps an older typed address'
);
SELECT is(
  public.get_event_exact_location('10000000-0000-0000-0000-000000000007') ->> 'location_address',
  '10 Old Street',
  'the host keeps an address stored only in the old location column'
);
SELECT is(
  public.get_event_exact_location('10000000-0000-0000-0000-000000000008') ->> 'location_address',
  'Villa 11, Olaya, Riyadh',
  'an older typed name and address are both kept'
);
-- The host edits: replaces a searched place with typed text, and saves another event unchanged.
UPDATE public.events
SET location = '12 Edited Street', location_name = '12 Edited Street',
    location_address = NULL, location_lat = NULL, location_lng = NULL
WHERE invite_code = 'SRCH01';
UPDATE public.events SET title = 'Renamed' WHERE invite_code = 'TYPE01';
SELECT is(
  public.get_event_exact_location('10000000-0000-0000-0000-000000000003') ->> 'location_address',
  '7 Typed Street',
  'an unrelated edit keeps the typed address'
);

SELECT set_config('request.jwt.claims', '{"role":"authenticated","phone":"+15550000002"}', true);
SELECT results_eq(
  $$SELECT location, location_name FROM public.events WHERE invite_code = 'SRCH01'$$,
  $$VALUES (NULL::text, NULL::text)$$,
  'changing a searched place to a typed address hides it'
);
RESET ROLE;

UPDATE public.events SET date_time = now() + interval '30 minutes'
WHERE invite_code IN ('TYPE01', 'TYPE02', 'OLD001');
SET LOCAL ROLE authenticated;
SELECT is(
  public.get_event_exact_location('10000000-0000-0000-0000-000000000003') ->> 'location_address',
  '7 Typed Street',
  'a going guest can read a typed address after reveal time'
);
SELECT is(
  public.get_event_exact_location('10000000-0000-0000-0000-000000000006') ->> 'location_address',
  '9 Old Street',
  'a going guest can read an older typed address after reveal time'
);
SELECT set_config('request.jwt.claims', '{"role":"authenticated","phone":"+15550000005"}', true);
SELECT is(
  public.get_event_exact_location('10000000-0000-0000-0000-000000000004') ->> 'location_address',
  '8 Typed Street',
  'any viewer can read a public typed address after reveal time when the host allows it'
);
SELECT ok(
  public.get_event_exact_location('10000000-0000-0000-0000-000000000003') IS NULL,
  'a stranger cannot read a private typed address after reveal time'
);
RESET ROLE;

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SELECT ok(
  public.get_event_by_invite_code('TYPE01')::text NOT LIKE '%Typed Street%',
  'an anonymous invite code lookup does not return a typed address'
);

SELECT * FROM finish();
ROLLBACK;
