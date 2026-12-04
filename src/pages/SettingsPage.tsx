import { Link } from 'react-router-dom';
import { Loader2, Settings } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import Footer from '@/components/Footer';

export default function SettingsPage() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="grid place-items-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-neon-500" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <Settings className="mx-auto h-12 w-12 text-terracotta-500" />
        <h1 className="mt-4 font-display text-2xl font-bold text-ink-800">Hesap ayarları</h1>
        <p className="mt-2 text-sm text-ink-600">Ayarları görmek için giriş yapmalısın.</p>
        <Link
          to="/giris"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-terracotta-500 px-5 py-2.5 text-sm font-semibold text-cream-50 transition-colors hover:bg-terracotta-600"
        >
          Giriş yap
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-display text-3xl font-bold text-ink-800">Hesap ayarları</h1>
        <p className="mt-1 text-sm text-ink-500">Hesabınla ilgili tercihler burada yer alacak.</p>

        <div className="mt-8 rounded-xl border border-dashed border-ink-500/30 bg-cream-100/60 p-10 text-center">
          <Settings className="mx-auto h-8 w-8 text-ink-400" />
          <p className="mt-3 text-sm font-medium text-ink-600">Burası şimdilik boş.</p>
        </div>
      </div>
      <Footer />
    </>
  );
}