-- StudyBloom: access control
-- Layers, from the outside in:
--   1. Table/column GRANTs: anon gets nothing; authenticated gets only what the app needs.
--   2. Row Level Security: every private row is visible/changeable only when user_id = auth.uid().
--   3. Composite FKs (0001): a row cannot reference another student's parent row.
--   4. SECURITY DEFINER functions for the few operations that must not be plain table writes
--      (quiz scoring, answer-key access, account deletion). Each re-checks auth.uid() itself.

-- ------------------------------------------------ 1. start from zero access
revoke all on all tables    in schema public from public, anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;

-- user_id defaults to the caller, so clients never have to send it
do $$
declare t text;
begin
  foreach t in array array[
    'academic_sessions','semesters','courses','course_topics','lecture_schedules',
    'study_sessions','study_preferences','tasks','notes','flashcards','flashcard_reviews',
    'quizzes','quiz_questions','quiz_attempts','examinations','uploaded_materials','notifications']
  loop
    execute format('alter table %I alter column user_id set default auth.uid()', t);
  end loop;
end $$;

-- --------------------------------------------- 2. RLS on every private table
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','universities','academic_sessions','semesters','courses','course_topics',
    'lecture_schedules','study_sessions','study_preferences','tasks','notes','flashcards',
    'flashcard_reviews','quizzes','quiz_questions','quiz_attempts','examinations',
    'uploaded_materials','notifications']
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- Standard owner-only tables: full CRUD, restricted to the owner's rows.
do $$
declare t text;
begin
  foreach t in array array[
    'academic_sessions','semesters','courses','course_topics','lecture_schedules',
    'study_sessions','study_preferences','tasks','notes','flashcards','flashcard_reviews',
    'quizzes','examinations','uploaded_materials']
  loop
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format(
      'create policy %I on %I for all to authenticated
         using (user_id = auth.uid()) with check (user_id = auth.uid())',
      t || '_owner_all', t);
  end loop;
end $$;

-- profiles: read/update own row only. Rows are created by the signup trigger and
-- removed via account deletion (cascade from auth.users), never by direct client writes.
grant select on profiles to authenticated;
grant update (full_name, university_id, university_name, faculty, department,
              level, current_session, current_semester, timezone) on profiles to authenticated;
create policy profiles_select_own on profiles for select to authenticated using (id = auth.uid());
create policy profiles_update_own on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- universities: shared reference data, read-only for students.
grant select on universities to authenticated;
create policy universities_read on universities for select to authenticated using (true);

-- quiz_questions: students may read everything EXCEPT the answer key columns.
-- (Column-level privilege: a plain select of correct_answer/explanation is denied.)
grant select (id, user_id, quiz_id, topic_id, kind, prompt, options, position, created_at)
  on quiz_questions to authenticated;
grant insert, update, delete on quiz_questions to authenticated;
create policy quiz_questions_owner_all on quiz_questions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- quiz_attempts: students can start (insert), view and delete attempts, but NOT update them.
-- Scores are written only by submit_quiz_attempt(), so results cannot be forged.
grant select, delete on quiz_attempts to authenticated;
grant insert (id, user_id, quiz_id, started_at) on quiz_attempts to authenticated;
create policy quiz_attempts_select on quiz_attempts for select to authenticated using (user_id = auth.uid());
create policy quiz_attempts_insert on quiz_attempts for insert to authenticated with check (user_id = auth.uid());
create policy quiz_attempts_delete on quiz_attempts for delete to authenticated using (user_id = auth.uid());

-- notifications: created by the server / definer functions; students read, mark read, delete.
grant select, delete on notifications to authenticated;
grant update (read_at) on notifications to authenticated;
create policy notifications_select on notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_update on notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete on notifications for delete to authenticated using (user_id = auth.uid());

-- ----------------------------------------------- 4. SECURITY DEFINER functions

-- Score an attempt on the server and reveal answers only after submission.
create or replace function submit_quiz_attempt(p_attempt_id uuid, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid     uuid := auth.uid();
  v_attempt quiz_attempts%rowtype;
  v_score   int := 0;
  v_total   int := 0;
  v_results jsonb := '[]'::jsonb;
  q         record;
  v_given   text;
  v_ok      boolean;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if jsonb_typeof(p_answers) is distinct from 'object' or length(p_answers::text) > 200000 then
    raise exception 'answers must be a JSON object under 200 KB' using errcode = '22023';
  end if;

  select * into v_attempt from quiz_attempts
   where id = p_attempt_id and user_id = v_uid for update;
  if not found then
    raise exception 'attempt not found' using errcode = 'P0002';      -- same error for "not yours"
  end if;
  if v_attempt.submitted_at is not null then
    raise exception 'attempt already submitted' using errcode = '55000';
  end if;

  for q in
    select qq.id, qq.correct_answer, qq.explanation
      from quiz_questions qq
     where qq.quiz_id = v_attempt.quiz_id and qq.user_id = v_uid
     order by qq.position, qq.created_at
  loop
    v_total := v_total + 1;
    v_given := p_answers ->> q.id::text;
    v_ok    := v_given is not null and lower(btrim(v_given)) = lower(btrim(q.correct_answer));
    if v_ok then v_score := v_score + 1; end if;
    v_results := v_results || jsonb_build_object(
      'question_id', q.id, 'given', v_given, 'correct', v_ok,
      'correct_answer', q.correct_answer, 'explanation', q.explanation);
  end loop;

  update quiz_attempts
     set submitted_at = now(), answers = p_answers, score = v_score, total = v_total
   where id = p_attempt_id;

  return jsonb_build_object('score', v_score, 'total', v_total, 'results', v_results);
end $$;

-- Answer key for editing/reviewing. Locked while an exam-mode attempt is in progress.
create or replace function get_quiz_answer_key(p_quiz_id uuid)
returns table (question_id uuid, correct_answer text, explanation text)
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not exists (select 1 from quizzes z where z.id = p_quiz_id and z.user_id = auth.uid()) then
    raise exception 'quiz not found' using errcode = 'P0002';
  end if;
  if exists (select 1 from quizzes z where z.id = p_quiz_id and z.exam_mode)
     and exists (select 1 from quiz_attempts a
                  where a.quiz_id = p_quiz_id and a.user_id = auth.uid() and a.submitted_at is null) then
    raise exception 'answer key is locked while an exam-mode attempt is in progress' using errcode = '55000';
  end if;
  return query
    select qq.id, qq.correct_answer, qq.explanation
      from quiz_questions qq
     where qq.quiz_id = p_quiz_id and qq.user_id = auth.uid()
     order by qq.position, qq.created_at;
end $$;

-- Deletes the caller's auth user; every private table cascades from profiles.
-- NOTE: files in the 'materials' bucket are NOT removed by SQL. The server route that
-- calls this must first delete the user's storage objects through the Storage API.
create or replace function delete_my_account()
returns void language plpgsql security definer set search_path = public, auth, pg_temp as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function submit_quiz_attempt(uuid, jsonb), get_quiz_answer_key(uuid), delete_my_account() from public;
grant execute on function submit_quiz_attempt(uuid, jsonb), get_quiz_answer_key(uuid), delete_my_account() to authenticated;
