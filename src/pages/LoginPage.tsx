import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, Lock, User, ArrowRight, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import Footer from '@/components/Footer';

export default function LoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (mode === 'signup') {
      if (!displayName.trim()) {
        setError('Takma ad gerekli.');
        setLoading(false);
        return;
      }
      const { data, error: err } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { display_name: displayName.trim() } },
      });
      setLoading(false);
      if (err) {
        setError(translateError(err.message));
        return;
      }
      if (data.user) {
        await supabase.from('profiles').upsert({
          user_id: data.user.id,
          display_name: displayName.trim(),
          role: 'user',
        });
      }
      navigate('/');
    } else {
      const { error: err } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      setLoading(false);
      if (err) {
        setError(translateError(err.message));
        return;
      }
      navigate('/');
    }
  }

  return (
    <>
      <div className="mx-auto flex max-w-md flex-col px-4 py-16">
        <Link to="/" className="mb-8 text-center font-display text-xl font-bold text-ink-800">
          Türkiye Haber <span className="text-terracotta-500">Haritası</span>
        </Link>

        <div className="rounded-2xl border border-ink-500/15 bg-white p-6 shadow-card">
          <div className="mb-5 flex rounded-lg bg-cream-100 p-1">
            <button
              onClick={() => setMode('signin')}
              className={`flex-1 rounded-md py-2 text-sm font-semibold transition-colors ${
                mode === 'signin' ? 'bg-white text-ink-800 shadow-sm' : 'text-ink-500'
              }`}
            >
              Giriş yap
            </button>
            <button
              onClick={() => setMode('signup')}
              className={`flex-1 rounded-md py-2 text-sm font-semibold transition-colors ${
                mode === 'signup' ? 'bg-white text-ink-800 shadow-sm' : 'text-ink-500'
              }`}
            >
              Kayıt ol
            </button>
          </div>

          <form onSubmit={submit} className="flex flex-col gap-3">
            {mode === 'signup' && (
              <Field icon={User} label="Takma ad">
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={40}
                  required
                  placeholder="Yorumlarda görünecek ad"
                  className="w-full bg-transparent text-sm text-ink-800 placeholder:text-ink-400 focus:outline-none"
                />
              </Field>
            )}
            <Field icon={Mail} label="E-posta">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="ornek@gmail.com"
                className="w-full bg-transparent text-sm text-ink-800 placeholder:text-ink-400 focus:outline-none"
              />
            </Field>
            <Field icon={Lock} label="Şifre">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                placeholder="En az 6 karakter"
                className="w-full bg-transparent text-sm text-ink-800 placeholder:text-ink-400 focus:outline-none"
              />
            </Field>

            {error && (
              <p className="flex items-center gap-1.5 rounded-lg bg-terracotta-500/10 px-3 py-2 text-xs text-terracotta-600">
                <AlertCircle className="h-4 w-4 shrink-0" /> {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-terracotta-500 px-4 py-2.5 text-sm font-semibold text-cream-50 transition-colors hover:bg-terracotta-600 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              {mode === 'signin' ? 'Giriş yap' : 'Hesap oluştur'}
            </button>
          </form>

          <div className="mt-5 rounded-lg bg-cream-100/70 p-3 text-xs text-ink-500">
            <p className="flex items-center gap-1.5 font-medium text-ink-600">
              <ShieldCheck className="h-3.5 w-3.5 text-neon-600" /> Google ile giriş
            </p>
            <p className="mt-1">
              Asıl hedef Gmail/Google doğrulamasıdır. Bu demo aşamasında e-posta + şifre ile giriş çalışıyor;
              gerçek Google OAuth backend tamamlandığında eklenecek.
            </p>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-ink-500">
          Kayıt olarak KVKK aydınlatma metnini kabul edersin. E-postan yalnızca yöneticiler tarafından görülür.
        </p>
      </div>
      <Footer />
    </>
  );
}

function Field({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Mail;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-ink-600">{label}</span>
      <span className="flex items-center gap-2 rounded-lg border border-ink-500/30 bg-cream-100/40 px-3 py-2 focus-within:border-terracotta-500">
        <Icon className="h-4 w-4 shrink-0 text-ink-400" />
        {children}
      </span>
    </label>
  );
}

function translateError(msg: string): string {
  if (msg.includes('Invalid login credentials')) return 'E-posta veya şifre hatalı.';
  if (msg.includes('already registered')) return 'Bu e-posta zaten kayıtlı. Giriş yapmayı dene.';
  if (msg.includes('Password should be at least')) return 'Şifre en az 6 karakter olmalı.';
  return msg;
}
