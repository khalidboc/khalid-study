-- StudyBloom: core schema
-- Ownership model: every private table carries user_id -> profiles(id).
-- Child tables reference their parent with a COMPOSITE foreign key
-- (parent_id, user_id) so a row can never point at another student's parent,
-- even if an API caller tampers with ids. RLS (0002) then restricts access.

-- gen_random_uuid() is built into PostgreSQL 13+, so no extension is required.

-- ---------------------------------------------------------------- enums
create type topic_status     as enum ('not_started', 'in_progress', 'completed', 'needs_revision');
create type session_kind     as enum ('personal_study', 'assignment', 'group_study', 'examination');
create type priority_level   as enum ('low', 'medium', 'high');
create type task_kind        as enum ('assignment', 'project', 'reading', 'practical', 'revision', 'goal');
create type task_status      as enum ('todo', 'in_progress', 'done');
create type question_kind    as enum ('multiple_choice', 'true_false', 'short_answer');
create type flashcard_rating as enum ('easy', 'difficult', 'revise');
create type notification_kind as enum (
  'upcoming_session', 'upcoming_exam', 'assignment_deadline', 'revision_reminder', 'missed_session');

-- ---------------------------------------------------------- shared helper
create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ------------------------------------------------- reference data (public)
create table universities (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique check (char_length(name) between 2 and 200),
  country    text not null default 'Nigeria',
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------- profiles
-- id mirrors auth.users.id (Supabase Auth). Deleting the auth user cascades
-- through profiles to every private record: this is the account-deletion path.
create table profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  full_name        text not null check (char_length(full_name) between 2 and 120),
  university_id    uuid references universities (id) on delete set null,
  university_name  text check (char_length(university_name) <= 200),
  faculty          text check (char_length(faculty) <= 200),
  department       text check (char_length(department) <= 200),
  level            smallint check (level in (100, 200, 300, 400, 500, 600, 700)),
  current_session  text check (current_session ~ '^\d{4}/\d{4}$'),
  current_semester smallint check (current_semester in (1, 2)),
  timezone         text not null default 'Africa/Lagos',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create trigger profiles_updated before update on profiles
  for each row execute function set_updated_at();

-- Auto-create an (almost empty) profile on signup. SECURITY DEFINER because the
-- trigger fires in the auth schema; search_path pinned to avoid hijacking.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'New Student'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- --------------------------------------------------- sessions & semesters
create table academic_sessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles (id) on delete cascade,
  label      text not null check (label ~ '^\d{4}/\d{4}$'),
  starts_on  date,
  ends_on    date,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, label),
  unique (id, user_id),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
create unique index academic_sessions_one_current on academic_sessions (user_id) where is_current;

create table semesters (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles (id) on delete cascade,
  session_id uuid not null,
  number     smallint not null check (number in (1, 2)),
  starts_on  date,
  ends_on    date,
  created_at timestamptz not null default now(),
  unique (session_id, number),
  unique (id, user_id),
  foreign key (session_id, user_id) references academic_sessions (id, user_id) on delete cascade,
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

-- ------------------------------------------------------------------ courses
create table courses (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references profiles (id) on delete cascade,
  semester_id   uuid,
  code          text not null check (code ~ '^[A-Z]{2,5} ?\d{3}$'),
  title         text not null check (char_length(title) between 2 and 200),
  credit_units  smallint not null default 2 check (credit_units between 0 and 12),
  department    text check (char_length(department) <= 200),
  lecturer      text check (char_length(lecturer) <= 120),
  description   text check (char_length(description) <= 4000),
  difficulty    smallint not null default 3 check (difficulty between 1 and 5),
  exam_at       timestamptz,
  color         text not null default '#7C5CFC' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, semester_id, code),
  foreign key (semester_id, user_id) references semesters (id, user_id) on delete set null (semester_id)
);
create index courses_user_idx on courses (user_id, semester_id);
create trigger courses_updated before update on courses
  for each row execute function set_updated_at();

create table course_topics (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references profiles (id) on delete cascade,
  course_id        uuid not null,
  title            text not null check (char_length(title) between 1 and 200),
  status           topic_status not null default 'not_started',
  position         integer not null default 0,
  last_reviewed_at timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (id, user_id),
  foreign key (course_id, user_id) references courses (id, user_id) on delete cascade
);
create index course_topics_course_idx on course_topics (course_id, status);
create trigger course_topics_updated before update on course_topics
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------- timetable
create table lecture_schedules (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles (id) on delete cascade,
  course_id   uuid,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  start_time  time not null,
  end_time    time not null,
  venue       text check (char_length(venue) <= 200),
  created_at  timestamptz not null default now(),
  check (end_time > start_time),
  foreign key (course_id, user_id) references courses (id, user_id) on delete cascade
);
create index lecture_schedules_user_idx on lecture_schedules (user_id, day_of_week);

create table study_sessions (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references profiles (id) on delete cascade,
  course_id            uuid,
  topic_id             uuid,
  kind                 session_kind not null default 'personal_study',
  title                text not null check (char_length(title) between 1 and 200),
  starts_at            timestamptz not null,
  ends_at              timestamptz not null,
  location             text check (char_length(location) <= 200),
  notes                text check (char_length(notes) <= 4000),
  priority             priority_level not null default 'medium',
  completed_at         timestamptz,
  generated_by_planner boolean not null default false,   -- algorithmic plan, not AI
  recurrence_rule      text check (recurrence_rule ~ '^(DAILY|WEEKLY|MONTHLY)(;COUNT=\d{1,3}|;UNTIL=\d{8})?$'),
  recurrence_parent_id uuid,
  overlap_overridden   boolean not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (id, user_id),
  check (ends_at > starts_at),
  check (ends_at - starts_at <= interval '16 hours'),
  foreign key (course_id, user_id)            references courses (id, user_id)         on delete cascade,
  foreign key (topic_id, user_id)             references course_topics (id, user_id)   on delete set null (topic_id),
  foreign key (recurrence_parent_id, user_id) references study_sessions (id, user_id)  on delete cascade
);
create index study_sessions_user_time_idx on study_sessions (user_id, starts_at);
create trigger study_sessions_updated before update on study_sessions
  for each row execute function set_updated_at();

create table study_preferences (
  user_id            uuid primary key references profiles (id) on delete cascade,
  weekday_hours      numeric(3,1) not null default 2 check (weekday_hours between 0 and 12),
  weekend_hours      numeric(3,1) not null default 4 check (weekend_hours between 0 and 16),
  preferred_start    time not null default '16:00',
  preferred_end      time not null default '21:00',
  session_minutes    smallint not null default 50 check (session_minutes between 15 and 240),
  break_minutes      smallint not null default 10 check (break_minutes between 0 and 60),
  notify_browser     boolean not null default false,   -- opt-in, permission based
  notify_in_app      boolean not null default true,
  notify_lead_minutes smallint not null default 30 check (notify_lead_minutes between 0 and 1440),
  updated_at         timestamptz not null default now(),
  check (preferred_end > preferred_start)
);

-- -------------------------------------------------------------------- tasks
create table tasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles (id) on delete cascade,
  course_id   uuid,
  kind        task_kind not null default 'assignment',
  title       text not null check (char_length(title) between 1 and 200),
  description text check (char_length(description) <= 4000),
  due_at      timestamptz,
  priority    priority_level not null default 'medium',
  status      task_status not null default 'todo',
  completed_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, user_id),
  foreign key (course_id, user_id) references courses (id, user_id) on delete cascade
);
create index tasks_user_due_idx on tasks (user_id, status, due_at);
create trigger tasks_updated before update on tasks
  for each row execute function set_updated_at();

-- -------------------------------------------------------------------- notes
create table notes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles (id) on delete cascade,
  course_id  uuid,
  title      text not null check (char_length(title) between 1 and 200),
  body       text not null default '' check (char_length(body) <= 200000),
  tags       text[] not null default '{}' check (cardinality(tags) <= 20),
  pinned     boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (course_id, user_id) references courses (id, user_id) on delete cascade
);
create index notes_user_idx on notes (user_id, pinned desc, updated_at desc);
create trigger notes_updated before update on notes
  for each row execute function set_updated_at();

-- --------------------------------------------------------------- flashcards
-- Simple SM-2-style scheduling fields live on the card; every review is logged.
create table flashcards (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references profiles (id) on delete cascade,
  course_id    uuid not null,
  topic_id     uuid,
  front        text not null check (char_length(front) between 1 and 2000),
  back         text not null check (char_length(back) between 1 and 4000),
  ease_factor  numeric(3,2) not null default 2.50 check (ease_factor between 1.30 and 3.00),
  interval_days integer not null default 0 check (interval_days >= 0),
  repetitions  integer not null default 0 check (repetitions >= 0),
  due_at       timestamptz not null default now(),
  flagged_revision boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (id, user_id),
  foreign key (course_id, user_id) references courses (id, user_id) on delete cascade,
  foreign key (topic_id, user_id)  references course_topics (id, user_id) on delete set null (topic_id)
);
create index flashcards_due_idx on flashcards (user_id, due_at);
create trigger flashcards_updated before update on flashcards
  for each row execute function set_updated_at();

create table flashcard_reviews (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles (id) on delete cascade,
  flashcard_id uuid not null,
  rating      flashcard_rating not null,
  reviewed_at timestamptz not null default now(),
  foreign key (flashcard_id, user_id) references flashcards (id, user_id) on delete cascade
);
create index flashcard_reviews_idx on flashcard_reviews (user_id, reviewed_at desc);

-- ------------------------------------------------------------------- quizzes
create table quizzes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references profiles (id) on delete cascade,
  course_id     uuid not null,
  title         text not null check (char_length(title) between 1 and 200),
  time_limit_seconds integer check (time_limit_seconds is null or time_limit_seconds between 30 and 14400),
  exam_mode     boolean not null default false,
  created_at    timestamptz not null default now(),
  unique (id, user_id),
  foreign key (course_id, user_id) references courses (id, user_id) on delete cascade
);

create table quiz_questions (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references profiles (id) on delete cascade,
  quiz_id        uuid not null,
  topic_id       uuid,
  kind           question_kind not null,
  prompt         text not null check (char_length(prompt) between 1 and 4000),
  options        jsonb,                       -- multiple_choice: ["A","B","C","D"]
  correct_answer text not null check (char_length(correct_answer) between 1 and 1000),
  explanation    text check (char_length(explanation) <= 4000),
  position       integer not null default 0,
  created_at     timestamptz not null default now(),
  unique (id, user_id),
  foreign key (quiz_id, user_id)  references quizzes (id, user_id) on delete cascade,
  foreign key (topic_id, user_id) references course_topics (id, user_id) on delete set null (topic_id),
  check (kind <> 'multiple_choice' or (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 8))
);
create index quiz_questions_quiz_idx on quiz_questions (quiz_id, position);

create table quiz_attempts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles (id) on delete cascade,
  quiz_id     uuid not null,
  started_at  timestamptz not null default now(),
  submitted_at timestamptz,
  answers     jsonb not null default '{}'::jsonb,
  score       integer check (score >= 0),
  total       integer check (total >= 0),
  unique (id, user_id),
  foreign key (quiz_id, user_id) references quizzes (id, user_id) on delete cascade,
  check (score is null or total is null or score <= total)
);
create index quiz_attempts_idx on quiz_attempts (user_id, started_at desc);

-- ------------------------------------------------------------- examinations
create table examinations (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles (id) on delete cascade,
  course_id  uuid not null,
  starts_at  timestamptz not null,
  ends_at    timestamptz,
  venue      text check (char_length(venue) <= 200),
  checklist  jsonb not null default '[]'::jsonb,
  notes      text check (char_length(notes) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (course_id, user_id) references courses (id, user_id) on delete cascade,
  check (ends_at is null or ends_at > starts_at)
);
create index examinations_user_idx on examinations (user_id, starts_at);
create trigger examinations_updated before update on examinations
  for each row execute function set_updated_at();

-- ------------------------------------------------------ uploaded materials
-- Metadata only; the bytes live in the private 'materials' storage bucket under
-- "<user_id>/<uuid>.<ext>". Type and size limits are enforced here AND by the
-- bucket configuration AND by the server route that issues the upload.
create table uploaded_materials (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references profiles (id) on delete cascade,
  course_id    uuid,
  examination_id uuid,
  task_id      uuid,
  title        text not null check (char_length(title) between 1 and 200),
  storage_path text not null unique check (storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|png|jpg|jpeg|docx|txt)$'),
  mime_type    text not null check (mime_type in (
                 'application/pdf', 'image/png', 'image/jpeg',
                 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain')),
  size_bytes   integer not null check (size_bytes > 0 and size_bytes <= 10485760),
  created_at   timestamptz not null default now(),
  unique (id, user_id),
  foreign key (course_id, user_id)      references courses (id, user_id)      on delete cascade,
  foreign key (examination_id, user_id) references examinations (id, user_id) on delete cascade,
  foreign key (task_id, user_id)        references tasks (id, user_id)        on delete cascade,
  -- the object path must begin with the owner's id
  check (split_part(storage_path, '/', 1) = user_id::text)
);

-- ------------------------------------------------------------ notifications
create table notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles (id) on delete cascade,
  kind       notification_kind not null,
  title      text not null check (char_length(title) between 1 and 200),
  body       text check (char_length(body) <= 1000),
  due_at     timestamptz,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on notifications (user_id, read_at, created_at desc);
