import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Archive, FolderOpen } from 'lucide-react';
import { supabase, type ArchiveCollection, type News, categoryLabel, timeAgo } from '@/lib/supabase';
import { useProvinces, findProvinceByCode } from '@/hooks/useProvinces';
import { EmptyStateLight } from '@/components/EmptyState';
import Footer from '@/components/Footer';

export default function ArchiveDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { provinces } = useProvinces();
  const [collection, setCollection] = useState<ArchiveCollection | null | undefined>(undefined);
  const [items, setItems] = useState<News[] | null>(null);

  useEffect(() => {
    if (!id) return;
    setCollection(undefined);
    supabase
      .from('archive_collections')
      .select('*')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => setCollection((data as ArchiveCollection) ?? null));

    supabase
      .from('news')
      .select('*')
      .eq('status', 'approved')
      .eq('is_archive', true)
      .eq('archive_collection', id)
      .order('created_at', { ascending: false })
      .then(({ data }) => setItems((data as News[]) ?? []));
  }, [id]);

  if (collection === undefined) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <div className="h-8 w-40 animate-pulse rounded bg-ink-100" />
        <div className="mt-6 h-64 animate-pulse rounded-2xl bg-ink-100" />
      </div>
    );
  }

  if (collection === null) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <EmptyStateLight
          icon={FolderOpen}
          title="Koleksiyon bulunamadı"
          message="Bu özel dosya silinmiş veya hiç var olmamış olabilir."
          actionLabel="Ana sayfa"
          actionTo="/"
        />
        <Footer />
      </div>
    );
  }

  return (
    <>
      <div className="border-b border-ink-500/15 bg-cream-100/60">
        <div className="mx-auto max-w-7xl px-4 py-8">
          <Link to="/" className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-terracotta-600">
            <ArrowLeft className="h-4 w-4" /> Ana sayfa
          </Link>
          <div className="mt-3 flex items-center gap-2">
            <Archive className="h-6 w-6 text-terracotta-500" />
            <h1 className="font-display text-3xl font-bold text-ink-800">{collection.title}</h1>
          </div>
          {collection.description && <p className="mt-2 max-w-2xl text-sm text-ink-600">{collection.description}</p>}
        </div>
      </div>

      <section className="mx-auto max-w-7xl px-4 py-8">
        {items === null ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-48 animate-pulse rounded-xl bg-ink-100" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyStateLight
            icon={Archive}
            title="Bu koleksiyon boş"
            message="Bu özel dosyaya henüz haber eklenmemiş."
          />
        ) : (
          <div className="flex flex-col gap-3">
            {items.map((n) => {
              const prov = findProvinceByCode(provinces, n.province_code);
              return (
                <Link
                  key={n.id}
                  to={`/haber/${n.id}`}
                  className="group flex items-center gap-3 rounded-xl border border-ink-500/15 bg-white p-4 shadow-card transition-transform hover:-translate-y-0.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-ink-500">
                      <span className="rounded-full bg-terracotta-500/15 px-2 py-0.5 font-medium text-terracotta-600">
                        {categoryLabel(n.category)}
                      </span>
                      {prov && <span>· {prov.name}</span>}
                      <span>· {timeAgo(n.created_at)}</span>
                    </div>
                    <h3 className="mt-1 font-display text-base font-bold text-ink-800 group-hover:text-terracotta-600">
                      {n.title}
                    </h3>
                    {n.summary && <p className="mt-1 line-clamp-2 text-sm text-ink-600">{n.summary}</p>}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
      <Footer />
    </>
  );
}
