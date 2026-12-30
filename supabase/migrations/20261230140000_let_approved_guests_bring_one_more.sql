-- A guest the host already approved could not say they bring one more person: the approval
-- check ran on every change to a "going" answer, not only when someone starts going.
-- It now runs only then, and an extra guest is refused when the host does not allow one.
CREATE OR REPLACE FUNCTION private.guard_rsvp_identity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  IF OLD.user_phone = private.current_phone()
     AND NOT private.is_event_host(OLD.event_id) THEN
    IF NEW.event_id <> OLD.event_id
       OR NEW.user_phone <> OLD.user_phone
       OR NEW.declined_by_host THEN
      RAISE EXCEPTION 'Users can only change their own RSVP';
    END IF;
    IF NEW.status = 'going' AND OLD.status IS DISTINCT FROM 'going' AND EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = NEW.event_id AND e.approval_required
    ) THEN
      RAISE EXCEPTION 'Host approval is required';
    END IF;
    IF NEW.plus_one IS TRUE AND OLD.plus_one IS NOT TRUE AND NOT EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = NEW.event_id AND e.allow_plus_one
    ) THEN
      RAISE EXCEPTION 'The host does not allow extra guests';
    END IF;
  END IF;
  RETURN NEW;
END
$$;
