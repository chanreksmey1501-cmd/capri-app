import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ActionForm } from '@/components/client';
import { DocumentForm, TaskForm } from '@/components/forms';
import { DocumentTable } from '@/components/lists';
import { Badge, Card, Demo, PageHead, Select } from '@/components/ui';
import { addDependency, deleteTask, removeDependency } from '@/lib/actions';
import { date, dateTime } from '@/lib/format';
import { getT } from '@/lib/i18n';
import { must, requireUser } from '@/lib/supabase';

export default async function Task({ params }: { params: Promise<{ id: string }> }) {
  const { db, user } = await requireUser();
  const { t } = await getT();
  const { id } = await params;
  const { data: task } = await db.from('tasks').select('*, projects(id, code, name), ai_agents(code, name, requires_professional_verification)').eq('id', id).maybeSingle();
  if (!task) notFound();
  const [agents, documents, deps, siblings, history] = await Promise.all([
    db.from('ai_agents').select('id, code, name').order('code'),
    db.from('documents').select('*, projects(code)').eq('task_id', id).order('code'),
    db.from('task_dependencies').select('depends_on_id').eq('task_id', id),
    db.from('tasks').select('id, title, status').eq('project_id', task.project_id).neq('id', id).order('title'),
    db.from('audit_logs').select('*').eq('table_name', 'tasks').eq('record_id', id).order('id', { ascending: false }),
  ]);
  const depIds = new Set(must(deps).map((d) => d.depends_on_id));
  const related = must(siblings);
  return (
    <>
      <PageHead title={task.title}>
        <Demo on={task.is_demo} /><Badge value={task.status} label={t(task.status)} />
        <TaskForm t={t} task={task} projects={[]} agents={must(agents)} />
        <ActionForm action={deleteTask} confirm={`${t('Delete')}?`}><input type="hidden" name="id" value={task.id} /><button className="btn-light !text-red-700">{t('Delete')}</button></ActionForm>
      </PageHead>
      {task.ai_agents?.requires_professional_verification && <p className="mb-4 rounded bg-amber-50 p-3 text-sm text-amber-900">Engineering and technical outputs for this role require verification by a qualified professional.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <p className="text-sm"><Link className="link" href={`/projects/${task.projects.id}`}>{task.projects.code} · {task.projects.name}</Link></p>
          <p className="mt-2 whitespace-pre-wrap text-sm">{task.description}</p>
          <p className="mt-3 text-sm">{t('AI staff')}: {task.ai_agents ? `${task.ai_agents.code} ${task.ai_agents.name}` : '—'}<br />{t('Priority')}: {t(task.priority)}<br />{t('Progress')}: {task.progress}%<br />{t('Deadline')}: {date(task.deadline)}</p>
          {task.completion_evidence && <p className="mt-3 whitespace-pre-wrap border-t pt-3 text-sm"><b>{t('Completion evidence')}:</b> {task.completion_evidence}</p>}
        </Card>
        <Card title={t('Dependencies')}>
          {related.filter((s) => depIds.has(s.id)).map((s) => (
            <ActionForm key={s.id} action={removeDependency} className="mb-2 flex flex-wrap items-center gap-2 text-sm">
              <input type="hidden" name="task_id" value={task.id} /><input type="hidden" name="depends_on_id" value={s.id} />
              <Link className="link" href={`/tasks/${s.id}`}>{s.title}</Link><Badge value={s.status} label={t(s.status)} />
              <button className="text-red-700 underline">{t('Delete')}</button>
            </ActionForm>
          ))}
          <ActionForm action={addDependency} className="flex flex-wrap gap-2">
            <input type="hidden" name="task_id" value={task.id} /><input type="hidden" name="project_id" value={task.project_id} />
            <span className="min-w-0 flex-1"><Select name="depends_on_id" blank="—" options={related.filter((s) => !depIds.has(s.id)).map((s) => [s.id, s.title] as [string, string])} labels={t} /></span>
            <button className="btn-light">{t('Save')}</button>
          </ActionForm>
        </Card>
      </div>
      <div className="mb-2 mt-6 flex items-center justify-between"><h2 className="font-semibold text-navy">{t('Documents')}</h2><DocumentForm t={t} projectId={task.project_id} taskId={task.id} userName={user.full_name} /></div>
      <DocumentTable t={t} documents={must(documents)} />
      <div className="mt-6">
        <Card title={t('History')}>
          <ul className="space-y-1 text-sm">
            {must(history).map((h) => (
              <li key={h.id}>{dateTime(h.created_at)}: {h.action === 'INSERT' ? 'Created' : 'Updated'} · {t(h.new_data.status)} · {h.new_data.progress}%</li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
