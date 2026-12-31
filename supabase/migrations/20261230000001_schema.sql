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
