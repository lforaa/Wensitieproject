import { useEffect, useState } from 'react';
import { TrendingUp, ArrowRight, BarChart3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase, type News, type Province } from '@/lib/supabase';
import { findProvinceByCode } from '@/hooks/useProvinces';
import { EmptyStateLight } from '@/components/EmptyState';
import { categoryLabel, timeAgo } from '@/lib/supabase';

interface Props {
  provinces: Province[];
}

export default function PopularNews({ provinces }: Props) {
  const [items, setItems] = useState<News[] | null>(null); // takma ad

  useEffect(() => {
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();
    supabase
      .from('news')
      .select('*')
      .eq('status', 'approved')
      .eq('is_archive', false)
      .gte('created_at', fiveDaysAgo)
      .order('views_count', { ascending: false })
      .limit(10)
      .then(({ data }) => setItems((data as News[]) ?? []));
  }, []);

  return (
    <section className="bg-cream-100/60 py-12">
      <div className="mx-auto max-w-7xl px-4">
        <div className="mb-5 flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-terracotta-500" />
          <h2 className="font-display text-xl font-bold text-ink-800 sm:text-2xl">Popüler haberler</h2>
          <span className="ml-2 rounded-full bg-terracotta-500/10 px-2 py-0.5 text-xs font-medium text-terracotta-600">
            Son 5 gün
          </span>
        </div>

        {items === null ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-44 animate-pulse rounded-xl bg-white/60" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyStateLight
            icon={BarChart3}
            title="Henüz popüler haber yok"
            message="Son 5 günde en çok görüntülenen ve konuşulan haberler burada sıralanacak."
            hint="Popülerlik puanı görüntülenme, yorum, paylaşım ve X sinyalini birleştirir."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((n, i) => {
              const prov = findProvinceByCode(provinces, n.province_code);
              const score = n.views_count + n.shares_count * 3 + n.x_signal * 2;
              return (
                <Link
                  key={n.id}
                  to={`/haber/${n.id}`}
                  className="group flex flex-col rounded-xl border border-ink-500/15 bg-white p-4 shadow-card transition-transform hover:-translate-y-0.5"
                >
                  <div className="mb-2 flex items-center gap-2">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-terracotta-500 text-xs font-bold text-cream-50">
                      {i + 1}
                    </span>
                    <span className="rounded-full bg-terracotta-500/15 px-2 py-0.5 text-xs font-medium text-terracotta-600">
                      {categoryLabel(n.category)}
                    </span>
                    {prov && (
                      <span className="rounded-full bg-neon-500/15 px-2 py-0.5 text-xs font-medium text-neon-600">
                        {prov.name}
                      </span>
                    )}
                  </div>
                  <h3 className="line-clamp-2 font-display text-base font-bold leading-snug text-ink-800 group-hover:text-terracotta-600">
                    {n.title}
                  </h3>
                  {n.summary && <p className="mt-1 line-clamp-2 text-sm text-ink-600">{n.summary}</p>}
                  <div className="mt-auto flex items-center justify-between pt-3 text-xs text-ink-500">
                    <span>{timeAgo(n.created_at)}</span>
                    <span className="flex items-center gap-1 font-medium text-ink-700">
                      <TrendingUp className="h-3 w-3" /> {score} popülerlik
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export { ArrowRight };
