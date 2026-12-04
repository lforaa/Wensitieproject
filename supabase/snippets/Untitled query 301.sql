-- 1. Eski katı politikaları kaldır
DROP POLICY IF EXISTS "Sadece adminler arsiv ekleyebilir" ON public.archives;
DROP POLICY IF EXISTS "Sadece adminler arsiv guncelleyebilir" ON public.archives;
DROP POLICY IF EXISTS "Sadece adminler arsiv silebilir" ON public.archives;

DROP POLICY IF EXISTS "Sadece adminler arsiv dosyasi yukleyebilir" ON storage.objects;
DROP POLICY IF EXISTS "Sadece adminler arsiv dosyasi silebilir" ON storage.objects;

-- 2. Giriş yapmış kullanıcılar için politikaları oluştur
CREATE POLICY "Giris yapanlar arsiv ekleyebilir"
  ON public.archives
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Giris yapanlar arsiv guncelleyebilir"
  ON public.archives
  FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "Giris yapanlar arsiv silebilir"
  ON public.archives
  FOR DELETE
  TO authenticated
  USING (true);

-- Storage (Dosya yükleme) için izinler
CREATE POLICY "Giris yapanlar arsiv dosyasi yukleyebilir"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'archives');

CREATE POLICY "Giris yapanlar arsiv dosyasi silebilir"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'archives');