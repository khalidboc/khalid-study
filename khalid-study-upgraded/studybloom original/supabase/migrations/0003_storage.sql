-- StudyBloom: private storage for past questions and course materials.
-- Bucket is private; objects live at "<user_id>/<uuid>.<ext>".
-- Policies allow a student to touch only objects whose first path segment is their own id.
-- Server-side upload route must ALSO validate magic bytes (MIME sniffing) before issuing a
-- signed upload URL; bucket limits below are a second line of defence, not the only one.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('materials', 'materials', false, 10485760,
        array['application/pdf', 'image/png', 'image/jpeg',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy materials_select_own on storage.objects for select to authenticated
  using (bucket_id = 'materials' and (storage.foldername(name))[1] = auth.uid()::text);

create policy materials_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'materials' and (storage.foldername(name))[1] = auth.uid()::text);

create policy materials_update_own on storage.objects for update to authenticated
  using      (bucket_id = 'materials' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'materials' and (storage.foldername(name))[1] = auth.uid()::text);

create policy materials_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'materials' and (storage.foldername(name))[1] = auth.uid()::text);
