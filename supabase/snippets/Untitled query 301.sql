-- Arşiv kayıtlarını herkes okuyabilsin (anon dahil) + tablo yetkileri
GRANT SELECT ON public.archives TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.archives TO authenticated;

DROP POLICY IF EXISTS "Herkes arsivleri gorebilir" ON public.archives;
CREATE POLICY "Herkes arsivleri gorebilir"
  ON public.archives FOR SELECT TO anon, authenticated USING (true);