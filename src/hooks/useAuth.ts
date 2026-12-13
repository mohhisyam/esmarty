import { useEffect, useState, useCallback } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase/client';
import type { Database, UserRole } from '@/types/database';

type Profile = Database['public']['Tables']['profiles']['Row'];

export interface AuthState {
  user: User | null;
  profile: Profile | null;
  session: Session | null;
  loading: boolean;
  error: string | null;
}

// ⭐ Bangun profile dari metadata JWT -> TIDAK ada query DB -> TIDAK bisa 403
function buildProfileFromMetadata(user: User): Profile {
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  return {
    id: user.id,
    full_name: (meta.full_name as string) || user.email || 'Pengguna',
    role: ((meta.role as UserRole) || 'siswa'),
    phone_number: (meta.phone_number as string) ?? null,
    avatar_url: (meta.avatar_url as string) ?? null,
    email: user.email || '',
    is_active: true,
    last_login_at: null,
    created_at: user.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export function useAuth() {
  const [state, setState] = useState<AuthState>({
    user: null, profile: null, session: null, loading: true, error: null,
  });

  // Opsional: coba lengkapi dari DB, tapi GAGAL pun tidak memblokir login
  const enrichProfile = useCallback(async (base: Profile): Promise<Profile> => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', base.id)
        .maybeSingle();
      if (!error && data) return data as Profile;
    } catch {
      /* abaikan, pakai metadata */
    }
    return base;
  }, []);

  useEffect(() => {
    let mounted = true;

    async function resolve(session: Session | null) {
      if (!session?.user) {
        if (mounted)
          setState({ user: null, profile: null, session: null, loading: false, error: null });
        return;
      }
      const base = buildProfileFromMetadata(session.user);
      const enriched = await enrichProfile(base);
      if (mounted)
        setState({ user: session.user, profile: enriched, session, loading: false, error: null });
    }

    supabase.auth.getSession().then(({ data }) => resolve(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => resolve(session));
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [enrichProfile]);

  async function signIn(email: string, password: string) {
    setState((s) => ({ ...s, loading: true, error: null }));
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setState((s) => ({ ...s, loading: false, error: error.message }));
    return { error };
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    return { error };
  }

  function hasRole(roles: UserRole[]): boolean {
    return !!state.profile && roles.includes(state.profile.role);
  }

  return { ...state, signIn, signOut, hasRole };
}