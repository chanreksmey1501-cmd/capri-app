import { notFound } from 'next/navigation';
import { TaskForm } from '@/components/forms';
import { TaskTable } from '@/components/lists';
import { Badge, Card, PageHead, Table } from '@/components/ui';
import { dateTime } from '@/lib/format';
import { getT } from '@/lib/i18n';
import { must, requireUser } from '@/lib/supabase';

export default async function Agent({ params }: { params: Promise<{ id: string }> }) {
  const { db } = await requireUser();
  const { t } = await getT();
  const { id } = await params;
  const { data: a } = await db.from('ai_agents').select('*').eq('id', id).maybeSingle();
  if (!a) notFound();
  const [tasks, reviews, projects] = await Promise.all([
    db.from('tasks').select('*, projects(code), ai_agents(code, name)').eq('agent_id', id).order('created_at', { ascending: false }),
    db.from('task_reviews').select('*, tasks(title)').eq('agent_id', id).order('created_at', { ascending: false }),
    db.from('projects').select('id, code, name').order('code'),
  ]);
  const lists: [string, string[]][] = [['Responsibilities', a.responsibilities], ['Required inputs', a.required_inputs], ['Expected outputs', a.expected_outputs]];
  return (
    <>
      <PageHead title={`${a.code} · ${a.name}`}><TaskForm t={t} projects={must(projects)} agents={[a]} agentId={a.id} label={t('Assign work')} /></PageHead>
      {a.requires_professional_verification && <p className="mb-4 rounded bg-amber-50 p-3 text-sm text-amber-900">Engineering and technical outputs require verification by a qualified professional.</p>}
      <Card title={t('Job description')}><p className="text-sm">{a.job_description}</p></Card>
      <div className="my-4 grid gap-4 md:grid-cols-3">
        {lists.map(([title, items]) => <Card key={title} title={t(title)}><ul className="list-disc pl-4 text-sm">{items.map((i) => <li key={i}>{i}</li>)}</ul></Card>)}
      </div>
      <Card title={t('System prompt')}><p className="text-sm">{a.system_prompt}</p></Card>
      <h2 className="mb-2 mt-6 font-semibold text-navy">{t('Assigned tasks')}</h2>
      <TaskTable t={t} tasks={must(tasks)} />
      <h2 className="mb-2 mt-6 font-semibold text-navy">{t('Review history')}</h2>
      <Table empty={t('No records yet')} head={[t('Title'), t('Status'), '']}
        rows={must(reviews).map((r) => [r.tasks?.title, <Badge value={r.outcome} label={t(r.outcome)} />, dateTime(r.created_at)])} />
    </>
  );
}
