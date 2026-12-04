/*
  # Haberlere tam konum (nokta) ekle

  - news.lat / news.lon: haberin ilin neresinde olduğu (isteğe bağlı)
  - Yazma izinleri sütun bazlı olduğu için yeni sütunlara izin verildi
*/

ALTER TABLE news ADD COLUMN IF NOT EXISTS lat double precision CHECK (lat IS NULL OR (lat BETWEEN -90 AND 90));
ALTER TABLE news ADD COLUMN IF NOT EXISTS lon double precision CHECK (lon IS NULL OR (lon BETWEEN -180 AND 180));

GRANT INSERT (lat, lon) ON news TO authenticated;
GRANT UPDATE (lat, lon) ON news TO authenticated;
