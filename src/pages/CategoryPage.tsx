import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, Newspaper } from 'lucide-react';
import { supabase, type News, type NewsCategory, categoryLabel } from '@/lib/supabase';
import { useProvinces, findProvinceByCode } from '@/hooks/useProvinces';
import { EmptyStateLight } from '@/components/EmptyState';
import NewsCard from '@/components/NewsCard';
import Footer from '@/components/Footer';

const PAGE_SIZE = 9;
const VALID: NewsCategory[] = ['gundem', 'ekonomi', 'spor', 'kultur', 'teknoloji', 'dunya'];

export default function CategoryPage() {
  const { key } = useParams<{ key: string }>();
  const { provinces } = useProvinces();
  const valid = VALID.includes(key as NewsCategory);
  const [items, setItems] = useState<News[] | null>(null);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [key]);

  useEffect(() => {
    if (!valid) return;
    supabase
      .from('news')
      .select('*', { count: 'exact' })
      .eq('status', 'approved')
      .eq('category', key)
      .eq('is_archive', false)
      .order('created_at', { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)
      .then(({ data, count }) => {
        setItems((data as News[]) ?? []);
        setTotal(count ?? 0);
      });
  }, [key, page, valid]);

  if (!valid) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <EmptyStateLight
          icon={Newspaper}
          title="Geçersiz kategori"
          message="Böyle bir kategori yok."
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
            <ArrowLeft className="h-4 w-4" /> Ana sayfa
          </Link>
          <h1 className={`mt-3 font-display text-3xl font-bold ${key === 'gundem' ? 'text-terracotta-500' : 'text-ink-800'}`}>
            {categoryLabel(key as NewsCategory)} haberleri
          </h1>
          <p className="mt-1 text-sm text-ink-500">{total} haber</p>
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
            title="Henüz haber yok"
            message={`${categoryLabel(key as NewsCategory)} kategorisinde yayınlanmış haber bulunmuyor.`}
            hint="İlk haber admin onayından sonra burada görünecek."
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