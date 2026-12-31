'use server';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireUser, supabase } from './supabase';
import * as C from './constants';

export type State = { error?: string; ok?: number };
type DbError = { code?: string; message: string } | null;

const blank = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v);
const text = z.preprocess(blank, z.string().trim().max(5000).nullable()).optional();
const required = z.string().trim().min(1).max(300);
const day = z.preprocess(blank, z.iso.date().nullable()).optional();
// Money stays a string all the way to the numeric column.
const amount = z.preprocess(blank, z.string().trim().regex(/^\d{1,15}(\.\d{1,2})?$/, 'Use a plain number with up to 2 decimals').nullable()).optional();
const uuid = z.uuid();
const optionalUuid = z.preprocess(blank, z.uuid().nullable()).optional();

function parse<T extends z.ZodType>(schema: T, form: FormData): z.infer<T> {
  const r = schema.safeParse(Object.fromEntries(form));
  if (!r.success) throw new Invalid(r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('. '));
  return r.data;
}
class Invalid extends Error {}

function check(error: DbError) {
  if (!error) return;
  const friendly: Record<string, string> = {
    '23505': 'A record with these details already exists',
    '23503': 'Other records depend on this, or the linked item belongs to another project',
    '23514': 'Some values are missing or out of range for this record type',
    '42501': 'You do not have permission to do that',
  };
  throw new Invalid(friendly[error.code ?? ''] ?? error.message);
}

async function run(fn: () => Promise<void>): Promise<State> {
  try { await fn(); } catch (e) {
    if (e instanceof Invalid) return { error: e.message };
    throw e;
  }
  revalidatePath('/', 'layout');
  return { ok: Date.now() };
}

export async function login(_: State, form: FormData): Promise<State> {
  const db = await supabase();
  const { error } = await db.auth.signInWithPassword({ email: String(form.get('email')), password: String(form.get('password')) });
  if (error) return { error: 'Email or password is incorrect' };
  redirect('/');
}
export async function logout() {
  await (await supabase()).auth.signOut();
  redirect('/login');
}
export async function setLanguage(form: FormData) {
  (await cookies()).set('lang', form.get('lang') === 'km' ? 'km' : 'en', { path: '/', maxAge: 31536000, sameSite: 'lax' });
  revalidatePath('/', 'layout');
}

const projectSchema = z.object({
  id: optionalUuid, name: required, client: required, location: text, site_dimensions: text, site_orientation: text,
  land_area_m2: amount, building_type: text, requirements: text, currency: z.enum(C.CURRENCIES), estimated_budget: amount,
  project_manager: text, start_date: day, completion_date: day, stage: z.enum(C.STAGES), status: z.enum(C.PROJECT_STATUSES),
}).refine((p) => !p.start_date || !p.completion_date || p.completion_date >= p.start_date, { path: ['completion_date'], message: 'Must be after the start date' });

export async function saveProject(_: State, form: FormData) {
  return run(async () => {
    const { db } = await requireUser();
    const { id, client, ...values } = parse(projectSchema, form);
    let { data: found, error } = await db.from('clients').select('id').eq('name', client).maybeSingle();
    check(error);
    if (!found) ({ data: found, error } = await db.from('clients').insert({ name: client }).select('id').single());
    check(error);
    const row = { ...values, client_id: found!.id };
    const res = id ? await db.from('projects').update(row).eq('id', id).select('id').single() : await db.from('projects').insert(row).select('id').single();
    check(res.error);
  });
}

export async function deleteProject(_: State, form: FormData) {
  const result = await run(async () => {
    const { db, isFounder } = await requireUser();
    if (!isFounder) throw new Invalid('Only the Founder can delete projects');
    const { data, error } = await db.from('projects').delete().eq('id', uuid.parse(form.get('id'))).select('id');
    if (error?.code === '23503') throw new Invalid('This project has records. Set its status to Cancelled instead');
    check(error);
    if (!data?.length) throw new Invalid('Nothing was deleted');
  });
  if (result.ok) redirect('/projects');
  return result;
}

const taskSchema = z.object({
  id: optionalUuid, project_id: uuid, title: required, description: text, agent_id: optionalUuid,
  priority: z.enum(C.PRIORITIES), status: z.enum(C.TASK_STATUSES), progress: z.coerce.number().int().min(0).max(100),
  deadline: day, requires_deliverable: z.string().optional(), completion_evidence: text,
});

export async function saveTask(_: State, form: FormData) {
  return run(async () => {
    const { db } = await requireUser();
    const { id, requires_deliverable, ...values } = parse(taskSchema, form);
    const row = { ...values, requires_deliverable: requires_deliverable === 'on' };
    const res = id ? await db.from('tasks').update(row).eq('id', id).select('id').single() : await db.from('tasks').insert(row).select('id').single();
    check(res.error);
  });
}

export async function deleteTask(_: State, form: FormData) {
  const result = await run(async () => {
    const { db } = await requireUser();
    const { error } = await db.from('tasks').delete().eq('id', uuid.parse(form.get('id')));
    if (error?.code === '23503') throw new Invalid('This task has files or other tasks depending on it');
    check(error);
  });
  if (result.ok) redirect('/tasks');
  return result;
}

export async function addDependency(_: State, form: FormData) {
  return run(async () => {
    const { db } = await requireUser();
    const v = parse(z.object({ task_id: uuid, depends_on_id: uuid, project_id: uuid }), form);
    check((await db.from('task_dependencies').insert(v)).error);
  });
}
export async function removeDependency(_: State, form: FormData) {
  return run(async () => {
    const { db } = await requireUser();
    const v = parse(z.object({ task_id: uuid, depends_on_id: uuid }), form);
    check((await db.from('task_dependencies').delete().match(v)).error);
  });
}

const documentSchema = z.object({
  project_id: uuid, task_id: optionalUuid, name: required, category: z.enum(C.CATEGORIES), revision: required, prepared_by: required,
});

export async function uploadDocument(_: State, form: FormData) {
  return run(async () => {
    const { db } = await requireUser();
    const values = parse(documentSchema, form);
    const file = form.get('file');
    if (!(file instanceof File) || file.size === 0) throw new Invalid('Choose a file');
    if (file.size > C.MAX_FILE) throw new Invalid('Files must be 25 MB or smaller');
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!C.FILE_TYPES.includes(ext)) throw new Invalid(`Allowed file types: ${C.FILE_TYPES.join(', ')}`);
    const path = `${values.project_id}/${crypto.randomUUID()}.${ext}`;
    const up = await db.storage.from('documents').upload(path, file, { contentType: file.type || 'application/octet-stream' });
    if (up.error) throw new Invalid(`Upload failed: ${up.error.message}`);
    const { error } = await db.from('documents').insert({ ...values, storage_path: path, file_name: file.name, file_size: file.size });
    if (error) {
      await db.storage.from('documents').remove([path]);
      check(error);
    }
  });
}

export async function deleteDocument(_: State, form: FormData) {
  return run(async () => {
    const { db } = await requireUser();
    const { data, error } = await db.from('documents').delete().eq('id', uuid.parse(form.get('id'))).select('storage_path');
    if (error?.code === '23503') throw new Invalid('This document is part of an approval record and must be kept');
    check(error);
    if (data?.[0]) await db.storage.from('documents').remove([data[0].storage_path]);
  });
}

const approvalSchema = z.object({
  project_id: uuid, type: z.enum(C.APPROVAL_TYPES), title: required, details: text, document_id: optionalUuid,
  amount, currency: z.preprocess(blank, z.enum(C.CURRENCIES).nullable()).optional(),
});

export async function requestApproval(_: State, form: FormData) {
  return run(async () => {
    const { db } = await requireUser();
    const v = parse(approvalSchema, form);
    if (['CONCEPT_DESIGN', 'DESIGN_DEVELOPMENT', 'FINAL_DRAWINGS', 'CONTRACT'].includes(v.type) && !v.document_id) throw new Invalid('This approval type needs a document');
    if (['PROJECT_BUDGET', 'PURCHASE_ORDER'].includes(v.type) && (!v.amount || !v.currency)) throw new Invalid('This approval type needs an amount and currency');
    check((await db.from('approvals').insert(v)).error);
  });
}

export async function decideApproval(_: State, form: FormData) {
  return run(async () => {
    const { db } = await requireUser();
    const v = parse(z.object({ id: uuid, decision: z.enum(['APPROVED', 'REJECTED', 'CHANGES_REQUESTED']), comment: text }), form);
    check((await db.rpc('decide_approval', { p_id: v.id, p_decision: v.decision, p_comment: v.comment ?? null })).error);
  });
}
