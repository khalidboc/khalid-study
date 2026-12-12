-- TEST-ONLY SHIM. Recreates the small slice of Supabase that the migrations depend on
-- (roles, auth.users, auth.uid(), storage.buckets/objects, storage.foldername) so the
-- policies can be exercised on a plain local PostgreSQL. This is NOT Supabase itself:
-- the same tests must still be re-run against a real Supabase project before launch.

create role anon          nologin;
create role authenticated nologin;
create role service_role  nologin bypassrls;

create schema auth;
create table auth.users (
  id                 uuid primary key default gen_random_uuid(),
  email              text unique,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);
-- Real Supabase reads request.jwt.claims; the shim reads request.jwt.claim.sub.
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;

create schema storage;
create table storage.buckets (
  id text primary key, name text not null, public boolean not null default false,
  file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text not null,
  owner uuid default auth.uid()
);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as
  $$ select _parts[1:array_length(_parts, 1) - 1] from string_to_array(name, '/') as _parts $$;
grant usage on schema storage to anon, authenticated;
grant select, insert, update, delete on storage.objects to authenticated;
grant execute on function storage.foldername(text) to anon, authenticated;
