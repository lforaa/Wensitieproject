import { Link } from 'react-router-dom';
import { Map, Search, LogIn, LogOut, Menu, X, User, Sun, Moon, Settings } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/useTheme';
import { useTrendingTags } from '@/hooks/useTrendingTags';

interface Props {
  onSearch: (q: string) => void;
}

export default function TopBar({ onSearch }: Props) {
  const { session, profile } = useAuth();
  const { theme, toggle } = useTheme();
  const { tags: trending } = useTrendingTags();
  const [q, setQ] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    onSearch(q.trim());
    setMobileOpen(false);
  }

  async function signOut() {
    await supabase.auth.signOut();
    setMenuOpen(false);
  }

  return (
    <header className="sticky top-0 z-50 border-b border-ink-700/40 bg-ink-900/95 backdrop-blur supports-[backdrop-filter]:bg-ink-900/80">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 text-cream-50">
        <Link to="/" className="flex shrink-0 items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-ink-700 text-neon-500">
            <Map className="h-5 w-5" />
          </span>
          <span className="hidden font-display text-lg font-bold tracking-tight sm:block">
            Türkiye Haber <span className="text-neon-500">Haritası</span>
          </span>
        </Link>

        <form onSubmit={submit} className="relative ml-2 hidden min-w-0 flex-1 md:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Haber, il veya kategori ara..."
            className="w-full rounded-lg border border-ink-600 bg-ink-800 py-2 pl-9 pr-3 text-sm text-cream-50 placeholder:text-ink-400 focus:border-neon-500 focus:outline-none"
          />
        </form>

        <nav className="hidden min-w-0 items-center gap-0.5 lg:flex">
          <Link
            to="/kategori/gundem"
            className="rounded-md px-2.5 py-1.5 text-sm font-semibold text-terracotta-400 transition-colors hover:bg-ink-700 hover:text-terracotta-400"
          >
            Gündem
          </Link>
          {trending.map((t) => (
            <Link
              key={t.tag}
              to={`/etiket/${encodeURIComponent(t.tag)}`}
              title={`${t.news_count} haber · ${t.views} görüntülenme · ${t.comments} yorum · ${t.shares} paylaşım`}
              className="max-w-[120px] truncate rounded-md px-2.5 py-1.5 text-sm font-medium text-cream-100/80 transition-colors hover:bg-ink-700 hover:text-cream-50"
            >
              #{t.tag}
            </Link>
          ))}
          <Link
            to="/arsiv"
            className="rounded-md px-2.5 py-1.5 text-sm font-medium text-cream-100/80 transition-colors hover:bg-ink-700 hover:text-cream-50"
          >
            Arşiv
          </Link>
          <Link
            to="/haber-paylas"
            className="rounded-md px-2.5 py-1.5 text-sm font-medium text-cream-100/80 transition-colors hover:bg-ink-700 hover:text-cream-50"
          >
            Haber paylaş
          </Link>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={toggle}
            className="grid h-9 w-9 place-items-center rounded-lg border border-ink-600 text-cream-50 transition-colors hover:border-neon-500"
            aria-label={theme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'}
            title={theme === 'dark' ? 'Açık tema' : 'Koyu tema'}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          {session ? (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-lg border border-ink-600 bg-ink-800 px-3 py-1.5 text-sm text-cream-50 transition-colors hover:border-neon-500"
              >
                <User className="h-4 w-4 text-neon-500" />
                <span className="max-w-[120px] truncate">{profile?.display_name ?? 'Hesap'}</span>
              </button>
              {menuOpen && (
                <div className="absolute right-0 mt-2 w-48 overflow-hidden rounded-lg border border-ink-600 bg-ink-800 py-1 shadow-card">
                  {profile?.role === 'admin' && (
                    <Link
                      to="/admin"
                      onClick={() => setMenuOpen(false)}
                      className="block px-4 py-2 text-sm text-cream-100 hover:bg-ink-700"
                    >
                      Yönetim paneli
                    </Link>
                  )}
                  <Link
                    to="/ayarlar"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 px-4 py-2 text-sm text-cream-100 hover:bg-ink-700"
                  >
                    <Settings className="h-4 w-4" /> Hesap ayarları
                  </Link>
                  <button
                    onClick={signOut}
                    className="flex w-full items-center gap-2 px-4 py-2 text-sm text-cream-100 hover:bg-ink-700"
                  >
                    <LogOut className="h-4 w-4" /> Çıkış yap
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/giris"
              className="flex items-center gap-2 rounded-lg bg-neon-500 px-3 py-1.5 text-sm font-semibold text-ink-900 transition-colors hover:bg-neon-400"
            >
              <LogIn className="h-4 w-4" /> Giriş yap
            </Link>
          )}

          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="grid h-9 w-9 place-items-center rounded-lg border border-ink-600 text-cream-50 lg:hidden"
            aria-label="Menü"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-ink-700/40 bg-ink-900 px-4 py-3 lg:hidden">
          <form onSubmit={submit} className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Ara..."
              className="w-full rounded-lg border border-ink-600 bg-ink-800 py-2 pl-9 pr-3 text-sm text-cream-50 placeholder:text-ink-400 focus:border-neon-500 focus:outline-none"
            />
          </form>
          <div className="grid grid-cols-3 gap-1">
            <Link
              to="/kategori/gundem"
              onClick={() => setMobileOpen(false)}
              className="rounded-md px-3 py-2 text-sm font-semibold text-terracotta-400 hover:bg-ink-700"
            >
              Gündem
            </Link>
            {trending.map((t) => (
              <Link
                key={t.tag}
                to={`/etiket/${encodeURIComponent(t.tag)}`}
                onClick={() => setMobileOpen(false)}
                className="truncate rounded-md px-3 py-2 text-sm text-cream-100 hover:bg-ink-700"
              >
                #{t.tag}
              </Link>
            ))}
            <Link
              to="/arsiv"
              onClick={() => setMobileOpen(false)}
              className="rounded-md px-3 py-2 text-sm text-cream-100 hover:bg-ink-700"
            >
              Arşiv
            </Link>
            <Link
              to="/haber-paylas"
              onClick={() => setMobileOpen(false)}
              className="rounded-md px-3 py-2 text-sm text-cream-100 hover:bg-ink-700"
            >
              Haber paylaş
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}