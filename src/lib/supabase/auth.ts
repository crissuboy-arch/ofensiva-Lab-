/**
 * Autenticação (preparação — Etapa 2).
 *
 * Funções finas sobre supabase.auth. Ainda não estão ligadas a nenhum ecrã.
 * O proprietário dos dados é sempre o utilizador autenticado: as tabelas usam
 * owner_id DEFAULT auth.uid() e as políticas RLS só deixam cada utilizador ver
 * e alterar as suas próprias linhas.
 */
import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient } from './client';

export type AuthResult<T> = { ok: true; data: T } | { ok: false; error: string };

const NOT_CONFIGURED: AuthResult<never> = {
  ok: false,
  error: 'Supabase não está configurado (VITE_SUPABASE_ENABLED=false ou variáveis em falta).',
};

export async function signUpWithPassword(email: string, password: string): Promise<AuthResult<User | null>> {
  const supabase = getSupabaseClient();
  if (!supabase) return NOT_CONFIGURED;
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: window.location.origin },
  });
  return error ? { ok: false, error: error.message } : { ok: true, data: data.user };
}

export async function signInWithPassword(email: string, password: string): Promise<AuthResult<Session>> {
  const supabase = getSupabaseClient();
  if (!supabase) return NOT_CONFIGURED;
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  return error ? { ok: false, error: error.message } : { ok: true, data: data.session };
}

export async function signInWithMagicLink(email: string): Promise<AuthResult<null>> {
  const supabase = getSupabaseClient();
  if (!supabase) return NOT_CONFIGURED;
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.origin, shouldCreateUser: true },
  });
  return error ? { ok: false, error: error.message } : { ok: true, data: null };
}

export async function signOut(): Promise<AuthResult<null>> {
  const supabase = getSupabaseClient();
  if (!supabase) return NOT_CONFIGURED;
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  return error ? { ok: false, error: error.message } : { ok: true, data: null };
}

/** Utilizador validado pelo servidor (não confia só na sessão local). */
export async function getCurrentUser(): Promise<User | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  return error ? null : data.user;
}

export function onAuthChange(callback: (session: Session | null) => void): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => callback(session));
  return () => data.subscription.unsubscribe();
}
