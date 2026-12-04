import { Link } from 'react-router-dom';
import { type LucideIcon, MapPin, FileText, Inbox, Compass } from 'lucide-react';

interface Props {
  icon?: LucideIcon;
  title: string;
  message: string;
  hint?: string;
  actionLabel?: string;
  actionTo?: string;
}

export default function EmptyState({
  icon: Icon = Inbox,
  title,
  message,
  hint,
  actionLabel,
  actionTo,
}: Props) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-ink-500/50 bg-ink-800/30 px-6 py-12 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-full bg-ink-700 text-ink-400">
        <Icon className="h-7 w-7" />
      </div>
      <h3 className="font-display text-lg font-bold text-cream-50">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-cream-100/60">{message}</p>
      {hint && <p className="mt-2 max-w-md text-xs text-ink-400">{hint}</p>}
      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-neon-500 px-4 py-2 text-sm font-semibold text-ink-900 transition-colors hover:bg-neon-400"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}

export function EmptyStateLight({
  icon: Icon = Inbox,
  title,
  message,
  hint,
  actionLabel,
  actionTo,
}: Props) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-ink-500/30 bg-cream-100/60 px-6 py-14 text-center">
      <div className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-cream-200 text-terracotta-500">
        <Icon className="h-8 w-8" />
      </div>
      <h3 className="font-display text-xl font-bold text-ink-800">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-ink-600">{message}</p>
      {hint && <p className="mt-2 max-w-md text-xs text-ink-500">{hint}</p>}
      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-terracotta-500 px-5 py-2.5 text-sm font-semibold text-cream-50 transition-colors hover:bg-terracotta-600"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}

export { MapPin, FileText, Compass, Inbox };
