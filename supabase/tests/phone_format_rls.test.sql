-- Login tokens carry the phone without a plus; stored rows carry it with one.
BEGIN;
SELECT plan(8);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"role":"authenticated","phone":"15550000001"}', true);
SELECT lives_ok(
  $$INSERT INTO public.events (id, title, date_time, visibility, host_phone, invite_code)
    VALUES ('30000000-0000-0000-0000-000000000001', 'TEST phone', now() + interval '2 days', 'private', '+15550000001', 'PHONE1')$$,
  'a signed-in host can create an event'
);
SELECT throws_ok(
  $$INSERT INTO public.events (title, date_time, visibility, host_phone, invite_code)
    VALUES ('TEST other host', now() + interval '2 days', 'private', '+15550000009', 'PHONE2')$$,
  '42501', NULL,
  'nobody can create an event for another phone'
);
SELECT lives_ok(
  $$INSERT INTO public.profiles (phone, full_name) VALUES ('+15550000001', 'TEST Host')$$,
  'a signed-in user can save their profile'
);
SELECT lives_ok(
  $$INSERT INTO public.user_push_tokens (user_phone, expo_push_token) VALUES ('+15550000001', 'TEST-token')$$,
  'a signed-in user can save their push token'
);

SELECT set_config('request.jwt.claims', '{"role":"authenticated","phone":"15550000002"}', true);
SELECT is(
  public.request_event_rsvp('30000000-0000-0000-0000-000000000001', 'going', 'PHONE1'),
  'going',
  'a guest can join with an invite code'
);
SELECT is(
  (SELECT user_phone FROM public.rsvps WHERE event_id = '30000000-0000-0000-0000-000000000001'),
  '+15550000002',
  'the RSVP is saved in the format the app reads'
);
SELECT is(
  (SELECT count(*)::integer FROM public.user_push_tokens), 0,
  'a user cannot read another user''s push token'
);
RESET ROLE;

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon","phone":""}', true);
SELECT ok(private.current_phone() IS NULL, 'a token without a phone matches nobody');

SELECT * FROM finish();
ROLLBACK;
