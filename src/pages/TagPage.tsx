import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, Newspaper, TrendingUp } from 'lucide-react';
import { supabase, type News } from '@/lib/supabase';
import { useProvinces, findProvinceByCode } from '@/hooks/useProvinces';
import { useTrendingTags } from '@/hooks/useTrendingTags';
import { normalizeTag, TREND_DAYS } from '@/lib/tags';
import { EmptyStateLight } from '@/components/EmptyState';
import NewsCard from '@/components/NewsCard';
import Footer from '@/components/Footer';

const PAGE_SIZE = 9;

export default function TagPage() {
  const { tag: rawTag } = useParams<{ tag: string }>();
  const tag = normalizeTag(rawTag ?? '');
  const { provinces } = useProvinces();
  const { tags: trending } = useTrendingTags();
  const [items, setItems] = useState<News[] | null>(null);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [tag]);

  useEffect(() => {
    if (!tag) return;
    setItems(null);
    supabase
      .from('news')
      .select('*', { count: 'exact' })
      .eq('status', 'approved')
      .contains('tags', [tag])
      .order('created_at', { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)
      .then(({ data, count }) => {
        setItems((data as News[]) ?? []);
        setTotal(count ?? 0);
      });
  }, [tag, page]);

  if (!tag) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <EmptyStateLight icon={Newspaper} title="Geçersiz etiket" message="Böyle bir etiket yok." actionLabel="Ana sayfa" actionTo="/" />
        <Footer />
      </div>
    );
  }

  const rank = trending.findIndex((t) => t.tag === tag);
  const pageCount = Math.ceil(total / PAGE_SIZE);

  return (
    <>
      <div className="border-b border-ink-500/15 bg-cream-100/60">
        <div className="mx-auto max-w-7xl px-4 py-8">
          <Link to="/" className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-terracotta-600">
            <ArrowLeft className="h-4 w-4" /> Ana sayfa
          </Link>
          <h1 className="mt-3 font-display text-3xl font-bold text-ink-800 [overflow-wrap:anywhere]">#{tag}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-ink-500">
            <span>{total} haber</span>
            {rank >= 0 && (
              <span className="inline-flex items-center gap-1 font-medium text-terracotta-600">
                <TrendingUp className="h-4 w-4" /> Son {TREND_DAYS} günde trend · {rank + 1}. sıra
              </span>
            )}
          </p>
        </div>
      </div>

      <section className="mx-auto max-w-7xl px-4 py-8">
        {items === null ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-56 animate-pulse rounded-xl bg-ink-100" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyStateLight
            icon={Newspaper}
            title="Bu etikette haber yok"
            message={`#${tag} etiketiyle yayınlanmış haber bulunmuyor.`}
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
