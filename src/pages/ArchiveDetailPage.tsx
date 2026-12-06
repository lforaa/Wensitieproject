import { HotNews, PopularNews, TurkeyMap, Footer } from '@/components/sections';
import { useProvinces } from '@/hooks/useProvinces';
import { supabaseConfigured } from '@/lib/supabase';
import ErrorBoundary from '@/components/ErrorBoundary';
import { Compass, AlertCircle, MapPinOff } from 'lucide-react';

export default function HomePage() {
  const { provinces, loading } = useProvinces();

  return (
    <>
      {!supabaseConfigured && (
        <div className="flex items-center gap-2 bg-terracotta-500 px-4 py-2 text-sm text-cream-50">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            Veritabanı bağlantısı henüz yapılmamış. Arayüz görünür; haberler ve harita etkileşimi bağlantı kurulunca aktif olacak.
          </span>
        </div>
      )}

      <section className="relative h-[70vh] min-h-[460px] w-full bg-ink-900">
        {!loading && (
          <ErrorBoundary
            fallback={
              <div className="absolute inset-0 grid place-items-center bg-ink-900 p-6 text-center">
                <div>
                  <MapPinOff className="mx-auto h-10 w-10 text-ink-500" />
                  <p className="mt-3 text-sm text-cream-100/70">Harita bu ortamda yüklenemedi (WebGL gerekli).</p>
                  <p className="mt-1 text-xs text-ink-400">Diğer bölümleri aşağıdan gezebilirsin.</p>
                </div>
              </div>
            }
          >
            <TurkeyMap provinces={provinces} className="absolute inset-0" />
          </ErrorBoundary>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-ink-900 via-ink-900/30 to-transparent pb-6 pt-16 text-center">
          <h1 className="mx-auto max-w-2xl px-4 text-balance font-display text-3xl font-bold text-cream-50 sm:text-4xl">
            Türkiye'yi haberlerle <span className="text-neon-500">harita üzerinden</span> gez
          </h1>
          <p className="mx-auto mt-2 max-w-xl px-4 text-sm text-cream-100/70">
            Haritada son 5 günün haberleri görünür. Bir ile tıkla — o ilin son 5 gündeki haberleri açılsın, “Tümü” ile il sayfasına geç.
          </p>
        </div>
      </section>

      <HotNews provinces={provinces} />
      <PopularNews provinces={provinces} />

      <section className="bg-cream-100/60 py-12">
        <div className="mx-auto flex max-w-3xl flex-col items-center px-4 text-center">
          <Compass className="h-8 w-8 text-terracotta-500" />
          <h2 className="mt-3 font-display text-xl font-bold text-ink-800">Haritaya geri dön</h2>
          <p className="mt-1 text-sm text-ink-600">
            Aşağı kaydırın ya da sayfanın üstündeki haritaya git — 81 ilin haberlerini keşfet.
          </p>
        </div>
      </section>

      <Footer />
    </>
  );
}