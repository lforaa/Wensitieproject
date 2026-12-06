import { useState, type KeyboardEvent } from 'react';
import { X } from 'lucide-react';
import { MAX_TAGS, parseTags } from '@/lib/tags';

interface Props {
  value: string[];
  onChange: (tags: string[]) => void;
  /** Tıklayarak eklenebilen öneriler (örn. trend etiketler) */
  suggestions?: string[];
}

function merge(list: string[], raw: string): string[] {
  const next = [...list];
  for (const t of parseTags(raw)) {
    if (!next.includes(t) && next.length < MAX_TAGS) next.push(t);
  }
  return next;
}

export default function TagInput({ value, onChange, suggestions = [] }: Props) {
  const [text, setText] = useState('');

  function commit() {
    if (text.trim()) onChange(merge(value, text));
    setText('');
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',' || e.key === ' ') {
      e.preventDefault();
      commit();
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1));
    }
  }

  const free = suggestions.filter((s) => !value.includes(s));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-cream-200 bg-white px-2 py-2 focus-within:border-neon-500">
        {value.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-full bg-neon-500/15 px-2.5 py-1 text-xs font-medium text-neon-600">
            #{t}
            <button type="button" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`${t} etiketini kaldır`}>
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          className="min-w-[8rem] flex-1 bg-transparent px-1 py-0.5 text-sm text-ink-800 outline-none"
          value={text}
          disabled={value.length >= MAX_TAGS}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          onBlur={commit}
          placeholder={value.length >= MAX_TAGS ? `En fazla ${MAX_TAGS} etiket` : 'deprem, seçim… (Enter ya da boşlukla ekle)'}
        />
      </div>
      {free.length > 0 && value.length < MAX_TAGS && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-ink-500">Öneri:</span>
          {free.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onChange(merge(value, s))}
              className="rounded-full border border-cream-200 bg-white px-2.5 py-0.5 text-xs text-ink-700 hover:border-neon-500"
            >
              #{s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
