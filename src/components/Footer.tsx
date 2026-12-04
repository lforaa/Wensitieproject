import { Link } from 'react-router-dom';
import { Map, ShieldCheck, FileText } from 'lucide-react';
import { CATEGORIES } from '@/lib/supabase';

export default function Footer() {
  return (
    <footer className="border-t border-ink-700/40 bg-ink-900 text-cream-100">
      <div className="mx-auto max-w-7xl px-4 py-10">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-ink-700 text-neon-500">
                <Map className="h-5 w-5" />
              </span>
              <span className="font-display text-base font-bold text-cream-50">
                Türkiye Haber Haritası
              </span>
            </div>
            <p className="mt-3 text-sm text-cream-100/60">
              Haberleri il il gezilen etkileşimli Türkiye haritası. Site adı geçicidir.
            </p>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold text-cream-50">Kategoriler</h4>
            <ul className="mt-3 space-y-2 text-sm">
              {CATEGORIES.map((c) => (
                <li key={c.key}>
                  <Link to={`/kategori/${c.key}`} className={c.key === 'gundem' ? 'font-semibold text-terracotta-400 hover:text-terracotta-400' : 'text-cream-100/70 hover:text-neon-400'}>
                    {c.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold text-cream-50">Harita</h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/" className="text-cream-100/70 hover:text-neon-400">Ana sayfa</Link>
              </li>
              <li>
                <Link to="/arsiv" className="text-cream-100/70 hover:text-neon-400">Arşiv</Link>
              </li>
              <li>
                <Link to="/giris" className="text-cream-100/70 hover:text-neon-400">Giriş yap</Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold text-cream-50">Hukuki</h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li className="flex items-center gap-2 text-cream-100/70">
                <ShieldCheck className="h-4 w-4 text-neon-500" /> KVKK aydınlatma metni
              </li>
              <li className="flex items-center gap-2 text-cream-100/70">
                <FileText className="h-4 w-4 text-neon-500" /> Kullanım koşulları
              </li>
            </ul>
            <p className="mt-3 text-xs text-ink-400">
              Bu site haberleri bağlantı kaynağıyla paylaşır. E-postalar yalnızca yöneticiler tarafından görülür.
            </p>
          </div>
        </div>

        <div className="mt-8 border-t border-ink-700/40 pt-6 text-xs text-ink-400">
          <p>
            Harita altlığı: CARTO Dark Matter · © OpenStreetMap katkıda bulunanları (CC BY 3.0) · İl sınırları: OpenStreetMap (alpers/Turkey-Maps-GeoJSON, Apache-2.0)
          </p>
          <p className="mt-1">© {new Date().getFullYear()} Türkiye Haber Haritası — demo amaçlıdır, resmî bir haber kaynağı değildir.</p>
        </div>
      </div>
    </footer>
  );
}