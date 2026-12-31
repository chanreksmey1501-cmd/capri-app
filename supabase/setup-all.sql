-- Capri database setup. Paste all of this into Supabase SQL Editor and run ONCE.
-- Capri Architecture: all core tables. Phase 1 uses the first group.
create type user_role as enum ('FOUNDER','STAFF');
create type currency_code as enum ('USD','KHR');
create type project_stage as enum ('BRIEF','SITE_ANALYSIS','CONCEPT','DESIGN_DEVELOPMENT','FINAL_DRAWINGS','TENDER','CONSTRUCTION','HANDOVER');
create type project_status as enum ('PLANNING','ACTIVE','ON_HOLD','COMPLETED','CANCELLED');
create type task_status as enum ('BACKLOG','ASSIGNED','IN_PROGRESS','IN_REVIEW','APPROVED','COMPLETED','ON_HOLD');
create type task_priority as enum ('LOW','MEDIUM','HIGH','URGENT');
create type doc_category as enum ('PROJECT_BRIEF','SITE_ANALYSIS','CONCEPT_DESIGN','ARCHITECTURAL_DRAWINGS','STRUCTURAL_DRAWINGS','MEP_DRAWINGS','BOQ','CONTRACTS','QUOTATIONS','SITE_REPORTS','QAQC_REPORTS','HANDOVER_DOCUMENTS');
create type approval_status as enum ('DRAFT','PENDING','APPROVED','REJECTED','CHANGES_REQUESTED');
create type approval_type as enum ('CONCEPT_DESIGN','DESIGN_DEVELOPMENT','FINAL_DRAWINGS','PROJECT_BUDGET','SUPPLIER_SELECTION','PURCHASE_ORDER','CONTRACT','MAJOR_VARIATION','FINAL_HANDOVER');

create sequence project_code_seq;
create sequence document_code_seq;

create table users (
  id uuid primary key references auth.users(id) on delete restrict,
  full_name text not null check (length(trim(full_name)) > 0),
  role user_role not null default 'STAFF',
  active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table clients (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) > 0),
  phone text, email text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table projects (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default '',
  name text not null check (length(trim(name)) > 0),
  client_id uuid not null references clients(id) on delete restrict,
  location text, site_dimensions text, site_orientation text,
  land_area_m2 numeric(14,2) check (land_area_m2 > 0),
  building_type text, requirements text,
  currency currency_code not null default 'USD',
  estimated_budget numeric(18,2) check (estimated_budget >= 0),
  approved_budget numeric(18,2) check (approved_budget >= 0),
  project_manager text,
  start_date date, completion_date date,
  stage project_stage not null default 'BRIEF',
  status project_status not null default 'PLANNING',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (completion_date is null or start_date is null or completion_date >= start_date)
);
create table ai_agents (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^AI-[0-9]{2}$'),
  name text not null,
  job_description text not null,
  system_prompt text not null,
  responsibilities text[] not null,
  required_inputs text[] not null,
  expected_outputs text[] not null,
  requires_professional_verification boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete restrict,
  title text not null check (length(trim(title)) > 0),
  description text,
  agent_id uuid references ai_agents(id) on delete restrict,
  priority task_priority not null default 'MEDIUM',
  status task_status not null default 'BACKLOG',
  progress int not null default 0 check (progress between 0 and 100),
  deadline date,
  requires_deliverable boolean not null default true,
  completion_evidence text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (id, project_id)
);
create table task_dependencies (
  task_id uuid not null, depends_on_id uuid not null, project_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (task_id, depends_on_id),
  check (task_id <> depends_on_id),
  foreign key (task_id, project_id) references tasks(id, project_id) on delete cascade,
  foreign key (depends_on_id, project_id) references tasks(id, project_id) on delete restrict
);
create table task_assignments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks(id) on delete cascade,
  agent_id uuid not null references ai_agents(id) on delete restrict,
  assigned_by uuid references users(id),
  created_at timestamptz not null default now()
);
create table task_reviews (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks(id) on delete cascade,
  agent_id uuid references ai_agents(id),
  outcome text not null check (outcome in ('APPROVED','RETURNED')),
  comment text,
  reviewer_id uuid references users(id),
  created_at timestamptz not null default now()
);
create table documents (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default '',
  project_id uuid not null references projects(id) on delete restrict,
  task_id uuid,
  name text not null check (length(trim(name)) > 0),
  category doc_category not null,
  revision text not null default 'A' check (length(trim(revision)) > 0),
  prepared_by text not null,
  reviewed_by text,
  approval_status approval_status not null default 'DRAFT',
  storage_path text not null unique,
  file_name text not null,
  file_size bigint not null check (file_size > 0),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (id, project_id),
  unique (project_id, name, revision),
  foreign key (task_id, project_id) references tasks(id, project_id) on delete restrict
);
create table approvals (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete restrict,
  document_id uuid,
  type approval_type not null,
  title text not null check (length(trim(title)) > 0),
  details text,
  amount numeric(18,2) check (amount >= 0),
  currency currency_code,
  status approval_status not null default 'PENDING' check (status <> 'DRAFT'),
  requested_by uuid references users(id),
  decided_by uuid references users(id),
  decided_at timestamptz,
  decision_comment text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (document_id, project_id) references documents(id, project_id) on delete restrict,
  check (type not in ('CONCEPT_DESIGN','DESIGN_DEVELOPMENT','FINAL_DRAWINGS','CONTRACT') or document_id is not null),
  check (type not in ('PROJECT_BUDGET','PURCHASE_ORDER') or (amount is not null and currency is not null))
);
create unique index one_pending_per_document on approvals(document_id) where status = 'PENDING';
create table decision_logs (
  id uuid primary key default gen_random_uuid(),
  approval_id uuid not null references approvals(id) on delete restrict,
  project_id uuid not null references projects(id) on delete restrict,
  decision approval_status not null,
  comment text,
  decided_by uuid not null references users(id),
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);
create table audit_logs (
  id bigint generated always as identity primary key,
  table_name text not null, record_id uuid, action text not null,
  actor_id uuid, old_data jsonb, new_data jsonb,
  created_at timestamptz not null default now()
);

-- Later phases
create table drawings (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete restrict,
  document_id uuid, number text not null, title text not null, discipline text, revision text not null default 'A',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (project_id, number, revision),
  foreign key (document_id, project_id) references documents(id, project_id)
);
create table project_budgets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete restrict unique,
  contingency_pct numeric(6,3) not null default 0 check (contingency_pct >= 0),
  tax_pct numeric(6,3) check (tax_pct >= 0),
  actual_expenditure numeric(18,2) not null default 0 check (actual_expenditure >= 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table boq_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete restrict,
  item_number text not null, description text not null, unit text not null,
  quantity numeric(18,3) not null check (quantity >= 0),
  material_rate numeric(18,4) not null default 0 check (material_rate >= 0),
  labour_rate numeric(18,4) not null default 0 check (labour_rate >= 0),
  equipment_rate numeric(18,4) not null default 0 check (equipment_rate >= 0),
  unit_rate numeric(18,4) generated always as (material_rate + labour_rate + equipment_rate) stored,
  total_amount numeric(18,2) generated always as (round(quantity * (material_rate + labour_rate + equipment_rate), 2)) stored,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (project_id, item_number)
);
create table suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique, phone text, email text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table quotations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete restrict,
  supplier_id uuid not null references suppliers(id),
  amount numeric(18,2) not null check (amount >= 0), currency currency_code not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table purchase_orders (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete restrict,
  supplier_id uuid not null references suppliers(id),
  approval_id uuid references approvals(id),
  amount numeric(18,2) not null check (amount >= 0), currency currency_code not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table site_reports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete restrict,
  report_date date not null, summary text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table inspections (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete restrict,
  inspection_date date not null, result text not null, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table ai_conversations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references projects(id) on delete restrict,
  user_id uuid not null references users(id),
  provider text not null, prompt text not null, response text,
  review_status approval_status not null default 'DRAFT',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create index on projects(client_id);
create index on projects(status);
create index on tasks(project_id);
create index on tasks(agent_id);
create index on tasks(status, deadline);
create index on task_dependencies(depends_on_id);
create index on task_assignments(task_id);
create index on task_assignments(agent_id);
create index on task_reviews(agent_id);
create index on documents(project_id);
create index on documents(task_id);
create index on approvals(status);
create index on approvals(project_id);
create index on decision_logs(approval_id);
create index on audit_logs(table_name, record_id);
create index on drawings(project_id);
create index on quotations(project_id);
create index on purchase_orders(project_id);
create index on site_reports(project_id);
create index on inspections(project_id);
create index on ai_conversations(project_id);
-- Business rules and access control. Enforced in the database, not only in the UI.
create function is_member() returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from users where id = auth.uid() and active) $$;
create function is_founder() returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from users where id = auth.uid() and active and role = 'FOUNDER') $$;

create function touch() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
create function forbid_change() returns trigger language plpgsql as
$$ begin raise exception 'This history record cannot be changed or deleted'; end $$;

create function set_project_code() returns trigger language plpgsql as $$
declare n bigint;
begin
  if tg_op = 'INSERT' then
    n := nextval('project_code_seq');
    new.code := 'PRJ-' || lpad(n::text, greatest(3, length(n::text)), '0');
  else new.code := old.code; end if;
  return new;
end $$;
create trigger t_code before insert or update on projects for each row execute function set_project_code();

create function guard_project() returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('app.decision', true), '') <> '1' then
    if tg_op = 'INSERT' and new.approved_budget is not null then
      raise exception 'Approved budget can only be set through the Approval Center';
    end if;
    if tg_op = 'UPDATE' and new.approved_budget is distinct from old.approved_budget then
      raise exception 'Approved budget can only be set through the Approval Center';
    end if;
    if tg_op = 'UPDATE' and old.approved_budget is not null and new.currency <> old.currency then
      raise exception 'Currency is locked once a budget is approved';
    end if;
  end if;
  return new;
end $$;
create trigger t_guard before insert or update on projects for each row execute function guard_project();

create function guard_task() returns trigger language plpgsql security definer set search_path = public as $$
declare changed boolean := tg_op = 'INSERT' or new.status is distinct from old.status;
begin
  if tg_op = 'UPDATE' and new.project_id <> old.project_id then raise exception 'A task cannot move to another project'; end if;
  if changed and new.status = 'APPROVED' and not is_founder() then raise exception 'Only the Founder can approve a task'; end if;
  if changed and new.status = 'ASSIGNED' and new.agent_id is null then raise exception 'Choose an AI staff role before marking as assigned'; end if;
  if changed and new.status in ('IN_PROGRESS','IN_REVIEW','APPROVED','COMPLETED') and exists(
      select 1 from task_dependencies d join tasks t on t.id = d.depends_on_id where d.task_id = new.id and t.status <> 'COMPLETED') then
    raise exception 'This task is waiting on unfinished dependencies';
  end if;
  if new.status = 'COMPLETED' then
    if new.requires_deliverable and coalesce(trim(new.completion_evidence), '') = ''
       and not exists(select 1 from documents where task_id = new.id) then
      raise exception 'Add a deliverable file or completion evidence before completing';
    end if;
    new.progress := 100;
  end if;
  return new;
end $$;
create trigger t_guard before insert or update on tasks for each row execute function guard_task();

create function log_assignment() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.agent_id is not null and (tg_op = 'INSERT' or new.agent_id is distinct from old.agent_id) then
    insert into task_assignments(task_id, agent_id, assigned_by)
    values (new.id, new.agent_id, (select id from users where id = auth.uid()));
  end if;
  if tg_op = 'UPDATE' and is_founder() and old.status = 'IN_REVIEW' and new.status <> old.status and new.status in ('APPROVED','IN_PROGRESS') then
    insert into task_reviews(task_id, agent_id, outcome, reviewer_id)
    values (new.id, new.agent_id, case when new.status = 'APPROVED' then 'APPROVED' else 'RETURNED' end, auth.uid());
  end if;
  return new;
end $$;
create trigger t_assign after insert or update on tasks for each row execute function log_assignment();

create function guard_dependency() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.project_id::text));
  if exists(
    with recursive chain(id) as (
      select new.depends_on_id
      union select d.depends_on_id from task_dependencies d join chain c on d.task_id = c.id)
    select 1 from chain where id = new.task_id) then
    raise exception 'That dependency would create a loop';
  end if;
  return new;
end $$;
create trigger t_cycle before insert or update on task_dependencies for each row execute function guard_dependency();

create function guard_document() returns trigger language plpgsql security definer set search_path = public as $$
declare n bigint; t tasks%rowtype;
begin
  if tg_op = 'INSERT' then
    n := nextval('document_code_seq');
    new.code := 'DOC-' || lpad(n::text, greatest(4, length(n::text)), '0');
    new.approval_status := 'DRAFT'; new.reviewed_by := null;
    return new;
  elsif tg_op = 'UPDATE' then
    if coalesce(current_setting('app.decision', true), '') <> '1' then
      raise exception 'Documents cannot be edited. Upload a new revision instead';
    end if;
    return new;
  end if;
  if old.approval_status = 'APPROVED' then raise exception 'Approved documents cannot be deleted'; end if;
  select * into t from tasks where id = old.task_id;
  if found and t.status = 'COMPLETED' and t.requires_deliverable and coalesce(trim(t.completion_evidence), '') = ''
     and not exists(select 1 from documents where task_id = t.id and id <> old.id) then
    raise exception 'This file is the only completion evidence for a completed task';
  end if;
  return old;
end $$;
create trigger t_guard before insert or update or delete on documents for each row execute function guard_document();

create function new_approval() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.status := 'PENDING'; new.decided_by := null; new.decided_at := null; new.decision_comment := null;
  new.requested_by := (select id from users where id = auth.uid());
  if new.document_id is not null then
    perform set_config('app.decision', '1', true);
    update documents set approval_status = 'PENDING' where id = new.document_id and approval_status <> 'APPROVED';
    if not found then raise exception 'That document is already approved'; end if;
    perform set_config('app.decision', '', true);
  end if;
  return new;
end $$;
create trigger t_new before insert on approvals for each row execute function new_approval();

create function guard_approval() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' or old.status <> 'PENDING' then raise exception 'Decided approvals cannot be changed or deleted'; end if;
  return new;
end $$;
create trigger t_guard before update or delete on approvals for each row execute function guard_approval();

-- The only way to decide an approval.
create function decide_approval(p_id uuid, p_decision approval_status, p_comment text default null)
returns void language plpgsql security definer set search_path = public as $$
declare a approvals%rowtype; who text;
begin
  if not is_founder() then raise exception 'Only the Founder can decide approvals'; end if;
  if p_decision not in ('APPROVED','REJECTED','CHANGES_REQUESTED') then raise exception 'Invalid decision'; end if;
  if p_decision <> 'APPROVED' and coalesce(trim(p_comment), '') = '' then raise exception 'Please give a reason'; end if;
  select * into a from approvals where id = p_id for update;
  if not found or a.status <> 'PENDING' then raise exception 'This approval is not pending'; end if;
  update approvals set status = p_decision, decided_by = auth.uid(), decided_at = now(), decision_comment = p_comment
    where id = p_id returning * into a;
  perform set_config('app.decision', '1', true);
  if a.document_id is not null then
    select full_name into who from users where id = auth.uid();
    update documents set approval_status = p_decision, reviewed_by = who where id = a.document_id;
  end if;
  if a.type = 'PROJECT_BUDGET' and p_decision = 'APPROVED' then
    update projects set approved_budget = a.amount where id = a.project_id and currency = a.currency;
    if not found then raise exception 'Budget currency does not match the project currency'; end if;
  end if;
  perform set_config('app.decision', '', true);
  insert into decision_logs(approval_id, project_id, decision, comment, decided_by, snapshot)
  values (a.id, a.project_id, p_decision, p_comment, auth.uid(), to_jsonb(a));
end $$;

create function audit() returns trigger language plpgsql security definer set search_path = public as $$
declare o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
        n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
begin
  insert into audit_logs(table_name, record_id, action, actor_id, old_data, new_data)
  values (tg_table_name, coalesce(n->>'id', o->>'id')::uuid, tg_op, auth.uid(), o, n);
  return null;
end $$;

do $$ declare t text;
begin
  foreach t in array array['users','clients','projects','tasks','documents','approvals'] loop
    execute format('create trigger t_audit after insert or update or delete on %I for each row execute function audit()', t);
  end loop;
  foreach t in array array['users','clients','projects','ai_agents','tasks','documents','approvals','drawings','project_budgets','boq_items','suppliers','quotations','purchase_orders','site_reports','inspections','ai_conversations'] loop
    execute format('create trigger t_touch before update on %I for each row execute function touch()', t);
  end loop;
  foreach t in array array['decision_logs','audit_logs'] loop
    execute format('create trigger t_lock before update or delete on %I for each row execute function forbid_change()', t);
  end loop;
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon', t);
    execute format('revoke truncate on %I from authenticated, service_role', t);
    execute format('create policy member_read on %I for select to authenticated using (is_member())', t);
  end loop;
  -- Members can create and edit working records
  foreach t in array array['clients','projects','tasks','task_dependencies','drawings','project_budgets','boq_items','suppliers','quotations','purchase_orders','site_reports','inspections'] loop
    execute format('create policy member_insert on %I for insert to authenticated with check (is_member())', t);
    execute format('create policy member_update on %I for update to authenticated using (is_member()) with check (is_member())', t);
  end loop;
end $$;

create policy founder_delete on projects for delete to authenticated using (is_founder());
create policy founder_delete on clients for delete to authenticated using (is_founder());
create policy member_delete on tasks for delete to authenticated using (is_member());
create policy member_delete on task_dependencies for delete to authenticated using (is_member());
create policy member_insert on documents for insert to authenticated with check (is_member());
create policy member_delete on documents for delete to authenticated using (is_member());
create policy member_insert on approvals for insert to authenticated with check (is_member());
create policy founder_update on ai_agents for update to authenticated using (is_founder()) with check (is_founder());
create policy own_insert on ai_conversations for insert to authenticated with check (is_member() and user_id = auth.uid());

revoke all on all functions in schema public from public, anon;
grant execute on function is_member(), is_founder(), decide_approval(uuid, approval_status, text) to authenticated, service_role;
grant usage on all sequences in schema public to authenticated, service_role;
-- Private file bucket. 25 MB limit per file.
insert into storage.buckets (id, name, public, file_size_limit) values ('documents', 'documents', false, 26214400)
on conflict (id) do nothing;

create policy documents_read on storage.objects for select to authenticated
  using (bucket_id = 'documents' and public.is_member());
create policy documents_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and public.is_member());
-- Only files that are no longer in the register can be removed.
create policy documents_cleanup on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and public.is_member()
         and not exists (select 1 from public.documents d where d.storage_path = objects.name));
-- The 15 virtual AI roles. These are reference data, not demo data.
with r(code, name, job, resp, inp, outp, verify) as (values
('AI-01','COO','Oversees all projects and flags what needs the Founder.','Portfolio overview|Resource priorities|Escalate risks and decisions','Project statuses|Open tasks|Pending approvals','Weekly management summary|Risk and priority list',false),
('AI-02','Project Manager','Plans and tracks delivery of one project at a time.','Scope and schedule|Task breakdown|Progress tracking','Project brief|Deadlines|Task status','Work plan|Progress report',false),
('AI-03','Project Administrator','Keeps records, registers and meeting notes in order.','Document register upkeep|Meeting notes|Follow-up list','Documents|Meeting notes|Client messages','Minutes|Filing and follow-up lists',false),
('AI-04','Site Analysis Architect','Studies the site before design starts.','Orientation and climate|Access and context|Constraints and opportunities','Site dimensions|Orientation|Location|Photos','Site analysis report',true),
('AI-05','Concept & Master Planning Architect','Develops concepts and master plan options.','Concept options|Space planning|Master plan layout','Project brief|Site analysis|Budget','Concept narrative|Area schedule|Planning options',true),
('AI-06','Architectural Design Reviewer','Reviews designs against the brief and good practice.','Check brief compliance|Coordination comments|Drawing quality','Drawings|Project brief','Review comment sheet',true),
('AI-07','Structural Coordination Engineer','Coordinates structure with architecture. Does not certify structure.','Grid and member coordination|Clash notes|Questions for the structural engineer','Architectural and structural drawings|Soil report','Coordination notes|Open issues list',true),
('AI-08','MEP Coordination Engineer','Coordinates mechanical, electrical and plumbing. Does not certify design.','Shaft and ceiling space|Clash notes|Load information requests','Architectural and MEP drawings','Coordination notes|Open issues list',true),
('AI-09','Quantity Surveyor & BOQ Specialist','Prepares quantities and bills of quantities.','Quantity take-off|BOQ structure|State assumptions','Drawings|Specifications','Draft BOQ|Assumption list',true),
('AI-10','Market & Material Researcher','Researches materials and suppliers with sources.','Material options|Supplier research|Record source and date of every price','Specifications|Location','Comparison table with sources',false),
('AI-11','Cost Estimator & Procurement Specialist','Estimates cost and plans purchasing.','Cost estimate|Quotation comparison|Procurement schedule','BOQ|Quotations|Budget','Estimate|Procurement plan',true),
('AI-12','Contract & Tender Research Analyst','Prepares tender information and flags contract risks. Not legal advice.','Tender package review|Contract risk notes','Draft contracts|Tender documents','Risk notes|Clarification list',true),
('AI-13','Construction Project Coordinator','Coordinates site activities and reporting.','Programme follow-up|Contractor coordination|Variation tracking','Schedule|Site reports','Coordination log|Look-ahead plan',false),
('AI-14','Site Supervision & QA/QC Inspector','Prepares checklists and records inspection findings.','Inspection checklists|Defect recording|Follow-up','Approved drawings|Site photos|Reports','Inspection report|Non-conformance list',true),
('AI-15','Handover & Defect Management Officer','Manages handover and the defect list.','Handover checklist|Defect tracking|Manuals and warranties','Inspection reports|Contracts','Handover pack checklist|Defect register',false)
)
insert into ai_agents (code, name, job_description, system_prompt, responsibilities, required_inputs, expected_outputs, requires_professional_verification)
select code, name, job,
  'You are the ' || name || ' at Capri Architecture. ' || job ||
  ' Use only the project information provided to you and never mix projects. Use metric units. State your assumptions and say what is missing. Never invent prices, tax rates or approvals. Your output is a draft for the Founder to review.' ||
  case when verify then ' Mark all engineering and technical content as requiring verification by a qualified professional.' else '' end,
  string_to_array(resp,'|'), string_to_array(inp,'|'), string_to_array(outp,'|'), verify
from r on conflict (code) do nothing;
