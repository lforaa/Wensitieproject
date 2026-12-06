import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, FolderOpen, Paperclip, ArrowRight, AlertCircle } from 'lucide-react';
import { supabase, type ArchiveItem } from '@/lib/supabase';
import { EmptyStateLight } from '@/components/EmptyState';

export function formatArchiveDate(a: Pick<ArchiveItem, 'archive_date' | 'created_at'>) {
  const d = new Date(a.archive_date ?? a.created_at);
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function ArchiveSection({ limit = 6 }: { limit?: number }) {
  const [items, setItems] = useState<ArchiveItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('archives')
      .select('*')
      .order('archive_date', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .limit(limit)
      .then(({ data, error }) => {
        if (error) setError(error.message);
        setItems((data as ArchiveItem[]) ?? []);
      });
  }, [limit]);

  return (
    <section className="mx-auto max-w-7xl px-4 py-12">
      <div className="mb-5 flex items-center gap-2">
        <Archive className="h-5 w-5 text-terracotta-500" />
        <h2 className="font-display text-xl font-bold text-ink-800 sm:text-2xl">Arşiv</h2>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg bg-terracotta-500/10 px-3 py-2 text-sm text-terracotta-600">
          <AlertCircle className="h-4 w-4 shrink-0" /> Arşiv okunamadı: {error}
        </div>
      )}

      {items === null ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-xl bg-ink-100" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyStateLight
          icon={FolderOpen}
          title="Arşiv henüz boş"
          message="Belgeler ve geçmişten önemli kayıtlar burada görünecek."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((a) => (
            <Link
              key={a.id}
              to={`/arsiv/${a.id}`}
              className="group flex flex-col rounded-xl border border-ink-500/15 bg-white p-4 shadow-card transition-transform hover:-translate-y-0.5"
            >
              <div className="flex items-center gap-2 text-xs text-ink-500">
                <span className="rounded-full bg-terracotta-500/15 px-2 py-0.5 font-medium capitalize text-terracotta-600">
                  {a.category}
                </span>
                <span>{formatArchiveDate(a)}</span>
                {a.file_url && <Paperclip className="ml-auto h-3.5 w-3.5" />}
              </div>
              <h3 className="mt-2 font-display text-base font-bold text-ink-800 group-hover:text-terracotta-600">
                {a.title}
              </h3>
              {a.summary && <p className="mt-1 line-clamp-3 text-sm text-ink-600">{a.summary}</p>}
              <span className="mt-3 inline-flex items-center gap-1 pt-1 text-xs font-medium text-ink-500 group-hover:text-terracotta-600">
                Aç <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}