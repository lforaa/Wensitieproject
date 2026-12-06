import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, ArrowRight, Newspaper } from 'lucide-react';
import { supabase, type News, type Province } from '@/lib/supabase';
import { findProvinceByCode } from '@/hooks/useProvinces';
import { EmptyStateLight } from '@/components/EmptyState';
import { categoryLabel, timeAgo } from '@/lib/supabase';
import { RECENT_DAYS, recentSince } from '@/lib/recent';

interface Props {
  provinces: Province[];
}

export default function HotNews({ provinces }: Props) {
  const [items, setItems] = useState<News[] | null>(null);

  useEffect(() => {
    supabase
      .from('news')
      .select('*')
      .eq('status', 'approved')
      .eq('is_archive', false)
      .gte('created_at', recentSince())
      .order('created_at', { ascending: false })
      .then(({ data }) => setItems((data as News[]) ?? []));
  }, []);

  if (items === null) {
    return <SectionSkeleton />;
  }
  if (items.length === 0) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-10">
        <SectionHeader icon={Flame} title="Sıcak haberler" />
        <EmptyStateLight
          icon={Newspaper}
          title={`Son ${RECENT_DAYS} günde haber yok`}
          message={`Son ${RECENT_DAYS} gün içinde yayınlanan tüm haberler burada büyük manşet ve yan haberler olarak görünecek.`}
          hint="İlk haber admin onayından sonra yayınlanacak."
        />
      </section>
    );
  }

  const [lead, ...rest] = items;
  const leadProvince = findProvinceByCode(provinces, lead.province_code);

  return (
    <section className="mx-auto max-w-7xl px-4 py-10">
      <SectionHeader icon={Flame} title="Sıcak haberler" subtitle={`Son ${RECENT_DAYS} gün · ${items.length} haber`} />
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Link
          to={`/haber/${lead.id}`}
          className="group relative overflow-hidden rounded-2xl bg-ink-800 shadow-card"
        >
          <div className="aspect-[16/10] w-full overflow-hidden bg-ink-600">
            {lead.image_url ? (
              <img
                src={lead.image_url}
                alt={lead.title}
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
            ) : (
              <div className="grid h-full w-full place-items-center bg-gradient-to-br from-ink-700 to-ink-800 text-ink-400">
                <Newspaper className="h-12 w-12" />
              </div>
            )}
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/40 to-transparent" />
          <div className="absolute bottom-0 p-6">
            <div className="mb-2 flex items-center gap-2 text-xs">
              <span className="rounded-full bg-terracotta-500 px-2 py-0.5 font-medium text-cream-50">
                {categoryLabel(lead.category)}
              </span>
              {leadProvince && (
                <span className="rounded-full bg-neon-500/20 px-2 py-0.5 font-medium text-neon-400">
                  {leadProvince.name}
                </span>
              )}
              <span className="text-cream-100/70">{timeAgo(lead.created_at)}</span>
            </div>
            <h2 className="text-balance font-display text-2xl font-bold leading-tight text-cream-50 sm:text-3xl">
              {lead.title}
            </h2>
            {lead.summary && (
              <p className="mt-2 line-clamp-2 max-w-2xl text-sm text-cream-100/75">{lead.summary}</p>
            )}
            <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-neon-400">
              Daha fazlası <ArrowRight className="h-4 w-4" />
            </span>
          </div>
        </Link>

        <div className="flex flex-col gap-3 lg:max-h-[520px] lg:overflow-y-auto lg:pr-1 scrollbar-thin">
          {rest.map((n) => (
            <Link
              key={n.id}
              to={`/haber/${n.id}`}
              className="group flex gap-3 rounded-xl border border-ink-500/20 bg-white/60 p-3 transition-colors hover:bg-white"
            >
              <div className="grid h-16 w-24 shrink-0 place-items-center overflow-hidden rounded-lg bg-ink-100 text-ink-400">
                {n.image_url ? (
                  <img src={n.image_url} alt="" className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  <Newspaper className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 font-display text-sm font-semibold text-ink-800 group-hover:text-terracotta-600">
                  {n.title}
                </p>
                <p className="mt-1 text-xs text-ink-500">
                  {categoryLabel(n.category)}
                  {n.province_code && ` · ${findProvinceByCode(provinces, n.province_code)?.name ?? ''}`} ·{' '}
                  {timeAgo(n.created_at)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function SectionHeader({ icon: Icon, title, subtitle }: { icon: typeof Flame; title: string; subtitle?: string }) {
  return (
    <div className="mb-5 flex items-center gap-2">
      <Icon className="h-5 w-5 text-terracotta-500" />
      <h2 className="font-display text-xl font-bold text-ink-800 sm:text-2xl">{title}</h2>
      {subtitle && <span className="ml-1 text-xs text-ink-500">{subtitle}</span>}
    </div>
  );
}

function SectionSkeleton() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-10">
      <div className="mb-5 h-7 w-40 animate-pulse rounded bg-ink-100" />
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="aspect-[16/10] animate-pulse rounded-2xl bg-ink-100" />
        <div className="flex flex-col gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-ink-100" />
          ))}
        </div>
      </div>
    </section>
  );
}