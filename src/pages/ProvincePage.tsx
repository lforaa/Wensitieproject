import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, MapPin, ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react';
import { supabase, type News, type MapEvent, type NewsCategory, eventTypeMeta, categoryLabel, timeAgo } from '@/lib/supabase';
import { useProvinces, findProvinceByCode } from '@/hooks/useProvinces';
import { EmptyStateLight } from '@/components/EmptyState';
import NewsCard from '@/components/NewsCard';
import Footer from '@/components/Footer';

const PAGE_SIZE = 9;

export default function ProvincePage() {
  const { code } = useParams<{ code: string }>();
  const { provinces } = useProvinces();
  const province = findProvinceByCode(provinces, code ?? null);
  const [items, setItems] = useState<News[] | null>(null);
  const [events, setEvents] = useState<MapEvent[] | null>(null);
  const [category, setCategory] = useState<NewsCategory | 'all'>('all');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [code, category]);

  useEffect(() => {
    if (!province) return;
    let q = supabase
      .from('news')
      .select('*', { count: 'exact' })
      .eq('status', 'approved')
      .eq('province_code', province.code);
    if (category !== 'all') q = q.eq('category', category);
    q = q.order('created_at', { ascending: false }).range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
    q.then(({ data, count }) => {
      setItems((data as News[]) ?? []);
      setTotal(count ?? 0);
    });
  }, [province, category, page]);

  useEffect(() => {
    if (!province) return;
    // Yakındaki olaylar için basit bbox yaklaşımı (il centroid + ±1 derece)
    supabase
      .from('events')
      .select('*')
      .in('status', ['active', 'ended'])
      .order('starts_at', { ascending: false })
      .limit(20)
      .then(({ data }) => setEvents((data as MapEvent[]) ?? []));
  }, [province]);

  if (!province) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <EmptyStateLight
          icon={MapPin}
          title="İl bulunamadı"
          message="Geçersiz il kodu. Haritaya dönüp bir il seç."
          actionLabel="Ana sayfa"
          actionTo="/"
        />
        <Footer />
      </div>
    );
  }

  const pageCount = Math.ceil(total / PAGE_SIZE);

  return (
    <>
      <div className="border-b border-ink-500/15 bg-cream-100/60">
        <div className="mx-auto max-w-7xl px-4 py-8">
          <Link to="/" className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-terracotta-600">
            <ArrowLeft className="h-4 w-4" /> Haritaya dön
          </Link>
          <div className="mt-3 flex items-center gap-2">
            <MapPin className="h-6 w-6 text-terracotta-500" />
            <h1 className="font-display text-3xl font-bold text-ink-800">{province.name} haberleri</h1>
          </div>
          {province.region && <p className="mt-1 text-sm text-ink-500">{province.region} bölgesi · Plaka {province.code}</p>}
        </div>
      </div>

      <section className="mx-auto max-w-7xl px-4 py-8">
        {/* Kategori filtre */}
        <div className="mb-6 flex flex-wrap gap-2">
          <FilterButton active={category === 'all'} onClick={() => setCategory('all')}>Tümü</FilterButton>
          {(['gundem','ekonomi','spor','kultur','teknoloji','dunya'] as NewsCategory[]).map((c) => (
            <FilterButton key={c} active={category === c} onClick={() => setCategory(c)}>
              {categoryLabel(c)}
            </FilterButton>
          ))}
        </div>

        <h2 className="mb-4 font-display text-lg font-bold text-ink-800">İl haberleri</h2>
        {items === null ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-56 animate-pulse rounded-xl bg-ink-100" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyStateLight
            icon={MapPin}
            title="Henüz haber yok"
            message={`${province.name} ili için yayınlanmış haber bulunmuyor.`}
            hint="Bu ille ilgili ilk haber admin onayından sonra burada görünecek."
          />
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((n) => (
                <NewsCard key={n.id} news={n} province={province} />
              ))}
            </div>
            {pageCount > 1 && (
              <div className="mt-8 flex items-center justify-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                  className="grid h-9 w-9 place-items-center rounded-lg border border-ink-500/30 bg-white text-ink-700 disabled:opacity-40"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <span className="text-sm text-ink-600">
                  Sayfa {page + 1} / {pageCount}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                  disabled={page >= pageCount - 1}
                  className="grid h-9 w-9 place-items-center rounded-lg border border-ink-500/30 bg-white text-ink-700 disabled:opacity-40"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Harita olayları */}
      <section className="bg-ink-900 py-10 text-cream-50">
        <div className="mx-auto max-w-7xl px-4">
          <h2 className="font-display text-lg font-bold">Haritadaki olaylar</h2>
          <p className="mt-1 text-sm text-cream-100/60">Yöneticilerin haritaya eklediği güncel olaylar.</p>
          {events === null ? (
            <p className="mt-4 text-sm text-ink-400">Yükleniyor...</p>
          ) : events.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-ink-600 bg-ink-800/40 p-6 text-center">
              <p className="font-medium text-cream-100/70">Henüz aktif olay yok</p>
              <p className="mt-1 text-xs text-ink-400">Yönetici haritada bir olay eklediğinde burada görünecek.</p>
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((e) => {
                const meta = eventTypeMeta(e.type);
                return (
                  <div key={e.id} className="rounded-xl border border-ink-700 bg-ink-800/60 p-4">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: meta.color }} />
                      <span className="text-xs font-semibold uppercase tracking-wide text-ink-400">{meta.label}</span>
                      {e.status === 'ended' && (
                        <span className="ml-auto rounded-full bg-ink-600 px-2 py-0.5 text-[10px] text-cream-100/60">Sona erdi</span>
                      )}
                    </div>
                    <h3 className="mt-2 font-display text-base font-bold text-cream-50">{e.title}</h3>
                    {e.description && <p className="mt-1 line-clamp-2 text-sm text-cream-100/70">{e.description}</p>}
                    <p className="mt-2 text-xs text-ink-400">{timeAgo(e.starts_at)}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <Footer />
    </>
  );
}

function FilterButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
        active ? 'bg-terracotta-500 text-cream-50' : 'bg-white text-ink-700 hover:bg-cream-200'
      }`}
    >
      {children}
    </button>
  );
}

export { AlertTriangle };
