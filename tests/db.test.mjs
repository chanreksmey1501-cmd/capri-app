// Integration tests. Run against a DEVELOPMENT database only: they create test records
// and test users, and decision/audit history cannot be deleted afterwards.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey, SUPABASE_SERVICE_ROLE_KEY: serviceKey } = process.env;
if (process.env.ALLOW_TEST_DATA !== 'yes') {
  console.error('These tests write permanent records. Use a development database: ALLOW_TEST_DATA=yes npm test');
  process.exit(1);
}
const opts = { auth: { persistSession: false } };
const admin = createClient(url, serviceKey, opts);
const anon = createClient(url, anonKey, opts);
const run = Date.now();
const password = `Test-only-${run}`;
let founder, staff, outsider, client, p1, p2, agent;

const ok = ({ data, error }) => { assert.equal(error, null, error?.message); return data; };
const fails = async (query, pattern) => {
  const { error } = await query;
  assert.ok(error, 'expected the database to refuse this');
  if (pattern) assert.match(error.message, pattern);
};
/** Refused outright, or silently matches nothing because of row level security. */
const blocked = async (query) => { const { data, error } = await query; assert.ok(error || !data?.length); };

async function account(tag, role) {
  const email = `${tag}-${run}@test.local`;
  const { user } = ok(await admin.auth.admin.createUser({ email, password, email_confirm: true }));
  if (role) ok(await admin.from('users').insert({ id: user.id, full_name: `Test ${tag}`, role }));
  const db = createClient(url, anonKey, opts);
  ok(await db.auth.signInWithPassword({ email, password }));
  return { db, id: user.id };
}
const task = async (extra = {}) => ok(await staff.db.from('tasks').insert({ project_id: p1.id, title: `T ${Math.random()}`, ...extra }).select().single());

before(async () => {
  founder = await account('founder', 'FOUNDER');
  staff = await account('staff', 'STAFF');
  outsider = await account('outsider');
  client = ok(await staff.db.from('clients').insert({ name: `Test client ${run}` }).select().single());
  [p1, p2] = ok(await staff.db.from('projects').insert([{ name: 'Test one', client_id: client.id }, { name: 'Test two', client_id: client.id }], { defaultToNull: false }).select());
  agent = ok(await staff.db.from('ai_agents').select().eq('code', 'AI-09').single());
});

test('public sign-up is closed and wrong passwords fail', async () => {
  await fails(anon.auth.signUp({ email: `x-${run}@test.local`, password }));
  await fails(anon.auth.signInWithPassword({ email: `founder-${run}@test.local`, password: 'wrong-password' }));
});

test('anonymous and unlisted users see and change nothing', async () => {
  for (const table of ['projects', 'clients', 'tasks', 'documents', 'approvals', 'ai_agents', 'audit_logs']) {
    await blocked(anon.from(table).select());
    await blocked(outsider.db.from(table).select());
  }
  await fails(outsider.db.from('clients').insert({ name: `intruder ${run}` }));
  await fails(anon.from('clients').insert({ name: `intruder2 ${run}` }));
  await blocked(outsider.db.storage.from('documents').upload(`${p1.id}/x.pdf`, new Blob(['x'])));
});

test('staff cannot make themselves Founder', async () => {
  await blocked(staff.db.from('users').update({ role: 'FOUNDER' }).eq('id', staff.id).select());
  await fails(outsider.db.from('users').insert({ id: outsider.id, full_name: 'Me', role: 'FOUNDER' }));
});

test('there are 15 AI roles with complete profiles', async () => {
  const roles = ok(await staff.db.from('ai_agents').select());
  assert.equal(roles.length, 15);
  assert.ok(roles.every((r) => r.system_prompt && r.job_description && r.responsibilities.length && r.required_inputs.length && r.expected_outputs.length));
});

test('project CRUD, ID format and Founder-only delete', async () => {
  assert.match(p1.code, /^PRJ-\d{3,}$/);
  assert.notEqual(p1.code, p2.code);
  const updated = ok(await staff.db.from('projects').update({ location: 'Kandal', code: 'HACK' }).eq('id', p1.id).select().single());
  assert.equal(updated.location, 'Kandal');
  assert.equal(updated.code, p1.code);
  await fails(staff.db.from('projects').update({ start_date: '2027-02-01', completion_date: '2027-01-01' }).eq('id', p1.id));
  const temp = ok(await staff.db.from('projects').insert({ name: 'Temp', client_id: client.id }).select().single());
  await blocked(staff.db.from('projects').delete().eq('id', temp.id).select());
  assert.equal(ok(await founder.db.from('projects').delete().eq('id', temp.id).select()).length, 1);
});

test('large money values stay exact', async () => {
  ok(await staff.db.from('projects').update({ estimated_budget: '9999999999999999.99' }).eq('id', p2.id));
  const row = ok(await staff.db.from('projects').select('estimated_budget::text').eq('id', p2.id).single());
  assert.equal(row.estimated_budget, '9999999999999999.99');
});

test('task CRUD, assignment history and completion evidence', async () => {
  const t = await task();
  await fails(staff.db.from('tasks').update({ status: 'ASSIGNED' }).eq('id', t.id), /AI staff/);
  ok(await staff.db.from('tasks').update({ agent_id: agent.id, status: 'ASSIGNED' }).eq('id', t.id));
  assert.equal(ok(await staff.db.from('task_assignments').select().eq('task_id', t.id)).length, 1);
  await fails(staff.db.from('tasks').update({ status: 'COMPLETED' }).eq('id', t.id), /evidence/);
  const done = ok(await staff.db.from('tasks').update({ status: 'COMPLETED', completion_evidence: 'Checked on site' }).eq('id', t.id).select().single());
  assert.equal(done.progress, 100);
  await fails(staff.db.from('tasks').update({ completion_evidence: '' }).eq('id', t.id), /evidence/);
  await fails(staff.db.from('tasks').update({ project_id: p2.id }).eq('id', t.id), /another project/);
  assert.equal(ok(await staff.db.from('tasks').delete().eq('id', t.id).select()).length, 1);
});

test('only the Founder approves tasks, and the review is recorded', async () => {
  const t = await task({ agent_id: agent.id, status: 'IN_REVIEW' });
  await fails(staff.db.from('tasks').update({ status: 'APPROVED' }).eq('id', t.id), /Founder/);
  ok(await founder.db.from('tasks').update({ status: 'APPROVED' }).eq('id', t.id));
  const reviews = ok(await staff.db.from('task_reviews').select().eq('task_id', t.id));
  assert.equal(reviews[0].outcome, 'APPROVED');
});

test('dependencies block work, reject loops and stay inside one project', async () => {
  const a = await task(), b = await task(), other = await task({ project_id: p2.id });
  ok(await staff.db.from('task_dependencies').insert({ task_id: b.id, depends_on_id: a.id, project_id: p1.id }));
  await fails(staff.db.from('tasks').update({ status: 'IN_PROGRESS' }).eq('id', b.id), /dependencies/);
  await fails(staff.db.from('task_dependencies').insert({ task_id: a.id, depends_on_id: b.id, project_id: p1.id }), /loop/);
  await fails(staff.db.from('task_dependencies').insert({ task_id: a.id, depends_on_id: other.id, project_id: p1.id }));
});

test('documents: private upload, draft status, no self-approval, no cross-project link', async () => {
  const path = `${p1.id}/${run}.pdf`;
  ok(await staff.db.storage.from('documents').upload(path, new Blob(['demo file']), { contentType: 'application/pdf' }));
  const base = { project_id: p1.id, name: `Brief ${run}`, category: 'PROJECT_BRIEF', prepared_by: 'Test', storage_path: path, file_name: 'b.pdf', file_size: 9 };
  const doc = ok(await staff.db.from('documents').insert({ ...base, approval_status: 'APPROVED' }).select().single());
  assert.equal(doc.approval_status, 'DRAFT');
  assert.match(doc.code, /^DOC-\d{4,}$/);
  await blocked(staff.db.from('documents').update({ approval_status: 'APPROVED' }).eq('id', doc.id).select());
  const t2 = await task({ project_id: p2.id });
  await fails(staff.db.from('documents').insert({ ...base, name: 'x', storage_path: `${path}2`, task_id: t2.id }));
  await blocked(anon.storage.from('documents').download(path).then((r) => ({ data: r.data ? [r.data] : [], error: r.error })));
  // A registered file cannot be removed from storage.
  await staff.db.storage.from('documents').remove([path]);
  assert.ok(ok(await staff.db.storage.from('documents').download(path)));

  const request = ok(await staff.db.from('approvals').insert({ project_id: p1.id, type: 'CONCEPT_DESIGN', title: 'Concept', document_id: doc.id }).select().single());
  ok(await founder.db.rpc('decide_approval', { p_id: request.id, p_decision: 'APPROVED' }));
  const after = ok(await staff.db.from('documents').select().eq('id', doc.id).single());
  assert.equal(after.approval_status, 'APPROVED');
  assert.equal(after.reviewed_by, 'Test founder');
  await blocked(founder.db.from('documents').delete().eq('id', doc.id).select());
});

test('approvals: Founder only, reasons required, budget applied, history immutable', async () => {
  await fails(staff.db.from('projects').update({ approved_budget: '1' }).eq('id', p1.id), /Approval Center/);
  await fails(founder.db.from('projects').update({ approved_budget: '1' }).eq('id', p1.id), /Approval Center/);
  const a = ok(await staff.db.from('approvals').insert({ project_id: p1.id, type: 'PROJECT_BUDGET', title: 'Budget', amount: '150000.50', currency: 'USD', status: 'APPROVED' }).select().single());
  assert.equal(a.status, 'PENDING');
  await fails(staff.db.rpc('decide_approval', { p_id: a.id, p_decision: 'APPROVED' }), /Founder/);
  await fails(founder.db.rpc('decide_approval', { p_id: a.id, p_decision: 'REJECTED' }), /reason/);
  await blocked(founder.db.from('approvals').update({ status: 'APPROVED' }).eq('id', a.id).select());
  ok(await founder.db.rpc('decide_approval', { p_id: a.id, p_decision: 'APPROVED' }));
  const project = ok(await staff.db.from('projects').select('approved_budget::text').eq('id', p1.id).single());
  assert.equal(project.approved_budget, '150000.50');
  await fails(founder.db.rpc('decide_approval', { p_id: a.id, p_decision: 'REJECTED', p_comment: 'no' }), /not pending/);
  await fails(admin.from('decision_logs').update({ comment: 'edited' }).eq('approval_id', a.id), /cannot be changed/);
  await fails(admin.from('decision_logs').delete().eq('approval_id', a.id), /cannot be changed/);
  await fails(admin.from('approvals').update({ title: 'edited' }).eq('id', a.id), /cannot be changed/);
  await blocked(founder.db.from('audit_logs').delete().gt('id', 0).select());
  await fails(admin.from('audit_logs').delete().gt('id', 0), /cannot be changed/);
});
