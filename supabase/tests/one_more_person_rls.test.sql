-- Guests the host approved can bring one more person, and nothing else opens up.
BEGIN;
SELECT plan(6);

INSERT INTO public.events (id, title, date_time, visibility, host_phone, invite_code, approval_required, allow_plus_one)
VALUES
  ('40000000-0000-0000-0000-000000000001', 'TEST allows one more', now() + interval '2 days', 'private', '+15550000001', 'PLUS01', true, true),
  ('40000000-0000-0000-0000-000000000002', 'TEST no extras', now() + interval '2 days', 'private', '+15550000001', 'PLUS02', true, false);
INSERT INTO public.rsvps (event_id, user_phone, status) VALUES
  ('40000000-0000-0000-0000-000000000001', '+15550000002', 'going'),
  ('40000000-0000-0000-0000-000000000002', '+15550000002', 'going'),
  ('40000000-0000-0000-0000-000000000001', '+15550000003', 'pending');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"role":"authenticated","phone":"15550000002"}', true);
SELECT lives_ok(
  $$UPDATE public.rsvps SET plus_one = true WHERE event_id = '40000000-0000-0000-0000-000000000001'$$,
  'an approved guest can bring one more person'
);
SELECT is(
  (SELECT plus_one FROM public.rsvps WHERE event_id = '40000000-0000-0000-0000-000000000001' AND user_phone = '+15550000002'),
  true, 'the extra person is saved'
);
SELECT lives_ok(
  $$UPDATE public.rsvps SET plus_one = false WHERE event_id = '40000000-0000-0000-0000-000000000001'$$,
  'they can change their mind'
);
SELECT throws_ok(
  $$UPDATE public.rsvps SET plus_one = true WHERE event_id = '40000000-0000-0000-0000-000000000002'$$,
  'P0001', 'The host does not allow extra guests',
  'nobody can add an extra person when the host does not allow it'
);

SELECT set_config('request.jwt.claims', '{"role":"authenticated","phone":"15550000003"}', true);
SELECT throws_ok(
  $$UPDATE public.rsvps SET status = 'going' WHERE event_id = '40000000-0000-0000-0000-000000000001'$$,
  'P0001', 'Host approval is required',
  'a waiting guest still cannot approve themselves'
);
SELECT is(
  (SELECT status FROM public.rsvps WHERE event_id = '40000000-0000-0000-0000-000000000001' AND user_phone = '+15550000003'),
  'pending', 'they are still waiting'
);

SELECT * FROM finish();
ROLLBACK;
