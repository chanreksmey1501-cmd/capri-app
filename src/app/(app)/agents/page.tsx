import Link from 'next/link';
import { Badge, Filters, PageHead, matches } from '@/components/ui';
import { getT } from '@/lib/i18n';
import { must, requireUser } from '@/lib/supabase';

export default async function Agents({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { db } = await requireUser();
  const { t } = await getT();
  const { q } = await searchParams;
  const agents = must(await db.from('ai_agents').select('*, tasks(status)').order('code'));
  return (
    <>
      <PageHead title={t('AI Staff')} />
      <Filters q={q} searchLabel={t('Search')} filterLabel={t('Filter')} allLabel={t('All')} labels={t} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {agents.filter((a) => matches(q, a.code, a.name, a.job_description)).map((a) => (
          <Link key={a.id} href={`/agents/${a.id}`} className="card hover:border-gold">
            <p className="text-xs font-semibold text-gold">{a.code}</p>
            <p className="font-semibold text-navy">{a.name}</p>
            <p className="my-2 text-sm text-slate-600">{a.job_description}</p>
            <Badge value="" label={t(workStatus(a.tasks))} /> <span className="text-xs text-slate-500">{a.tasks.filter((x: { status: string }) => x.status !== 'COMPLETED').length} {t('Open tasks')}</span>
          </Link>
        ))}
      </div>
    </>
  );
}

// Status comes from real task records, so it cannot go stale.
function workStatus(tasks: { status: string }[]) {
  const has = (s: string) => tasks.some((x) => x.status === s);
  return has('IN_PROGRESS') ? 'Working' : has('IN_REVIEW') ? 'Awaiting review' : has('ASSIGNED') ? 'ASSIGNED' : 'Idle';
}
