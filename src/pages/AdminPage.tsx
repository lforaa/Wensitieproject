import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type * as GeoJSON from 'geojson';
import { Loader2, MapPin, Newspaper, ShieldAlert, Trash2, Undo2, Eraser, Link2, Check, X, EyeOff, Book, Upload, FileText } from 'lucide-react';
import { supabase, CATEGORIES, categoryLabel, timeAgo, type News } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useProvinces } from '@/hooks/useProvinces';
import ZoneEditor, { type DrawMode, type ShapeState } from '@/components/ZoneEditor';
import LocationPicker, { type LonLat } from '@/components/LocationPicker';
import { PRESET_COLORS, ZONE_TYPES, zoneTypeMeta, type MapZone } from '@/lib/zones';

type Tab = 'news' | 'map' | 'moderate' | 'arsiv';

const inputCls =
  'w-full rounded-lg border border-cream-200 bg-white px-3 py-2 text-sm text-ink-800 outline-none focus:border-neon-500';
const labelCls = 'mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-500';
const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-terracotta-500 px-4 py-2 text-sm font-semibold text-cream-50 transition-colors hover:bg-terracotta-600 disabled:opacity-50';
const btnGhost =
  'inline-flex items-center gap-1.5 rounded-lg border border-cream-200 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 hover:border-neon-500 disabled:opacity-50';

export default function AdminPage() {
  const { session, profile, loading } = useAuth();
  const [tab, setTab] = useState<Tab>('map');

  if (loading) {
    return (
      <div className="grid place-items-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-neon-500" />
      </div>
    );
  }

  if (!session || profile?.role !== 'admin') {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-terracotta-500" />
        <h1 className="mt-4 font-display text-2xl font-bold text-ink-800">Bu sayfa sadece yöneticiler için</h1>
        <p className="mt-2 text-sm text-ink-600">Admin hesabıyla giriş yapman gerekiyor.</p>
        <Link to="/giris" className={`${btnPrimary} mt-6`}>Giriş yap</Link>
      </div>
    );
  }

  const tabs: { key: Tab; label: string; icon: typeof Newspaper }[] = [
    { key: 'map', label: 'Harita işaretleri', icon: MapPin },
    { key: 'news', label: 'Haber ekle', icon: Newspaper },
    { key: 'moderate', label: 'Haberleri yönet', icon: Check },
    { key: "arsiv", label: "Arşiv dosyası ekle", icon: Book },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="font-display text-3xl font-bold text-ink-800">Yönetim paneli</h1>
      <div className="mt-5 flex flex-wrap gap-2 border-b border-cream-200 pb-3">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              tab === t.key ? 'bg-ink-800 text-cream-50' : 'text-ink-600 hover:bg-cream-100'
            }`}
          >
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>
      <div className="mt-6">
        {tab === 'map' && <MapTab userId={session.user.id} />}
        {tab === 'news' && <NewsForm userId={session.user.id} />}
        {tab === 'moderate' && <ModerateNews />}
        {tab === 'arsiv' && <ArsivForm userId={session.user.id} />}
      </div>
    </div>
  );
}

/* ---------------- Arşiv dosyası ekle ---------------- */

/* ---------------- Arşiv dosyası ekle ---------------- */

function ArsivForm({ userId }: { userId: string }) {
  const { provinces } = useProvinces();
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [body, setBody] = useState('');
  const [archiveDate, setArchiveDate] = useState('');
  const [category, setCategory] = useState('belge');
  const [province, setProvince] = useState('');
  const [point, setPoint] = useState<LonLat | null>(null);
  
  // Dosya yükleme ve URL state'leri
  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; id?: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    setBusy(true);
    setMsg(null);

    let uploadedUrl = fileUrl.trim() || null;

    // Eğer bilgisayardan dosya seçildiyse önce Supabase Storage'a yükle
    if (file) {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${fileExt}`;
      const filePath = `${userId}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('archives') // Supabase Storage'daki bucket adın
        .upload(filePath, file);

      if (uploadError) {
        setBusy(false);
        setMsg({ ok: false, text: `Dosya yüklenemedi: ${uploadError.message}` });
        return;
      }

      const { data: urlData } = supabase.storage
        .from('archives')
        .getPublicUrl(filePath);

      uploadedUrl = urlData.publicUrl;
    }

    // Veritabanına kaydı ekle
    const { data, error } = await supabase
      .from('archives')
      .insert({
        title: title.trim(),
        summary: summary.trim() || null,
        body: body.trim() || null,
        archive_date: archiveDate || null,
        category,
        province_code: province || null,
        lon: point ? point[0] : null,
        lat: point ? point[1] : null,
        file_url: uploadedUrl,
        source_url: sourceUrl.trim() || null,
        created_by: userId,
      })
      .select('id')
      .single();

    setBusy(false);

    if (error) {
      setMsg({ ok: false, text: `Kaydedilemedi: ${error.message}` });
      return;
    }

    setMsg({ ok: true, text: 'Arşiv dosyası eklendi.', id: data?.id });
    setTitle('');
    setSummary('');
    setBody('');
    setArchiveDate('');
    setFile(null);
    setFileUrl('');
    setSourceUrl('');
    setPoint(null);
    setProvince('');
  }

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-4 rounded-xl border border-cream-200 bg-white p-6 shadow-card">
      <div>
        <label className={labelCls}>Arşiv Başlığı *</label>
        <input
          className={inputCls}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Örn. 1999 Marmara Depremi Raporu"
          required
        />
      </div>

      <div>
        <label className={labelCls}>Kısa Özet</label>
        <input
          className={inputCls}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Belge hakkında kısa açıklama..."
        />
      </div>

      <div>
        <label className={labelCls}>Detaylı Açıklama / İçerik</label>
        <textarea
          className={`${inputCls} min-h-[140px]`}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls}>Belge Türü</label>
          <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="belge">Resmi Belge / PDF</option>
            <option value="gazete">Gazete Kupürü</option>
            <option value="fotograf">Fotoğraf / Görsel</option>
            <option value="rapor">Rapor / Araştırma</option>
          </select>
        </div>

        <div>
          <label className={labelCls}>Belge Tarihi</label>
          <input
            type="date"
            className={inputCls}
            value={archiveDate}
            onChange={(e) => setArchiveDate(e.target.value)}
          />
        </div>
      </div>

{/* Dosya Yükleme Alanı */}
      <div className="rounded-xl border border-cream-200 bg-white p-4">
        <label className={labelCls}>Dosya Yükle (PDF, Görsel, Belge)</label>
        
        {!file ? (
          <label className="mt-1 flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-cream-200 bg-white px-4 py-5 text-center transition-colors hover:border-neon-500">
            <Upload className="h-6 w-6 text-ink-500" />
            <span className="mt-2 text-xs font-semibold text-ink-800">Bilgisayardan dosya seç</span>
            <span className="mt-0.5 text-xs text-ink-500">PDF, PNG, JPG, WEBP veya DOCX</span>
            <input
              type="file"
              className="hidden"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
              onChange={(e) => {
                const selected = e.target.files?.[0] ?? null;
                setFile(selected);
                if (selected) setFileUrl('');
              }}
            />
          </label>
        ) : (
          <div className="mt-1 flex items-center justify-between rounded-lg border border-cream-200 bg-white px-3 py-2">
            <div className="flex items-center gap-2 overflow-hidden">
              <FileText className="h-4 w-4 shrink-0 text-terracotta-500" />
              <span className="truncate text-sm font-medium text-ink-800">{file.name}</span>
              <span className="shrink-0 text-xs text-ink-500">
                ({(file.size / 1024 / 1024).toFixed(2)} MB)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFile(null)}
              className={`${btnGhost} ml-2 text-terracotta-600`}
            >
              <Trash2 className="h-3.5 w-3.5" /> Kaldır
            </button>
          </div>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Veya Harici Dosya URL</label>
            <input
              className={`${inputCls} disabled:bg-cream-100 disabled:text-ink-500`}
              value={fileUrl}
              disabled={!!file}
              onChange={(e) => setFileUrl(e.target.value)}
              placeholder={file ? 'Dosya seçildi' : 'https://...'}
            />
          </div>
          <div>
            <label className={labelCls}>Kaynak Bağlantısı</label>
            <input
              className={inputCls}
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>
        </div>
      </div>


      <button type="submit" disabled={busy || !title.trim()} className={btnPrimary}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} {busy ? 'Yükleniyor...' : 'Arşive Ekle'}
      </button>

      {msg && (
        <p className={`text-sm ${msg.ok ? 'text-neon-500' : 'text-terracotta-600'}`}>
          {msg.text}{' '}
          {msg.ok && msg.id && (
            <Link to={`/arsiv/${msg.id}`} className="font-semibold underline">
              Arşivi gör
            </Link>
          )}
        </p>
      )}
    </form>
  );
}


/* ---------------- Haber ekle ---------------- */

function NewsForm({ userId }: { userId: string }) {
  const { provinces } = useProvinces();
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('gundem');
  const [province, setProvince] = useState('');
  const [point, setPoint] = useState<LonLat | null>(null);
  const [imageUrl, setImageUrl] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; id?: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { data, error } = await supabase
      .from('news')
      .insert({
        title: title.trim(),
        summary: summary.trim() || null,
        body: body.trim() || null,
        category,
        province_code: province || null,
        lon: point ? point[0] : null,
        lat: point ? point[1] : null,
        image_url: imageUrl.trim() || null,
        source_url: sourceUrl.trim() || null,
        status: 'approved',
        source_type: 'admin',
        submitted_by: userId,
      })
      .select('id')
      .single();
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: `Kaydedilemedi: ${error.message}` });
      return;
    }
    setMsg({ ok: true, text: 'Haber yayınlandı.', id: data?.id });
    setTitle(''); setSummary(''); setBody(''); setImageUrl(''); setSourceUrl('');
    setPoint(null); setProvince('');
  }

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-4 rounded-xl border border-cream-200 bg-white p-6 shadow-card">
      <div>
        <label className={labelCls}>Başlık *</label>
        <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required />
      </div>
      <div>
        <label className={labelCls}>Kısa özet</label>
        <input className={inputCls} value={summary} onChange={(e) => setSummary(e.target.value)} />
      </div>
      <div>
        <label className={labelCls}>Haber metni</label>
        <textarea className={`${inputCls} min-h-[140px]`} value={body} onChange={(e) => setBody(e.target.value)} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls}>Kategori</label>
          <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => (<option key={c.key} value={c.key}>{c.label}</option>))}
          </select>
        </div>
        <div>
          <label className={labelCls}>Görsel adresi</label>
          <input className={inputCls} value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." />
        </div>
        <div>
          <label className={labelCls}>Kaynak bağlantısı</label>
          <input className={inputCls} value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://..." />
        </div>
      </div>
      <div>
        <label className={labelCls}>Konum (il ve nokta)</label>
        <select
          className={`${inputCls} mb-2`}
          value={province}
          onChange={(e) => { setProvince(e.target.value); setPoint(null); }}
        >
          <option value="">İl seç…</option>
          {provinces.map((p) => (<option key={p.code} value={p.code}>{p.name}</option>))}
        </select>
        <LocationPicker provinceCode={province} point={point} onChange={(code, pt) => { setProvince(code); setPoint(pt); }} />
        <p className="mt-1 text-xs text-ink-500">
          {point
            ? `Seçilen nokta: ${point[1].toFixed(4)}, ${point[0].toFixed(4)}`
            : province
              ? 'İli listeden seçtin. Tam yeri için haritaya tıkla, tıklamazsan il merkezi kullanılır.'
              : 'Haritaya tıklayınca il ve nokta birlikte seçilir. İstersen ili listeden de seçebilirsin.'}
        </p>
        {point && (
          <button type="button" className={`${btnGhost} mt-2`} onClick={() => setPoint(null)}>Noktayı kaldır</button>
        )}
      </div>
      <button type="submit" disabled={busy || !title.trim()} className={btnPrimary}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Yayınla
      </button>
      {msg && (
        <p className={`text-sm ${msg.ok ? 'text-neon-500' : 'text-terracotta-600'}`}>
          {msg.text}{' '}
          {msg.ok && msg.id && (<Link to={`/haber/${msg.id}`} className="font-semibold underline">Haberi gör</Link>)}
        </p>
      )}
    </form>
  );
}

/* ---------------- Harita işaretleri ---------------- */

function MapTab({ userId }: { userId: string }) {
  const [mode, setMode] = useState<DrawMode>('area');
  const [zoneType, setZoneType] = useState('fire');
  const [color, setColor] = useState(ZONE_TYPES[0].color);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'active' | 'ended'>('active');
  const [geometry, setGeometry] = useState<GeoJSON.Geometry | null>(null);
  const [provinceCode, setProvinceCode] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [undoKey, setUndoKey] = useState(0);
  const [closeKey, setCloseKey] = useState(0);
  const [rounding, setRounding] = useState(0);
  const [shape, setShape] = useState<ShapeState>({ count: 0, closed: false });
  const [zones, setZones] = useState<MapZone[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadZones = useCallback(async () => {
    const { data, error } = await supabase.from('map_zones').select('*').order('created_at', { ascending: false });
    if (error) {
      setMsg({ ok: false, text: `Bölgeler okunamadı: ${error.message}` });
      return;
    }
    setZones((data as MapZone[]) ?? []);
  }, []);

  useEffect(() => { void loadZones(); }, [loadZones]);

  const onDraft = useCallback((g: GeoJSON.Geometry | null, code: string | null) => {
    setGeometry(g);
    setProvinceCode(code);
  }, []);

  function pickType(key: string) {
    setZoneType(key);
    setColor(zoneTypeMeta(key).color);
  }

  async function save() {
    if (!geometry || !title.trim()) return;
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.from('map_zones').insert({
      kind: mode === 'point' ? 'point' : 'area',
      zone_type: zoneType,
      title: title.trim(),
      description: description.trim() || null,
      color,
      geometry,
      province_code: provinceCode,
      status,
      created_by: userId,
    });
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: `Kaydedilemedi: ${error.message}` });
      return;
    }
    setMsg({ ok: true, text: 'Haritaya eklendi.' });
    setTitle(''); setDescription('');
    setResetKey((k) => k + 1);
    void loadZones();
  }

  async function toggleStatus(z: MapZone) {
    const next = z.status === 'active' ? 'ended' : 'active';
    const { error } = await supabase.from('map_zones').update({ status: next, updated_at: new Date().toISOString() }).eq('id', z.id);
    if (error) setMsg({ ok: false, text: error.message });
    void loadZones();
  }

  async function remove(z: MapZone) {
    if (!window.confirm(`“${z.title}” silinsin mi?`)) return;
    const { error } = await supabase.from('map_zones').delete().eq('id', z.id);
    if (error) setMsg({ ok: false, text: error.message });
    void loadZones();
  }

  const modes: { key: DrawMode; label: string; hint: string }[] = [
    { key: 'point', label: 'Nokta', hint: 'Haritaya tıkla, tek nokta işaretle.' },
    { key: 'area', label: 'Bölge çiz', hint: 'Önce köşe noktalarını işaretle, sonra «Birleştir»e bas.' },
    { key: 'province', label: 'İl boya', hint: 'Boyamak istediğin ile tıkla.' },
  ];
  const activeMode = modes.find((m) => m.key === mode)!;
  const canSave = !!geometry && !!title.trim() && !busy;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {modes.map((m) => (
            <button
              key={m.key}
              onClick={() => setMode(m.key)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${
                mode === m.key ? 'bg-neon-500 text-ink-900' : 'border border-cream-200 bg-white text-ink-700 hover:border-neon-500'
              }`}
            >
              {m.label}
            </button>
          ))}
          <span className="ml-1 text-xs text-ink-500">{activeMode.hint}</span>
          <div className="ml-auto flex gap-2">
            {mode === 'area' && (
              <>
                <button
                  className={btnGhost}
                  disabled={!shape.closed && shape.count < 3}
                  onClick={() => setCloseKey((k) => k + 1)}
                >
                  <Link2 className="h-3.5 w-3.5" /> {shape.closed ? 'Birleştirmeyi aç' : 'Birleştir'}
                </button>
                <button className={btnGhost} onClick={() => setUndoKey((k) => k + 1)}>
                  <Undo2 className="h-3.5 w-3.5" /> Geri al
                </button>
              </>
            )}
            <button className={btnGhost} onClick={() => setResetKey((k) => k + 1)}>
              <Eraser className="h-3.5 w-3.5" /> Temizle
            </button>
          </div>
        </div>
        {mode === 'area' && (
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-cream-200 bg-white px-3 py-2">
            <label htmlFor="rounding" className="text-xs font-semibold uppercase tracking-wide text-ink-500">
              Yuvarlama %{rounding}
            </label>
            <input
              id="rounding"
              type="range"
              min={0}
              max={100}
              value={rounding}
              onChange={(e) => setRounding(Number(e.target.value))}
              className="h-1.5 w-40 cursor-pointer accent-terracotta-500"
            />
            <span className="text-xs text-ink-500">
              {shape.count} nokta · {shape.closed ? 'birleştirildi' : 'birleştirilmedi'} · Noktayı sürükleyerek taşı, çift tıklayarak sil. İlk noktaya tıklayınca da birleşir.
            </span>
          </div>
        )}
        <ZoneEditor
          mode={mode}
          color={color}
          zones={zones}
          resetKey={resetKey}
          undoKey={undoKey}
          closeKey={closeKey}
          rounding={rounding}
          onDraft={onDraft}
          onShape={setShape}
        />
      </div>

      <div className="space-y-4 rounded-xl border border-cream-200 bg-white p-5 shadow-card">
        <div>
          <label className={labelCls}>Tür</label>
          <div className="flex flex-wrap gap-2">
            {ZONE_TYPES.map((t) => (
              <button
                key={t.key}
                onClick={() => pickType(t.key)}
                className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                  zoneType === t.key ? 'border-ink-800 bg-cream-100' : 'border-cream-200 bg-white hover:border-neon-500'
                }`}
              >
                <span className="h-3 w-3 rounded-full" style={{ background: t.color }} /> {t.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className={labelCls}>Renk</label>
          <div className="flex flex-wrap items-center gap-2">
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                aria-label={c}
                className={`h-7 w-7 rounded-full border-2 ${color === c ? 'border-ink-800' : 'border-white shadow'}`}
                style={{ background: c }}
              />
            ))}
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-7 w-9 cursor-pointer rounded border border-cream-200" />
          </div>
        </div>

        <div>
          <label className={labelCls}>Başlık *</label>
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Örn. Marmaris orman yangını" />
        </div>
        <div>
          <label className={labelCls}>Açıklama</label>
          <textarea className={`${inputCls} min-h-[70px]`} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>Durum</label>
          <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'ended')}>
            <option value="active">Aktif</option>
            <option value="ended">Sona erdi (soluk görünür)</option>
          </select>
        </div>

        <button className={`${btnPrimary} w-full`} disabled={!canSave} onClick={save}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Haritaya ekle
        </button>
        {!geometry && (
          <p className="text-xs text-ink-500">
            {mode === 'area' ? 'Noktaları işaretleyip «Birleştir»e bas, sonra kaydedebilirsin.' : 'Önce haritada bir nokta ya da il belirle.'}
          </p>
        )}
        {msg && <p className={`text-sm ${msg.ok ? 'text-neon-500' : 'text-terracotta-600'}`}>{msg.text}</p>}
      </div>

      <div className="lg:col-span-2">
        <h2 className="mb-3 font-display text-lg font-bold text-ink-800">Eklenen işaretler ({zones.length})</h2>
        {zones.length === 0 ? (
          <p className="text-sm text-ink-500">Henüz işaret yok.</p>
        ) : (
          <ul className="divide-y divide-cream-200 rounded-xl border border-cream-200 bg-white">
            {zones.map((z) => (
              <li key={z.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="h-4 w-4 shrink-0 rounded-full" style={{ background: z.color }} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink-800">{z.title}</p>
                  <p className="text-xs text-ink-500">
                    {zoneTypeMeta(z.zone_type).label} · {z.kind === 'point' ? 'Nokta' : 'Bölge'} · {z.status === 'active' ? 'Aktif' : 'Sona erdi'} · {timeAgo(z.created_at)}
                  </p>
                </div>
                <button className={btnGhost} onClick={() => toggleStatus(z)}>
                  {z.status === 'active' ? 'Bitir' : 'Tekrar aktif et'}
                </button>
                <button className={`${btnGhost} text-terracotta-600`} onClick={() => remove(z)}>
                  <Trash2 className="h-3.5 w-3.5" /> Sil
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ---------------- Haberleri yönet ---------------- */

function ModerateNews() {
  const [filter, setFilter] = useState<'pending' | 'approved' | 'hidden' | 'rejected'>('pending');
  const [rows, setRows] = useState<News[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('news')
      .select('*')
      .eq('status', filter)
      .order('created_at', { ascending: false })
      .limit(50);
    setErr(error ? error.message : null);
    setRows((data as News[]) ?? []);
    setLoading(false);
  }, [filter]);

  useEffect(() => { void load(); }, [load]);

  async function setStatus(id: string, status: string) {
    const { error } = await supabase.from('news').update({ status }).eq('id', id);
    if (error) setErr(error.message);
    void load();
  }

  const filters = [
    { key: 'pending', label: 'Bekleyen' },
    { key: 'approved', label: 'Yayında' },
    { key: 'hidden', label: 'Gizli' },
    { key: 'rejected', label: 'Reddedilen' },
  ] as const;

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${
              filter === f.key ? 'bg-neon-500 text-ink-900' : 'border border-cream-200 bg-white text-ink-700 hover:border-neon-500'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
      {err && <p className="mb-3 text-sm text-terracotta-600">{err}</p>}
      {loading ? (
        <Loader2 className="h-5 w-5 animate-spin text-neon-500" />
      ) : rows.length === 0 ? (
        <p className="text-sm text-ink-500">Bu durumda haber yok.</p>
      ) : (
        <ul className="divide-y divide-cream-200 rounded-xl border border-cream-200 bg-white">
          {rows.map((n) => (
            <li key={n.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <Link to={`/haber/${n.id}`} className="block truncate text-sm font-semibold text-ink-800 hover:underline">{n.title}</Link>
                <p className="text-xs text-ink-500">{categoryLabel(n.category)} · {timeAgo(n.created_at)}</p>
              </div>
              {filter !== 'approved' && (
                <button className={btnGhost} onClick={() => setStatus(n.id, 'approved')}><Check className="h-3.5 w-3.5" /> Onayla</button>
              )}
              {filter === 'pending' && (
                <button className={btnGhost} onClick={() => setStatus(n.id, 'rejected')}><X className="h-3.5 w-3.5" /> Reddet</button>
              )}
              {filter === 'approved' && (
                <button className={btnGhost} onClick={() => setStatus(n.id, 'hidden')}><EyeOff className="h-3.5 w-3.5" /> Gizle</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}