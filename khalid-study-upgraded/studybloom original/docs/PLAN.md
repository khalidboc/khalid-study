# Khalid Study: implementation plan and status

_Last updated 2026-12-07._

## Environment findings (this build session)

| Needed | Present here | Consequence |
|---|---|---|
| Node 22, npm, TypeScript, tsx | yes | Can write and type-check TS |
| React 19, react-dom | yes (global) | |
| Zod, Tailwind (in a tool folder) | yes | Not wired into a project |
| PostgreSQL 16 server (initdb, pg_ctl, psql) | yes | Real RLS testing is possible |
| **Next.js, Supabase client/SSR, Recharts, React Hook Form, Lucide, Vitest** | **no** | Cannot install: package installs are blocked in this session |
| Chromium for Playwright | no | No browser E2E or screenshots here |

The full web app cannot be built, run or tested in this session. Nothing below claims otherwise.

## Architecture

- **Next.js (App Router) + TypeScript + Tailwind.** Server Components fetch via the Supabase server client using the signed-in user's JWT, so Postgres RLS is always the authority. The service-role key is used only in two server routes (account deletion, signed upload URLs) and never reaches the browser.
- **Supabase Auth** for passwords/sessions/recovery. Profile row is created by a database trigger on signup.
- **Domain logic in pure TypeScript modules** (`lib/planner`, `lib/srs`, `lib/overlap`, `lib/analytics`, `lib/dates`), unit-tested without a database. The planner is a deterministic, rule-based scheduler and is labelled as such in the UI; no AI API is required.
- **Routes:** `/(auth)/login|register|reset`, `/onboarding`, `/dashboard`, `/courses[/id]`, `/timetable`, `/planner`, `/learn/{flashcards,quizzes,notes}`, `/tasks`, `/exams`, `/analytics`, `/notifications`, `/settings`.
- **Design system:** CSS variables for tokens (lavender/purple primary, sky/mint/coral/yellow as semantic accents), light and dark themes, reduced-motion support, a small set of accessible primitives (Button, Input, Select, Dialog, Tabs, Card, Badge, EmptyState, Toast).
- **Future collaboration:** study groups would be new tables with their own membership-based policies. They never widen policies on the private tables.

## Database (done, tested)

`supabase/migrations/0001_schema.sql`, `0002_rls_and_functions.sql`, `0003_storage.sql`

- 19 tables. Every private table has `user_id -> profiles(id) ON DELETE CASCADE`.
- **Composite ownership foreign keys:** child rows reference `(parent_id, user_id)`, so a row cannot point at another student's course, topic, flashcard, etc., even with a forged id.
- **RLS** on every table. `anon` has no table privileges.
- **Column-level privileges:** the quiz answer key (`correct_answer`, `explanation`) is not selectable; `quiz_attempts` and `notifications` are not directly updatable except `read_at`; profile `id` is immutable.
- **SECURITY DEFINER functions** (pinned `search_path`, execute revoked from public): `submit_quiz_attempt` (server-side scoring), `get_quiz_answer_key` (locked during an in-progress exam-mode attempt), `delete_my_account`.
- Private `materials` bucket with a 10 MB limit, MIME allow-list and per-user folder policies; metadata table repeats type, size and path checks.

## Phase status

| Phase | Status |
|---|---|
| 1 Inspect environment | done |
| 2 Architecture | done (this document) |
| 3 Database and security policies | **done and tested** (102 checks) |
| 4-13 Design system, auth, dashboard, courses, timetable, planner, learning centre, exams, tasks, analytics, notifications, responsive/a11y, E2E, polish | **not started**, blocked on the stack decision below |

## What the database tests do and do not prove

Run with `scripts/run-rls-tests.sh` (starts a throwaway local PostgreSQL 16). Last result: **102 passed, 0 failed.** Output is in `tests/rls/last-run.txt`.

Proven: with two independent students, one cannot read, update, delete, insert-as, reassign, or re-parent the other's rows in any private table; guessed ids return nothing; anon is refused; the answer key and score cannot be read or forged directly; storage policies isolate per-user folders; account deletion removes every private row and leaves the other student intact. Mutation checks confirmed the tests fail when policies are weakened (permissive policy: 24 failures; plain FK: 1; open key column: 2).

Not proven:
- This ran on plain PostgreSQL with a **shim** for `auth.*` and `storage.*` (`tests/rls/00_supabase_shim.sql`). It must be re-run against a real Supabase project (branch or local `supabase start`).
- Supabase Storage's real HTTP layer, signed URLs, and the MIME/size limits actually enforced at upload time are untested.
- `delete_my_account()` deletes database rows only. The server route must remove the user's storage objects first.
- Overlap detection is an application-level warning by design (override allowed); it has no database test yet.
- No API-level (HTTP) tampering tests, rate limiting, security headers or XSS tests exist yet because no app exists yet.

## Needed from you for the full build

1. A Supabase project (URL, anon key; service-role key kept server-side only) or permission to use local `supabase start` (needs Docker).
2. An environment that can run `npm install` (see below).
3. Optional: transactional email settings for password recovery (Supabase's default sender is rate-limited).
