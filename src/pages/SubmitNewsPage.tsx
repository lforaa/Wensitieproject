import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Send, CheckCircle2, Clock, XCircle, EyeOff, LogIn, AlertTriangle, Upload, X, Paperclip, ImageIcon, CornerDownLeft } from 'lucide-react';
import { supabase, supabaseConfigured, CATEGORIES, timeAgo, type NewsAttachment } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useProvinces, findProvinceByCode } from '@/hooks/useProvinces';
import { useTrendingTags } from '@/hooks/useTrendingTags';
import TagInput from '@/components/TagInput';
import NewsArticleView from '@/components/NewsArticleView';
import Footer from '@/components/Footer';

const inputCls =
  'w-full rounded-lg border border-cream-200 bg-white px-3 py-2 text-sm text-ink-800 outline-none focus:border-neon-500';
const labelCls = 'mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-500';
const miniBtn =
  'inline-flex items-center gap-1 rounded-lg border border-cream-200 bg-white px-2 py-1 text-xs font-medium text-ink-700 hover:border-neon-500';

const MAX_PENDING = 5;
const MAX_FILES = 5;
const MAX_FILE_MB = 10;

interface MyPost {
  id: string;
  title: string;
  status: 'pending' | 'approved' | 'rejected' | 'hidden';
  created_at: string;
}

const STATUS_META: Record<MyPost['status'], { label: string; cls: string; icon: typeof Clock }> = {
  pending: { label: 'Onay bekliyor', cls: 'bg-terracotta-500/15 text-terracotta-600', icon: Clock },
  approved: { label: 'Yayında', cls: 'bg-neon-500/15 text-neon-600', icon: CheckCircle2 },
  rejected: { label: 'Reddedildi', cls: 'bg-ink-500/15 text-ink-600', icon: XCircle },
  hidden: { label: 'Gizlendi', cls: 'bg-ink-500/15 text-ink-600', icon: EyeOff },
};

function isHttpUrl(v: string) {
  return /^https?:\/\/\S+$/i.test(v);
}

export default function SubmitNewsPage() {
  const { session, profile, loading } = useAuth();
  const { provinces } = useProvinces();
  const { tags: trending } = useTrendingTags();

  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<string>('gundem');
  const [province, setProvince] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [attachments, setAttachments] = useState<NewsAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [mine, setMine] = useState<MyPost[] | null>(null);

  const userId = session?.user.id;

  const loadMine = useCallback(async () => {
    if (!userId) return;
    const { data } = await supabase
      .from('news')
      .select('id, title, status, created_at')
      .eq('submitted_by', userId)
      .eq('source_type', 'user')
      .order('created_at', { ascending: false })
      .limit(20);
    setMine((data as MyPost[]) ?? []);
  }, [userId]);

  useEffect(() => {
    void loadMine();
  }, [loadMine]);

  const pendingCount = (mine ?? []).filter((p) => p.status === 'pending').length;
  const limitReached = pendingCount >= MAX_PENDING;

  async function onPickFiles(files: FileList | null) {
    if (!files || files.length === 0 || !userId) return;
    setUploading(true);
    setMsg(null);
    const added: NewsAttachment[] = [];
    for (const file of Array.from(files)) {
      if (attachments.length + added.length >= MAX_FILES) {
        setMsg({ ok: false, text: `En fazla ${MAX_FILES} dosya ekleyebilirsin.` });
        break;
      }
      if (file.size > MAX_FILE_MB * 1024 * 1024) {
        setMsg({ ok: false, text: `${file.name} ${MAX_FILE_MB} MB'tan büyük, atlandı.` });
        continue;
      }
      const okType = file.type.startsWith('image/') || file.type === 'application/pdf';
      if (!okType) {
        setMsg({ ok: false, text: `${file.name} desteklenmiyor. Sadece görsel ve PDF yükleyebilirsin.` });
        continue;
      }
      const ext = file.name.includes('.') ? file.name.split('.').pop() : 'bin';
      const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage
        .from('news-files')
        .upload(path, file, { contentType: file.type || undefined });
      if (error) {
        setMsg({ ok: false, text: `${file.name} yüklenemedi: ${error.message}` });
        continue;
      }
      const { data } = supabase.storage.from('news-files').getPublicUrl(path);
      let name = file.name;
      const taken = new Set([...attachments, ...added].map((a) => a.name.toLowerCase()));
      let n = 2;
      while (taken.has(name.toLowerCase())) {
        name = file.name.replace(/(\.[^.]+)?$/, ` (${n++})$1`);
      }
      added.push({ name, url: data.publicUrl, type: file.type });
    }
    setAttachments((prev) => [...prev, ...added]);
    setUploading(false);
  }

  function insertToken(name: string) {
    const token = `</${name}>`;
    const el = bodyRef.current;
    if (!el) {
      setBody((b) => `${b}${b ? '\n' : ''}${token}\n`);
      return;
    }
    const s = el.selectionStart ?? body.length;
    const e = el.selectionEnd ?? body.length;
    setBody(`${body.slice(0, s)}\n${token}\n${body.slice(e)}`);
    requestAnimationFrame(() => {
      el.focus();
      const pos = s + token.length + 2;
      el.setSelectionRange(pos, pos);
    });
  }

  function removeAttachment(a: NewsAttachment) {
    setAttachments((prev) => prev.filter((x) => x.url !== a.url));
    setBody((b) => b.split(`</${a.name}>`).join(''));
    if (imageUrl === a.url) setImageUrl('');
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!userId) return;
    setMsg(null);

    if (title.trim().length < 3) return setMsg({ ok: false, text: 'Başlık en az 3 karakter olmalı.' });
    if (imageUrl.trim() && !isHttpUrl(imageUrl.trim())) return setMsg({ ok: false, text: 'Görsel adresi http:// veya https:// ile başlamalı.' });
    if (sourceUrl.trim() && !isHttpUrl(sourceUrl.trim())) return setMsg({ ok: false, text: 'Kaynak bağlantısı http:// veya https:// ile başlamalı.' });
    if (!body.trim() && !summary.trim()) return setMsg({ ok: false, text: 'Haber metni ya da kısa özet yazmalısın.' });

    setBusy(true);
    const { error } = await supabase.from('news').insert({
      title: title.trim(),
      summary: summary.trim() || null,
      body: body.trim() || null,
      category,
      province_code: province || null,
      image_url: imageUrl.trim() || null,
      source_url: sourceUrl.trim() || null,
      tags,
      attachments,
      status: 'pending',
      source_type: 'user',
      submitted_by: userId,
    });
    setBusy(false);

    if (error) {
      setMsg({
        ok: false,
        text:
          error.code === '42501'
            ? `Gönderilemedi. Aynı anda en fazla ${MAX_PENDING} bekleyen haberin olabilir; onaylanmasını bekle.`
            : `Gönderilemedi: ${error.message}`,
      });
      return;
    }

    setMsg({ ok: true, text: 'Haberin admin onayına gönderildi. Onaylanınca yayınlanacak.' });
    setTitle(''); setSummary(''); setBody(''); setImageUrl(''); setSourceUrl('');
    setProvince(''); setTags([]); setAttachments([]);
    void loadMine();
  }

  if (loading) {
    return (
      <div className="grid place-items-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-neon-500" />
      </div>
    );
  }

  if (!supabaseConfigured || !session) {
    return (
      <>
        <div className="mx-auto max-w-md px-4 py-24 text-center">
          <LogIn className="mx-auto h-12 w-12 text-terracotta-500" />
          <h1 className="mt-4 font-display text-2xl font-bold text-ink-800">Haber paylaşmak için giriş yap</h1>
          <p className="mt-2 text-sm text-ink-600">
            Paylaştığın haber admin onayından sonra yayınlanır.
          </p>
          <Link
            to="/giris"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-terracotta-500 px-4 py-2 text-sm font-semibold text-cream-50 hover:bg-terracotta-600"
          >
            Giriş yap
          </Link>
        </div>
        <Footer />
      </>
    );
  }

  return (
    <>
      <div className="border-b border-ink-500/15 bg-cream-100/60">
        <div className="mx-auto max-w-7xl px-4 py-8">
          <h1 className="font-display text-3xl font-bold text-ink-800">Haber paylaş</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-600">
            Bir gelişmeyi bizimle paylaş. Gönderin önce adminlere gider; onaylanırsa yayınlanır ve haritada görünür.
            {profile?.display_name && <> Yayınlanınca <b>{profile.display_name}</b> takma adıyla gönderen olarak kayıtlı kalırsın; adın haberde gösterilmez.</>}
          </p>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl items-start gap-6 px-4 py-8 lg:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <form onSubmit={submit} className="space-y-4 rounded-xl border border-cream-200 bg-white p-6 shadow-card">
            {limitReached && (
              <p className="flex items-center gap-2 rounded-lg bg-terracotta-500/10 px-3 py-2 text-sm text-terracotta-600">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Onay bekleyen {MAX_PENDING} haberin var. Biri sonuçlanınca yenisini gönderebilirsin.
              </p>
            )}
            <div>
              <label className={labelCls}>Başlık *</label>
              <input className={inputCls} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div>
              <label className={labelCls}>Kısa özet</label>
              <input className={inputCls} value={summary} maxLength={400} onChange={(e) => setSummary(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Haber metni</label>
              <textarea ref={bodyRef} className={`${inputCls} min-h-[160px]`} value={body} maxLength={10000} onChange={(e) => setBody(e.target.value)} />
              <p className="mt-1 text-xs text-ink-500">{body.length} / 10000</p>
            </div>

            <div>
              <label className={labelCls}>Dosya / fotoğraf ekle (en fazla {MAX_FILES}, {MAX_FILE_MB} MB)</label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-cream-200 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 hover:border-neon-500">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {uploading ? 'Yükleniyor…' : 'Görsel veya PDF seç'}
                <input
                  type="file"
                  multiple
                  accept="image/*,application/pdf"
                  className="hidden"
                  disabled={uploading || attachments.length >= MAX_FILES}
                  onChange={(e) => { onPickFiles(e.target.files); e.target.value = ''; }}
                />
              </label>
              <p className="mt-1 text-xs text-ink-500">
                Metne <code className="rounded bg-cream-100 px-1">{'</dosyaadı>'}</code> yazarsan dosya haberde o yerde görünür.
              </p>
              {attachments.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {attachments.map((a) => (
                    <li key={a.url} className="flex flex-wrap items-center gap-2 rounded-lg border border-cream-200 px-3 py-2 text-sm">
                      {a.type.startsWith('image/') ? <ImageIcon className="h-4 w-4 text-ink-500" /> : <Paperclip className="h-4 w-4 text-ink-500" />}
                      <span className="min-w-0 flex-1 truncate font-medium text-ink-800">{a.name}</span>
                      <button type="button" className={miniBtn} onClick={() => insertToken(a.name)}>
                        <CornerDownLeft className="h-3.5 w-3.5" /> Metne ekle
                      </button>
                      {a.type.startsWith('image/') && (
                        <button type="button" className={miniBtn} onClick={() => setImageUrl(a.url)}>
                          {imageUrl === a.url ? 'Kapak ✓' : 'Kapak yap'}
                        </button>
                      )}
                      <button type="button" className={miniBtn} onClick={() => removeAttachment(a)} aria-label="Kaldır">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Kategori</label>
                <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => (<option key={c.key} value={c.key}>{c.label}</option>))}
                </select>
              </div>
              <div>
                <label className={labelCls}>İl</label>
                <select className={inputCls} value={province} onChange={(e) => setProvince(e.target.value)}>
                  <option value="">İl seç…</option>
                  {provinces.map((p) => (<option key={p.code} value={p.code}>{p.name}</option>))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Görsel adresi</label>
                <input className={inputCls} value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://... ya da yukarıdan 'Kapak yap'" />
              </div>
              <div>
                <label className={labelCls}>Kaynak bağlantısı</label>
                <input className={inputCls} value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://..." />
              </div>
            </div>
            <div>
              <label className={labelCls}>Etiketler</label>
              <TagInput value={tags} onChange={setTags} suggestions={trending.map((t) => t.tag)} />
            </div>
            <button
              type="submit"
              disabled={busy || limitReached || uploading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-terracotta-500 px-4 py-2 text-sm font-semibold text-cream-50 transition-colors hover:bg-terracotta-600 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Onaya gönder
            </button>
            {msg && <p className={`text-sm ${msg.ok ? 'text-neon-500' : 'text-terracotta-600'}`}>{msg.text}</p>}
          </form>

          <section className="rounded-xl border border-cream-200 bg-white p-6 shadow-card">
            <h2 className="font-display text-lg font-bold text-ink-800">Gönderilerim</h2>
            {mine === null ? (
              <Loader2 className="mt-3 h-5 w-5 animate-spin text-neon-500" />
            ) : mine.length === 0 ? (
              <p className="mt-2 text-sm text-ink-500">Henüz haber göndermedin.</p>
            ) : (
              <ul className="mt-3 divide-y divide-cream-200">
                {mine.map((p) => {
                  const m = STATUS_META[p.status] ?? STATUS_META.pending;
                  return (
                    <li key={p.id} className="flex flex-wrap items-center gap-2 py-2.5">
                      <div className="min-w-0 flex-1">
                        {p.status === 'approved' ? (
                          <Link to={`/haber/${p.id}`} className="block truncate text-sm font-semibold text-ink-800 hover:underline">{p.title}</Link>
                        ) : (
                          <span className="block truncate text-sm font-semibold text-ink-800">{p.title}</span>
                        )}
                        <span className="text-xs text-ink-500">{timeAgo(p.created_at)}</span>
                      </div>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${m.cls}`}>
                        <m.icon className="h-3.5 w-3.5" /> {m.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-20">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-500">Önizleme</h2>
            <span className="text-xs text-ink-400">Yayınlanırsa böyle görünür</span>
          </div>
          <div className="max-h-[calc(100vh-8rem)] overflow-y-auto overflow-x-hidden rounded-xl border border-cream-200 bg-cream-50 p-5 shadow-card">
            <NewsArticleView
              category={category}
              province={findProvinceByCode(provinces, province || null)}
              timeLabel="Şimdi"
              title={title}
              summary={summary}
              imageUrl={isHttpUrl(imageUrl.trim()) ? imageUrl.trim() : null}
              body={body}
              attachments={attachments}
              tags={tags}
              sourceUrl={isHttpUrl(sourceUrl.trim()) ? sourceUrl.trim() : null}
              linkProvince={false}
              placeholder
            />
          </div>
        </aside>
      </div>
      <Footer />
    </>
  );
}