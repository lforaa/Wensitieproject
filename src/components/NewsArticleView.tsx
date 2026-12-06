import { Link } from 'react-router-dom';
import { ExternalLink, MapPin } from 'lucide-react';
import { categoryLabel, type NewsAttachment, type NewsCategory, type Province } from '@/lib/supabase';
import NewsBody from '@/components/NewsBody';

interface Props {
  category: string;
  province?: Province | null;
  timeLabel: string;
  title: string;
  summary?: string | null;
  imageUrl?: string | null;
  body?: string | null;
  attachments?: NewsAttachment[];
  sourceUrl?: string | null;
  /** Önizlemede il rozeti link olmasın */
  linkProvince?: boolean;
  /** Önizlemede boş başlık için yer tutucu göster */
  placeholder?: boolean;
}

// Çok uzun kesintisiz yazılar taşmasın diye kelime her yerde kırılabilir
const WRAP = '[overflow-wrap:anywhere]';

/**
 * Haber detay sayfasındaki makale kısmı. Hem NewsDetailPage hem de
 * AdminPage önizlemesi bunu kullanır; yani önizleme birebir aynı görünür.
 */
export default function NewsArticleView({
  category,
  province,
  timeLabel,
  title,
  summary,
  imageUrl,
  body,
  attachments = [],
  sourceUrl,
  linkProvince = true,
  placeholder = false,
}: Props) {
  const badge = province ? (
    linkProvince ? (
      <Link
        to={`/il/${province.code}`}
        className="inline-flex items-center gap-1 rounded-full bg-neon-500/15 px-2 py-0.5 font-medium text-neon-600 hover:bg-neon-500/25"
      >
        <MapPin className="h-3 w-3" /> {province.name}
      </Link>
    ) : (
      <span className="inline-flex items-center gap-1 rounded-full bg-neon-500/15 px-2 py-0.5 font-medium text-neon-600">
        <MapPin className="h-3 w-3" /> {province.name}
      </span>
    )
  ) : null;

  const empty = !body && !summary && attachments.length === 0;

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-terracotta-500/15 px-2 py-0.5 font-medium text-terracotta-600">
          {categoryLabel(category as NewsCategory)}
        </span>
        {badge}
        <span className="text-ink-500">{timeLabel}</span>
      </div>

      <h1 className={`mt-3 text-balance font-display text-3xl font-bold leading-tight text-ink-800 sm:text-4xl ${WRAP}`}>
        {title || (placeholder ? <span className="text-ink-400">Başlık…</span> : '')}
      </h1>

      {summary && <p className={`mt-4 text-lg text-ink-700 ${WRAP}`}>{summary}</p>}

      {imageUrl && (
        <figure className="mt-6 overflow-hidden rounded-2xl bg-ink-100">
          <img
            key={imageUrl}
            src={imageUrl}
            alt={title}
            className="w-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        </figure>
      )}

      <NewsBody body={body ?? null} attachments={attachments} />

      {empty && <p className="mt-6 text-ink-500">Bu haberın detay metni henüz eklenmedi.</p>}

      {sourceUrl && (
        <a
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex items-center gap-1.5 rounded-lg border border-ink-500/30 bg-white px-4 py-2 text-sm font-medium text-ink-700 hover:border-terracotta-500 hover:text-terracotta-600"
        >
          <ExternalLink className="h-4 w-4" /> Kaynak linki
        </a>
      )}
    </div>
  );
}
