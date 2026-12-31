import { TaskForm } from '@/components/forms';
import { TaskTable } from '@/components/lists';
import { Filters, PageHead, matches } from '@/components/ui';
import { TASK_STATUSES } from '@/lib/constants';
import { getT } from '@/lib/i18n';
import { must, requireUser } from '@/lib/supabase';

export default async function Tasks({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; project?: string }> }) {
  const { db } = await requireUser();
  const { t } = await getT();
  const { q, status, project } = await searchParams;
  const [tasks, projects, agents] = await Promise.all([
    db.from('tasks').select('*, projects(code), ai_agents(code, name)').order('created_at', { ascending: false }),
    db.from('projects').select('id, code, name').order('code'),
    db.from('ai_agents').select('id, code, name').order('code'),
  ]);
  const rows = must(tasks).filter((x) => (!status || x.status === status) && (!project || x.project_id === project) && matches(q, x.title, x.description, x.ai_agents?.name));
  return (
    <>
      <PageHead title={t('Tasks')}><TaskForm t={t} projects={must(projects)} agents={must(agents)} /></PageHead>
      <Filters q={q} searchLabel={t('Search')} filterLabel={t('Filter')} allLabel={t('All')} labels={t}
        selects={[{ name: 'status', value: status, options: TASK_STATUSES }, { name: 'project', value: project, options: must(projects).map((p) => [p.id, `${p.code} ${p.name}`] as [string, string]) }]} />
      <TaskTable t={t} tasks={rows} />
    </>
  );
}
