import { useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Map } from 'lucide-react';
import Footer from '@/components/Footer';

// Kalın, 3 boyutlu görünen "404" için üst üste gölge katmanları
const EXTRUDE = Array.from({ length: 14 }, (_, i) => `${i + 1}px ${i + 1}px 0 #7f1d1d`).join(', ');
const TEXT_SHADOW = `${EXTRUDE}, 20px 24px 36px rgba(0,0,0,0.75)`;

export default function NotFoundPage() {
  const { pathname } = useLocation();
  const tiltRef = useRef<HTMLDivElement>(null);

  function onMove(e: React.MouseEvent<HTMLElement>) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    if (tiltRef.current) {
      tiltRef.current.style.transform = `perspective(900px) rotateY(${x * 18}deg) rotateX(${-y * 12}deg)`;
    }
  }

  function onLeave() {
    if (tiltRef.current) tiltRef.current.style.transform = 'perspective(900px) rotateY(0deg) rotateX(0deg)';
  }

  return (
    <>
      <style>{`
        @keyframes nf-blink { 50% { opacity: 0; } }
        @keyframes nf-flicker { 0%, 100% { opacity: 1; } 92% { opacity: 1; } 93% { opacity: .75; } 95% { opacity: 1; } 97% { opacity: .85; } }
        .nf-blink { animation: nf-blink 1s steps(1) infinite; }
        .nf-flicker { animation: nf-flicker 4s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .nf-blink, .nf-flicker { animation: none; } }
      `}</style>

      <section
        onMouseMove={onMove}
        onMouseLeave={onLeave}
        className="relative isolate flex min-h-[calc(100vh-64px)] items-center justify-center overflow-hidden bg-ink-900 px-4 py-16"
        style={{
          backgroundImage:
            'radial-gradient(ellipse at 50% 40%, rgba(220,38,38,0.16), transparent 60%), linear-gradient(rgba(90,209,199,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(90,209,199,0.06) 1px, transparent 1px)',
          backgroundSize: 'auto, 44px 44px, 44px 44px',
        }}
      >
        {/* Tarama çizgileri */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(255,255,255,0.035) 0 1px, transparent 1px 3px)' }}
        />

        <div className="w-full max-w-2xl nf-flicker">
          {/* 3D 404 */}
          <div
            ref={tiltRef}
            className="mb-8 select-none text-center transition-transform duration-150 ease-out"
            style={{ transformStyle: 'preserve-3d' }}
          >
            <span
              className="font-display text-[8rem] font-bold leading-none text-terracotta-400 sm:text-[12rem]"
              style={{ textShadow: TEXT_SHADOW }}
            >
              404
            </span>
          </div>

          {/* Terminal penceresi */}
          <div className="overflow-hidden rounded-lg border border-ink-600 bg-ink-800/85 shadow-card backdrop-blur">
            <div className="flex items-center gap-2 border-b border-ink-600 px-4 py-2.5">
              <span className="h-3 w-3 rounded-full bg-terracotta-500" />
              <span className="h-3 w-3 rounded-full bg-[#f2cc8f]" />
              <span className="h-3 w-3 rounded-full bg-neon-500" />
              <span className="ml-3 font-mono text-xs text-ink-400">haber-haritasi ~ hata</span>
            </div>
            <div className="space-y-1.5 px-5 py-5 font-mono text-sm text-cream-100">
              <p>
                <span className="text-neon-400">&gt;</span> GET{' '}
                <span className="break-all text-terracotta-400">{pathname}</span>
              </p>
              <p>
                <span className="text-neon-400">&gt;</span> durum: <span className="text-terracotta-400">404</span> — haritada böyle bir nokta yok
              </p>
              <p>
                <span className="text-neon-400">&gt;</span> öneri: ana sayfaya dön
                <span className="nf-blink ml-1 inline-block h-4 w-2 translate-y-0.5 bg-neon-400" />
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-lg bg-terracotta-500 px-5 py-2.5 text-sm font-semibold text-cream-50 transition-colors hover:bg-terracotta-600"
            >
              <ArrowLeft className="h-4 w-4" /> Ana sayfaya dön
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-lg border border-ink-600 px-5 py-2.5 text-sm font-semibold text-cream-50 transition-colors hover:border-neon-500"
            >
              <Map className="h-4 w-4 text-neon-500" /> Haritaya git
            </Link>
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}