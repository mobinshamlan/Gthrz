-- Photos can only be added, by a signed-in person, in their own folder.
BEGIN;
SELECT plan(9);

INSERT INTO storage.objects (bucket_id, name) VALUES ('avatars', '60000000-0000-0000-0000-000000000001/TEST-old.jpg');

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SELECT is((SELECT count(*)::int FROM storage.objects), 0, 'a stranger cannot list photos');
SELECT throws_ok($$INSERT INTO storage.objects (bucket_id, name) VALUES ('avatars', 'TEST-stranger.jpg')$$, '42501', NULL, 'a stranger cannot add a profile photo');
SELECT throws_ok($$INSERT INTO storage.objects (bucket_id, name) VALUES ('event-covers', 'TEST-stranger.jpg')$$, '42501', NULL, 'a stranger cannot add an event photo');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"60000000-0000-0000-0000-000000000002","phone":"15550000002"}', true);
SELECT is((SELECT count(*)::int FROM storage.objects), 0, 'a signed-in person cannot list photos');
SELECT lives_ok($$INSERT INTO storage.objects (bucket_id, name) VALUES ('avatars', '60000000-0000-0000-0000-000000000002/TEST-me.jpg')$$, 'a person adds their own profile photo');
SELECT lives_ok($$INSERT INTO storage.objects (bucket_id, name) VALUES ('event-covers', '60000000-0000-0000-0000-000000000002/TEST-cover.jpg')$$, 'a person adds an event photo');
SELECT throws_ok($$INSERT INTO storage.objects (bucket_id, name) VALUES ('avatars', '60000000-0000-0000-0000-000000000001/TEST-new.jpg')$$, '42501', NULL, 'nobody adds a photo to another person''s folder');
SELECT throws_ok($$INSERT INTO storage.objects (bucket_id, name) VALUES ('avatars', 'TEST-loose.jpg')$$, '42501', NULL, 'a photo needs a folder');

UPDATE storage.objects SET name = '60000000-0000-0000-0000-000000000001/TEST-swapped.jpg' WHERE bucket_id = 'avatars';
RESET ROLE;
SELECT is((SELECT count(*)::int FROM storage.objects WHERE name LIKE '%TEST-swapped.jpg'), 0, 'nobody replaces a photo that is already there');

SELECT * FROM finish();
ROLLBACK;
