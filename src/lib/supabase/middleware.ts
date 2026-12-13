import { supabase } from './client';

export async function refreshSession() {
  const { data, error } = await supabase.auth.refreshSession();
  if (error) {
    console.warn('Session refresh failed:', error.message);
  }
  return data;
}

export async function getCurrentSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    console.warn('Get session failed:', error.message);
    return null;
  }
  return data.session;
}