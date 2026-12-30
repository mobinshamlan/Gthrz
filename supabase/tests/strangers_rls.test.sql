-- What a person sees of public events before and after signing in.
BEGIN;
SELECT plan(8);

INSERT INTO public.events (id, title, date_time, visibility, host_phone, invite_code)
VALUES ('70000000-0000-0000-0000-000000000001', 'TEST public', now() + interval '2 days', 'public', '+15550000001', 'STRNG1');

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SELECT is((SELECT title FROM public.events WHERE id = '70000000-0000-0000-0000-000000000001'), 'TEST public', 'a stranger sees a public event');
SELECT throws_ok($$SELECT host_phone FROM public.events$$, '42501', NULL, 'a stranger cannot read phone numbers of hosts');
SELECT throws_ok($$SELECT invite_code FROM public.events$$, '42501', NULL, 'a stranger cannot read invite codes');
SELECT is(public.get_event_by_invite_code('STRNG1') ->> 'title', 'TEST public', 'an invite opens before signing in');
SELECT is(public.get_event_by_invite_code('STRNG1') ? 'host_phone', false, 'an invite does not give away the phone number of the host');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"role":"authenticated","phone":"15550000001"}', true);
SELECT is((SELECT host_phone FROM public.events WHERE id = '70000000-0000-0000-0000-000000000001'), '+15550000001', 'the app can still tell who the host is');
SELECT is((SELECT invite_code FROM public.events WHERE id = '70000000-0000-0000-0000-000000000001'), 'STRNG1', 'the host still has the invite code');

SELECT is(public.get_event_by_invite_code('STRNG1') ->> 'host_phone', '+15550000001', 'the invite still names the host after signing in');

SELECT * FROM finish();
ROLLBACK;
