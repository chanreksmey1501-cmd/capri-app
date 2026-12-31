import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

export async function supabase() {
  const jar = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        // Server components cannot write cookies. The proxy handles refresh there.
        try { list.forEach(({ name, value, options }) => jar.set(name, value, options)); } catch {}
      },
    },
  });
}

/** Signed in AND listed as an active company user. */
export const requireUser = cache(async () => {
  const db = await supabase();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/login');
  const { data: profile } = await db.from('users').select('id, full_name, role, active').eq('id', user.id).maybeSingle();
  if (!profile?.active) redirect('/login?denied=1');
  return { db, user: profile, isFounder: profile.role === 'FOUNDER' };
});

/** Throws on query errors so the error screen shows, instead of a false "no records". */
export function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  return result.data as NonNullable<T>;
}
