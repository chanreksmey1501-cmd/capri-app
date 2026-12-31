import Link from 'next/link';
import type { ReactNode } from 'react';
import { Nav } from '@/components/client';
import { logout, setLanguage } from '@/lib/actions';
import { today } from '@/lib/format';
import { getT } from '@/lib/i18n';
import { must, requireUser } from '@/lib/supabase';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { db, user } = await requireUser();
  const { t, lang } = await getT();
  // Notifications are worked out from live records.
  const [pending, overdue] = await Promise.all([
    db.from('approvals').select('id, title').eq('status', 'PENDING').order('created_at').limit(10),
    db.from('tasks').select('id, title').neq('status', 'COMPLETED').lt('deadline', today()).order('deadline').limit(10),
  ]);
  const notes = [
    ...must(pending).map((a) => ({ href: '/approvals', text: `${t('Pending approvals')}: ${a.title}` })),
    ...must(overdue).map((x) => ({ href: `/tasks/${x.id}`, text: `${t('Overdue tasks')}: ${x.title}` })),
  ];
  const items = [['/', 'Dashboard'], ['/projects', 'Projects'], ['/tasks', 'Tasks'], ['/agents', 'AI Staff'], ['/documents', 'Documents'], ['/approvals', 'Approvals']]
    .map(([href, label]) => ({ href, label: t(label) }));
  return (
    <div className="min-h-screen md:flex">
      <aside className="bg-navy p-3 md:sticky md:top-0 md:h-screen md:w-56 md:shrink-0">
        <p className="mb-3 px-3 pt-2 text-sm font-semibold tracking-widest text-white">CAPRI <span className="text-gold">ARCHITECTURE</span></p>
        <Nav items={items} />
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex flex-wrap items-center justify-end gap-3 border-b bg-white px-4 py-2 text-sm">
          <details className="relative">
            <summary className="cursor-pointer list-none rounded border px-3 py-1">🔔 {t('Notifications')} ({notes.length})</summary>
            <div className="absolute right-0 z-10 mt-1 w-72 rounded border bg-white p-2 shadow-lg">
              {notes.length ? notes.map((n, i) => <Link key={i} href={n.href} className="block rounded px-2 py-1 hover:bg-slate-50">{n.text}</Link>) : <p className="p-2 text-slate-500">{t('Nothing needs your attention')}</p>}
            </div>
          </details>
          <form action={setLanguage}><button name="lang" value={lang === 'en' ? 'km' : 'en'} className="underline">{lang === 'en' ? 'ខ្មែរ' : 'English'}</button></form>
          <span className="text-slate-600">{user.full_name}</span>
          <form action={logout}><button className="underline">{t('Sign out')}</button></form>
        </header>
        <main className="p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
