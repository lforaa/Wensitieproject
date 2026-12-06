import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { TREND_DAYS, TREND_LIMIT } from '@/lib/tags';

export interface TrendingTag {
  tag: string;
  news_count: number;
  views: number;
  comments: number;
  shares: number;
  score: number;
}

const TTL = 5 * 60 * 1000;
let cache: { at: number; data: TrendingTag[] } | null = null;

/** Yeni haber yayınlanınca çağır; bir sonraki yüklemede liste yeniden hesaplanır. */
export function invalidateTrendingTags() {
  cache = null;
}

/** Son 30 günün en çok etkileşim alan 6 etiketi (SQL: trending_tags) */
export function useTrendingTags() {
  const [tags, setTags] = useState<TrendingTag[]>(cache?.data ?? []);
  const [loading, setLoading] = useState(!cache);

  useEffect(() => {
    if (cache && Date.now() - cache.at < TTL) {
      setTags(cache.data);
      setLoading(false);
      return;
    }
    let dead = false;
    supabase.rpc('trending_tags', { days: TREND_DAYS, lim: TREND_LIMIT }).then(({ data }) => {
      if (dead) return;
      const list = ((data as TrendingTag[] | null) ?? []).map((r) => ({
        tag: r.tag,
        news_count: Number(r.news_count),
        views: Number(r.views),
        comments: Number(r.comments),
        shares: Number(r.shares),
        score: Number(r.score),
      }));
      cache = { at: Date.now(), data: list };
      setTags(list);
      setLoading(false);
    });
    return () => {
      dead = true;
    };
  }, []);

  return { tags, loading };
}
