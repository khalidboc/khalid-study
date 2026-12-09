-- Khalid Study compatibility and learning upgrades.
-- This migration aligns the database with the active App Router application.
-- It is safe to apply when the added columns/table/bucket already exist.

-- Courses may use a code, a name, or both. Do not enforce a department-code pattern.
alter table public.courses
  alter column code drop not null;

alter table public.courses
  drop constraint if exists courses_code_check;

alter table public.courses
  add constraint courses_code_length_check
  check (code is null or char_length(trim(code)) between 1 and 50);

-- Active MCQ flashcards.
alter table public.flashcards
  add column if not exists options jsonb not null default '[]'::jsonb,
  add column if not exists correct_answer text,
  add column if not exists explanation text;

update public.flashcards
set options = '[]'::jsonb
where options is null;

alter table public.flashcards
  alter column options set default '[]'::jsonb,
  alter column options set not null;

alter table public.flashcards
  drop constraint if exists flashcards_options_array_check;

alter table public.flashcards
  add constraint flashcards_options_array_check
  check (jsonb_typeof(options) = 'array');

-- Documents used by the AI Study Library pages and API routes.
create table if not exists public.study_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid,
  title text not null check (char_length(title) between 1 and 200),
  file_name text not null check (char_length(file_name) between 1 and 255),
  file_path text not null unique,
  file_size bigint not null check (file_size > 0 and file_size <= 20971520),
  mime_type text not null default 'application/pdf'
    check (mime_type = 'application/pdf'),
  processing_status text not null default 'pending'
    check (processing_status in ('pending', 'processing', 'completed', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (course_id, user_id)
    references public.courses(id, user_id) on delete set null (course_id),
  check (split_part(file_path, '/', 1) = user_id::text)
);

create index if not exists study_documents_user_created_idx
  on public.study_documents(user_id, created_at desc);

alter table public.study_documents enable row level security;

grant select, insert, update, delete on public.study_documents to authenticated;

drop policy if exists study_documents_owner_all on public.study_documents;
create policy study_documents_owner_all
  on public.study_documents
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop trigger if exists study_documents_updated on public.study_documents;
create trigger study_documents_updated
  before update on public.study_documents
  for each row execute function public.set_updated_at();

-- The active application uses this private bucket name and supports PDF files up to 20 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'study-materials',
  'study-materials',
  false,
  20971520,
  array['application/pdf']
)
on conflict (id) do update
set public = false,
    file_size_limit = 20971520,
    allowed_mime_types = array['application/pdf'];

drop policy if exists study_materials_select_own on storage.objects;
create policy study_materials_select_own
  on storage.objects for select to authenticated
  using (
    bucket_id = 'study-materials'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists study_materials_insert_own on storage.objects;
create policy study_materials_insert_own
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'study-materials'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists study_materials_update_own on storage.objects;
create policy study_materials_update_own
  on storage.objects for update to authenticated
  using (
    bucket_id = 'study-materials'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'study-materials'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists study_materials_delete_own on storage.objects;
create policy study_materials_delete_own
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'study-materials'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
