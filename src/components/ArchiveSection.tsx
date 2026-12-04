import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, FolderOpen, Clock, ArrowRight } from 'lucide-react';
import { supabase, type ArchiveCollection, type News } from '@/lib/supabase';
import { EmptyStateLight } from '@/components/EmptyState';
import { categoryLabel, timeAgo } from '@/lib/supabase';

export default function ArchiveSection({ limit = 4 }: { limit?: number }) {
  const [collections, setCollections] = useState<ArchiveCollection[] | null>(null);
  const [oldNews, setOldNews] = useState<News[] | null>(null);

  useEffect(() => {
    supabase
      .from('archive_collections')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit)
      .then(({ data }) => setCollections((data as ArchiveCollection[]) ?? []));

    supabase
      .from('news')
      .select('*')
      .eq('status', 'approved')
      .eq('is_archive', true)
      .order('created_at', { ascending: false })
      .limit(limit)
      .then(({ data }) => setOldNews((data as News[]) ?? []));
  }, [limit]);

  const empty =
    (collections === null || collections.length === 0) && (oldNews === null || oldNews.length === 0);

  return (
    <section className="mx-auto max-w-7xl px-4 py-12">
      <div className="mb-5 flex items-center gap-2">
        <Archive className="h-5 w-5 text-terracotta-500" />
        <h2 className="font-display text-xl font-bold text-ink-800 sm:text-2xl">Arşiv ve özel dosyalar</h2>
      </div>

      {empty ? (
        <EmptyStateLight
          icon={FolderOpen}
          title="Arşiv henüz boş"
          message="Özel dosyalar ve geçmişten önemli haberler burada koleksiyonlar halinde görünecek."
          hint="Admin, özel dosya koleksiyonları oluşturup eski haberleri arşive taşıyabilir."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="mb-3 font-display text-sm font-semibold uppercase tracking-wide text-ink-500">
              Özel dosyalar
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {collections && collections.length > 0 ? (
                collections.map((c) => (
                  <Link
                    key={c.id}
                    to={`/arsiv/${c.id}`}
                    className="group rounded-xl border border-ink-500/15 bg-white p-4 shadow-card transition-transform hover:-translate-y-0.5"
                  >
                    {c.cover_image && (
                      <div className="mb-3 aspect-[16/9] overflow-hidden rounded-lg bg-ink-100">
                        <img src={c.cover_image} alt="" className="h-full w-full object-cover" />
                      </div>
                    )}
                    <h4 className="font-display text-base font-bold text-ink-800 group-hover:text-terracotta-600">
                      {c.title}
                    </h4>
                    {c.description && (
                      <p className="mt-1 line-clamp-2 text-sm text-ink-600">{c.description}</p>
                    )}
                  </Link>
                ))
              ) : (
                <p className="text-sm text-ink-500">Henüz özel dosya yok.</p>
              )}
            </div>
          </div>

          <div>
            <h3 className="mb-3 font-display text-sm font-semibold uppercase tracking-wide text-ink-500">
              Eski önemli haberler
            </h3>
            <div className="flex flex-col gap-2">
              {oldNews && oldNews.length > 0 ? (
                oldNews.map((n) => (
                  <Link
                    key={n.id}
                    to={`/haber/${n.id}`}
                    className="group flex items-center gap-3 rounded-lg border border-ink-500/15 bg-white p-3"
                  >
                    <Clock className="h-4 w-4 shrink-0 text-ink-400" />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 font-display text-sm font-semibold text-ink-800 group-hover:text-terracotta-600">
                        {n.title}
                      </p>
                      <p className="text-xs text-ink-500">
                        {categoryLabel(n.category)} · {timeAgo(n.created_at)}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-ink-400 group-hover:text-terracotta-500" />
                  </Link>
                ))
              ) : (
                <p className="text-sm text-ink-500">Henüz arşivlenmiş haber yok.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}