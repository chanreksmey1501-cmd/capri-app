import { Modal } from './client';
import { Field, Select } from './ui';
import { saveProject, saveTask, uploadDocument, requestApproval } from '@/lib/actions';
import * as C from '@/lib/constants';

type T = (k: string) => string;
type Row = Record<string, any>;
const input = (name: string, v?: unknown, extra: Row = {}) => <input name={name} defaultValue={(v ?? '') as string} className="input" {...extra} />;
const area = (name: string, v?: string | null) => <textarea name={name} defaultValue={v ?? ''} rows={3} className="input" />;

export function ProjectForm({ t, p }: { t: T; p?: Row }) {
  const title = t(p ? 'Edit project' : 'New project');
  return (
    <Modal label={title} title={title} action={saveProject} submit={t('Save')} cancel={t('Cancel')} secondary={!!p}>
      {p && <input type="hidden" name="id" value={p.id} />}
      <Field label={t('Project name')}>{input('name', p?.name, { required: true })}</Field>
      <Field label={t('Client')}>{input('client', p?.clients?.name, { required: true })}</Field>
      <Field label={t('Location')}>{input('location', p?.location)}</Field>
      <Field label={t('Site dimensions')}>{input('site_dimensions', p?.site_dimensions, { placeholder: '10 m × 25 m' })}</Field>
      <Field label={t('Site orientation')}>{input('site_orientation', p?.site_orientation)}</Field>
      <Field label={t('Land area (m²)')}>{input('land_area_m2', p?.land_area_m2, { inputMode: 'decimal' })}</Field>
      <Field label={t('Building type')}>{input('building_type', p?.building_type)}</Field>
      <Field label={t('Project manager')}>{input('project_manager', p?.project_manager)}</Field>
      <Field label={t('Building requirements')} wide>{area('requirements', p?.requirements)}</Field>
      <Field label={t('Currency')}><Select name="currency" options={C.CURRENCIES} value={p?.currency} labels={(k) => k} /></Field>
      <Field label={t('Estimated budget')}>{input('estimated_budget', p?.estimated_budget, { inputMode: 'decimal' })}</Field>
      <Field label={t('Start date')}>{input('start_date', p?.start_date, { type: 'date' })}</Field>
      <Field label={t('Completion date')}>{input('completion_date', p?.completion_date, { type: 'date' })}</Field>
      <Field label={t('Stage')}><Select name="stage" options={C.STAGES} value={p?.stage} labels={t} /></Field>
      <Field label={t('Status')}><Select name="status" options={C.PROJECT_STATUSES} value={p?.status} labels={t} /></Field>
    </Modal>
  );
}

export function TaskForm({ t, task, projects, agents, projectId, agentId, label }: {
  t: T; task?: Row; projects: Row[]; agents: Row[]; projectId?: string; agentId?: string; label?: string;
}) {
  const title = label ?? t(task ? 'Edit task' : 'New task');
  return (
    <Modal label={title} title={title} action={saveTask} submit={t('Save')} cancel={t('Cancel')}>
      {task && <input type="hidden" name="id" value={task.id} />}
      {task || projectId
        ? <input type="hidden" name="project_id" value={task?.project_id ?? projectId} />
        : <Field label={t('Project')} wide><Select name="project_id" blank="—" options={projects.map((p) => [p.id, `${p.code} ${p.name}`] as [string, string])} labels={t} /></Field>}
      <Field label={t('Title')} wide>{input('title', task?.title, { required: true })}</Field>
      <Field label={t('Description')} wide>{area('description', task?.description)}</Field>
      <Field label={t('AI staff')}><Select name="agent_id" blank="—" value={task?.agent_id ?? agentId} options={agents.map((a) => [a.id, `${a.code} ${a.name}`] as [string, string])} labels={t} /></Field>
      <Field label={t('Priority')}><Select name="priority" options={C.PRIORITIES} value={task?.priority ?? 'MEDIUM'} labels={t} /></Field>
      <Field label={t('Status')}><Select name="status" options={C.TASK_STATUSES} value={task?.status ?? (agentId ? 'ASSIGNED' : 'BACKLOG')} labels={t} /></Field>
      <Field label={t('Progress') + ' %'}>{input('progress', task?.progress ?? 0, { type: 'number', min: 0, max: 100 })}</Field>
      <Field label={t('Deadline')}>{input('deadline', task?.deadline, { type: 'date' })}</Field>
      <label className="flex items-center gap-2 self-end py-2 text-sm"><input type="checkbox" name="requires_deliverable" defaultChecked={task?.requires_deliverable ?? true} /> {t('Needs deliverable')}</label>
      <Field label={t('Completion evidence')} wide>{area('completion_evidence', task?.completion_evidence)}</Field>
    </Modal>
  );
}

export function DocumentForm({ t, projects, projectId, taskId, userName }: { t: T; projects?: Row[]; projectId?: string; taskId?: string; userName: string }) {
  return (
    <Modal label={t('Upload document')} title={t('Upload document')} action={uploadDocument} submit={t('Save')} cancel={t('Cancel')}>
      {projectId ? <input type="hidden" name="project_id" value={projectId} />
        : <Field label={t('Project')} wide><Select name="project_id" blank="—" options={(projects ?? []).map((p) => [p.id, `${p.code} ${p.name}`] as [string, string])} labels={t} /></Field>}
      {taskId && <input type="hidden" name="task_id" value={taskId} />}
      <Field label={t('Name')}>{input('name', '', { required: true })}</Field>
      <Field label={t('Category')}><Select name="category" options={C.CATEGORIES} labels={t} /></Field>
      <Field label={t('Revision')}>{input('revision', 'A', { required: true })}</Field>
      <Field label={t('Prepared by')}>{input('prepared_by', userName, { required: true })}</Field>
      <Field label={`${t('File')} (max 25 MB)`} wide><input type="file" name="file" required className="input" accept={C.FILE_TYPES.map((e) => '.' + e).join(',')} /></Field>
    </Modal>
  );
}

export function ApprovalForm({ t, projects, documents }: { t: T; projects: Row[]; documents: Row[] }) {
  return (
    <Modal label={t('Request approval')} title={t('Request approval')} action={requestApproval} submit={t('Save')} cancel={t('Cancel')}>
      <Field label={t('Project')}><Select name="project_id" blank="—" options={projects.map((p) => [p.id, `${p.code} ${p.name}`] as [string, string])} labels={t} /></Field>
      <Field label={t('Type')}><Select name="type" options={C.APPROVAL_TYPES} labels={t} /></Field>
      <Field label={t('Title')} wide>{input('title', '', { required: true })}</Field>
      <Field label={t('Documents')} wide><Select name="document_id" blank="—" options={documents.map((d) => [d.id, `${d.projects.code} · ${d.code} ${d.name} rev ${d.revision}`] as [string, string])} labels={t} /></Field>
      <Field label={t('Amount')}>{input('amount', '', { inputMode: 'decimal' })}</Field>
      <Field label={t('Currency')}><Select name="currency" blank="—" options={C.CURRENCIES} labels={(k) => k} /></Field>
      <Field label={t('Details')} wide>{area('details')}</Field>
    </Modal>
  );
}
