import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ExternalLink, MapPin, Eye, Share2, MessageSquare, Send, AlertTriangle } from 'lucide-react';
import { supabase, type News, type Province, type Comment, categoryLabel, timeAgo } from '@/lib/supabase';
import { useProvinces, findProvinceByCode } from '@/hooks/useProvinces';
import { EmptyStateLight } from '@/components/EmptyState';
import { useAuth } from '@/context/AuthContext';
import Footer from '@/components/Footer';

export default function NewsDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { provinces } = useProvinces();
  const { session, profile } = useAuth();
  const [news, setNews] = useState<News | null | undefined>(undefined);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [commentText, setCommentText] = useState('');
  // Takma ad hesaptan otomatik gelir (kayıt sırasında girilen ad)
  const metaName = session?.user.user_metadata?.display_name as string | undefined;
  const displayName = (profile?.display_name || metaName || '').trim() || 'Kullanıcı';
  const [submitting, setSubmitting] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setNews(undefined);
    supabase
      .from('news')
      .select('*')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => {
        setNews((data as News) ?? null);
        if (data) {
          // görüntülenme artır
          supabase.rpc('increment_views', { news_id: id }).then(() => {});
        }
      });

    supabase
      .from('comments')
      .select('*')
      .eq('news_id', id)
      .eq('deleted', false)
      .order('created_at', { ascending: false })
      .then(({ data }) => setComments((data as Comment[]) ?? []));
  }, [id]);

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    if (!session) {
      setCommentError('Yorum yazmak için giriş yapmalısın.');
      return;
    }
    if (!commentText.trim()) {
      setCommentError('Yorum yazmalısın.');
      return;
    }
    setSubmitting(true);
    setCommentError(null);
    const { data, error } = await supabase
      .from('comments')
      .insert({
        news_id: id,
        display_name: displayName.slice(0, 40),
        body: commentText.trim().slice(0, 1000),
        created_by: session.user.id,
      })
      .select('*')
      .single();
    setSubmitting(false);
    if (error) {
      setCommentError('Yorum gönderilemedi. Tekrar dene.');
      return;
    }
    if (data) setComments((prev) => [data as Comment, ...(prev ?? [])]);
    setCommentText('');
  }

  if (news === undefined) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <div className="h-8 w-40 animate-pulse rounded bg-ink-100" />
        <div className="mt-6 h-64 animate-pulse rounded-2xl bg-ink-100" />
      </div>
    );
  }

  if (news === null) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <EmptyStateLight
          title="Haber bulunamadı"
          message="Aradığın haber silinmiş, yayınlanmamış veya hiç var olmamış olabilir."
          actionLabel="Ana sayfaya dön"
          actionTo="/"
        />
        <Footer />
      </div>
    );
  }

  const province: Province | null = findProvinceByCode(provinces, news.province_code);

  return (
    <>
      <article className="mx-auto max-w-3xl px-4 py-8">
        <Link to="/" className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-terracotta-600">
          <ArrowLeft className="h-4 w-4" /> Geri
        </Link>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-terracotta-500/15 px-2 py-0.5 font-medium text-terracotta-600">
            {categoryLabel(news.category)}
          </span>
          {province && (
            <Link
              to={`/il/${province.code}`}
              className="inline-flex items-center gap-1 rounded-full bg-neon-500/15 px-2 py-0.5 font-medium text-neon-600 hover:bg-neon-500/25"
            >
              <MapPin className="h-3 w-3" /> {province.name}
            </Link>
          )}
          <span className="text-ink-500">{timeAgo(news.created_at)}</span>
        </div>

        <h1 className="mt-3 text-balance font-display text-3xl font-bold leading-tight text-ink-800 sm:text-4xl">
          {news.title}
        </h1>

        {news.summary && <p className="mt-4 text-lg text-ink-700">{news.summary}</p>}

        {news.image_url && (
          <figure className="mt-6 overflow-hidden rounded-2xl bg-ink-100">
            <img src={news.image_url} alt={news.title} className="w-full object-cover" />
          </figure>
        )}

        {news.body && (
          <div className="prose prose-stone mt-6 max-w-none">
            <p className="whitespace-pre-line text-ink-700">{news.body}</p>
          </div>
        )}

        {!news.body && !news.summary && (
          <p className="mt-6 text-ink-500">Bu haberın detay metni henüz eklenmedi.</p>
        )}

        {news.source_url && (
          <a
            href={news.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex items-center gap-1.5 rounded-lg border border-ink-500/30 bg-white px-4 py-2 text-sm font-medium text-ink-700 hover:border-terracotta-500 hover:text-terracotta-600"
          >
            <ExternalLink className="h-4 w-4" /> Kaynak linki
          </a>
        )}

        <div className="mt-6 flex items-center gap-4 border-y border-ink-500/15 py-3 text-sm text-ink-500">
          <span className="flex items-center gap-1"><Eye className="h-4 w-4" /> {news.views_count} görüntülenme</span>
          <span className="flex items-center gap-1"><Share2 className="h-4 w-4" /> {news.shares_count} paylaşım</span>
          <span className="flex items-center gap-1"><MessageSquare className="h-4 w-4" /> {comments?.length ?? 0} yorum</span>
        </div>

        {/* Yorumlar */}
        <section className="mt-8">
          <h2 className="font-display text-xl font-bold text-ink-800">Yorumlar</h2>
          <p className="mt-1 text-xs text-ink-500">
            Yorumlar tamamen anonimdir; hesabındaki takma adla görünür. E-postan yalnızca yöneticilere görünür.
          </p>

          {session ? (
            <form onSubmit={submitComment} className="mt-4 rounded-xl border border-ink-500/15 bg-white p-4">
              <p className="text-xs text-ink-500">
                Şu takma adla yorum yapıyorsun: <span className="font-semibold text-ink-800">{displayName}</span>
              </p>
              <label className="mt-3 block text-xs font-medium text-ink-600">Yorumun</label>
              <textarea
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                maxLength={1000}
                rows={3}
                className="mt-1 w-full rounded-lg border border-ink-500/30 px-3 py-2 text-sm focus:border-terracotta-500 focus:outline-none"
              />
              {commentError && (
                <p className="mt-2 flex items-center gap-1 text-xs text-terracotta-600">
                  <AlertTriangle className="h-3 w-3" /> {commentError}
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-terracotta-500 px-4 py-2 text-sm font-semibold text-cream-50 transition-colors hover:bg-terracotta-600 disabled:opacity-60"
              >
                <Send className="h-4 w-4" /> Gönder
              </button>
            </form>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-ink-500/30 bg-cream-100/60 p-4 text-sm text-ink-600">
              Yorum yazmak için <Link to="/giris" className="font-semibold text-terracotta-600">giriş yap</Link>.
            </div>
          )}

          <div className="mt-4 flex flex-col gap-3">
            {comments === null ? (
              <p className="text-sm text-ink-500">Yorumlar yükleniyor...</p>
            ) : comments.length === 0 ? (
              <p className="text-sm text-ink-500">Henüz yorum yok. İlk yorumu sen yaz.</p>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="rounded-xl border border-ink-500/15 bg-white p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-semibold text-ink-800">{c.display_name}</span>
                    <span className="text-xs text-ink-500">{timeAgo(c.created_at)}</span>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-sm text-ink-700">{c.body}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </article>
      <Footer />
    </>
  );
}