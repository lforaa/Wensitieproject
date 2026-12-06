import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabaseConfigured = Boolean(url && anonKey);

const noopThen = () => Promise.resolve({ data: null, error: null, count: null });

function makeNoopQuery(): any {
  const promise = Promise.resolve({ data: null, error: null, count: null });
  const q: Record<string, unknown> = {
    from: () => makeNoopQuery(),
    select: () => makeNoopQuery(),
    insert: () => makeNoopQuery(),
    update: () => makeNoopQuery(),
    delete: () => makeNoopQuery(),
    eq: () => makeNoopQuery(),
    neq: () => makeNoopQuery(),
    gt: () => makeNoopQuery(),
    gte: () => makeNoopQuery(),
    lt: () => makeNoopQuery(),
    lte: () => makeNoopQuery(),
    like: () => makeNoopQuery(),
    ilike: () => makeNoopQuery(),
    or: () => makeNoopQuery(),
    not: () => makeNoopQuery(),
    in: () => makeNoopQuery(),
    order: () => makeNoopQuery(),
    range: () => makeNoopQuery(),
    limit: () => makeNoopQuery(),
    upsert: () => makeNoopQuery(),
    single: () => Promise.resolve({ data: null, error: null }),
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
    then: (onFulfilled: any, onRejected?: any) => promise.then(onFulfilled, onRejected),
    catch: (onRejected: any) => promise.catch(onRejected),
  };
  return q;
}

function makeNoopAuth() {
  return {
    getSession: () => Promise.resolve({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    signInWithPassword: () => Promise.resolve({ data: null, error: { message: 'Veritabanı bağlantısı yapılmamış.' } }),
    signUp: () => Promise.resolve({ data: null, error: { message: 'Veritabanı bağlantısı yapılmamış.' } }),
    signOut: () => Promise.resolve({ error: null }),
  };
}

function makeNoopRpc() {
  return () => Promise.resolve({ data: null, error: null });
}

const noopClient: unknown = {
  from: () => makeNoopQuery(),
  auth: makeNoopAuth(),
  rpc: makeNoopRpc(),
};

export const supabase: SupabaseClient = supabaseConfigured
  ? createClient(url as string, anonKey as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : (noopClient as SupabaseClient);

export type NewsCategory = 'gundem' | 'ekonomi' | 'spor' | 'kultur' | 'teknoloji' | 'dunya';
export type NewsStatus = 'pending' | 'approved' | 'rejected' | 'hidden';
export type NewsSourceType = 'api' | 'rss' | 'user' | 'admin' | 'x';
export type EventType = 'fire' | 'protest' | 'earthquake' | 'flood' | 'accident' | 'other';
export type EventStatus = 'active' | 'ended' | 'draft';
export type UserRole = 'visitor' | 'user' | 'admin';

export interface Province {
  code: string;
  name: string;
  region: string | null;
}

export interface NewsAttachment {
  name: string; // kullanıcının yazacağı ad: </name>
  url: string;
  type: string; // mime
}

export interface News {
  id: string;
  title: string;
  summary: string | null;
  body: string | null;
  category: NewsCategory;
  province_code: string | null;
  source_url: string | null;
  image_url: string | null;
  status: NewsStatus;
  source_type: NewsSourceType;
  submitted_by: string | null;
  views_count: number;
  shares_count: number;
  x_signal: number;
  is_archive: boolean;
  archive_collection: string | null;
  attachments: NewsAttachment[] | null;
  tags: string[] | null;
  lat?: number | null;
  lon?: number | null;
  created_at: string;
  updated_at: string;
}

export interface NewsWithProvince extends News {
  provinces?: Province | null;
}

export interface MapEvent {
  id: string;
  type: EventType;
  title: string;
  description: string | null;
  lon: number;
  lat: number;
  status: EventStatus;
  source_url: string | null;
  starts_at: string;
  ends_at: string | null;
  created_by: string | null;
  created_at: string;
}

export interface Comment {
  id: string;
  news_id: string;
  display_name: string;
  body: string;
  reported_count: number;
  deleted: boolean;
  created_by: string | null;
  created_at: string;
}

export interface Profile {
  id: string;
  user_id: string;
  display_name: string;
  role: UserRole;
  created_at: string;
}

export interface ArchiveCollection {
  id: string;
  title: string;
  description: string | null;
  cover_image: string | null;
  created_at: string;
}

export const CATEGORIES: { key: NewsCategory; label: string }[] = [
  { key: 'gundem', label: 'Gündem' },
  { key: 'ekonomi', label: 'Ekonomi' },
  { key: 'spor', label: 'Spor' },
  { key: 'kultur', label: 'Kültür' },
  { key: 'teknoloji', label: 'Teknoloji' },
  { key: 'dunya', label: 'Dünya' },
];

export const EVENT_TYPES: { key: EventType; label: string; color: string; icon: string }[] = [
  { key: 'fire', label: 'Yangın', color: '#ef4444', icon: 'flame' },
  { key: 'protest', label: 'Protesto', color: '#f2cc8f', icon: 'megaphone' },
  { key: 'earthquake', label: 'Deprem', color: '#b91c1c', icon: 'activity' },
  { key: 'flood', label: 'Sel', color: '#5ad1c7', icon: 'waves' },
  { key: 'accident', label: 'Kaza', color: '#7f1d1d', icon: 'alert-octagon' },
  { key: 'other', label: 'Diğer', color: '#9aa7b5', icon: 'map-pin' },
];

export function categoryLabel(key: string): string {
  return CATEGORIES.find((c) => c.key === key)?.label ?? key;
}

export function eventTypeMeta(type: string) {
  return EVENT_TYPES.find((e) => e.key === type) ?? EVENT_TYPES[EVENT_TYPES.length - 1];
}

export function timeAgo(iso: string): string {
  const now = Date.now();
  const then = new Date(iso).getTime();
  const diff = Math.max(0, now - then);
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'az önce';
  if (min < 60) return `${min} dk önce`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} saat önce`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day} gün önce`;
  const mo = Math.floor(day / 30);
  if (mo < 12) return `${mo} ay önce`;
  return `${Math.floor(mo / 12)} yıl önce`;
}
export interface ArchiveItem {
  id: string;
  title: string;
  summary: string | null;
  body: string | null;
  archive_date: string | null;
  category: string;
  province_code: string | null;
  lon: number | null;
  lat: number | null;
  file_url: string | null;
  source_url: string | null;
  created_by: string | null;
  created_at: string;
}