-- Photos: only signed-in people add them, each in a folder of their own, and nobody can list or
-- replace a file. Before, anyone could do all three without signing in, and profile photos were
-- named by phone number.
--
-- Showing a photo does not change: both buckets stay public, so its link keeps working.
-- New photos are saved as <user id>/<time>.jpg, and a changed photo is a new file.

DROP POLICY IF EXISTS "Avatar images are publicly readable" ON storage.objects;
DROP POLICY IF EXISTS "Public read access on avatars" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload avatar" ON storage.objects;
DROP POLICY IF EXISTS "Anon upload access on avatars" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can update avatar" ON storage.objects;
DROP POLICY IF EXISTS "Anon update access on avatars" ON storage.objects;
DROP POLICY IF EXISTS "Event covers are publicly readable" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload event cover" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can update event cover" ON storage.objects;

DROP POLICY IF EXISTS "People add photos to their own folder" ON storage.objects;
CREATE POLICY "People add photos to their own folder"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('avatars', 'event-covers')
    AND split_part(name, '/', 1) = (SELECT auth.uid())::text
    AND split_part(name, '/', 2) <> ''
  );

-- Pictures only, up to 10 MB each.
UPDATE storage.buckets
SET file_size_limit = 10485760,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id IN ('avatars', 'event-covers');
