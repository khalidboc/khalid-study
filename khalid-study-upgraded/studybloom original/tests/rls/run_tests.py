#!/usr/bin/env python3
"""Cross-user isolation and access-control tests, executed against a real PostgreSQL.

Each case runs in its own transaction that is rolled back, impersonating a role and
user via SET LOCAL role / request.jwt.claim.sub (the shim's stand-in for Supabase JWT claims).
Cases are either "expect this exact output" or "expect an error containing this text".
Exit code is non-zero if any case fails.
"""
import os, shlex, subprocess, sys

PSQL = shlex.split(os.environ["PSQL_CMD"])  # e.g. runuser -u postgres -- psql -X -q -h SOCK -p PORT -d DB
ALICE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
BOB   = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
A_COURSE, A_NOTE, A_CARD = "a3000000-0000-4000-8000-000000000001", "a7000000-0000-4000-8000-000000000001", "a8000000-0000-4000-8000-000000000001"
A_SEM, A_QUIZ, A_EXAM_QUIZ = "a2000000-0000-4000-8000-000000000001", "a9000000-0000-4000-8000-000000000001", "a9000000-0000-4000-8000-000000000002"
A_ATTEMPT, A_NOTIF = "ac000000-0000-4000-8000-000000000001", "af000000-0000-4000-8000-000000000001"
A_OBJ = f"{ALICE}/11111111-1111-4111-8111-111111111111.pdf"

TABLES = ["academic_sessions", "semesters", "courses", "course_topics", "lecture_schedules",
          "study_sessions", "study_preferences", "tasks", "notes", "flashcards", "flashcard_reviews",
          "quizzes", "quiz_questions", "quiz_attempts", "examinations", "uploaded_materials", "notifications"]

results = []

def run(sql, user=None, role="authenticated"):
    pre = "begin;\n"
    if role:
        pre += f"set local role {role};\n"
    if user:
        pre += f"set local request.jwt.claim.sub = '{user}';\n"
    p = subprocess.run(PSQL + ["-t", "-A", "-v", "ON_ERROR_STOP=1"], input=pre + sql + "\nrollback;\n",
                       capture_output=True, text=True)
    return p.returncode, p.stdout.strip(), p.stderr.strip()

def record(name, ok, detail=""):
    results.append((name, ok, detail))
    print(("PASS  " if ok else "FAIL  ") + name + ("" if ok else f"\n        -> {detail}"))

def expect_out(name, sql, expected, user=None, role="authenticated"):
    rc, out, err = run(sql, user, role)
    record(name, rc == 0 and out == expected, f"rc={rc} out={out!r} err={err!r} expected={expected!r}")

def expect_err(name, sql, needle, user=None, role="authenticated"):
    rc, out, err = run(sql, user, role)
    record(name, rc != 0 and needle in err, f"rc={rc} out={out!r} err={err!r} wanted error containing {needle!r}")

def count(table, col, val):
    return f"select count(*) from {table} where {col} = '{val}';"

# ------------------------------------------------------------ positive controls
print("== Positive controls (legitimate access must work)")
expect_out("signup trigger created Alice's profile with her name",
           f"select full_name from profiles where id='{ALICE}';", "Alice Adeyemi", ALICE)
for t in TABLES:
    rc, out, err = run(f"select count(*) >= 1 from {t} where user_id = '{ALICE}';", ALICE)
    record(f"owner can read own rows: {t}", rc == 0 and out == "t", f"{out!r} {err!r}")
expect_out("any student can read the university reference list", "select count(*) from universities;", "1", BOB)

# --------------------------------------------------------- read isolation (Bob -> Alice)
print("== Read isolation: Bob cannot see any of Alice's rows")
for t in TABLES:
    expect_out(f"bob sees 0 of alice's rows: {t}", count(t, "user_id", ALICE), "0", BOB)
expect_out("bob cannot read alice's profile", count("profiles", "id", ALICE), "0", BOB)
expect_out("bob cannot fetch alice's note by guessed id", count("notes", "id", A_NOTE), "0", BOB)
expect_out("bob cannot fetch alice's course by guessed id", count("courses", "id", A_COURSE), "0", BOB)
expect_out("bob cannot read alice's note body", f"select count(*) from notes where body like '%secret%';", "0", BOB)
expect_out("bob's note list contains only his own", "select string_agg(title, ',') from notes;", "Bob note", BOB)

# ----------------------------------------------------------- write isolation
print("== Write isolation: Bob cannot modify or delete Alice's rows")
expect_out("bob UPDATE of alice's course affects 0 rows and changes nothing",
           f"with u as (update courses set title='hacked' where id='{A_COURSE}' returning 1) select count(*) from u;\n"
           f"reset role;\nselect title from courses where id='{A_COURSE}';", "0\nData Structures", BOB)
expect_out("bob DELETE of alice's note affects 0 rows and the note survives",
           f"with d as (delete from notes where id='{A_NOTE}' returning 1) select count(*) from d;\n"
           f"reset role;\nselect count(*) from notes where id='{A_NOTE}';", "0\n1", BOB)
expect_out("bob DELETE of alice's flashcard affects 0 rows",
           f"with d as (delete from flashcards where id='{A_CARD}' returning 1) select count(*) from d;", "0", BOB)
expect_err("bob cannot INSERT a note owned by alice", f"insert into notes (user_id, title) values ('{ALICE}', 'planted');",
           "row-level security", BOB)
expect_err("bob cannot reassign his own note to alice",
           f"update notes set user_id='{ALICE}' where id='b7000000-0000-4000-8000-000000000001';", "row-level security", BOB)
expect_err("bob cannot attach his note to alice's course (composite FK)",
           f"insert into notes (title, course_id) values ('x', '{A_COURSE}');", "violates foreign key", BOB)
expect_err("bob cannot move his course into alice's semester (composite FK)",
           f"update courses set semester_id='{A_SEM}' where id='b3000000-0000-4000-8000-000000000001';",
           "violates foreign key", BOB)
expect_err("bob cannot log a review against alice's flashcard",
           f"insert into flashcard_reviews (flashcard_id, rating) values ('{A_CARD}', 'easy');", "violates foreign key", BOB)
expect_err("bob cannot attach his study session to alice's course",
           f"insert into study_sessions (course_id, title, starts_at, ends_at) values ('{A_COURSE}', 'x', now(), now() + interval '1 hour');",
           "violates foreign key", BOB)

# ------------------------------------------------------------------ profiles
print("== Profile protection")
expect_out("bob UPDATE of alice's profile affects 0 rows",
           f"with u as (update profiles set full_name='pwned' where id='{ALICE}' returning 1) select count(*) from u;", "0", BOB)
expect_err("students cannot change a profile id", f"update profiles set id=gen_random_uuid() where id='{BOB}';", "permission denied", BOB)
expect_err("students cannot insert profiles directly", f"insert into profiles (id, full_name) values (gen_random_uuid(), 'ghost');",
           "permission denied", BOB)
expect_err("students cannot delete profiles directly", f"delete from profiles where id='{BOB}';", "permission denied", BOB)
expect_out("student can update own profile",
           f"with u as (update profiles set faculty='Arts' where id='{BOB}' returning 1) select count(*) from u;", "1", BOB)

# --------------------------------------------------------- anonymous / no identity
print("== Unauthenticated access")
for t in ["courses", "notes", "profiles", "quiz_questions"]:
    expect_err(f"anon role cannot read {t}", f"select count(*) from {t};", "permission denied", role="anon")
expect_out("authenticated role with NO user identity sees 0 notes", "select count(*) from notes;", "0")
expect_err("authenticated role with NO user identity cannot insert",
           "insert into notes (title) values ('x');", "violates", None)
expect_err("anon cannot call submit_quiz_attempt", f"select submit_quiz_attempt('{A_ATTEMPT}', '{{}}');", "permission denied", role="anon")
expect_err("anon cannot call delete_my_account", "select delete_my_account();", "permission denied", role="anon")

# ------------------------------------------------------------------- quizzes
print("== Quiz integrity and answer-key protection")
expect_err("answer key column is not selectable", "select correct_answer from quiz_questions;", "permission denied", ALICE)
expect_err("select * on quiz_questions is denied (it would include the key)", "select * from quiz_questions;", "permission denied", ALICE)
expect_out("question text/options remain readable without the key",
           f"select count(*) from (select id, prompt, options, kind from quiz_questions where quiz_id='{A_QUIZ}') s;", "2", ALICE)
expect_err("students cannot forge a score by updating an attempt",
           f"update quiz_attempts set score=99, total=99 where id='{A_ATTEMPT}';", "permission denied", ALICE)
expect_out("server-side scoring: 1 of 2 correct",
           f"select (submit_quiz_attempt('{A_ATTEMPT}', '{{\"ab000000-0000-4000-8000-000000000001\":\" 0 \","
           f"\"ab000000-0000-4000-8000-000000000002\":\"True\"}}'::jsonb)) ->> 'score';", "1", ALICE)
expect_out("score, total and submission time are persisted on the attempt row",
           f"select submit_quiz_attempt('{A_ATTEMPT}', '{{\"ab000000-0000-4000-8000-000000000001\":\"0\","
           f"\"ab000000-0000-4000-8000-000000000002\":\"True\"}}'::jsonb) is not null;\n"
           f"select score, total, submitted_at is not null from quiz_attempts where id='{A_ATTEMPT}';", "t\n1|2|t", ALICE)
expect_out("wrong answers are not revealed in the stored score; both-correct scores 2/2",
           f"select (submit_quiz_attempt('{A_ATTEMPT}', '{{\"ab000000-0000-4000-8000-000000000001\":\"0\","
           f"\"ab000000-0000-4000-8000-000000000002\":\"false\"}}'::jsonb)) ->> 'score';", "2", ALICE)
expect_err("an attempt cannot be submitted twice",
           f"select submit_quiz_attempt('{A_ATTEMPT}', '{{}}');\nselect submit_quiz_attempt('{A_ATTEMPT}', '{{}}');",
           "already submitted", ALICE)
expect_err("bob cannot submit alice's attempt (indistinguishable from nonexistent)",
           f"select submit_quiz_attempt('{A_ATTEMPT}', '{{}}');", "attempt not found", BOB)
expect_err("bob cannot fetch alice's answer key", f"select * from get_quiz_answer_key('{A_QUIZ}');", "quiz not found", BOB)
expect_out("owner can fetch her own answer key (practice quiz)",
           f"select count(*) from get_quiz_answer_key('{A_QUIZ}');", "2", ALICE)
expect_err("answer key is LOCKED during an in-progress exam-mode attempt",
           f"insert into quiz_attempts (quiz_id) values ('{A_EXAM_QUIZ}');\nselect * from get_quiz_answer_key('{A_EXAM_QUIZ}');",
           "locked", ALICE)
expect_out("answer key unlocks after the exam-mode attempt is submitted",
           f"insert into quiz_attempts (id, quiz_id) values ('ac000000-0000-4000-8000-0000000000ff', '{A_EXAM_QUIZ}');\n"
           f"select submit_quiz_attempt('ac000000-0000-4000-8000-0000000000ff', '{{}}') is not null;\n"
           f"select count(*) from get_quiz_answer_key('{A_EXAM_QUIZ}');", "t\n1", ALICE)
expect_err("bob cannot start an attempt on alice's quiz (composite FK)",
           f"insert into quiz_attempts (quiz_id) values ('{A_QUIZ}');", "violates foreign key", BOB)

# ------------------------------------------------------------- notifications
print("== Notifications")
expect_err("students cannot create notifications directly", "insert into notifications (kind, title) values ('upcoming_exam', 'x');",
           "permission denied", ALICE)
expect_out("owner can mark her notification read",
           f"with u as (update notifications set read_at=now() where id='{A_NOTIF}' returning 1) select count(*) from u;", "1", ALICE)
expect_out("bob cannot mark alice's notification read (0 rows)",
           f"with u as (update notifications set read_at=now() where id='{A_NOTIF}' returning 1) select count(*) from u;", "0", BOB)
expect_err("students cannot rewrite notification text",
           f"update notifications set title='x' where id='{A_NOTIF}';", "permission denied", ALICE)

# ------------------------------------------------------------ private storage
print("== Private storage bucket policies (shimmed storage.objects)")
expect_out("owner can see her own object", count("storage.objects", "name", A_OBJ), "1", ALICE)
expect_out("bob cannot see alice's object", count("storage.objects", "name", A_OBJ), "0", BOB)
expect_out("bob cannot delete alice's object",
           f"with d as (delete from storage.objects where name='{A_OBJ}' returning 1) select count(*) from d;", "0", BOB)
expect_out("bob cannot overwrite alice's object",
           f"with u as (update storage.objects set name=name where name='{A_OBJ}' returning 1) select count(*) from u;", "0", BOB)
expect_err("bob cannot upload into alice's folder",
           f"insert into storage.objects (bucket_id, name) values ('materials', '{ALICE}/22222222-2222-4222-8222-222222222222.pdf');",
           "row-level security", BOB)
expect_err("bob cannot upload into the root or a foreign folder",
           "insert into storage.objects (bucket_id, name) values ('materials', 'loose.pdf');", "row-level security", BOB)
expect_out("bob can upload into his own folder",
           f"with i as (insert into storage.objects (bucket_id, name) values ('materials', '{BOB}/33333333-3333-4333-8333-333333333333.pdf') returning 1) select count(*) from i;", "1", BOB)
expect_out("bucket is private with a 10 MB limit and a MIME allow-list",
           "select (not public)::text || ',' || file_size_limit || ',' || cardinality(allowed_mime_types) from storage.buckets where id='materials';",
           "true,10485760,5", None, role=None)
expect_err("metadata row cannot point into another student's folder",
           f"insert into uploaded_materials (title, storage_path, mime_type, size_bytes) values ('x', '{ALICE}/44444444-4444-4444-8444-444444444444.pdf', 'application/pdf', 10);",
           "violates check constraint", BOB)
expect_err("metadata rejects disallowed MIME type",
           f"insert into uploaded_materials (title, storage_path, mime_type, size_bytes) values ('x', '{ALICE}/44444444-4444-4444-8444-444444444444.pdf', 'application/x-msdownload', 10);",
           "violates check constraint", ALICE)
expect_err("metadata rejects files over 10 MB",
           f"insert into uploaded_materials (title, storage_path, mime_type, size_bytes) values ('x', '{ALICE}/44444444-4444-4444-8444-444444444444.pdf', 'application/pdf', 10485761);",
           "violates check constraint", ALICE)
expect_err("metadata rejects executable extensions",
           f"insert into uploaded_materials (title, storage_path, mime_type, size_bytes) values ('x', '{ALICE}/44444444-4444-4444-8444-444444444444.exe', 'application/pdf', 10);",
           "violates check constraint", ALICE)

# ------------------------------------------------------- data integrity rules
print("== Data integrity constraints")
expect_err("lecture must end after it starts",
           f"insert into lecture_schedules (course_id, day_of_week, start_time, end_time) values ('{A_COURSE}', 1, '10:00', '09:00');",
           "violates check constraint", ALICE)
expect_err("study session must end after it starts",
           f"insert into study_sessions (title, starts_at, ends_at) values ('x', now(), now() - interval '1 hour');",
           "violates check constraint", ALICE)
expect_err("study session capped at 16 hours",
           f"insert into study_sessions (title, starts_at, ends_at) values ('x', now(), now() + interval '17 hours');",
           "violates check constraint", ALICE)
expect_err("course colour must be a hex value", f"update courses set color='red; drop table x' where id='{A_COURSE}';",
           "violates check constraint", ALICE)
expect_err("course code format enforced", f"update courses set code='bad code' where id='{A_COURSE}';",
           "violates check constraint", ALICE)
expect_err("recurrence rule restricted to a safe grammar",
           f"insert into study_sessions (title, starts_at, ends_at, recurrence_rule) values ('x', now(), now() + interval '1 hour', 'FREQ=EVIL');",
           "violates check constraint", ALICE)
expect_err("only one current academic session per student",
           "insert into academic_sessions (label, is_current) values ('2027/2028', true);", "duplicate key", ALICE)
expect_err("duplicate course code in the same semester is rejected",
           f"insert into courses (semester_id, code, title) values ('{A_SEM}', 'CSC 301', 'dup');", "duplicate key", ALICE)

# --------------------------------------------------------- account deletion
print("== Account deletion")
union = " union all ".join(f"select count(*) as n from {t} where user_id = '{ALICE}'" for t in TABLES)
expect_out("deleting alice removes her user, profile and every private row; bob is untouched",
           f"select delete_my_account();\nreset role;\n"
           f"select (select count(*) from auth.users where id='{ALICE}') + (select count(*) from profiles where id='{ALICE}') "
           f"+ (select sum(n) from ({union}) s);\n"
           f"select count(*) from notes where user_id='{BOB}';", "0\n1", ALICE)  # delete_my_account() returns void: blank line is stripped

# ---------------------------------------------------------------------- summary
failed = [r for r in results if not r[1]]
print(f"\n{len(results) - len(failed)} passed, {len(failed)} failed, {len(results)} total")
sys.exit(1 if failed else 0)
