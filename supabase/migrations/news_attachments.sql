-- Haberlere dosya/fotoğraf ekleri
ALTER TABLE public.news ADD COLUMN IF NOT EXISTS attachments jsonb NOT NULL DEFAULT '[]'::jsonb;
GRANT INSERT (attachments), UPDATE (attachments) ON public.news TO authenticated;

-- Dosyalar için public bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('news-files', 'news-files', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "news_files_public_read" ON storage.objects;
CREATE POLICY "news_files_public_read" ON storage.objects
  FOR SELECT TO anon, authenticated USING (bucket_id = 'news-files');

-- Sadece adminler yükleyip silebilir (profiles.user_id ile doğru kontrol)
DROP POLICY IF EXISTS "news_files_admin_insert" ON storage.objects;
CREATE POLICY "news_files_admin_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'news-files' AND EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'));

DROP POLICY IF EXISTS "news_files_admin_delete" ON storage.objects;
CREATE POLICY "news_files_admin_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'news-files' AND EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'));
