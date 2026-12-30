-- Counts how often one person uses something that costs money or disturbs others, per day.
-- Only the server functions can count; keys are hashed, so phone numbers are not readable here.
CREATE TABLE private.daily_uses (
  day date NOT NULL DEFAULT current_date,
  key text NOT NULL,
  uses integer NOT NULL DEFAULT 1,
  PRIMARY KEY (day, key)
);
ALTER TABLE private.daily_uses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.daily_uses FROM PUBLIC, anon, authenticated;

-- True while the person is within the limit.
CREATE FUNCTION public.take_daily_use(p_key text, p_limit integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
DECLARE
  v_uses integer;
BEGIN
  DELETE FROM private.daily_uses WHERE day < current_date;
  INSERT INTO private.daily_uses AS d (key) VALUES (md5(p_key))
  ON CONFLICT (day, key) DO UPDATE SET uses = d.uses + 1
  RETURNING d.uses INTO v_uses;
  RETURN v_uses <= p_limit;
END
$$;

REVOKE ALL ON FUNCTION public.take_daily_use(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.take_daily_use(text, integer) TO service_role;
