-- 1. Arşivler tablosunu oluştur (News tablosuyla uyumlu yapı)
CREATE TABLE IF NOT EXISTS public.archives (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  summary TEXT,
  body TEXT,
  archive_date DATE,
  category TEXT NOT NULL DEFAULT 'belge',
  province_code TEXT,
  lon DOUBLE PRECISION,
  lat DOUBLE PRECISION,
  file_url TEXT,
  source_url TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- İndeksler (İl ve kategori filtrelemeleri için hız kazandırır)
CREATE INDEX IF NOT EXISTS idx_archives_province_code ON public.archives(province_code);
CREATE INDEX IF NOT EXISTS idx_archives_category ON public.archives(category);
CREATE INDEX IF NOT EXISTS idx_archives_created_at ON public.archives(created_at DESC);

-- 2. RLS (Row Level Security) Aktifleştir
ALTER TABLE public.archives ENABLE ROW LEVEL SECURITY;

-- Herkes arşiv kayıtlarını okuyabilir
CREATE POLICY "Herkes arsivleri gorebilir"
  ON public.archives
  FOR SELECT
  USING (true);

-- Sadece 'admin' rolündeki kullanıcılar kayıt ekleyebilir, güncelleyebilir ve silebilir
-- (AdminPage'deki profile?.role === 'admin' yapısına göre profiles tablosunu kontrol eder)
CREATE POLICY "Sadece adminler arsiv ekleyebilir"
  ON public.archives
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Sadece adminler arsiv guncelleyebilir"
  ON public.archives
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Sadece adminler arsiv silebilir"
  ON public.archives
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

-- 3. Dosya yüklemeleri için Storage Bucket ('archives') oluştur
INSERT INTO storage.buckets (id, name, public)
VALUES ('archives', 'archives', true)
ON CONFLICT (id) DO NOTHING;

-- Storage Güvenlik Politikaları
-- Herkes yüklenen arşiv dosyalarını görüntüleyebilir / indirebilir
CREATE POLICY "Arsiv dosyalari herkese acik"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'archives');

-- Sadece adminler 'archives' bucket'ına dosya yükleyebilir
CREATE POLICY "Sadece adminler arsiv dosyasi yukleyebilir"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'archives'
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

-- Sadece adminler 'archives' bucket'ından dosya silebilir
CREATE POLICY "Sadece adminler arsiv dosyasi silebilir"
  ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'archives'
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );


-- Arşiv kayıtlarını herkes okuyabilsin (anon dahil) + tablo yetkileri
GRANT SELECT ON public.archives TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.archives TO authenticated;

DROP POLICY IF EXISTS "Herkes arsivleri gorebilir" ON public.archives;
CREATE POLICY "Herkes arsivleri gorebilir"
  ON public.archives FOR SELECT TO anon, authenticated USING (true);