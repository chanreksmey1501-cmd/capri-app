import { ActionForm } from '@/components/client';
import { ApprovalForm } from '@/components/forms';
import { Badge, Card, Demo, Filters, PageHead, Table, matches } from '@/components/ui';
import { decideApproval } from '@/lib/actions';
import { APPROVAL_STATUSES } from '@/lib/constants';
import { dateTime, money } from '@/lib/format';
import { getT } from '@/lib/i18n';
import { must, requireUser } from '@/lib/supabase';

export default async function Approvals({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const { db, isFounder } = await requireUser();
  const { t } = await getT();
  const { q, status } = await searchParams;
  const [approvals, projects, documents] = await Promise.all([
    db.from('approvals').select('*, amount::text, projects(code, name), documents(id, code, name, revision)').order('created_at', { ascending: false }),
    db.from('projects').select('id, code, name').order('code'),
    db.from('documents').select('id, code, name, revision, projects(code)').in('approval_status', ['DRAFT', 'REJECTED', 'CHANGES_REQUESTED']).order('code'),
  ]);
  const all = must(approvals).filter((a) => matches(q, a.title, a.projects?.code, a.projects?.name));
  const pending = all.filter((a) => a.status === 'PENDING');
  const decided = all.filter((a) => a.status !== 'PENDING' && (!status || a.status === status));
  return (
    <>
      <PageHead title={t('Approvals')}><ApprovalForm t={t} projects={must(projects)} documents={must(documents)} /></PageHead>
      <Filters q={q} searchLabel={t('Search')} filterLabel={t('Filter')} allLabel={t('All')} labels={t} selects={[{ name: 'status', value: status, options: APPROVAL_STATUSES.slice(2) }]} />
      <h2 className="mb-2 font-semibold text-navy">{t('Pending approvals')}</h2>
      {!pending.length && <div className="card mb-4 text-sm text-slate-500">{t('No records yet')}</div>}
      <div className="mb-6 space-y-3">
        {pending.map((a) => (
          <Card key={a.id}>
            <p className="text-xs text-slate-500">{a.projects.code} · {t(a.type)} · {dateTime(a.created_at)}</p>
            <p className="font-semibold text-navy">{a.title}<Demo on={a.is_demo} /></p>
            {a.amount && <p className="text-sm font-medium">{money(a.amount, a.currency)}</p>}
            {a.details && <p className="whitespace-pre-wrap text-sm">{a.details}</p>}
            {a.documents && <p className="text-sm"><a className="link" href={`/documents/${a.documents.id}/download`}>{a.documents.code} {a.documents.name} rev {a.documents.revision}</a></p>}
            {isFounder ? (
              <ActionForm action={decideApproval} className="mt-3 flex flex-wrap gap-2" >
                <input type="hidden" name="id" value={a.id} />
                <input name="comment" className="input" placeholder={t('Comment (needed to reject or request changes)')} aria-label={t('Comment')} />
                <button className="btn" name="decision" value="APPROVED">{t('Approve')}</button>
                <button className="btn-light" name="decision" value="CHANGES_REQUESTED">{t('Request changes')}</button>
                <button className="btn-light !text-red-700" name="decision" value="REJECTED">{t('Reject')}</button>
              </ActionForm>
            ) : <p className="mt-2 text-sm text-slate-500">Waiting for the Founder.</p>}
          </Card>
        ))}
      </div>
      <h2 className="mb-2 font-semibold text-navy">{t('History')}</h2>
      <Table empty={t('No records yet')} head={[t('Project'), t('Type'), t('Title'), t('Amount'), t('Status'), t('Comment'), '']}
        rows={decided.map((a) => [a.projects.code, t(a.type), <>{a.title}<Demo on={a.is_demo} /></>, a.amount ? money(a.amount, a.currency) : '—',
          <Badge value={a.status} label={t(a.status)} />, a.decision_comment ?? '—', dateTime(a.decided_at)])} />
    </>
  );
}
