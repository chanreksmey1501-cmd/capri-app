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
