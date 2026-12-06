import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, supabaseConfigured, type Profile, type UserRole } from '@/lib/supabase';
import { getDeviceId } from '@/lib/device';

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  role: UserRole;
  loading: boolean;
  configured: boolean;
}

const AuthContext = createContext<AuthState>({
  session: null,
  profile: null,
  role: 'visitor',
  loading: false,
  configured: false,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    session: null,
    profile: null,
    role: 'visitor',
    loading: supabaseConfigured,
    configured: supabaseConfigured,
  });

  useEffect(() => {
    if (!supabaseConfigured) return;
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const session = data.session;
      if (session) {
        loadProfile(session);
      } else {
        setState({ session: null, profile: null, role: 'visitor', loading: false, configured: true });
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) {
        setTimeout(() => {
          supabase.rpc('log_device', { p_device_id: getDeviceId() }).then(() => {});
        }, 0);
      }
      (async () => {
        if (session) {
          await loadProfile(session);
        } else {
          setState({ session: null, profile: null, role: 'visitor', loading: false, configured: true });
        }
      })();
    });

    async function loadProfile(session: Session) {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', session.user.id)
        .maybeSingle();
      if (!mounted) return;
      setState({
        session,
        profile: (data as Profile) ?? null,
        role: (data as Profile)?.role ?? 'user',
        loading: false,
        configured: true,
      });
    }

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
