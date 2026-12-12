# StudyBloom / Khalid Study — improvements (Dec 2026)

## Added

### Spaced repetition
- `lib/srs.ts` — SM-2 style scheduler (`easy` / `difficult` / `revise`)
- `components/flashcards/flashcard-review.tsx` — review-due UI
- `app/learn/flashcards/page.tsx` — tabs: Review due | Manage cards
- `tests/unit/srs.test.ts`

### Dashboard & analytics
- Real **study streak** (timezone-aware, completed sessions only)
- **Flashcards due** count + CTA to review
- **Study time logged** from completed sessions
- `app/analytics/page.tsx` expanded with the same live metrics

### Sidebar
- Badge on **Flashcards** when cards are due
- Footer text reflects due count

### Study planner
- `lib/planner.ts` — deterministic suggestions (exam date + difficulty)
- `app/planner/page.tsx` — Suggest plan | Manage sessions
- One-click insert of suggested evening sessions (`generated_by_planner: true`)

### Structure cleanup
Moved pure modules into root `lib/` (included by tsconfig):
- `dates.ts`, `dashboard-stats.ts`, `profile.ts`, `validation.ts`, `cn.ts`
- `study-metrics.ts`, `srs.ts`, `planner.ts`

## Not changed (by design)
- Gemini / AI routes — you removed the key; re-add when ready
- RLS / migrations — left as-is (already strong)
- RecordManager MCQ assessment mode — still available under Manage cards

## How to merge
Copy these paths into your working tree (or use this whole folder):

```
lib/srs.ts
lib/planner.ts
lib/study-metrics.ts
lib/dates.ts
lib/dashboard-stats.ts
lib/profile.ts
lib/validation.ts
lib/cn.ts
components/flashcards/flashcard-review.tsx
components/sidebar.tsx
app/learn/flashcards/page.tsx
app/planner/page.tsx
app/dashboard/page.tsx
app/analytics/page.tsx
tests/unit/srs.test.ts
docs/IMPROVEMENTS.md
```

## Exam mode & timetable (added later)

### Quizzes / Exam mode
- `components/quizzes/quiz-exam.tsx` — full attempt flow
  - Starts `quiz_attempts` row
  - Loads questions without answer key
  - Timer when `time_limit_seconds` is set
  - Exam mode: Previous disabled; answer key locked until `submit_quiz_attempt` RPC
  - Practice: full feedback after submit
- `app/learn/quizzes/page.tsx` — Take quiz | Manage quizzes

### Timetable
- `components/timetable/weekly-grid.tsx` — Mon–Sun grid, course colours, venue, overlap detection
- `app/timetable/page.tsx` — Week view | Manage lectures
- `tests/unit/timetable-conflicts.test.ts`

### Extra files to copy
```
components/quizzes/quiz-exam.tsx
components/timetable/weekly-grid.tsx
app/learn/quizzes/page.tsx
app/timetable/page.tsx
tests/unit/timetable-conflicts.test.ts
```
