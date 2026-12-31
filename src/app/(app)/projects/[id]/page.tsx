import { notFound } from 'next/navigation';
import { ActionForm } from '@/components/client';
import { DocumentForm, ProjectForm, TaskForm } from '@/components/forms';
import { DocumentTable, TaskTable } from '@/components/lists';
import { Badge, Card, Demo, PageHead } from '@/components/ui';
import { deleteProject } from '@/lib/actions';
import { date, money } from '@/lib/format';
import { getT } from '@/lib/i18n';
import { must, requireUser } from '@/lib/supabase';

export default async function Project({ params }: { params: Promise<{ id: string }> }) {
  const { db, user, isFounder } = await requireUser();
  const { t } = await getT();
  const { id } = await params;
  const { data: p } = await db.from('projects').select('*, estimated_budget::text, approved_budget::text, land_area_m2::text, clients(name)').eq('id', id).maybeSingle();
  if (!p) notFound();
  // Every query is filtered by this project id.
  const [tasks, documents, agents] = await Promise.all([
    db.from('tasks').select('*, projects(code), ai_agents(code, name)').eq('project_id', id).order('created_at'),
    db.from('documents').select('*, projects(code)').eq('project_id', id).order('code'),
    db.from('ai_agents').select('id, code, name').order('code'),
  ]);
  const facts: [string, string][] = [
    ['Client', p.clients?.name], ['Location', p.location], ['Site dimensions', p.site_dimensions], ['Site orientation', p.site_orientation],
    ['Land area (m²)', p.land_area_m2], ['Building type', p.building_type], ['Project manager', p.project_manager], ['Stage', t(p.stage)],
    ['Estimated budget', money(p.estimated_budget, p.currency)], ['Approved budget', money(p.approved_budget, p.currency)],
    ['Start date', date(p.start_date)], ['Completion date', date(p.completion_date)],
  ];
  return (
    <>
      <PageHead title={`${p.code} · ${p.name}`}>
        <Demo on={p.is_demo} /><Badge value={p.status} label={t(p.status)} />
        <ProjectForm t={t} p={p} />
        {isFounder && (
          <ActionForm action={deleteProject} confirm={`${t('Delete')} ${p.code}?`}><input type="hidden" name="id" value={p.id} /><button className="btn-light !text-red-700">{t('Delete')}</button></ActionForm>
        )}
      </PageHead>
      <Card>
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {facts.map(([k, v]) => <div key={k}><dt className="text-slate-500">{t(k)}</dt><dd className="font-medium">{v || '—'}</dd></div>)}
        </dl>
        {p.requirements && <p className="mt-4 whitespace-pre-wrap border-t pt-3 text-sm"><b>{t('Building requirements')}:</b> {p.requirements}</p>}
      </Card>
      <div className="mb-2 mt-6 flex items-center justify-between"><h2 className="font-semibold text-navy">{t('Tasks')}</h2><TaskForm t={t} projects={[p]} agents={must(agents)} projectId={p.id} /></div>
      <TaskTable t={t} tasks={must(tasks)} />
      <div className="mb-2 mt-6 flex items-center justify-between"><h2 className="font-semibold text-navy">{t('Documents')}</h2><DocumentForm t={t} projectId={p.id} userName={user.full_name} /></div>
      <DocumentTable t={t} documents={must(documents)} />
    </>
  );
}
