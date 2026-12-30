-- A hand-typed address has no map pin, and the app saves it as the place name.
-- location and location_name are readable by anyone who can open the event, so the typed
-- text skipped the audience and reveal-time checks. Keep it in location_address, which is
-- only returned by get_event_exact_location after those checks.

BEGIN;

-- Tells the app there is an address to come, without saying what it is.
ALTER TABLE public.events
  ADD COLUMN location_is_typed boolean GENERATED ALWAYS AS (
    location_address IS NOT NULL AND (location_lat IS NULL OR location_lng IS NULL)
  ) STORED;
GRANT SELECT (location_is_typed) ON public.events TO anon, authenticated;

CREATE OR REPLACE FUNCTION private.protect_typed_address()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  v_name text := NULLIF(btrim(NEW.location_name), '');
  v_location text := NULLIF(btrim(NEW.location), '');
  v_address text := NULLIF(btrim(NEW.location_address), '');
BEGIN
  IF v_name IS NOT NULL AND NEW.location_lat IS NOT NULL AND NEW.location_lng IS NOT NULL THEN
    -- Picked from search: the place name is public. The legacy column must not differ from it.
    NEW.location := NEW.location_name;
  ELSE
    -- Typed by hand: join the distinct parts so no text is lost, then clear the public columns.
    IF v_location = v_name THEN v_location := NULL; END IF;
    IF v_address = v_name OR v_address = v_location THEN v_address := NULL; END IF;
    NEW.location_address := NULLIF(concat_ws(', ', v_name, v_location, v_address), '');
    NEW.location_name := NULL;
    NEW.location := NULL;
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION private.protect_typed_address() FROM PUBLIC;

-- The rule lives in the database so older app versions and direct API writes are covered too.
CREATE TRIGGER protect_typed_address
  BEFORE INSERT OR UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION private.protect_typed_address();

-- Events saved before this migration: rewriting the row runs the trigger above.
UPDATE public.events
SET location_name = location_name
WHERE location IS NOT NULL OR location_name IS NOT NULL;

COMMENT ON COLUMN public.events.location_name IS
  'Public name of a place picked from search. Always null for a typed address.';
COMMENT ON COLUMN public.events.location_is_typed IS
  'True when the only location is a typed address, readable through get_event_exact_location.';

COMMIT;
