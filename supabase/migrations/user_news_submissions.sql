/*
  Kullanıcı haber gönderimi (admin onaylı)

  1) Kullanıcı sadece "beklemede" haber ekleyebilir; yayınlama yetkisi adminde.
  2) Eski migration'lar (map_zones) news için INSERT/UPDATE yetkisini tablo seviyesine
     geri açmıştı; bu dosya yetkileri kolon seviyesine indirir.
  3) Kullanıcı kendi gönderilerini (beklemede/reddedilen dahil) görebilir.
  4) increment_views artık SECURITY DEFINER: eski sürüm SECURITY INVOKER olduğu için
     admin olmayan ziyaretçiler için UPDATE RLS'e takılıp görüntülenmeyi artırmıyordu.
*/

-- 1) anon yazamasın
REVOKE INSERT, UPDATE, DELETE ON public.news FROM anon;

-- 2) authenticated: tablo seviyesi yerine kolon seviyesi
REVOKE INSERT, UPDATE ON public.news FROM authenticated;
GRANT INSERT (title, summary, body, category, province_code, source_url, image_url,
              status, source_type, submitted_by, lat, lon, attachments, tags)
  ON public.news TO authenticated;
GRANT UPDATE (title, summary, body, category, province_code, source_url, image_url,
              status, source_type, is_archive, archive_collection, lat, lon, attachments, tags)
  ON public.news TO authenticated;

-- INSERT politikası: admin serbest, kullanıcı sadece kendi adına, beklemede, sınırlı içerikle
DROP POLICY IF EXISTS "news_insert_auth" ON public.news;
CREATE POLICY "news_insert_auth" ON public.news
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin')
    OR (
      source_type = 'user'
      AND status = 'pending'
      AND submitted_by = auth.uid()
      AND attachments = '[]'::jsonb
      AND char_length(title) BETWEEN 3 AND 200
      AND char_length(coalesce(summary, '')) <= 400
      AND char_length(coalesce(body, '')) <= 10000
      AND (image_url  IS NULL OR image_url  ~* '^https?://')
      AND (source_url IS NULL OR source_url ~* '^https?://')
      -- aynı anda en fazla 5 bekleyen gönderi
      AND (SELECT count(*) FROM public.news n
           WHERE n.submitted_by = auth.uid() AND n.status = 'pending') < 5
    )
  );

-- 3) Kullanıcı kendi gönderilerini görebilsin (insert ... returning için de gerekli)
DROP POLICY IF EXISTS "news_select_own" ON public.news;
CREATE POLICY "news_select_own" ON public.news
  FOR SELECT TO authenticated
  USING (submitted_by = auth.uid());

-- 4) Görüntülenme sayacı herkes için çalışsın (sadece views_count'u artırır)
CREATE OR REPLACE FUNCTION public.increment_views(news_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_count integer;
BEGIN
  UPDATE news SET views_count = views_count + 1
    WHERE id = news_id AND status = 'approved'
    RETURNING views_count INTO new_count;
  RETURN COALESCE(new_count, 0);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.increment_views(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_views(uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
