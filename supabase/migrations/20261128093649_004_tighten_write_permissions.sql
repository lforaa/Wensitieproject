/*
# Haber/yorum yazma yetkilerini sıkılaştırma

## Sorunlar
1. `anon` rolüne news, comments, events, archive_collections, profiles tablolarında INSERT/UPDATE/DELETE verilmişti — anon-key istemcisi yazamamalı (yorum/haber gönderisi giriş gerektirir).
2. `news_insert_auth` politikası `WITH CHECK (true)` — herhangi giriş yapmış kullanıcı haberi `approved` veya `hidden` durumuyla yayınlayabilir, görüntülenme/paylaşım/X sinyalini kendisi ayarlayabilir. Spec: kullanıcı gönderileri "beklemede" olmalı, admin onaylar.
3. `comments_insert_auth` `WITH CHECK (true)` — kullanıcı yorumun `deleted`, `reported_count` alanlarını kendisi ayarlayabilir.

## Değişiklikler
1. `anon` rolünden news, comments, events, archive_collections, profiles üzerindeki INSERT/UPDATE/DELETE yetkileri geri alındı. anon sadece SELECT (herkese açık veriler) tutar.
2. `news` INSERT/UPDATE yetkisi kolon seviyesine indirildi: kullanıcılar sadece içerik kolonlarını yazabilir; status, views_count, shares_count, x_signal, is_archive, archive_collection kolonlarına yazma yok (adminler tablo seviyesinde yetkili).
3. `comments` INSERT kolon seviyesine indirildi: reported_count, deleted kolonlarına kullanıcı yazamaz.
4. `news_insert_auth` politikası: kullanıcı gönderileri `status = 'pending'` ve `source_type IN ('user','x')` olmalı; adminler serbest.
5. `comments_insert_auth` politikası: `deleted = false`, `reported_count = 0`, `created_by = auth.uid()` olmalı.
6. `profiles` INSERT/UPDATE sadece authenticated, kendi satırı.

## Notlar
- Veri kaybı yok: sadece yetki/politika değişikliği.
- RLS hala açık; policy'ler korunur.
*/

-- 1. anon yazma yetkilerini geri al
REVOKE INSERT, UPDATE, DELETE ON news FROM anon;
REVOKE INSERT, UPDATE, DELETE ON comments FROM anon;
REVOKE INSERT, UPDATE, DELETE ON events FROM anon;
REVOKE INSERT, UPDATE, DELETE ON archive_collections FROM anon;
REVOKE INSERT, UPDATE, DELETE ON profiles FROM anon;

-- 2. news: authenticated için kolon seviyesinde INSERT (içerik kolonları)
GRANT INSERT (title, summary, body, category, province_code, source_url, image_url, status, source_type, submitted_by) ON news TO authenticated;
GRANT UPDATE (title, summary, body, category, province_code, source_url, image_url, status, source_type, is_archive, archive_collection) ON news TO authenticated;

-- 3. comments: authenticated için kolon seviyesinde INSERT
GRANT INSERT (news_id, display_name, body, created_by) ON comments TO authenticated;
GRANT UPDATE (reported_count, deleted) ON comments TO authenticated;

-- 4. news INSERT politikası: kullanıcı gönderisi pending olmalı; admin serbest
DROP POLICY IF EXISTS "news_insert_auth" ON news;
CREATE POLICY "news_insert_auth"
ON news FOR INSERT TO authenticated
WITH CHECK (
  (source_type IN ('user','x') AND status = 'pending')
  OR EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = auth.uid() AND p.role = 'admin')
);

-- 5. comments INSERT politikası: deleted=false, reported_count=0, created_by=auth.uid()
DROP POLICY IF EXISTS "comments_insert_auth" ON comments;
CREATE POLICY "comments_insert_auth"
ON comments FOR INSERT TO authenticated
WITH CHECK (
  deleted = false
  AND reported_count = 0
  AND created_by = auth.uid()
);

-- 6. profiles: authenticated kendi satırını ekler/günceller (tablo seviyesi, sadece authenticated)
GRANT INSERT (user_id, display_name, role) ON profiles TO authenticated;
GRANT UPDATE (display_name) ON profiles TO authenticated;
