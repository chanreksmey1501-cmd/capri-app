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
