-- A host could only read the name of guests who are already going, and not even those when
-- names or photos are hidden from other guests. People asking to join showed as phone numbers.
-- Hosts now see the name and photo of everyone who answered one of their own events.
-- Only the guest creates their own answer, so a host cannot use this to look people up.
CREATE POLICY profiles_read_guests_of_my_events
  ON public.profiles FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.rsvps r
      JOIN public.events e ON e.id = r.event_id
      WHERE r.user_phone = profiles.phone
        AND e.host_phone = private.current_phone()
    )
  );
