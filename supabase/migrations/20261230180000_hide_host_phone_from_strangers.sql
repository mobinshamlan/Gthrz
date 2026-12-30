-- Someone who has not signed in can still see that a public event exists, but no longer the
-- host's phone number or the invite code. The app reads events only after signing in.
REVOKE SELECT (host_phone, invite_code) ON public.events FROM anon;
