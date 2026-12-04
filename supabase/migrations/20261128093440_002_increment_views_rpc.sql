/*
# increment_views RPC fonksiyonu

1. Yeni Fonksiyon
- `increment_views(news_id uuid)` — bir haberin görüntülenme sayısını 1 artırır, yeni sayıyı döndürür.
- Güvenlik: SECURITY INVOKER (çağıran rolün RLS'i geçerli). Sadece approved haberlerde çalışması RLS ile sağlanır; anon authenticated rolleri çağırabilir.

2. Yetkilendirme
- EXECUTE Public'ten alınır, anon + authenticated'a verilir.
*/

CREATE OR REPLACE FUNCTION increment_views(news_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  new_count integer;
BEGIN
  UPDATE news SET views_count = views_count + 1, updated_at = now()
    WHERE id = news_id AND status = 'approved'
    RETURNING views_count INTO new_count;
  RETURN COALESCE(new_count, 0);
END;
$$;

REVOKE EXECUTE ON FUNCTION increment_views(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION increment_views(uuid) TO anon, authenticated;
