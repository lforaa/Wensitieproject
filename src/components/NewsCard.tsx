import { Link } from 'react-router-dom';
import { ArrowRight, ImageOff } from 'lucide-react';
import type { News, Province } from '@/lib/supabase';
import { categoryLabel, timeAgo } from '@/lib/supabase';

interface Props {
  news: News;
  province?: Province | null;
  variant?: 'default' | 'compact';
}

export default function NewsCard({ news, province, variant = 'default' }: Props) {
  if (variant === 'compact') {
    return (
      <Link
        to={`/haber/${news.id}`}
        className="group flex gap-3 rounded-lg p-2 transition-colors hover:bg-ink-700/40"
      >
        <div className="grid h-14 w-20 shrink-0 place-items-center overflow-hidden rounded-md bg-ink-600 text-ink-400">
          {news.image_url ? (
            <img src={news.image_url} alt="" className="h-full w-full object-cover" loading="lazy" />
          ) : (
            <ImageOff className="h-5 w-5" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm font-medium text-cream-50">{news.title}</p>
          <p className="mt-1 text-xs text-ink-400">
            {categoryLabel(news.category)} · {timeAgo(news.created_at)}
          </p>
        </div>
      </Link>
    );
  }

  return (
    <article className="group overflow-hidden rounded-xl border border-ink-700/60 bg-ink-800/60 shadow-card transition-transform hover:-translate-y-0.5">
      <Link to={`/haber/${news.id}`}>
        <div className="aspect-[16/9] w-full overflow-hidden bg-ink-600">
          {news.image_url ? (
            <img
              src={news.image_url}
              alt={news.title}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="grid h-full w-full place-items-center text-ink-400">
              <ImageOff className="h-8 w-8" />
            </div>
          )}
        </div>
        <div className="p-4">
          <div className="mb-2 flex items-center gap-2 text-xs">
            <span className="rounded-full bg-terracotta-500/15 px-2 py-0.5 font-medium text-terracotta-400">
              {categoryLabel(news.category)}
            </span>
            {province && (
              <span className="rounded-full bg-neon-500/15 px-2 py-0.5 font-medium text-neon-400">
                {province.name}
              </span>
            )}
            <span className="text-ink-400">{timeAgo(news.created_at)}</span>
          </div>
          <h3 className="text-balance font-display text-lg font-bold leading-snug text-cream-50">
            {news.title}
          </h3>
          {news.summary && (
            <p className="mt-2 line-clamp-2 text-sm text-cream-100/70">{news.summary}</p>
          )}
          <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-neon-400 transition-colors group-hover:text-neon-500">
            Daha fazlası <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </Link>
    </article>
  );
}
