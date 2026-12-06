import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Download, FileText, ChevronDown, Paperclip, Maximize2, X } from 'lucide-react';
import type { NewsAttachment } from '@/lib/supabase';

type Kind = 'image' | 'pdf' | 'video' | 'audio' | 'text' | 'other';

function kindOf(a: NewsAttachment): Kind {
  const ext = a.name.split('.').pop()?.toLowerCase() ?? '';
  const t = a.type || '';
  if (t.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif'].includes(ext)) return 'image';
  if (t === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (t.startsWith('video/') || ['mp4', 'webm', 'mov'].includes(ext)) return 'video';
  if (t.startsWith('audio/') || ['mp3', 'wav', 'ogg', 'm4a'].includes(ext)) return 'audio';
  if (t === 'text/plain' || ext === 'txt') return 'text';
  return 'other';
}

/**
 * Supabase Storage dosyaları "sandbox" CSP başlığıyla geliyor; bu yüzden PDF/txt doğrudan
 * <iframe src=url> içinde boş görünebiliyor. Dosyayı fetch edip blob adresiyle açınca sorun kalmıyor.
 */
function BlobFrame({ a, mime, className, hash = '' }: { a: NewsAttachment; mime: string; className: string; hash?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let dead = false;
    let objectUrl: string | null = null;
    setSrc(null);
    setErr(null);
    fetch(a.url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.blob();
      })
      .then((b) => {
        if (dead) return;
        objectUrl = URL.createObjectURL(new Blob([b], { type: mime }));
        setSrc(objectUrl);
      })
      .catch((e) => !dead && setErr(String(e.message ?? e)));
    return () => {
      dead = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [a.url, mime]);

  if (err) {
    return (
      <p className="p-3 text-sm text-terracotta-600">
        Dosya açılamadı ({err}). Dosya adresi erişilebilir değil; bucket'ın public olduğunu kontrol et. Üstteki "İndir" ile deneyebilirsin.
      </p>
    );
  }
  if (!src) return <div className="h-40 animate-pulse rounded-lg bg-ink-100" />;
  return <iframe src={`${src}${hash}`} title={a.name} className={className} />;
}

function Viewer({ a }: { a: NewsAttachment }) {
  const k = kindOf(a);
  if (k === 'image') return <img src={a.url} alt={a.name} className="w-full rounded-lg" />;
  if (k === 'pdf') return <BlobFrame
        a={a}
        mime="application/pdf"
        hash="#toolbar=0&navpanes=0&scrollbar=1&view=FitH"
        className="h-[80vh] w-full rounded-lg border-0 bg-white"
      />;
  if (k === 'text') return <BlobFrame a={a} mime="text/plain" className="h-[50vh] w-full rounded-lg bg-white" />;
  if (k === 'video') return <video src={a.url} controls className="w-full rounded-lg" />;
  if (k === 'audio') return <audio src={a.url} controls className="w-full" />;
  return (
    <p className="text-sm text-ink-600">
      Bu dosya türü tarayıcıda önizlenemiyor. Aşağıdaki bağlantıdan indirebilirsin.
    </p>
  );
}

function Attachment({ a, defaultOpen = true }: { a: NewsAttachment; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const boxRef = useRef<HTMLDivElement>(null);
  const viewable = kindOf(a) !== 'other';

  return (
    <figure className="my-5 overflow-hidden rounded-xl border border-ink-500/15 bg-white shadow-card">
      <figcaption className="flex items-center gap-2 px-3 py-2 text-sm">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
          aria-expanded={open}
        >
          <FileText className="h-4 w-4 shrink-0 text-terracotta-500" />
          <span className="min-w-0 flex-1 truncate font-medium text-ink-800">{a.name}</span>
          <ChevronDown className={`h-4 w-4 shrink-0 text-ink-500 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        {open && viewable && (
          <button
            type="button"
            onClick={() => boxRef.current?.requestFullscreen?.()}
            className="inline-flex items-center gap-1 rounded-md border border-ink-500/20 px-2 py-1 text-xs text-ink-700 hover:border-terracotta-500"
            title="Tam ekran"
          >
            <Maximize2 className="h-3.5 w-3.5" /> Tam ekran
          </button>
        )}
        {/* Yeni sekme açmaz: aynı sekmede indirir */}
        <a
          href={a.url}
          download={a.name}
          className="inline-flex items-center gap-1 rounded-md border border-ink-500/20 px-2 py-1 text-xs text-ink-700 hover:border-terracotta-500"
        >
          <Download className="h-3.5 w-3.5" /> İndir
        </a>
        {open && (
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="inline-flex items-center gap-1 rounded-md bg-ink-800 px-2 py-1 text-xs font-medium text-cream-50 hover:bg-terracotta-600"
          >
            <X className="h-3.5 w-3.5" /> Kapat
          </button>
        )}
      </figcaption>
      {open && (
        <div ref={boxRef} className="border-t border-ink-500/10 bg-white p-2">
          <Viewer a={a} />
        </div>
      )}
    </figure>
  );
}

function findAttachment(list: NewsAttachment[], raw: string) {
  const q = raw.trim().toLowerCase();
  return list.find((a) => {
    const n = a.name.toLowerCase();
    const noExt = n.replace(/\.[^.]+$/, '');
    return n === q || noExt === q;
  });
}

/**
 * Metinde </dosyaadı> yazılan yerde ilgili ek, sayfada (aynı sekmede) açılır.
 * Metinde geçmeyen ekler en altta "Ekler" altında kapalı kartlar olarak listelenir.
 */
export default function NewsBody({ body, attachments }: { body: string | null; attachments: NewsAttachment[] }) {
  const used = new Set<string>();
  const parts: ReactNode[] = [];

  if (body) {
    const re = /<\/([^<>\n]+?)>/g;
    let last = 0;
    let m: RegExpExecArray | null;
    let i = 0;
    while ((m = re.exec(body)) !== null) {
      const att = findAttachment(attachments, m[1]);
      if (!att) continue; // eşleşmezse düz metin kalır
      if (m.index > last) {
        parts.push(<p key={`t${i++}`} className="whitespace-pre-line text-ink-700 [overflow-wrap:anywhere]">{body.slice(last, m.index)}</p>);
      }
      used.add(att.url);
      parts.push(<Attachment key={`a${i++}`} a={att} />);
      last = m.index + m[0].length;
    }
    if (last < body.length) {
      parts.push(<p key={`t${i++}`} className="whitespace-pre-line text-ink-700 [overflow-wrap:anywhere]">{body.slice(last)}</p>);
    }
  }

  const rest = attachments.filter((a) => !used.has(a.url));

  return (
    <>
      {parts.length > 0 && <div className="mt-6 min-w-0 max-w-none">{parts}</div>}
      {rest.length > 0 && (
        <section className="mt-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink-800">
            <Paperclip className="h-4 w-4" /> Ekler
          </h2>
          {rest.map((a) => (
            <Attachment key={a.url} a={a} defaultOpen={false} />
          ))}
        </section>
      )}
    </>
  );
}