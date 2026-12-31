import { DocumentForm } from '@/components/forms';
import { DocumentTable } from '@/components/lists';
import { Filters, PageHead, matches } from '@/components/ui';
import { CATEGORIES } from '@/lib/constants';
import { getT } from '@/lib/i18n';
import { must, requireUser } from '@/lib/supabase';

export default async function Documents({ searchParams }: { searchParams: Promise<{ q?: string; category?: string; project?: string }> }) {
  const { db, user } = await requireUser();
  const { t } = await getT();
  const { q, category, project } = await searchParams;
  const [documents, projects] = await Promise.all([
    db.from('documents').select('*, projects(code)').order('code', { ascending: false }),
    db.from('projects').select('id, code, name').order('code'),
  ]);
  const rows = must(documents).filter((d) => (!category || d.category === category) && (!project || d.project_id === project) && matches(q, d.code, d.name, d.file_name, d.prepared_by));
  return (
    <>
      <PageHead title={t('Documents')}><DocumentForm t={t} projects={must(projects)} userName={user.full_name} /></PageHead>
      <Filters q={q} searchLabel={t('Search')} filterLabel={t('Filter')} allLabel={t('All')} labels={t}
        selects={[{ name: 'category', value: category, options: CATEGORIES }, { name: 'project', value: project, options: must(projects).map((p) => [p.id, `${p.code} ${p.name}`] as [string, string]) }]} />
      <DocumentTable t={t} documents={rows} />
    </>
  );
}
