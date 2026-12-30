-- Hosts see who is asking to join their own event. Nobody else sees more than before.
BEGIN;
SELECT plan(6);

INSERT INTO public.events (id, title, date_time, visibility, host_phone, invite_code, approval_required, hide_guest_names)
VALUES
  ('50000000-0000-0000-0000-000000000001', 'TEST asking', now() + interval '2 days', 'private', '+15550000001', 'NAME01', true, true),
  ('50000000-0000-0000-0000-000000000002', 'TEST other host', now() + interval '2 days', 'public', '+15550000009', 'NAME02', false, false);
INSERT INTO public.profiles (phone, full_name) VALUES
  ('+15550000002', 'TEST Going'), ('+15550000003', 'TEST Asking'), ('+15550000004', 'TEST Stranger');
INSERT INTO public.rsvps (event_id, user_phone, status) VALUES
  ('50000000-0000-0000-0000-000000000001', '+15550000002', 'going'),
  ('50000000-0000-0000-0000-000000000001', '+15550000003', 'pending');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"role":"authenticated","phone":"15550000001"}', true);
SELECT is((SELECT full_name FROM public.profiles WHERE phone = '+15550000003'), 'TEST Asking', 'the host sees who is asking');
SELECT is((SELECT full_name FROM public.profiles WHERE phone = '+15550000002'), 'TEST Going', 'the host sees guests even when names are hidden from other guests');
SELECT is((SELECT count(*)::int FROM public.profiles WHERE phone = '+15550000004'), 0, 'the host cannot see someone who never answered');
SELECT throws_ok(
  $$INSERT INTO public.rsvps (event_id, user_phone, status) VALUES ('50000000-0000-0000-0000-000000000001', '+15550000004', 'pending')$$,
  '42501', NULL, 'the host cannot add an answer for someone to look them up'
);

SELECT set_config('request.jwt.claims', '{"role":"authenticated","phone":"15550000002"}', true);
SELECT is((SELECT count(*)::int FROM public.profiles WHERE phone = '+15550000003'), 0, 'another guest cannot see who is asking');
SELECT set_config('request.jwt.claims', '{"role":"authenticated","phone":"15550000009"}', true);
SELECT is((SELECT count(*)::int FROM public.profiles WHERE phone IN ('+15550000002', '+15550000003')), 0, 'another host sees nobody');

SELECT * FROM finish();
ROLLBACK;
