CREATE OR REPLACE FUNCTION public.has_pro_access()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.licenses l
      WHERE l.user_id = auth.uid()
        AND l.status = 'active'
        AND (l.current_period_end IS NULL OR l.current_period_end > now())
    )
    OR EXISTS (
      SELECT 1 FROM auth.users u
      WHERE u.id = auth.uid()
        AND u.created_at > now() - interval '7 days'
    )
  );
$$;
REVOKE ALL ON FUNCTION public.has_pro_access() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_pro_access() TO authenticated, service_role;

DROP POLICY "own insert" ON public.shows;
CREATE POLICY "own insert" ON public.shows FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.has_pro_access());

DROP POLICY "own update" ON public.shows;
CREATE POLICY "own update" ON public.shows FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.shows_require_pro()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Signed-in users without Pro or trial may only change the phone link code.
  IF auth.uid() IS NOT NULL
     AND (NEW.name IS DISTINCT FROM OLD.name OR NEW.data IS DISTINCT FROM OLD.data
          OR NEW.user_id IS DISTINCT FROM OLD.user_id)
     AND NOT public.has_pro_access() THEN
    RAISE EXCEPTION 'Cloud saving requires an active Pro license or trial' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.shows_require_pro() FROM public, anon, authenticated;

CREATE TRIGGER shows_require_pro BEFORE UPDATE ON public.shows
  FOR EACH ROW EXECUTE FUNCTION public.shows_require_pro();