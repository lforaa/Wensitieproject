/*
  Kayıt güvenliği
  1) Profil artık veritabanı tetikleyicisiyle açılır (e-posta doğrulaması açıkken istemci
     kayıttan sonra oturum alamadığı için eski "profiles.upsert" çalışmaz).
  2) GÜVENLİK AÇIĞI KAPATMA: authenticated rolü profiles tablosunda tablo seviyesinde
     INSERT/UPDATE yetkisine sahipti; yani bir kullanıcı kendi satırında role = 'admin'
     yapabilirdi. Yetki sadece display_name sütununa indirildi.
  3) before_user_created kancası (hook): her kayıt denemesinde (e-posta+şifre, Google, API
     ile doğrudan çağrı dahil) çalışır.
       - Sadece Gmail (gmail.com / googlemail.com)
       - Gmail takma adları aynı sayılır: a.b@gmail.com = ab@gmail.com = ab+x@gmail.com
       - Aynı IP'den 30 günde en fazla 3 hesap (IPv6 için /64 ağı)
       - Aynı cihazdan (tarayıcıda saklanan device_id) 30 günde en fazla 2 hesap
       - IP ve cihaz kimliği SADECE tuzlanmış özet (hash) olarak saklanır (KVKK)
  4) log_device(): her girişte kullanıcı-cihaz-IP eşleşmesini kaydeder; adminler
     suspicious_devices / suspicious_ips görünümlerinden şüpheli hesap gruplarını görür.

  ÖNEMLİ: privacy_hash içindeki tuz metnini kendi rastgele metninle değiştir.
  Sınırları değiştirmek için hook içindeki c_window / c_max_ip / c_max_dev'i düzenle.
*/

-- ---------- gizlilik özeti ----------
CREATE OR REPLACE FUNCTION public.privacy_hash(v text)
RETURNS text
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT encode(sha256(convert_to('BUNU-RASTGELE-UZUN-BIR-METINLE-DEGISTIR:' || coalesce(v, ''), 'UTF8')), 'hex');
$$;
REVOKE EXECUTE ON FUNCTION public.privacy_hash(text) FROM PUBLIC, anon, authenticated;

-- IPv4 aynen, IPv6 /64 ağına indirgenir
CREATE OR REPLACE FUNCTION public.ip_key(raw text)
RETURNS text
LANGUAGE plpgsql IMMUTABLE
SET search_path = public
AS $$
DECLARE
  i inet;
BEGIN
  IF raw IS NULL OR trim(raw) = '' THEN RETURN NULL; END IF;
  BEGIN
    i := trim(raw)::inet;
  EXCEPTION WHEN others THEN
    RETURN NULL;
  END;
  IF family(i) = 6 THEN
    RETURN host(network(set_masklen(i, 64)));
  END IF;
  RETURN host(i);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.ip_key(text) FROM PUBLIC, anon, authenticated;

-- ---------- profil tetikleyicisi ----------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name, role)
  VALUES (
    new.id,
    left(coalesce(
      nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
      nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(new.raw_user_meta_data->>'name'), ''),
      split_part(new.email, '@', 1),
      'Kullanıcı'
    ), 40),
    'user'
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN new;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ---------- rol yükseltme açığını kapat ----------
REVOKE INSERT, UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (display_name) ON public.profiles TO authenticated;

-- ---------- kayıt günlüğü ----------
CREATE TABLE IF NOT EXISTS public.signup_log (
  id bigserial PRIMARY KEY,
  email_norm text NOT NULL,
  ip_hash text,
  device_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS signup_log_ip_idx ON public.signup_log (ip_hash, created_at);
CREATE INDEX IF NOT EXISTS signup_log_dev_idx ON public.signup_log (device_hash, created_at);

ALTER TABLE public.signup_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.signup_log FROM anon, authenticated;
GRANT SELECT ON public.signup_log TO authenticated;
DROP POLICY IF EXISTS "signup_log_admin_read" ON public.signup_log;
CREATE POLICY "signup_log_admin_read" ON public.signup_log
  FOR SELECT TO authenticated USING (public.is_admin());

-- ---------- before_user_created kancası ----------
CREATE OR REPLACE FUNCTION public.hook_before_user_created(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c_window  constant interval := interval '30 days';
  c_max_ip  constant int      := 3;
  c_max_dev constant int      := 2;

  v_email    text := lower(trim(coalesce(event->'user'->>'email', '')));
  v_local    text;
  v_domain   text;
  v_norm     text;
  v_ip_hash  text := public.privacy_hash(public.ip_key(event->'metadata'->>'ip_address'));
  v_dev      text := left(nullif(trim(coalesce(event->'user'->'user_metadata'->>'device_id', '')), ''), 64);
  v_dev_hash text;
  v_cnt      int;
BEGIN
  IF public.ip_key(event->'metadata'->>'ip_address') IS NULL THEN
    v_ip_hash := NULL;
  END IF;

  IF v_email = '' OR position('@' in v_email) = 0 THEN
    RETURN jsonb_build_object('error', jsonb_build_object('http_code', 400, 'message', 'Geçerli bir e-posta adresi gerekli.'));
  END IF;

  v_local  := split_part(v_email, '@', 1);
  v_domain := split_part(v_email, '@', 2);

  IF v_domain NOT IN ('gmail.com', 'googlemail.com') THEN
    RETURN jsonb_build_object('error', jsonb_build_object('http_code', 400, 'message', 'Sadece Gmail adresiyle kayıt olunabilir.'));
  END IF;

  -- a.b@gmail.com, ab@gmail.com, ab+x@gmail.com aynı kutudur
  v_norm := replace(split_part(v_local, '+', 1), '.', '') || '@gmail.com';

  IF EXISTS (
    SELECT 1 FROM auth.users u
    WHERE lower(u.email) <> v_email
      AND split_part(lower(u.email), '@', 2) IN ('gmail.com', 'googlemail.com')
      AND replace(split_part(split_part(lower(u.email), '@', 1), '+', 1), '.', '') || '@gmail.com' = v_norm
  ) THEN
    RETURN jsonb_build_object('error', jsonb_build_object('http_code', 409, 'message', 'Bu Gmail hesabıyla zaten kayıt var.'));
  END IF;

  IF v_ip_hash IS NOT NULL THEN
    SELECT count(*) INTO v_cnt FROM public.signup_log
      WHERE ip_hash = v_ip_hash AND created_at > now() - c_window;
    IF v_cnt >= c_max_ip THEN
      RETURN jsonb_build_object('error', jsonb_build_object('http_code', 429, 'message', 'Bu ağdan çok fazla hesap oluşturuldu. Daha sonra tekrar dene.'));
    END IF;
  END IF;

  IF v_dev IS NOT NULL THEN
    v_dev_hash := public.privacy_hash(v_dev);
    SELECT count(*) INTO v_cnt FROM public.signup_log
      WHERE device_hash = v_dev_hash AND created_at > now() - c_window;
    IF v_cnt >= c_max_dev THEN
      RETURN jsonb_build_object('error', jsonb_build_object('http_code', 429, 'message', 'Bu cihazdan çok fazla hesap oluşturuldu.'));
    END IF;
  END IF;

  INSERT INTO public.signup_log (email_norm, ip_hash, device_hash)
  VALUES (public.privacy_hash(v_norm), v_ip_hash, v_dev_hash);

  RETURN '{}'::jsonb;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.hook_before_user_created(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hook_before_user_created(jsonb) TO supabase_auth_admin;

-- ---------- giriş / cihaz takibi ----------
CREATE TABLE IF NOT EXISTS public.device_log (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_hash text NOT NULL,
  ip_hash text NOT NULL DEFAULT '',
  user_agent text,
  first_seen timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, device_hash, ip_hash)
);
CREATE INDEX IF NOT EXISTS device_log_dev_idx ON public.device_log (device_hash);
CREATE INDEX IF NOT EXISTS device_log_ip_idx ON public.device_log (ip_hash);

ALTER TABLE public.device_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.device_log FROM anon, authenticated;
GRANT SELECT ON public.device_log TO authenticated;
DROP POLICY IF EXISTS "device_log_admin_read" ON public.device_log;
CREATE POLICY "device_log_admin_read" ON public.device_log
  FOR SELECT TO authenticated USING (public.is_admin());

CREATE OR REPLACE FUNCTION public.log_device(p_device_id text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  h   jsonb;
  v_ip text;
BEGIN
  IF auth.uid() IS NULL OR p_device_id IS NULL OR length(trim(p_device_id)) = 0 THEN
    RETURN;
  END IF;

  BEGIN
    h := current_setting('request.headers', true)::jsonb;
  EXCEPTION WHEN others THEN
    h := '{}'::jsonb;
  END;

  v_ip := public.ip_key(split_part(coalesce(h->>'cf-connecting-ip', h->>'x-forwarded-for', ''), ',', 1));

  INSERT INTO public.device_log (user_id, device_hash, ip_hash, user_agent)
  VALUES (
    auth.uid(),
    public.privacy_hash(left(trim(p_device_id), 64)),
    coalesce(public.privacy_hash(v_ip), ''),
    left(h->>'user-agent', 300)
  )
  ON CONFLICT (user_id, device_hash, ip_hash) DO UPDATE SET last_seen = now();
END;
$$;
REVOKE EXECUTE ON FUNCTION public.log_device(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_device(text) TO authenticated;

-- Admin görünümleri (RLS'e saygı gösterir; sadece adminler satır görür)
CREATE OR REPLACE VIEW public.suspicious_devices WITH (security_invoker = true) AS
  SELECT device_hash,
         count(DISTINCT user_id) AS accounts,
         array_agg(DISTINCT user_id) AS user_ids,
         max(last_seen) AS last_seen
  FROM public.device_log
  GROUP BY device_hash
  HAVING count(DISTINCT user_id) >= 2;

CREATE OR REPLACE VIEW public.suspicious_ips WITH (security_invoker = true) AS
  SELECT ip_hash,
         count(DISTINCT user_id) AS accounts,
         array_agg(DISTINCT user_id) AS user_ids,
         max(last_seen) AS last_seen
  FROM public.device_log
  WHERE ip_hash <> ''
  GROUP BY ip_hash
  HAVING count(DISTINCT user_id) >= 3;

REVOKE ALL ON public.suspicious_devices, public.suspicious_ips FROM anon, authenticated;
GRANT SELECT ON public.suspicious_devices, public.suspicious_ips TO authenticated;

NOTIFY pgrst, 'reload schema';
