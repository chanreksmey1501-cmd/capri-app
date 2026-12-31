import Link from 'next/link';
import { ProjectForm } from '@/components/forms';
import { Badge, Demo, Filters, PageHead, Table, matches } from '@/components/ui';
import { PROJECT_STATUSES } from '@/lib/constants';
import { money } from '@/lib/format';
import { getT } from '@/lib/i18n';
import { must, requireUser } from '@/lib/supabase';

export default async function Projects({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const { db } = await requireUser();
  const { t } = await getT();
  const { q, status } = await searchParams;
  // Money is cast to text so it never passes through floating point.
  const all = must(await db.from('projects').select('*, estimated_budget::text, approved_budget::text, clients(name)').order('code', { ascending: false }));
  const rows = all.filter((p) => (!status || p.status === status) && matches(q, p.code, p.name, p.clients?.name, p.location));
  return (
    <>
      <PageHead title={t('Projects')}><ProjectForm t={t} /></PageHead>
      <Filters q={q} searchLabel={t('Search')} filterLabel={t('Filter')} allLabel={t('All')} labels={t} selects={[{ name: 'status', value: status, options: PROJECT_STATUSES }]} />
      <Table empty={t('No records yet')} head={['ID', t('Project name'), t('Client'), t('Location'), t('Stage'), t('Status'), t('Approved budget')]}
        rows={rows.map((p) => [
          <span className="whitespace-nowrap">{p.code}</span>,
          <><Link className="link" href={`/projects/${p.id}`}>{p.name}</Link><Demo on={p.is_demo} /></>,
          p.clients?.name, p.location ?? '—', t(p.stage), <Badge value={p.status} label={t(p.status)} />, money(p.approved_budget, p.currency),
        ])} />
    </>
  );
}
