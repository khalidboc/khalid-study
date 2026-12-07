-- Seed: two independent students. Alice's and Bob's rows are written THROUGH the
-- authenticated role with their own identity, which also proves legitimate writes
-- are allowed by the policies (not just that attacks are blocked).

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'alice@example.test', '{"full_name":"Alice Adeyemi"}'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bob@example.test',   '{"full_name":"Bob Bello"}');

insert into universities (id, name) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'Test University');

-- ---- Alice ----------------------------------------------------------------
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

update profiles set faculty = 'Science', department = 'Computer Science', level = 400,
       current_session = '2026/2027', current_semester = 1 where id = auth.uid();

insert into academic_sessions (id, label, is_current) values ('a1000000-0000-4000-8000-000000000001', '2026/2027', true);
insert into semesters (id, session_id, number)        values ('a2000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 1);
insert into courses (id, semester_id, code, title, difficulty, exam_at)
  values ('a3000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001',
          'CSC 301', 'Data Structures', 4, now() + interval '20 days');
insert into course_topics (id, course_id, title) values ('a4000000-0000-4000-8000-000000000001', 'a3000000-0000-4000-8000-000000000001', 'Binary trees');
insert into lecture_schedules (course_id, day_of_week, start_time, end_time, venue)
  values ('a3000000-0000-4000-8000-000000000001', 1, '08:00', '10:00', 'LT1');
insert into study_sessions (id, course_id, topic_id, title, starts_at, ends_at)
  values ('a5000000-0000-4000-8000-000000000001', 'a3000000-0000-4000-8000-000000000001',
          'a4000000-0000-4000-8000-000000000001', 'Revise trees', now() + interval '1 day', now() + interval '1 day 1 hour');
insert into study_preferences (weekday_hours) values (3);
insert into tasks (id, course_id, title, due_at) values ('a6000000-0000-4000-8000-000000000001', 'a3000000-0000-4000-8000-000000000001', 'Lab report', now() + interval '3 days');
insert into notes (id, course_id, title, body) values ('a7000000-0000-4000-8000-000000000001', 'a3000000-0000-4000-8000-000000000001', 'Alice private note', 'secret revision plan');
insert into flashcards (id, course_id, front, back) values ('a8000000-0000-4000-8000-000000000001', 'a3000000-0000-4000-8000-000000000001', 'What is a BST?', 'A binary search tree');
insert into flashcard_reviews (flashcard_id, rating) values ('a8000000-0000-4000-8000-000000000001', 'easy');
insert into quizzes (id, course_id, title) values ('a9000000-0000-4000-8000-000000000001', 'a3000000-0000-4000-8000-000000000001', 'Trees quiz');
insert into quizzes (id, course_id, title, exam_mode) values ('a9000000-0000-4000-8000-000000000002', 'a3000000-0000-4000-8000-000000000001', 'Mock exam', true);
insert into quiz_questions (id, quiz_id, kind, prompt, options, correct_answer, explanation, position) values
  ('ab000000-0000-4000-8000-000000000001', 'a9000000-0000-4000-8000-000000000001', 'multiple_choice', 'Root of a tree has how many parents?', '["0","1","2"]', '0', 'The root has none.', 1),
  ('ab000000-0000-4000-8000-000000000002', 'a9000000-0000-4000-8000-000000000001', 'true_false', 'A BST allows duplicate keys by definition.', null, 'False', 'Depends on convention, standard BST: no.', 2),
  ('ab000000-0000-4000-8000-000000000003', 'a9000000-0000-4000-8000-000000000002', 'short_answer', 'Name a traversal order.', null, 'inorder', null, 1);
insert into quiz_attempts (id, quiz_id) values ('ac000000-0000-4000-8000-000000000001', 'a9000000-0000-4000-8000-000000000001');
insert into examinations (id, course_id, starts_at, venue) values ('ad000000-0000-4000-8000-000000000001', 'a3000000-0000-4000-8000-000000000001', now() + interval '20 days', 'Hall A');
insert into uploaded_materials (id, course_id, title, storage_path, mime_type, size_bytes) values
  ('ae000000-0000-4000-8000-000000000001', 'a3000000-0000-4000-8000-000000000001', 'Past questions 2025',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/11111111-1111-4111-8111-111111111111.pdf', 'application/pdf', 123456);
insert into storage.objects (bucket_id, name) values ('materials', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/11111111-1111-4111-8111-111111111111.pdf');
commit;

-- Notifications are server-generated: seed as superuser.
insert into notifications (id, user_id, kind, title)
  values ('af000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'upcoming_exam', 'CSC 301 exam in 20 days');

-- ---- Bob ------------------------------------------------------------------
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
update profiles set department = 'Physics', level = 200 where id = auth.uid();
insert into courses (id, code, title) values ('b3000000-0000-4000-8000-000000000001', 'PHY 201', 'Mechanics');
insert into notes (id, course_id, title, body) values ('b7000000-0000-4000-8000-000000000001', 'b3000000-0000-4000-8000-000000000001', 'Bob note', 'bob stuff');
commit;
