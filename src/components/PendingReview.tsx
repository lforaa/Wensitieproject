import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, X, Loader2, Inbox, Paperclip } from 'lucide-react';
import { supabase, categoryLabel, timeAgo, type News } from '@/lib/supabase';
import { useProvinces, findProvinceByCode } from '@/hooks/useProvinces';
import { invalidateTrendingTags } from '@/hooks/useTrendingTags';
import NewsArticleView from '@/components/NewsArticleView';

const btnGhost =
  'inline-flex items-center gap-1.5 rounded-lg border border-cream-200 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 hover:border-neon-500 disabled:opacity-50';

export default function PendingReview() {
  const { provinces } = useProvinces();
  const [rows, setRows] = useState<News[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('news')
      .select('*')
      .eq('status', 'pending')
      .order('created_at', { ascending: true })
      .limit(100);
    if (error) {
      setMsg({ ok: false, text: `Liste okunamadı: ${error.message}` });
      setRows([]);
      return;
    }
    const list = (data as News[]) ?? [];
    setRows(list);
    setSelectedId((cur) => (cur && list.some((n) => n.id === cur) ? cur : list[0]?.id ?? null));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function decide(n: News, status: 'approved' | 'rejected') {
    if (status === 'rejected' && !window.confirm(`“${n.title}” reddedilsin mi?`)) return;
    setBusyId(n.id);
    setMsg(null);
    const { data, error } = await supabase.from('news').update({ status }).eq('id', n.id).select('id');
    setBusyId(null);
    if (error || !data || data.length === 0) {
      setMsg({ ok: false, text: `İşlem başarısız: ${error?.message ?? 'yetki yok ya da kayıt bulunamadı'}` });
      return;
    }
    if (status === 'approved') invalidateTrendingTags();
    setMsg({ ok: true, text: status === 'approved' ? 'Haber yayınlandı.' : 'Haber reddedildi.' });
    await load();
  }

  if (rows === null) return <Loader2 className="h-5 w-5 animate-spin text-neon-500" />;

  const selected = rows.find((n) => n.id === selectedId) ?? null;

  return (
    <div>
      <p className="mb-4 text-sm text-ink-600">
        Kullanıcıların gönderdiği haberler burada beklenir. Soldan seç, sağda yayınlanınca nasıl görüneceğini oku, sonra onayla ya da reddet.
      </p>
      {msg && <p className={`mb-3 text-sm ${msg.ok ? 'text-neon-500' : 'text-terracotta-600'}`}>{msg.text}</p>}

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-cream-200 bg-white p-10 text-center">
          <Inbox className="mx-auto h-8 w-8 text-ink-400" />
          <p className="mt-3 text-sm font-medium text-ink-600">Onay bekleyen haber yok.</p>
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[320px_1fr]">
          <ul className="max-h-[75vh] divide-y divide-cream-200 overflow-y-auto rounded-xl border border-cream-200 bg-white">
            {rows.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(n.id)}
                  className={`block w-full px-4 py-3 text-left ${selectedId === n.id ? 'bg-cream-100' : 'hover:bg-cream-50'}`}
                >
                  <p className="line-clamp-2 text-sm font-semibold text-ink-800">{n.title}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-ink-500">
                    <span>{categoryLabel(n.category)}</span>
                    <span>{timeAgo(n.created_at)}</span>
                    {(n.attachments?.length ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <Paperclip className="h-3 w-3" /> {n.attachments!.length}
                      </span>
                    )}
                  </p>
                </button>
              </li>
            ))}
          </ul>

          {selected && (
            <div className="min-w-0 rounded-xl border border-cream-200 bg-white p-5 shadow-card">
              <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-cream-200 pb-4">
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-neon-500 px-4 py-2 text-sm font-semibold text-ink-900 transition-colors hover:bg-neon-400 disabled:opacity-50"
                  disabled={busyId === selected.id}
                  onClick={() => decide(selected, 'approved')}
                >
                  {busyId === selected.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Onayla ve yayınla
                </button>
                <button
                  type="button"
                  className={`${btnGhost} text-terracotta-600`}
                  disabled={busyId === selected.id}
                  onClick={() => decide(selected, 'rejected')}
                >
                  <X className="h-3.5 w-3.5" /> Reddet
                </button>
                <span className="ml-auto text-xs text-ink-500">
                  Düzenlemek için önce onayla, sonra “Haberleri yönet / düzenle” sekmesinden düzenle.
                </span>
              </div>

              {selected.source_url && (
                <p className="mb-3 text-xs text-ink-500">
                  Gönderenin kaynağı:{' '}
                  <a href={selected.source_url} target="_blank" rel="noopener noreferrer" className="break-all font-medium underline">
                    {selected.source_url}
                  </a>
                </p>
              )}

              <NewsArticleView
                category={selected.category}
                province={findProvinceByCode(provinces, selected.province_code)}
                timeLabel={timeAgo(selected.created_at)}
                title={selected.title}
                summary={selected.summary}
                imageUrl={selected.image_url}
                body={selected.body}
                attachments={selected.attachments ?? []}
                tags={selected.tags ?? []}
                sourceUrl={null}
                linkProvince={false}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export { Link };
