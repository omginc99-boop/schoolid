import { cache } from 'react';
import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { createClient, isSupabaseConfigured } from './supabase/server';
import type { Profile, School } from './types';

export interface SessionContext {
  userId: string;
  email: string | null;
  profile: Profile;
  school: School | null; // null for super_admin
}

// next-intl's redirect() is typed with a conditional return signature that
// TypeScript's control-flow analysis doesn't recognize as `never`, so a bare
// `if (!x) redirect(...)` below it fails to narrow `x`. This thin wrapper has
// a plain `never` return type, which does narrow correctly. Exported so any
// dashboard page with the same `if (!x) redirect(...)` pattern can reuse it.
export function redirectNever(args: Parameters<typeof redirect>[0]): never {
  redirect(args);
  throw new Error('unreachable');
}

/**
 * Server-side guard for every dashboard page. Resolves the signed-in user's
 * profile (and tenant). RLS is the enforcement layer of record — this guard
 * is for routing and UX, not security.
 */
export const requireSession = cache(async (): Promise<SessionContext> => {
  const locale = await getLocale();

  if (!isSupabaseConfigured()) redirectNever({ href: '/login?setup=1', locale });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirectNever({ href: '/login', locale });

  const { data: profiles } = await supabase
    .from('profiles')
    .select('*, people(*), schools(*)')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .order('created_at', { ascending: true });

  const profile = (profiles ?? [])[0] as (Profile & { schools: School | null }) | undefined;
  if (!profile) redirectNever({ href: '/login?unlinked=1', locale });

  return {
    userId: user.id,
    email: user.email ?? null,
    profile,
    school: profile.schools ?? null,
  };
});
