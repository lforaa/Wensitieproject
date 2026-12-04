import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Search, ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase, type News, type NewsCategory, categoryLabel } from '@/lib/supabase';
import { useProvinces, findProvinceByCode } from '@/hooks/useProvinces';
import { EmptyStateLight } from '@/components/EmptyState';
import NewsCard from '@/components/NewsCard';
import Footer from '@/components/Footer';

const PAGE_SIZE = 9;

export default function SearchPage() {
  const [params] = useSearchParams();
  const q = params.get('q') ?? '';
  const { provinces } = useProvinces();
  const [items, setItems] = useState<News[] | null>(null);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [q]);

  useEffect(() => {
    if (!q.trim()) {
      setItems([]);
      setTotal(0);
      return;
    }
    const filter = q.trim();
    supabase
      .from('news')
      .select('*', { count: 'exact' })
      .eq('status', 'approved')
      .or(`title.ilike.%${filter}%,summary.ilike.%${filter}%,body.ilike.%${filter}%`)
      .order('created_at', { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)
      .then(({ data, count }) => {
        setItems((data as News[]) ?? []);
        setTotal(count ?? 0);
      });
  }, [q, page]);

  const pageCount = Math.ceil(total / PAGE_SIZE);

  return (
    <>
      <div className="border-b border-ink-500/15 bg-cream-100/60">
        <div className="mx-auto max-w-7xl px-4 py-8">
          <Link to="/" className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-terracotta-600">
            <ArrowLeft className="h-4 w-4" /> Ana sayfa
          </Link>
          <h1 className="mt-3 flex items-center gap-2 font-display text-2xl font-bold text-ink-800 sm:text-3xl">
            <Search className="h-6 w-6 text-terracotta-500" /> Arama sonuçları
          </h1>
          {q && <p className="mt-1 text-sm text-ink-500">"{q}" için {total} sonuç</p>}
        </div>
      </div>

      <section className="mx-auto max-w-7xl px-4 py-8">
        {!q.trim() ? (
          <EmptyStateLight
            icon={Search}
            title="Ne aramıştın?"
            message="Arama kutusuna bir kelime yaz — haber başlığı, özet veya detay içinde arar."
          />
        ) : items === null ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-56 animate-pulse rounded-xl bg-ink-100" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyStateLight
            icon={Search}
            title="Sonuç bulunamadı"
            message={`"${q}" için hiçbir onaylı haber bulunamadı.`}
            hint="Başka bir anahtar kelime deneyebilir ya da haritadan il seçebilirsin."
          />
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((n) => (
                <NewsCard key={n.id} news={n} province={findProvinceByCode(provinces, n.province_code)} />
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
                <span className="text-sm text-ink-600">Sayfa {page + 1} / {pageCount}</span>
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
      <Footer />
    </>
  );
}

export { categoryLabel, NewsCategory };
