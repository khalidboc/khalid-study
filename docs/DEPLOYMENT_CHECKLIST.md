# Khalid Study deployment checklist

## Before deploying

1. Keep your local `.env.local` file private. Never commit it or paste its values into chat.
2. In the Supabase SQL Editor, apply `supabase/migrations/0004_khalid_study_compatibility.sql` to the same Supabase project used by Khalid Study.
3. Confirm the `courses.code` column is nullable and no longer restricted to a `CSC 301`-style format.
4. Confirm `flashcards` contains `options`, `correct_answer`, and `explanation`.
5. Confirm the private `study-materials` storage bucket exists with a 20 MB PDF limit.
6. Confirm the `materials` bucket from migration `0003_storage.sql` exists for course/task/exam attachments.
7. Confirm the server environment has `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `GEMINI_API_KEY`.

## Local verification

Run these from the project folder:

```powershell
npm ci
npm run typecheck
npm run build
npm run dev
```

Then manually verify:

- Create a course using a normal subject name and leave the course code blank.
- Create another course using a non-standard code/name.
- Add an optional PDF/image/DOCX/TXT attachment to a course, task, or examination; open it again from the record.
- Upload a PDF to the AI Study Library.
- Generate a summary and save it as PDF.
- Generate a fresh MCQ set and answer every question.
- Confirm correct/incorrect feedback, explanations, score, percentage, and grade.
- Start the revision round and answer missed questions again.
- Confirm old flashcards without MCQ options still work as reveal-answer cards and are not counted as scored MCQs.
- Check the mobile layout and bottom navigation.

## Important

Do not push until the migration has been applied and the local typecheck/build pass. The grade bands shown in practice assessments are learning feedback, not an official university GPA or institutional grading record.

## Authentication redirect URLs

For password recovery, add the deployed URL `https://YOUR-DOMAIN/reset-password` to Supabase Authentication URL Configuration > Redirect URLs. Also set the production site URL to the deployed application origin. For local testing, allow `http://localhost:3000/reset-password`.

## Final release gate

- Run `npm ci` and `npm run typecheck` locally.
- Run `npm run build` and resolve every error before pushing.
- Test a new account, email confirmation, sign-in, sign-out, forgot-password email, and password update.
- Apply each pending SQL migration in order to the intended Supabase project.
- Verify the study library, attachments, flashcards and course registration using a normal student account.
