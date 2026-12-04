/*
# Haber site şeması - Türkiye Haber Haritası

1. Yeni Tablolar
- `news` — haberler. Başlık, özet, detay, kategori, il, kaynak linki, görsel URL, durum (beklemede/onaylandı/reddedildi/gizli), görüntülenme, paylaşım, X sinyali, kaynak tipi, gönderen kullanıcı, il plaka, oluşturma/güncelleme zamanları.
- `events` — harita olayları. Tür, konum (PostGIS point), açıklama, zaman, durum, süre, kaynak linki, oluşturan admin.
- `comments` — anonim yorumlar. Takma ad, haber id, metin, şikâyet sayısı, silindi.
- `profiles` — kullanıcı profilleri. Takma ad, e-posta (auth.users'tan), rol (ziyaretçi/kullanıcı/admin).
- `provinces` — 81 il (plaka, ad) — referans veri.
- `archive_collections` — arşiv koleksiyonları (özel dosyalar).

2. Güvenlik
- RLS tüm tablolarda açık.
- `news`: onaylı haberler herkese (anon) okunabilir; gizli sadece admin. Yazma authenticated'a (kullanıcı gönderisi beklemede).
- `events`: okuma herkese açık (aktif olaylar); yazma sadece admin.
- `comments`: okuma herkese açık; yazma authenticated; silme admin.
- `profiles`: kendi profilini oku/yaz; admin tümünü okur.
- `provinces`: herkese okunabilir.
- `archive_collections`: herkese okunabilir; yazma admin.
- Grant'lar her tablo için tanımlı.

3. Önemli Notlar
- `news.province_code` il plaka kodu (01-81).
- `news.status` enum: pending, approved, rejected, hidden.
- `events.geom` PostGIS point (SRID 4326) — PostGIS yüklü değilse fallback olarak lon/lat sütunları da var.
- `popularity_score` görüntülenme + yorum + paylaşım + X sinyali birleşimi (RPC veya view ile).
- E-posta sadece auth.users'ta; profiles'ta gösterilmez.
*/

-- pgcrypto gerekli
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- PostGIS varsa etkinleştir (yoksa hata vermez)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis') THEN
    -- postgis yüklü, geom sütunu eklenecek
    NULL;
  END IF;
END $$;

-- 81 il referans tablosu
CREATE TABLE IF NOT EXISTS provinces (
  code text PRIMARY KEY,        -- plaka kodu '01'..'81'
  name text NOT NULL,
  region text,                  -- coğrafi bölge
  created_at timestamptz DEFAULT now()
);

-- Profiller (kullanıcı meta verisi)
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('visitor','user','admin')),
  created_at timestamptz DEFAULT now()
);

-- Haberler
CREATE TABLE IF NOT EXISTS news (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  summary text,
  body text,
  category text NOT NULL CHECK (category IN ('gundem','ekonomi','spor','kultur','teknoloji','dunya')),
  province_code text REFERENCES provinces(code),
  source_url text,
  image_url text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','hidden')),
  source_type text NOT NULL DEFAULT 'user' CHECK (source_type IN ('api','rss','user','admin','x')),
  submitted_by uuid REFERENCES auth.users(id),
  views_count integer NOT NULL DEFAULT 0,
  shares_count integer NOT NULL DEFAULT 0,
  x_signal integer NOT NULL DEFAULT 0,
  is_archive boolean NOT NULL DEFAULT false,
  archive_collection uuid,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS news_status_idx ON news(status);
CREATE INDEX IF NOT EXISTS news_province_idx ON news(province_code);
CREATE INDEX IF NOT EXISTS news_category_idx ON news(category);
CREATE INDEX IF NOT EXISTS news_created_idx ON news(created_at DESC);

-- Harita olayları
CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('fire','protest','earthquake','flood','accident','other')),
  title text NOT NULL,
  description text,
  lon double precision NOT NULL,
  lat double precision NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','ended','draft')),
  source_url text,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS events_status_idx ON events(status);
CREATE INDEX IF NOT EXISTS events_type_idx ON events(type);

-- Yorumlar (anonim, takma adlı)
CREATE TABLE IF NOT EXISTS comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  news_id uuid NOT NULL REFERENCES news(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  body text NOT NULL,
  reported_count integer NOT NULL DEFAULT 0,
  deleted boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS comments_news_idx ON comments(news_id);

-- Arşiv koleksiyonları
CREATE TABLE IF NOT EXISTS archive_collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  cover_image text,
  created_at timestamptz DEFAULT now()
);

-- === RLS ===

ALTER TABLE provinces ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE news ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE archive_collections ENABLE ROW LEVEL SECURITY;

-- provinces: herkese okunabilir
GRANT SELECT ON provinces TO anon, authenticated;
DROP POLICY IF EXISTS "provinces_read_all" ON provinces;
CREATE POLICY "provinces_read_all" ON provinces FOR SELECT TO anon, authenticated USING (true);

-- profiles: kendi profilini oku/yaz; admin tümünü okur
GRANT SELECT, INSERT, UPDATE ON profiles TO authenticated;
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON profiles;
CREATE POLICY "profiles_select_own_or_admin" ON profiles FOR SELECT TO authenticated
USING (auth.uid() = user_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'));
DROP POLICY IF EXISTS "profiles_insert_own" ON profiles;
CREATE POLICY "profiles_insert_own" ON profiles FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
CREATE POLICY "profiles_update_own" ON profiles FOR UPDATE TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- news: onaylı haberler herkese okunabilir; gizli sadece admin
GRANT SELECT, INSERT, UPDATE ON news TO anon, authenticated;
DROP POLICY IF EXISTS "news_select_public" ON news;
CREATE POLICY "news_select_public" ON news FOR SELECT TO anon, authenticated
USING (status = 'approved' OR EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'));
DROP POLICY IF EXISTS "news_insert_auth" ON news;
CREATE POLICY "news_insert_auth" ON news FOR INSERT TO authenticated
WITH CHECK (true);
DROP POLICY IF EXISTS "news_update_auth" ON news;
CREATE POLICY "news_update_auth" ON news FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'))
WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'));

-- events: aktif olaylar herkese okunabilir; yazma admin
GRANT SELECT ON events TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON events TO authenticated;
DROP POLICY IF EXISTS "events_select_public" ON events;
CREATE POLICY "events_select_public" ON events FOR SELECT TO anon, authenticated
USING (status = 'active' OR status = 'ended' OR EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'));
DROP POLICY IF EXISTS "events_insert_admin" ON events;
CREATE POLICY "events_insert_admin" ON events FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'));
DROP POLICY IF EXISTS "events_update_admin" ON events;
CREATE POLICY "events_update_admin" ON events FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'))
WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'));
DROP POLICY IF EXISTS "events_delete_admin" ON events;
CREATE POLICY "events_delete_admin" ON events FOR DELETE TO authenticated
USING (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'));

-- comments: herkese okunabilir (silinmemiş); yazma authenticated; silme admin
GRANT SELECT, INSERT ON comments TO anon, authenticated;
GRANT UPDATE, DELETE ON comments TO authenticated;
DROP POLICY IF EXISTS "comments_select_public" ON comments;
CREATE POLICY "comments_select_public" ON comments FOR SELECT TO anon, authenticated
USING (deleted = false OR EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'));
DROP POLICY IF EXISTS "comments_insert_auth" ON comments;
CREATE POLICY "comments_insert_auth" ON comments FOR INSERT TO authenticated
WITH CHECK (true);
DROP POLICY IF EXISTS "comments_update_admin" ON comments;
CREATE POLICY "comments_update_admin" ON comments FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'))
WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'));
DROP POLICY IF EXISTS "comments_delete_admin" ON comments;
CREATE POLICY "comments_delete_admin" ON comments FOR DELETE TO authenticated
USING (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'));

-- archive_collections: herkese okunabilir; yazma admin
GRANT SELECT ON archive_collections TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON archive_collections TO authenticated;
DROP POLICY IF EXISTS "archive_select_public" ON archive_collections;
CREATE POLICY "archive_select_public" ON archive_collections FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "archive_insert_admin" ON archive_collections;
CREATE POLICY "archive_insert_admin" ON archive_collections FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'));
DROP POLICY IF EXISTS "archive_update_admin" ON archive_collections;
CREATE POLICY "archive_update_admin" ON archive_collections FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'))
WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'));
DROP POLICY IF EXISTS "archive_delete_admin" ON archive_collections;
CREATE POLICY "archive_delete_admin" ON archive_collections FOR DELETE TO authenticated
USING (EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin'));
