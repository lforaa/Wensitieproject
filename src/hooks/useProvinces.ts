import { useEffect, useState } from 'react';
import { supabase, supabaseConfigured, type Province } from '@/lib/supabase';

let cache: Province[] | null = null;

export function useProvinces(): { provinces: Province[]; loading: boolean } {
  const [provinces, setProvinces] = useState<Province[]>(cache ?? []);
  const [loading, setLoading] = useState(!cache && supabaseConfigured);

  useEffect(() => {
    if (cache) {
      setProvinces(cache);
      setLoading(false);
      return;
    }
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }
    supabase
      .from('provinces')
      .select('*')
      .order('name', { ascending: true })
      .then(({ data }) => {
        const list = (data as Province[]) ?? [];
        cache = list;
        setProvinces(list);
        setLoading(false);
      });
  }, []);

  return { provinces, loading };
}

export function findProvinceByCode(provinces: Province[], code: string | null | undefined): Province | null {
  if (!code) return null;
  return provinces.find((p) => p.code === code) ?? null;
}

export function findProvinceByName(provinces: Province[], name: string): Province | null {
  const lower = name.toLocaleLowerCase('tr');
  return (
    provinces.find((p) => p.name.toLocaleLowerCase('tr') === lower) ??
    provinces.find((p) => p.name.toLocaleLowerCase('tr').startsWith(lower)) ??
    null
  );
}
