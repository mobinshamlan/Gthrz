-- Daily limits for the planner and notifications.
BEGIN;
SELECT plan(5);

SET LOCAL ROLE authenticated;
SELECT throws_ok($$SELECT public.take_daily_use('TEST a', 100)$$, '42501', NULL, 'people cannot touch the counter');

SET LOCAL ROLE service_role;
SELECT is(public.take_daily_use('TEST a', 2), true, 'the first use is allowed');
SELECT is(public.take_daily_use('TEST a', 2), true, 'the last use within the limit is allowed');
SELECT is(public.take_daily_use('TEST a', 2), false, 'one more is refused');
SELECT is(public.take_daily_use('TEST b', 2), true, 'other people are not affected');

SELECT * FROM finish();
ROLLBACK;
