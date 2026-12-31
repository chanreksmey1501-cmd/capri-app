import Link from 'next/link';
import { TaskTable, isOverdue } from '@/components/lists';
import { Badge, Card, PageHead, Table } from '@/components/ui';
import { dateTime } from '@/lib/format';
import { getT } from '@/lib/i18n';
import { must, requireUser } from '@/lib/supabase';

export default async function Dashboard() {
  const { db } = await requireUser();
  const { t } = await getT();
  const [projects, tasks, pending, decisions] = await Promise.all([
    db.from('projects').select('status'),
    db.from('tasks').select('*, projects(code), ai_agents(code, name)').neq('status', 'COMPLETED').order('deadline', { nullsFirst: false }),
    db.from('approvals').select('id', { count: 'exact', head: true }).eq('status', 'PENDING'),
    db.from('decision_logs').select('*').order('created_at', { ascending: false }).limit(5),
  ]);
  const open = must(tasks);
  if (pending.error) throw new Error(pending.error.message);
  const cards: [string, number, string][] = [
    ['Active projects', must(projects).filter((p) => p.status === 'ACTIVE').length, '/projects?status=ACTIVE'],
    ['Open tasks', open.length, '/tasks'],
    ['Overdue tasks', open.filter(isOverdue).length, '/tasks'],
    ['Pending approvals', pending.count ?? 0, '/approvals'],
  ];
  return (
    <>
      <PageHead title={t('Dashboard')} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(([label, n, href]) => (
          <Link key={label} href={href} className="card border-t-4 !border-t-gold"><p className="text-sm text-slate-500">{t(label)}</p><p className="text-3xl font-semibold text-navy">{n}</p></Link>
        ))}
      </div>
      <h2 className="mb-2 font-semibold text-navy">{t('Upcoming deadlines')}</h2>
      <TaskTable t={t} tasks={open.filter((x) => x.deadline).slice(0, 8)} />
      <div className="mt-5">
        <Card title={t('Recent decisions')}>
          <Table empty={t('No records yet')} head={[t('Title'), t('Status'), t('Comment'), '']}
            rows={must(decisions).map((d) => [d.snapshot.title, <Badge value={d.decision} label={t(d.decision)} />, d.comment ?? '—', dateTime(d.created_at)])} />
        </Card>
      </div>
    </>
  );
}
