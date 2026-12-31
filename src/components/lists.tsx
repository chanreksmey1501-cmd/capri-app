import Link from 'next/link';
import { ActionForm } from './client';
import { Badge, Demo, Table } from './ui';
import { deleteDocument } from '@/lib/actions';
import { date, today } from '@/lib/format';

type T = (k: string) => string;
type Row = Record<string, any>;

export const isOverdue = (x: Row) => !!x.deadline && x.deadline < today() && x.status !== 'COMPLETED';

export const TaskTable = ({ t, tasks }: { t: T; tasks: Row[] }) => (
  <Table empty={t('No records yet')} head={[t('Title'), t('Project'), t('AI staff'), t('Priority'), t('Status'), t('Progress'), t('Deadline')]}
    rows={tasks.map((x) => [
      <><Link className="link" href={`/tasks/${x.id}`}>{x.title}</Link><Demo on={x.is_demo} /></>,
      x.projects?.code, x.ai_agents ? `${x.ai_agents.code} ${x.ai_agents.name}` : '—',
      <Badge value={x.priority} label={t(x.priority)} />, <Badge value={x.status} label={t(x.status)} />, `${x.progress}%`,
      <span className={isOverdue(x) ? 'whitespace-nowrap font-medium text-red-700' : 'whitespace-nowrap'}>{date(x.deadline)}</span>,
    ])} />
);

export const DocumentTable = ({ t, documents }: { t: T; documents: Row[] }) => (
  <Table empty={t('No records yet')} head={['ID', t('Name'), t('Project'), t('Category'), t('Revision'), t('Prepared by'), t('Reviewed by'), t('Status'), t('Uploaded'), '']}
    rows={documents.map((d) => [
      <span className="whitespace-nowrap">{d.code}</span>, <>{d.name}<Demo on={d.is_demo} /><div className="text-xs text-slate-500">{d.file_name}</div></>,
      d.projects?.code, t(d.category), d.revision, d.prepared_by, d.reviewed_by ?? '—',
      <Badge value={d.approval_status} label={t(d.approval_status)} />, <span className="whitespace-nowrap">{date(d.created_at)}</span>,
      <div className="flex gap-3">
        <a className="link" href={`/documents/${d.id}/download`}>{t('Download')}</a>
        {d.approval_status === 'DRAFT' && (
          <ActionForm action={deleteDocument} confirm={`${t('Delete')} ${d.code}?`}>
            <input type="hidden" name="id" value={d.id} /><button className="text-red-700 underline">{t('Delete')}</button>
          </ActionForm>
        )}
      </div>,
    ])} />
);
