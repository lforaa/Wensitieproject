-- Haberlere serbest etiketler (#deprem, #secim ...) + "trend etiketler" fonksiyonu
ALTER TABLE public.news ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}';

ALTER TABLE public.news DROP CONSTRAINT IF EXISTS news_tags_max5;
ALTER TABLE public.news ADD CONSTRAINT news_tags_max5 CHECK (cardinality(tags) <= 5);

CREATE INDEX IF NOT EXISTS idx_news_tags ON public.news USING gin (tags);

GRANT INSERT (tags), UPDATE (tags) ON public.news TO authenticated;

/*
  Trend etiketler: son `days` gün içinde yayınlanan haberlerin etiketlerini puanlar.
  Dört ölçüt, her biri en yüksek etikete göre 0-1 arası normalize edilir (görüntülenme
  sayıları diğerlerini ezmesin diye), sonra ağırlıklandırılır:
    %30 haber sayısı, %30 görüntülenme, %20 yorum, %20 paylaşım
  Ağırlıkları değiştirmek için aşağıdaki 0.30 / 0.20 sayılarını düzenle.
*/
CREATE OR REPLACE FUNCTION public.trending_tags(days integer DEFAULT 30, lim integer DEFAULT 6)
RETURNS TABLE (tag text, news_count bigint, views bigint, comments bigint, shares bigint, score numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH recent AS (
    SELECT n.id, n.tags, n.views_count, n.shares_count,
           (SELECT count(*) FROM comments c WHERE c.news_id = n.id AND c.deleted = false) AS comment_count
    FROM news n
    WHERE n.status = 'approved'
      AND n.is_archive = false
      AND n.created_at >= now() - make_interval(days => days)
      AND cardinality(n.tags) > 0
  ), per_tag AS (
    SELECT u.t AS tag,
           count(*) AS news_count,
           coalesce(sum(r.views_count), 0)::bigint AS views,
           coalesce(sum(r.comment_count), 0)::bigint AS comments,
           coalesce(sum(r.shares_count), 0)::bigint AS shares
    FROM recent r, unnest(r.tags) AS u(t)
    GROUP BY u.t
  ), scored AS (
    SELECT p.*,
      100 * (
        0.30 * p.news_count::numeric / nullif(max(p.news_count) OVER (), 0)
        + 0.30 * coalesce(p.views::numeric    / nullif(max(p.views)    OVER (), 0), 0)
        + 0.20 * coalesce(p.comments::numeric / nullif(max(p.comments) OVER (), 0), 0)
        + 0.20 * coalesce(p.shares::numeric   / nullif(max(p.shares)   OVER (), 0), 0)
      ) AS score
    FROM per_tag p
  )
  SELECT s.tag, s.news_count, s.views, s.comments, s.shares, round(s.score, 2)
  FROM scored s
  ORDER BY s.score DESC, s.news_count DESC, s.tag
  LIMIT greatest(lim, 0);
$$;

GRANT EXECUTE ON FUNCTION public.trending_tags(integer, integer) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
