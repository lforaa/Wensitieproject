import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Archive, FolderOpen, FileDown, ExternalLink, MapPin } from 'lucide-react';
import { supabase, type ArchiveItem } from '@/lib/supabase';
import { useProvinces, findProvinceByCode } from '@/hooks/useProvinces';
import { EmptyStateLight } from '@/components/EmptyState';
import { formatArchiveDate } from '@/components/ArchiveSection';
import Footer from '@/components/Footer';

export default function ArchiveDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { provinces } = useProvinces();
  const [item, setItem] = useState<ArchiveItem | null | undefined>(undefined);

  useEffect(() => {
    if (!id) return;
    setItem(undefined);
    supabase
      .from('archives')
      .select('*')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => setItem((data as ArchiveItem) ?? null));
  }, [id]);

  if (item === undefined) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <div className="h-8 w-40 animate-pulse rounded bg-ink-100" />
        <div className="mt-6 h-64 animate-pulse rounded-2xl bg-ink-100" />
      </div>
    );
  }

  if (item === null) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <EmptyStateLight
          icon={FolderOpen}
          title="Arşiv kaydı bulunamadı"
          message="Bu kayıt silinmiş veya hiç var olmamış olabilir."
          actionLabel="Arşive dön"
          actionTo="/arsiv"
        />
        <Footer />
      </div>
    );
  }

  const prov = findProvinceByCode(provinces, item.province_code);
  const isImage = item.file_url && /\.(png|jpe?g|gif|webp|avif)$/i.test(item.file_url.split('?')[0]);
  const isPdf = item.file_url && /\.pdf$/i.test(item.file_url.split('?')[0]);

  return (
    <>
      <div className="border-b border-ink-500/15 bg-cream-100/60">
        <div className="mx-auto max-w-4xl px-4 py-8">
          <Link to="/arsiv" className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-terracotta-600">
            <ArrowLeft className="h-4 w-4" /> Arşiv
          </Link>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-500">
            <span className="rounded-full bg-terracotta-500/15 px-2 py-0.5 font-medium capitalize text-terracotta-600">
              {item.category}
            </span>
            <span>{formatArchiveDate(item)}</span>
            {prov && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" /> {prov.name}
              </span>
            )}
          </div>
          <div className="mt-2 flex items-start gap-2">
            <Archive className="mt-1.5 h-6 w-6 shrink-0 text-terracotta-500" />
            <h1 className="font-display text-3xl font-bold text-ink-800">{item.title}</h1>
          </div>
          {item.summary && <p className="mt-3 max-w-2xl text-base text-ink-600">{item.summary}</p>}
        </div>
      </div>

      <article className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        {isImage && <img src={item.file_url!} alt={item.title} className="w-full rounded-xl border border-ink-500/15" />}
        {isPdf && (
          <iframe src={item.file_url!} title={item.title} className="h-[70vh] w-full rounded-xl border border-ink-500/15 bg-white" />
        )}
        {item.body && <div className="whitespace-pre-line text-ink-700 leading-relaxed">{item.body}</div>}

        <div className="flex flex-wrap gap-3">
          {item.file_url && (
            <a
              href={item.file_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-terracotta-500 px-4 py-2 text-sm font-medium text-cream-50 hover:bg-terracotta-600"
            >
              <FileDown className="h-4 w-4" /> Dosyayı aç / indir
            </a>
          )}
          {item.source_url && (
            <a
              href={item.source_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-ink-500/20 px-4 py-2 text-sm font-medium text-ink-700 hover:border-terracotta-500"
            >
              <ExternalLink className="h-4 w-4" /> Kaynak
            </a>
          )}
        </div>
      </article>
      <Footer />
    </>
  );
}