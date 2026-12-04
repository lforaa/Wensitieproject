/*
  # Admin paneli: harita bölgeleri/noktaları (map_zones)

  - map_zones: admin'in haritada çizdiği nokta veya bölge (renk + tür ile)
  - is_admin(): RLS özyineleme hatasını önleyen güvenli fonksiyon
  - news / profiles kuralları is_admin() kullanacak şekilde düzeltildi
*/

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND role = 'admin');
$$;
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- profiles / news kuralları
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON profiles;
CREATE POLICY "profiles_select_own_or_admin" ON profiles FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "news_select_public" ON news;
CREATE POLICY "news_select_public" ON news FOR SELECT TO anon, authenticated
USING (status = 'approved' OR public.is_admin());

DROP POLICY IF EXISTS "news_insert_auth" ON news;
CREATE POLICY "news_insert_auth" ON news FOR INSERT TO authenticated
WITH CHECK ((source_type IN ('user','x') AND status = 'pending') OR public.is_admin());

DROP POLICY IF EXISTS "news_update_auth" ON news;
CREATE POLICY "news_update_auth" ON news FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

-- map_zones
CREATE TABLE IF NOT EXISTS map_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('point','area')),
  zone_type text NOT NULL DEFAULT 'other',
  title text NOT NULL,
  description text,
  color text NOT NULL DEFAULT '#e07a5f',
  geometry jsonb NOT NULL,
  province_code text REFERENCES provinces(code),
  news_id uuid REFERENCES news(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','ended','draft')),
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS map_zones_status_idx ON map_zones(status);

ALTER TABLE map_zones ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON map_zones TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON map_zones TO authenticated;

DROP POLICY IF EXISTS "map_zones_select_public" ON map_zones;
CREATE POLICY "map_zones_select_public" ON map_zones FOR SELECT TO anon, authenticated
USING (status IN ('active','ended') OR public.is_admin());

DROP POLICY IF EXISTS "map_zones_insert_admin" ON map_zones;
CREATE POLICY "map_zones_insert_admin" ON map_zones FOR INSERT TO authenticated
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "map_zones_update_admin" ON map_zones;
CREATE POLICY "map_zones_update_admin" ON map_zones FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "map_zones_delete_admin" ON map_zones;
CREATE POLICY "map_zones_delete_admin" ON map_zones FOR DELETE TO authenticated
USING (public.is_admin());