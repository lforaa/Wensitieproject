import { useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, Lock, User, ArrowRight, AlertCircle, Loader2, MailCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { getDeviceId } from '@/lib/device';
import Turnstile, { TURNSTILE_SITE_KEY, type TurnstileHandle } from '@/components/Turnstile';
import Footer from '@/components/Footer';

const GMAIL_RE = /^[^\s@]+@(gmail|googlemail)\.com$/i;

export default function LoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const turnstile = useRef<TurnstileHandle>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === 'signup') {
      if (!displayName.trim()) return setError('Takma ad gerekli.');
      if (!GMAIL_RE.test(email.trim())) return setError('Sadece Gmail adresiyle kayıt olunabilir.');
    }
    if (TURNSTILE_SITE_KEY && !captcha) return setError('Lütfen robot doğrulamasını tamamla.');

    setLoading(true);

    if (mode === 'signup') {
      const { data, error: err } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { display_name: displayName.trim(), device_id: getDeviceId() },
          captchaToken: captcha ?? undefined,
          emailRedirectTo: window.location.origin,
        },
      });
      setLoading(false);
      turnstile.current?.reset();
      if (err) {
        setError(translateError(err.message));
        return;
      }
      // E-posta doğrulaması kapalıysa oturum hemen açılır
      if (data.session) {
        navigate('/');
        return;
      }
      setSentTo(email.trim());
    } else {
      const { error: err } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
        options: { captchaToken: captcha ?? undefined },
      });
      setLoading(false);
      turnstile.current?.reset();
      if (err) {
        setError(translateError(err.message));
        return;
      }
      navigate('/');
    }
  }

  async function google() {
    setError(null);
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (err) setError(translateError(err.message));
  }

  return (
    <>
      <div className="mx-auto flex max-w-md flex-col px-4 py-16">
        <Link to="/" className="mb-8 text-center font-display text-xl font-bold text-ink-800">
          Türkiye Haber <span className="text-terracotta-500">Haritası</span>
        </Link>

        <div className="rounded-2xl border border-ink-500/15 bg-white p-6 shadow-card">
          {sentTo ? (
            <div className="py-4 text-center">
              <MailCheck className="mx-auto h-10 w-10 text-neon-500" />
              <h1 className="mt-3 font-display text-xl font-bold text-ink-800">Gmail kutunu kontrol et</h1>
              <p className="mt-2 text-sm text-ink-600">
                <b className="break-all">{sentTo}</b> adresine bir doğrulama bağlantısı gönderdik. Bağlantıya tıkladıktan sonra giriş yapabilirsin.
              </p>
              <p className="mt-2 text-xs text-ink-500">Gelmediyse Spam / Tanıtımlar klasörüne de bak.</p>
              <button
                onClick={() => { setSentTo(null); setMode('signin'); setPassword(''); }}
                className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-lg bg-terracotta-500 px-4 py-2 text-sm font-semibold text-cream-50 transition-colors hover:bg-terracotta-600"
              >
                Giriş sayfasına dön
              </button>
            </div>
          ) : (
            <>
              <div className="mb-5 flex rounded-lg bg-cream-100 p-1">
                <button
                  onClick={() => { setMode('signin'); setError(null); }}
                  className={`flex-1 rounded-md py-2 text-sm font-semibold transition-colors ${
                    mode === 'signin' ? 'bg-white text-ink-800 shadow-sm' : 'text-ink-500'
                  }`}
                >
                  Giriş yap
                </button>
                <button
                  onClick={() => { setMode('signup'); setError(null); }}
                  className={`flex-1 rounded-md py-2 text-sm font-semibold transition-colors ${
                    mode === 'signup' ? 'bg-white text-ink-800 shadow-sm' : 'text-ink-500'
                  }`}
                >
                  Kayıt ol
                </button>
              </div>

              <button
                type="button"
                onClick={google}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-ink-500/30 bg-white px-4 py-2.5 text-sm font-semibold text-ink-800 transition-colors hover:border-terracotta-500"
              >
                <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
                  <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
                  <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
                </svg>
                Google ile devam et
              </button>

              <div className="my-4 flex items-center gap-3 text-xs text-ink-400">
                <span className="h-px flex-1 bg-ink-500/15" /> veya <span className="h-px flex-1 bg-ink-500/15" />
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
                <Field icon={Mail} label={mode === 'signup' ? 'Gmail adresi' : 'E-posta'}>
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

                <Turnstile ref={turnstile} onToken={setCaptcha} />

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

              {mode === 'signup' && (
                <p className="mt-4 rounded-lg bg-cream-100/70 p-3 text-xs text-ink-500">
                  Sadece Gmail adresleriyle kayıt olunur. Kayıttan sonra Gmail kutuna bir doğrulama bağlantısı gelir; tıklamadan giriş yapamazsın.
                </p>
              )}
            </>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-ink-500">
          Kayıt olarak KVKK aydınlatma metnini kabul edersin. E-postan yalnızca yöneticiler tarafından görülür.
          Güvenlik için IP adresin ve cihazın geri döndürülemez özet (hash) olarak saklanır.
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
  const m = msg.toLowerCase();
  if (m.includes('invalid login credentials')) return 'E-posta veya şifre hatalı.';
  if (m.includes('email not confirmed')) return 'E-postanı henüz doğrulamadın. Gmail kutundaki bağlantıya tıkla.';
  if (m.includes('already registered')) return 'Bu e-posta zaten kayıtlı. Giriş yapmayı dene.';
  if (m.includes('password should be at least')) return 'Şifre en az 6 karakter olmalı.';
  if (m.includes('captcha')) return 'Robot doğrulaması başarısız oldu, tekrar dene.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Çok fazla deneme yaptın, biraz bekleyip tekrar dene.';
  return msg;
}