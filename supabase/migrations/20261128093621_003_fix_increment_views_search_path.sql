/*
# increment_views search_path sabitleme

1. Değişiklik
- `increment_views` fonksiyonuna `search_path = public` ekleniyor — güvenlik uyarısı gideriliyor.
*/

CREATE OR REPLACE FUNCTION increment_views(news_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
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
