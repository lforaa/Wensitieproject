-- Kullanıcılar kendi klasörlerine (news-files/<user_id>/...) dosya yükleyebilsin
DROP POLICY IF EXISTS "news_files_user_insert" ON storage.objects;
CREATE POLICY "news_files_user_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'news-files'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Kullanıcı gönderisinde en fazla 5 ek olabilsin
DROP POLICY IF EXISTS "news_insert_auth" ON public.news;
CREATE POLICY "news_insert_auth" ON public.news
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin')
    OR (
      source_type = 'user'
      AND status = 'pending'
      AND submitted_by = auth.uid()
      AND jsonb_typeof(attachments) = 'array'
      AND jsonb_array_length(attachments) <= 5
      AND char_length(title) BETWEEN 3 AND 200
      AND char_length(coalesce(summary, '')) <= 400
      AND char_length(coalesce(body, '')) <= 10000
      AND (image_url  IS NULL OR image_url  ~* '^https?://')
      AND (source_url IS NULL OR source_url ~* '^https?://')
      AND (SELECT count(*) FROM public.news n
           WHERE n.submitted_by = auth.uid() AND n.status = 'pending') < 5
    )
  );

NOTIFY pgrst, 'reload schema';