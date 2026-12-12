# StudyBloom

**Plan Smarter. Learn Better. Achieve More.**

StudyBloom is a responsive, browser-based study companion for university students. This repository contains the original database/security layer supplied for the project plus the Next.js website layer added around it.

## What's included

- Next.js App Router + React + TypeScript + Tailwind CSS foundation
- Supabase email/password registration and login
- Protected routes and session refresh middleware
- Student dashboard backed by the signed-in user's Supabase data
- Course, task, study-session, lecture timetable, notes, flashcard, quiz, and examination record management
- Profile settings, notifications, and data-derived progress counters
- The original three SQL migrations and RLS test suite

## Requirements

- Node.js 20.9+ (Node 22 LTS recommended)
- npm
- A Supabase project

## Run locally

1. Extract this project folder.
2. Open a terminal in the `studybloom` directory.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Copy `.env.example` to `.env.local` and set:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

   Never put the Supabase service-role key in a `NEXT_PUBLIC_` variable or commit secrets.

5. Apply the migrations in order using the Supabase SQL editor or Supabase CLI:
   - `supabase/migrations/0001_schema.sql`
   - `supabase/migrations/0002_rls_and_functions.sql`
   - `supabase/migrations/0003_storage.sql`

6. In Supabase Authentication settings, configure the site URL for local development (`http://localhost:3000`) and your desired email confirmation behavior.
7. Start the website:

   ```bash
   npm run dev
   ```

8. Open `http://localhost:3000`.

## Important database notes

The included SQL migrations are the source of truth for the database schema and policies. The existing RLS test report states 102 passed checks using a local PostgreSQL test shim. That is not equivalent to a live Supabase integration test. Re-run the suite and test actual Supabase Auth, Storage, and API behavior before production use.

The profile trigger creates a profile row at signup. Student academic details can then be completed in Settings. The current record manager supports create/list/delete for its configured tables; richer editing workflows, question authoring/quiz-taking, spaced-repetition review, recurrence expansion, automated reminders, and assignment of courses to semesters are planned follow-up work rather than claimed complete features.

## Scripts

- `npm run dev` — development server
- `npm run build` — production build
- `npm run start` — production server
- `npm run typecheck` — TypeScript type check

## Security checklist before deployment

- Keep Supabase RLS enabled on every private table and storage bucket.
- Use only the anon key in the browser. Keep service-role credentials server-side.
- Configure production redirect URLs and email templates in Supabase.
- Verify account deletion and storage-object cleanup end to end.
- Add rate limiting, security headers, monitoring, backups, and abuse controls at the deployment layer.
- Run two-user isolation tests against the actual Supabase project, including forged IDs and storage paths.
- Do not use real student records in development fixtures.

## Project structure

```text
app/                  Next.js routes and page layouts
components/           Shared UI and record-management components
lib/                  Supabase clients and helpers
supabase/migrations/  Original database schema, RLS and storage policies
tests/rls/            Original RLS test suite and report
scripts/              Original test runner
```
